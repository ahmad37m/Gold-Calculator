import assert from 'node:assert/strict';
import {parseInvoiceText,repairArabicOcrText} from './invoiceParser';

const parsed=parseInvoiceText(`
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
assert.equal(parsed.merchant,'مؤسسة الذهب اللامع');
assert.equal(parsed.invoiceNumber,'A-1029');
assert.equal(parsed.invoiceDate,'2025-08-17');
assert.equal(parsed.metal,'gold');
assert.equal(parsed.grade,'21');
assert.equal(parsed.weight,'12.50');
assert.equal(parsed.makingCost,'180.00');
assert.equal(parsed.taxAmount,'27.00');
assert.equal(parsed.total,'2450.00');

const arabicDigits=parseInvoiceText('فاتورة فضة عيار 925\nالوزن: ٣٫٥٠ جم\nالإجمالي: ١٬٢٥٠٫٧٥');
assert.equal(arabicDigits.metal,'silver');
assert.equal(arabicDigits.grade,'925');
assert.equal(arabicDigits.weight,'3.50');
assert.equal(arabicDigits.total,'1250.75');

const splitLabels=parseInvoiceText(`
مؤسسة المجوهرات
رقم الفاتورة
INV-7781
تاريخ الطلب
2026 Monday 19 January
المنتج: خاتم ذهب عيار 21
الوزن الصافي
8.75 جم
أجور الصياغة
125.00
قيمة الضريبة
18.75
الإجمالي شامل الضريبة
1,643.75 ريال
`);
assert.equal(splitLabels.invoiceNumber,'INV-7781');
assert.equal(splitLabels.invoiceDate,'2026-01-19');
assert.equal(splitLabels.grade,'21');
assert.equal(splitLabels.weight,'8.75');
assert.equal(splitLabels.makingCost,'125.00');
assert.equal(splitLabels.taxAmount,'18.75');
assert.equal(splitLabels.total,'1643.75');

const taxHeader=parseInvoiceText(`
فاتورة ضريبية 19855
رقم الطلب 230756508
الرقم الضريبي: 310241136600003
تاريخ الطلب | 2026 Monday 19 January
مصدرة من:
ديوان الذهب للذهب والمجوهرات ديوان الذهب
`);
assert.equal(taxHeader.invoiceNumber,'19855');
assert.equal(taxHeader.invoiceDate,'2026-01-19');
assert.equal(taxHeader.taxAmount,'');
assert.equal(taxHeader.total,'');
assert.equal(taxHeader.weight,'');
assert.equal(taxHeader.grade,'');
assert.match(repairArabicOcrText('فاتورة ةيبيضر 19855'),/فاتورة ضريبية 19855/);
assert.equal(repairArabicOcrText('ليصافت عفدلا :غلبملا'), 'تفاصيل الدفع :المبلغ');
assert.equal(repairArabicOcrText(' 11,654.73'), 'ر.س 11,654.73');

const productWithHallmark=parseInvoiceText('فضة\nخاتم فضة 925\nالوزن: 4.20 جم\nالإجمالي: 320 ريال');
assert.equal(productWithHallmark.metal,'silver');
assert.equal(productWithHallmark.grade,'925');
assert.equal(productWithHallmark.weight,'4.20');
assert.equal(productWithHallmark.total,'320');


const multiItem=parseInvoiceText(`
ديوان الذهب للذهب والمجوهرات
فاتورة ضريبية #19855
2026 Monday 19 January
تعليقة عيار 24 [20 جرام]
السعر قبل التخفيض 11,654.73 ر.س
السعر بعد الخصم 11,398.33 ر.س
سبيكة فضة إماراتية [1000 جرام]
السعر قبل التخفيض 13,016.58 ر.س
السعر بعد الخصم 12,730.22 ر.س
إجمالي السلة 24,671.31 ر.س
الخصم 542.77 ر.س
إجمالي الطلب 24,128.54 ر.س
`);
assert.equal(multiItem.invoiceNumber,'19855');
assert.equal(multiItem.invoiceDate,'2026-01-19');
assert.equal(multiItem.total,'24128.54');
assert.equal(multiItem.items.length,2);
assert.equal(multiItem.items[0].metal,'gold');
assert.equal(multiItem.items[0].grade,'24');
assert.equal(multiItem.items[0].weight,'20');
assert.equal(multiItem.items[0].total,'11398.33');
assert.equal(multiItem.items[0].kind,'jewelry');
assert.equal(multiItem.items[1].metal,'silver');
assert.equal(multiItem.items[1].weight,'1000');
assert.equal(multiItem.items[1].total,'12730.22');
assert.equal(multiItem.items[1].kind,'bar');


const merchantDateOrder=parseInvoiceText(`
ديوان الذهب للذهب والمجوهرات ديوان الذهب
فاتورة ضريبية #19855
Monday 19 January 2026
تعليقة
عيار 24
20 جرام
11,654.73 ر.س
السعر بعد التخفيض 11,398.33 ر.س
سبيكة فضة إماراتية
1000 جرام
13,016.58 ر.س
السعر بعد الخصم 12,730.22 ر.س
إجمالي الطلب 24,128.54 ر.س
`);
assert.equal(merchantDateOrder.invoiceDate,'2026-01-19');
assert.equal(merchantDateOrder.items.length,2);
assert.equal(merchantDateOrder.items[0].metal,'gold');
assert.equal(merchantDateOrder.items[0].grade,'24');
assert.equal(merchantDateOrder.items[0].weight,'20');
assert.equal(merchantDateOrder.items[0].total,'11398.33');
assert.equal(merchantDateOrder.items[1].metal,'silver');
assert.equal(merchantDateOrder.items[1].weight,'1000');
assert.equal(merchantDateOrder.items[1].kind,'bar');
assert.equal(merchantDateOrder.total,'24128.54');

const noData=parseInvoiceText('فاتورة مشتريات');
assert.equal(noData.total,'');
assert.equal(noData.weight,'');
assert.equal(noData.grade,'');
console.log('Invoice parser regression checks passed.');
