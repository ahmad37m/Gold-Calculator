import assert from 'node:assert/strict';
import { parseInvoiceText, repairArabicOcrText } from './invoiceParser';

const parsed = parseInvoiceText(`
مؤسسة الذهب اللامع
فاتورة ضريبية
رقم الفاتورة: A-1029
التاريخ: 2025/08/17
ذهب عيار 21
الوزن الصافي: 12.50 جرام
المصنعية: 180.00
ضريبة القيمة المضافة: 27.00
الإجمالي النهائي: 2,450.00 ريال
`);
assert.equal(parsed.merchant, 'مؤسسة الذهب اللامع');
assert.equal(parsed.invoiceNumber, 'A-1029');
assert.equal(parsed.invoiceDate, '2025-08-17');
assert.equal(parsed.metal, 'gold');
assert.equal(parsed.grade, '21');
assert.equal(parsed.weight, '12.50');
assert.equal(parsed.makingCost, '180.00');
assert.equal(parsed.taxAmount, '27.00');
assert.equal(parsed.total, '2450.00');

const arabicDigits = parseInvoiceText('فاتورة فضة عيار 925\nالوزن: ٣٫٥٠ جم\nالإجمالي: ١٬٢٥٠٫٧٥');
assert.equal(arabicDigits.metal, 'silver');
assert.equal(arabicDigits.grade, '925');
assert.equal(arabicDigits.weight, '3.50');
assert.equal(arabicDigits.total, '1250.75');

const ocrSample = `صفحة 1
فاتورة
جتنملا ة يمكلا رعسلا المجموع
11,654.73 1
رعسلا لبق ضيفختلا : 11,654.73 11,398.33
11,654.73
خيارات جتنملا
ة لمجلا خيارك للتوفري الذيك 1
فاتورة ةيبيضر 19855
مقر بلطلا 230756508
زمر الفاتورة : 0200000
مقرلا الرضييب : 310241136600003
بلطلا خيرات | 2026 Monday 19 January
مصدرة نم :
دیوان بهذلا بهذلل والمجوهرات دیوان بهذلا
ة يدو عسلا
جدة 56V2, Al Warood الورود King Abdullah`;
const repaired = repairArabicOcrText(ocrSample);
assert.match(repaired, /المنتج الكمية السعر المجموع/);
assert.match(repaired, /فاتورة ضريبية 19855/);
assert.match(repaired, /رقم الطلب 230756508/);
assert.match(repaired, /الرقم الضريبي\\s*:\\s*310241136600003/);
assert.match(repaired, /من/);
const sampleParsed = parseInvoiceText(ocrSample);
assert.equal(sampleParsed.invoiceNumber, '19855');
assert.equal(sampleParsed.invoiceDate, '2026-01-19');
assert.equal(sampleParsed.merchant.includes('ديوان الذهب'), true);
// No grand-total label appears in the sample; do not mistake item prices for the invoice total.
assert.equal(sampleParsed.total, '');
assert.equal(sampleParsed.grade, '');
assert.equal(sampleParsed.weight, '');

const unknown = parseInvoiceText('فاتورة مشتريات');
assert.equal(unknown.total, '');
assert.equal(unknown.weight, '');
console.log('Invoice parser regression checks passed.');
