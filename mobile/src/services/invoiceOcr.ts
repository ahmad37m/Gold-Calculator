import { Directory, File, Paths } from "expo-file-system";
import * as ImageManipulator from "expo-image-manipulator";
import { Image } from "react-native";
import { PaddleOcrService, V6_SMALL_MODEL } from "ppu-paddle-ocr/mobile";
import { withPdfDocument } from "react-native-pdf-jsi";
import { downloadArrayBuffer } from "./invoiceOcrDownload";
import { sha256Hex } from "./sha256";

export type OcrTextResult = { text: string; confidence: number; pages: number };
export type OcrProgress = (stage: string) => void;

let service: PaddleOcrService | null = null;
let servicePromise: Promise<PaddleOcrService> | null = null;

// v2 cache: files are verified against pinned size + SHA-256 before use.
const modelCache = new Directory(Paths.document, "ocr-models-v2");
const MODEL_FILES = {
  detection: {
    name: "pp-ocrv6-small-detection.ort",
    size: 9982352,
    sha256: "c21be8d8268f0f45e2693b1d52432a290a56d008f6c1ff28b4baa7c35bab250e",
  },
  recognition: {
    name: "pp-ocrv6-small-recognition.ort",
    size: 21290816,
    sha256: "40bccd9fa3ae2d14d724bf9d020c8f0edfc801489477b92f7449162a538366df",
  },
  dictionary: {
    name: "pp-ocrv6-dictionary.txt",
    size: 74948,
    sha256: "41557512862dfe31970cf22407742b629725461dd84c0d8771bde9c87c2202c8",
  },
} as const;
type ModelFile = (typeof MODEL_FILES)[keyof typeof MODEL_FILES];
const isVerified = (bytes: ArrayBuffer, file: ModelFile) =>
  bytes.byteLength === file.size && sha256Hex(bytes) === file.sha256;
const MAX_OCR_IMAGE_DIMENSION = 1400;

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
    destination.delete(); // corrupt or outdated cache: re-download below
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
    V6_SMALL_MODEL.detection,
    onProgress,
    "تجهيز نموذج اكتشاف النص",
  );
  const recognition = await loadCachedModel(
    MODEL_FILES.recognition,
    V6_SMALL_MODEL.recognition,
    onProgress,
    "تجهيز نموذج قراءة النص",
  );
  const charactersDictionary = await loadCachedModel(
    MODEL_FILES.dictionary,
    V6_SMALL_MODEL.charactersDictionary,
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
          intraOpNumThreads: 2,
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
