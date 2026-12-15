import { Directory, File, Paths } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { Image } from "react-native";
import {
  PaddleOcrService,
  V5_ARABIC_MOBILE_MODEL,
} from "ppu-paddle-ocr/mobile";
import { withPdfDocument } from "react-native-pdf-jsi";
import { downloadArrayBuffer } from "./invoiceOcrDownload";
import { sha256Hex } from "./sha256";

export type OcrTextResult = { text: string; confidence: number; pages: number };
export type OcrProgress = (stage: string) => void;

let service: PaddleOcrService | null = null;
let servicePromise: Promise<PaddleOcrService> | null = null;

// v2 cache: files are verified against pinned size + SHA-256 before use.
const modelCache = new Directory(Paths.document, "ocr-models-v3-arabic");
const MODEL_FILES = {
  // Arabic mobile model: ~12.7MB total vs ~31MB for v6-small, which crashed
  // low-memory devices during recognition.
  detection: {
    name: "pp-ocrv5-mobile-detection.onnx",
    size: 4748769,
    sha256: "d7fe3ea74652890722c0f4d02458b7261d9f5ae6c92904d05707c9eb155c7924",
  },
  recognition: {
    name: "pp-ocrv5-arabic-recognition.onnx",
    size: 8023442,
    sha256: "b58f7d1cc7200566aae1d56ac26c17942881958ed100ac5a07d9a6e67150cbef",
  },
  dictionary: {
    name: "pp-ocrv5-arabic-dictionary.txt",
    size: 2370,
    sha256: "f6b5baf1335408e6e1fb5cc6e8268a26769f549c2bb37268e72a6804fe269b4c",
  },
} as const;
type ModelFile = (typeof MODEL_FILES)[keyof typeof MODEL_FILES];
const isVerified = (bytes: ArrayBuffer, file: ModelFile) =>
  bytes.byteLength === file.size && sha256Hex(bytes) === file.sha256;
const MAX_OCR_IMAGE_DIMENSION = 896;

async function loadCachedModel(
  file: ModelFile,
  url: string,
  onProgress?: OcrProgress,
  stage = "جارٍ تجهيز نموذج القراءة المحلي…",
): Promise<ArrayBuffer> {
  modelCache.create({ idempotent: true, intermediates: true });
  const destination = new File(modelCache, file.name);
  if (destination.exists && destination.size === file.size) {
    const cached = await destination.arrayBuffer();
    if (isVerified(cached, file)) {
      onProgress?.(stage + " (من النسخة المحفوظة)");
      return cached;
    }
    destination.delete();
  }
  if (destination.exists) destination.delete();

  const temporary = new File(modelCache, file.name + ".part");
  if (temporary.exists) temporary.delete();
  try {
    onProgress?.(stage + " (تنزيل أول مرة)");
    const bytes = await downloadArrayBuffer(url);
    if (!isVerified(bytes, file)) {
      throw new Error(
        "فشل التحقق من سلامة ملف نموذج OCR. تحقق من الاتصال وحاول مرة أخرى.",
      );
    }
    temporary.create({ overwrite: true });
    temporary.write(new Uint8Array(bytes));
    if (destination.exists) destination.delete();
    temporary.move(destination);
    if (!destination.exists || destination.size === 0) {
      throw new Error("تعذر التحقق من حفظ نموذج OCR محلياً.");
    }
    onProgress?.(stage + " (تم الحفظ)");
    return destination.arrayBuffer();
  } catch (error) {
    if (temporary.exists) temporary.delete();
    throw error;
  }
}

async function loadModelBuffers(onProgress?: OcrProgress) {
  // Load one file at a time to avoid simultaneous downloads and duplicate buffers.
  const detection = await loadCachedModel(
    MODEL_FILES.detection,
    V5_ARABIC_MOBILE_MODEL.detection,
    onProgress,
    "تجهيز نموذج اكتشاف النص",
  );
  const recognition = await loadCachedModel(
    MODEL_FILES.recognition,
    V5_ARABIC_MOBILE_MODEL.recognition,
    onProgress,
    "تجهيز نموذج قراءة النص",
  );
  const charactersDictionary = await loadCachedModel(
    MODEL_FILES.dictionary,
    V5_ARABIC_MOBILE_MODEL.charactersDictionary,
    onProgress,
    "تجهيز قاموس اللغة",
  );
  return { detection, recognition, charactersDictionary };
}

