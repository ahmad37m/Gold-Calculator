import assert from 'node:assert/strict';
import { parseInvoiceText } from './invoiceParser';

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

const unknown = parseInvoiceText('فاتورة مشتريات');
assert.equal(unknown.total, '');
assert.equal(unknown.weight, '');
console.log('Invoice parser regression checks passed.');
