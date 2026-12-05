import { File } from 'expo-file-system';
import { PaddleOcrService, V6_SMALL_MODEL } from 'ppu-paddle-ocr/mobile';
import { withPdfDocument } from 'react-native-pdf-jsi';

export type OcrTextResult = { text: string; confidence: number; pages: number };
let service: PaddleOcrService | null = null;
let servicePromise: Promise<PaddleOcrService> | null = null;

async function getOcrService(): Promise<PaddleOcrService> {
  if (service?.isInitialized()) return service;
  if (!servicePromise) {
    const instance = new PaddleOcrService({
      model: V6_SMALL_MODEL,
      session: { executionProviders: ['cpu'], executionMode: 'sequential' },
    });
    servicePromise = instance.initialize().then(() => {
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
    let ocrPages = 0;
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
      ocrPages++;
    }
    return {
      text: pageTexts.map((value, index) => 'صفحة ' + (index + 1) + '\n' + value).join('\n\n'),
      confidence: total ? confidenceSum / total : 0,
      pages: total,
    };
  });
}