async function getOcrService(
  onProgress?: OcrProgress,
): Promise<PaddleOcrService> {
  if (service?.isInitialized()) return service;
  if (!servicePromise) {
    servicePromise = (async () => {
      onProgress?.("جارٍ تجهيز ملفات نموذج OCR…");
      const model = await loadModelBuffers(onProgress);
      onProgress?.("جارٍ تهيئة محرك القراءة على المعالج…");
      const instance = new PaddleOcrService({
        model,
        session: {
          executionProviders: ["cpu"],
          executionMode: "sequential",
          intraOpNumThreads: 1,
          interOpNumThreads: 1,
        },
      });
      try {
        await instance.initialize();
        service = instance;
        return instance;
      } catch (error) {
        try {
          await instance.destroy();
        } catch {
          // Keep the original initialization error.
        }
        throw error;
      }
    })().catch((error) => {
      servicePromise = null;
      service = null;
      throw error;
    });
  }
  return servicePromise;
}

function getImageDimensions(
  uri: string,
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

async function readPreparedImage(
  uri: string,
  onProgress?: OcrProgress,
): Promise<ArrayBuffer> {
  let preparedUri = uri;
  try {
    onProgress?.("جارٍ فحص أبعاد صورة الفاتورة…");
    const { width, height } = await getImageDimensions(uri);
    const longestSide = Math.max(width, height);
    const actions =
      longestSide > MAX_OCR_IMAGE_DIMENSION
        ? [
            {
              resize: {
                width: Math.max(
                  1,
                  Math.round(
                    width * Math.min(1, MAX_OCR_IMAGE_DIMENSION / longestSide),
                  ),
                ),
                height: Math.max(
                  1,
                  Math.round(
                    height * Math.min(1, MAX_OCR_IMAGE_DIMENSION / longestSide),
                  ),
                ),
              },
            },
          ]
        : [];
    onProgress?.(
      longestSide > MAX_OCR_IMAGE_DIMENSION
        ? "جارٍ تصغير الصورة لتقليل استهلاك الذاكرة…"
        : "جارٍ تهيئة الصورة بصيغة متوافقة مع محرك القراءة…",
    );
    // Re-encode every source as JPEG to normalize HEIC/PNG/EXIF orientation
    // before passing its bytes to the native OCR canvas pipeline.
    const normalized = await ImageManipulator.manipulateAsync(uri, actions, {
      compress: 0.86,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    preparedUri = normalized.uri;
    const buffer = await new File(preparedUri).arrayBuffer();
    if (buffer.byteLength === 0)
      throw new Error("ملف صورة الفاتورة فارغ أو تعذر قراءته.");
    return buffer;
  } finally {
    if (preparedUri !== uri) {
      try {
        new File(preparedUri).delete();
      } catch {
        // Temporary resized images are best-effort cleanup only.
      }
    }
  }
}

async function recognizeUri(
  uri: string,
  onProgress?: OcrProgress,
): Promise<{ text: string; confidence: number }> {
  // Initialize the native ONNX sessions before allocating the image buffer,
  // so the model and a full-resolution image do not compete for memory.
  const engine = await getOcrService(onProgress);
  const buffer = await readPreparedImage(uri, onProgress);
  onProgress?.("جارٍ تحليل صورة الفاتورة واستخراج النص…");
  const result = await engine.recognize(buffer, { flatten: true });
  return { text: result.text, confidence: result.confidence };
}

export async function recognizeInvoiceImage(
  uri: string,
  onProgress?: OcrProgress,
): Promise<OcrTextResult> {
  const result = await recognizeUri(uri, onProgress);
  return { ...result, pages: 1 };
}

export async function extractInvoicePdf(
  uri: string,
  onPage?: (current: number, total: number) => void,
  onProgress?: OcrProgress,
): Promise<OcrTextResult> {
  const path = uri.replace(/^file:\/\//, "");
  return withPdfDocument(path, async (document) => {
    const total = document.pageCount;
    if (!total || total > 12)
      throw new Error("ملف PDF يجب أن يحتوي على 1 إلى 12 صفحة كحد أقصى.");
    const pageTexts: string[] = [];
    let confidenceSum = 0;
    for (let page = 0; page < total; page++) {
      onPage?.(page + 1, total);
      const embedded = (await document.extractText(page)).trim();
      if (embedded.replace(/\s/g, "").length >= 35) {
        pageTexts.push(embedded);
        confidenceSum += 1;
        continue;
      }
      const rendered = await document.renderPage(page, {
        maxWidth: 1600,
        format: "jpeg",
        quality: 82,
      });
      const recognized = await recognizeUri(rendered.uri, onProgress);
      pageTexts.push(recognized.text);
      confidenceSum += recognized.confidence;
    }
    return {
      text: pageTexts
        .map((value, index) => "صفحة " + (index + 1) + "\n" + value)
        .join("\n\n"),
      confidence: total ? confidenceSum / total : 0,
      pages: total,
    };
  });
}
