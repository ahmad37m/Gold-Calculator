import { Directory, File, Paths } from 'expo-file-system';
import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr/mobile';
import { withPdfDocument } from 'react-native-pdf-jsi';
import { downloadArrayBuffer } from './invoiceOcrDownload';

export type OcrTextResult = { text: string; confidence: number; pages: number };
let service: PaddleOcrService | null = null;
let servicePromise: Promise<PaddleOcrService> | null = null;

const modelCache = new Directory(Paths.document, 'ocr-models');

async function loadCachedModel(name: string, url: string): Promise<ArrayBuffer> {
  modelCache.create({ idempotent: true, intermediates: true });
  const destination = new File(modelCache, name);
  if (destination.exists && destination.size > 0) {
    return destination.arrayBuffer();
  }
  if (destination.exists) destination.delete();

  const temporary = new File(modelCache, name + '.part');
  if (temporary.exists) temporary.delete();
  try {
    const bytes = await downloadArrayBuffer(url);
    if (bytes.byteLength === 0) throw new Error('ملف نموذج OCR فارغ.');
    temporary.create({ overwrite: true });
    temporary.write(new Uint8Array(bytes));
    if (destination.exists) destination.delete();
    temporary.move(destination);
    if (!destination.exists || destination.size === 0) {
      throw new Error('تعذر التحقق من حفظ نموذج OCR محلياً.');
    }
    return destination.arrayBuffer();
  } catch (error) {
    if (temporary.exists) temporary.delete();
    throw error;
  }
}

async function loadModelBuffers() {
  const [detection, recognition, charactersDictionary] = await Promise.all([
    loadCachedModel('pp-ocrv6-small-detection.ort', V6_SMALL_MODEL.detection),
    loadCachedModel('pp-ocrv6-small-recognition.ort', V6_SMALL_MODEL.recognition),
    loadCachedModel('pp-ocrv6-dictionary.txt', V6_SMALL_MODEL.charactersDictionary),
  ]);
  return { detection, recognition, charactersDictionary };
}

async function getOcrService(): Promise<PaddleOcrService> {
  if (service?.isInitialized()) return service;
  if (!servicePromise) {
    servicePromise = loadModelBuffers().then(async model => {
      const instance = new PaddleOcrService({
        model,
        session: { executionProviders: ['cpu'], executionMode: 'sequential' },
      });
      await instance.initialize();
      service = instance;
      return instance;
    }).catch(error => {
      servicePromise = null;
      service = null;
      throw error;
    });
  }
  return servicePromise;
}

async function recognizeUri(uri: string): Promise<{ text: string; confidence: number }> {
  const buffer = await new File(uri).arrayBuffer();
  const engine = await getOcrService();
  const result = await engine.recognize(buffer, { flatten: true });
  return { text: result.text, confidence: result.confidence };
}

export async function recognizeInvoiceImage(uri: string): Promise<OcrTextResult> {
  const result = await recognizeUri(uri);
  return { ...result, pages: 1 };
}

export async function extractInvoicePdf(uri: string, onPage?: (current: number, total: number) => void): Promise<OcrTextResult> {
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
      const recognized = await recognizeUri(rendered.uri);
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
