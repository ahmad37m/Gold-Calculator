import { Directory, File, Paths } from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import { Image } from 'react-native';
import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr/mobile';
import { withPdfDocument } from 'react-native-pdf-jsi';
import { downloadArrayBuffer } from './invoiceOcrDownload';

export type OcrTextResult = { text: string; confidence: number; pages: number };
export type OcrProgress = (stage: string) => void;

let service: PaddleOcrService | null = null;
let servicePromise: Promise<PaddleOcrService> | null = null;

const modelCache = new Directory(Paths.document, 'ocr-models');
const MAX_OCR_IMAGE_DIMENSION = 1400;

async function loadCachedModel(
  name: string,
  url: string,
  onProgress?: OcrProgress,
  stage = 'جارٍ تجهيز نموذج القراءة المحلي…',
): Promise<ArrayBuffer> {
  modelCache.create({ idempotent: true, intermediates: true });
  const destination = new File(modelCache, name);
  if (destination.exists && destination.size > 0) {
    onProgress?.(stage + ' (من النسخة المحفوظة)');
    return destination.arrayBuffer();
  }
  if (destination.exists) destination.delete();

  const temporary = new File(modelCache, name + '.part');
  if (temporary.exists) temporary.delete();
  try {
    onProgress?.(stage + ' (تنزيل أول مرة)');
    const bytes = await downloadArrayBuffer(url);
    if (bytes.byteLength === 0) throw new Error('ملف نموذج OCR فارغ.');
    temporary.create({ overwrite: true });
    temporary.write(new Uint8Array(bytes));
    if (destination.exists) destination.delete();
    temporary.move(destination);
    if (!destination.exists || destination.size === 0) {
      throw new Error('تعذر التحقق من حفظ نموذج OCR محلياً.');
    }
    onProgress?.(stage + ' (تم الحفظ)');
    return destination.arrayBuffer();
  } catch (error) {
    if (temporary.exists) temporary.delete();
    throw error;
  }
}

async function loadModelBuffers(onProgress?: OcrProgress) {
  // Load one file at a time to avoid simultaneous downloads and duplicate buffers.
  const detection = await loadCachedModel(
    'pp-ocrv6-small-detection.ort',
    V6_SMALL_MODEL.detection,
    onProgress,
    'تجهيز نموذج اكتشاف النص',
  );
  const recognition = await loadCachedModel(
    'pp-ocrv6-small-recognition.ort',
    V6_SMALL_MODEL.recognition,
    onProgress,
    'تجهيز نموذج قراءة النص',
  );
  const charactersDictionary = await loadCachedModel(
    'pp-ocrv6-dictionary.txt',
    V6_SMALL_MODEL.charactersDictionary,
    onProgress,
    'تجهيز قاموس اللغة',
  );
  return { detection, recognition, charactersDictionary };
}

async function getOcrService(onProgress?: OcrProgress): Promise<PaddleOcrService> {
  if (service?.isInitialized()) return service;
  if (!servicePromise) {
    servicePromise = (async () => {
      onProgress?.('جارٍ تجهيز ملفات نموذج OCR…');
      const model = await loadModelBuffers(onProgress);
      onProgress?.('جارٍ تهيئة محرك القراءة على المعالج…');
      const instance = new PaddleOcrService({
        model,
        session: {
          executionProviders: ['cpu'],
          executionMode: 'sequential',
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
    })().catch(error => {
      servicePromise = null;
      service = null;
      throw error;
    });
  }
  return servicePromise;
}

function getImageDimensions(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

async function readPreparedImage(uri: string, onProgress?: OcrProgress): Promise<ArrayBuffer> {
  let preparedUri = uri;
  try {
    onProgress?.('جارٍ فحص أبعاد صورة الفاتورة…');
    const { width, height } = await getImageDimensions(uri);
    const longestSide = Math.max(width, height);
    const actions = longestSide > MAX_OCR_IMAGE_DIMENSION
      ? [{
          resize: {
            width: Math.max(1, Math.round(width * Math.min(1, MAX_OCR_IMAGE_DIMENSION / longestSide))),
            height: Math.max(1, Math.round(height * Math.min(1, MAX_OCR_IMAGE_DIMENSION / longestSide))),
          },
        }]
      : [];
    onProgress?.(longestSide > MAX_OCR_IMAGE_DIMENSION
      ? 'جارٍ تصغير الصورة لتقليل استهلاك الذاكرة…'
      : 'جارٍ تهيئة الصورة بصيغة متوافقة مع محرك القراءة…');
    // Re-encode every source as JPEG to normalize HEIC/PNG/EXIF orientation
    // before passing its bytes to the native OCR canvas pipeline.
    const normalized = await ImageManipulator.manipulateAsync(
      uri,
      actions,
      { compress: 0.86, format: ImageManipulator.SaveFormat.JPEG },
    );
    preparedUri = normalized.uri;
    const buffer = await new File(preparedUri).arrayBuffer();
    if (buffer.byteLength === 0) throw new Error('ملف صورة الفاتورة فارغ أو تعذر قراءته.');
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

async function recognizeUri(uri: string, onProgress?: OcrProgress): Promise<{ text: string; confidence: number }> {
  // Initialize the native ONNX sessions before allocating the image buffer,
  // so the model and a full-resolution image do not compete for memory.
  const engine = await getOcrService(onProgress);
  const buffer = await readPreparedImage(uri, onProgress);
  onProgress?.('جارٍ تحليل صورة الفاتورة واستخراج النص…');
  const result = await engine.recognize(buffer, { flatten: true });
  return { text: result.text, confidence: result.confidence };
}

export async function recognizeInvoiceImage(uri: string, onProgress?: OcrProgress): Promise<OcrTextResult> {
  const result = await recognizeUri(uri, onProgress);
  return { ...result, pages: 1 };
}

export async function extractInvoicePdf(
  uri: string,
  onPage?: (current: number, total: number) => void,
  onProgress?: OcrProgress,
): Promise<OcrTextResult> {
  const path = uri.replace(/^file:\/\//, '');
  return withPdfDocument(path, async document => {
    const total = document.pageCount;
    if (!total || total > 12) throw new Error('ملف PDF يجب أن يحتوي على 1 إلى 12 صفحة كحد أقصى.');
    const pageTexts: string[] = [];
    let confidenceSum = 0;
    for (let page = 0; page < total; page++) {
      onPage?.(page + 1, total);
      const embedded = (await document.extractText(page)).trim();
      if (embedded.replace(/\s/g, '').length >= 35) {
        pageTexts.push(embedded);
        confidenceSum += 1;
        continue;
      }
      const rendered = await document.renderPage(page, { maxWidth: 1600, format: 'jpeg', quality: 82 });
      const recognized = await recognizeUri(rendered.uri, onProgress);
      pageTexts.push(recognized.text);
      confidenceSum += recognized.confidence;
    }
    return {
      text: pageTexts.map((value, index) => 'صفحة ' + (index + 1) + '\n' + value).join('\n\n'),
      confidence: total ? confidenceSum / total : 0,
      pages: total,
    };
  });
}
