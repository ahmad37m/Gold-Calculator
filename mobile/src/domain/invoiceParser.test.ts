import assert from "node:assert/strict";
import { parseInvoiceText, repairArabicOcrText } from "./invoiceParser";
import { isRealDate, validateInvoice } from "./invoiceValidation";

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
assert.equal(parsed.merchant, "مؤسسة الذهب اللامع");
assert.equal(parsed.invoiceNumber, "A-1029");
assert.equal(parsed.invoiceDate, "2025-08-17");
assert.equal(parsed.metal, "gold");
assert.equal(parsed.grade, "21");
assert.equal(parsed.weight, "12.50");
assert.equal(parsed.makingCost, "180.00");
assert.equal(parsed.taxAmount, "27.00");
assert.equal(parsed.total, "2450.00");

const arabicDigits = parseInvoiceText(
  "فاتورة فضة عيار 925\nالوزن: ٣٫٥٠ جم\nالإجمالي: ١٬٢٥٠٫٧٥",
);
assert.equal(arabicDigits.metal, "silver");
assert.equal(arabicDigits.grade, "925");
assert.equal(arabicDigits.weight, "3.50");
assert.equal(arabicDigits.total, "1250.75");

const splitLabels = parseInvoiceText(`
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
assert.equal(splitLabels.invoiceNumber, "INV-7781");
assert.equal(splitLabels.invoiceDate, "2026-01-19");
assert.equal(splitLabels.grade, "21");
assert.equal(splitLabels.weight, "8.75");
assert.equal(splitLabels.makingCost, "125.00");
assert.equal(splitLabels.taxAmount, "18.75");
assert.equal(splitLabels.total, "1643.75");

const taxHeader = parseInvoiceText(`
فاتورة ضريبية 19855
رقم الطلب 230756508
الرقم الضريبي: 310241136600003
تاريخ الطلب | 2026 Monday 19 January
مصدرة من:
ديوان الذهب للذهب والمجوهرات ديوان الذهب
`);
assert.equal(taxHeader.invoiceNumber, "19855");
assert.equal(taxHeader.invoiceDate, "2026-01-19");
assert.equal(taxHeader.taxAmount, "");
assert.equal(taxHeader.total, "");
assert.equal(taxHeader.weight, "");
assert.equal(taxHeader.grade, "");
assert.match(repairArabicOcrText("فاتورة ةيبيضر 19855"), /فاتورة ضريبية 19855/);
assert.equal(
  repairArabicOcrText("ليصافت عفدلا :غلبملا"),
  "تفاصيل الدفع :المبلغ",
);
assert.equal(repairArabicOcrText(" 11,654.73"), "ر.س 11,654.73");

const productWithHallmark = parseInvoiceText(
  "فضة\nخاتم فضة 925\nالوزن: 4.20 جم\nالإجمالي: 320 ريال",
);
assert.equal(productWithHallmark.metal, "silver");
assert.equal(productWithHallmark.grade, "925");
assert.equal(productWithHallmark.weight, "4.20");
assert.equal(productWithHallmark.total, "320");

const multiItem = parseInvoiceText(`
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
assert.equal(multiItem.invoiceNumber, "19855");
assert.equal(multiItem.invoiceDate, "2026-01-19");
assert.equal(multiItem.total, "24128.54");
assert.equal(multiItem.items.length, 2);
assert.equal(multiItem.items[0].metal, "gold");
assert.equal(multiItem.items[0].grade, "24");
assert.equal(multiItem.items[0].weight, "20");
assert.equal(multiItem.items[0].total, "11398.33");
assert.equal(multiItem.items[0].kind, "jewelry");
assert.equal(multiItem.items[1].metal, "silver");
assert.equal(multiItem.items[1].weight, "1000");
assert.equal(multiItem.items[1].total, "12730.22");
assert.equal(multiItem.items[1].kind, "bar");

const merchantDateOrder = parseInvoiceText(`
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
assert.equal(merchantDateOrder.invoiceDate, "2026-01-19");
assert.equal(merchantDateOrder.items.length, 2);
assert.equal(merchantDateOrder.items[0].metal, "gold");
assert.equal(merchantDateOrder.items[0].grade, "24");
assert.equal(merchantDateOrder.items[0].weight, "20");
assert.equal(merchantDateOrder.items[0].total, "11398.33");
assert.equal(merchantDateOrder.items[1].metal, "silver");
assert.equal(merchantDateOrder.items[1].weight, "1000");
assert.equal(merchantDateOrder.items[1].kind, "bar");
assert.equal(merchantDateOrder.total, "24128.54");

const dewanOcr = parseInvoiceText(`
فاتورة
المنتج الكمية السعر المجموع
ر.س 11,654.73 1
11,398.33 ر.س السعر قبل التخفيض : 11,654.73 ر.س
ر.س 11,654.73
خيارات المنتج
الجملة خيارك للتوفير الذكي 1
ر.س 13,016.58 1
12,730.22 ر.س السعر قبل التخفيض : 13,016.58 ر.س
ر.س 13,016.58
خيارات المنتج
الجملة خيارك للتوفير الذكي 1
فاتورة ضريبية #19855
رقم الطلب : 230756508
Monday 19 January 2026 | تاريخ الفاتورة
09:19 PM
مصدرة من :
ديوان الذهب للذهب والمجوهرات ديوان الذهب
تفاصيل الدفع :
ر.س 24,128.54 :المبلغ
طريقة الدفع: مصرف الراجحي
اجمالي الوزن: ١٫٠٢ كجم
ةقيلعت عيار 24 ] 20 جرام[
SKU stk_00554
ةقيلعتب من ذهب
الوزن : ٢٠ جم
ةكيبس ةضف ةيتاراما
SKU stk_00163
الوزن : ١٠٠٠ جم
إجمايل الطلب 24,128.54 ر.س
`);
assert.equal(dewanOcr.invoiceNumber, "19855");
assert.equal(dewanOcr.invoiceDate, "2026-01-19");
assert.equal(dewanOcr.total, "24128.54");
assert.equal(dewanOcr.items.length, 2);
assert.equal(dewanOcr.items[0].metal, "gold");
assert.equal(dewanOcr.items[0].grade, "24");
assert.equal(dewanOcr.items[0].weight, "20");
assert.equal(dewanOcr.items[0].total, "11398.33");
assert.equal(dewanOcr.items[1].metal, "silver");
assert.equal(dewanOcr.items[1].weight, "1000");
assert.equal(dewanOcr.items[1].grade, "999");
assert.equal(dewanOcr.items[1].total, "12730.22");
assert.equal(dewanOcr.items[1].kind, "bar");

const noData = parseInvoiceText("فاتورة مشتريات");
assert.equal(noData.total, "");
assert.equal(noData.weight, "");
assert.equal(noData.grade, "");
console.log("Invoice parser regression checks passed.");

// Varied invoice formats: mixed metals, table rows, identical pieces.
const tableRows = parseInvoiceText(`
فاتورة ضريبية
البيان العيار الوزن المبلغ
خاتم ذهب عيار 21 وزن 5.20 جرام 1,500.00
سلسلة فضة عيار 925 وزن 12.00 جرام 600.00
الإجمالي 2,100.00
`);
assert.equal(tableRows.items.length, 2);
assert.equal(tableRows.items[0].metal, "gold");
assert.equal(tableRows.items[0].weight, "5.20");
assert.equal(tableRows.items[1].metal, "silver");
assert.equal(tableRows.items[1].grade, "925");
assert.equal(tableRows.items[1].weight, "12.00");

const identicalPieces = parseInvoiceText(`
خاتم ذهب عيار 21 [5 جرام]
أسوارة ذهب 18K وزن 8 غم
بند 1
بند 2
بند 3
بند 4
بند 5
بند 6
بند 7
بند 8
خاتم ذهب عيار 21 [5 جرام]
أقراط فضة 925 وزن 3.5 غم
`);
assert.equal(identicalPieces.items.length, 4);
assert.equal(identicalPieces.items[1].grade, "18");
assert.equal(identicalPieces.items[1].weight, "8");
assert.equal(identicalPieces.items[3].metal, "silver");

const metalWeightOnly = parseInvoiceText(`
ذهب 10 جرام
فضة 50 جرام
الإجمالي 4,000.00
`);
assert.equal(metalWeightOnly.items.length, 2);
assert.equal(metalWeightOnly.items[0].metal, "gold");
assert.equal(metalWeightOnly.items[1].metal, "silver");
assert.equal(metalWeightOnly.items[1].weight, "50");

const itemCharges = parseInvoiceText(`
خاتم ذهب عيار 21 وزن 5 جرام
المصنعية: 150.00
ضريبة القيمة المضافة: 22.50
سلسلة فضة عيار 925 وزن 12 جرام
المصنعية: 60.00
الإجمالي 2,100.00
`);
assert.equal(itemCharges.items.length, 2);
assert.equal(itemCharges.items[0].makingCost, "150.00");
assert.equal(itemCharges.items[0].taxAmount, "22.50");
assert.equal(itemCharges.items[1].makingCost, "60.00");

// Title + subtitle repeats of the same piece must not double-count.
const repeatedDescriptions = parseInvoiceText(`
تعليقة عيار 24 ] 20 جرام[
SKU stk_00554
سبيكة ذهب تعليقة من ديوان الذهب
الوزن : ٢٠ جم
كيلو فضة سبيكة الاتحاد فضة اماراتي
SKU stk_00163
كيلو فضة سبيكة الاتحاد فضة اماراتي
الوزن : ١٠٠٠ جم
`);
assert.equal(repeatedDescriptions.items.length, 2);
assert.equal(repeatedDescriptions.items[0].metal, "gold");
assert.equal(repeatedDescriptions.items[0].weight, "20");
assert.equal(repeatedDescriptions.items[1].metal, "silver");
assert.equal(repeatedDescriptions.items[1].weight, "1000");

// --- Invoice pre-save validation (plan PR 2) ---
const validInvoice = {
  items: [
    {
      name: "تعليقة ذهب",
      metal: "gold" as const,
      grade: "24",
      weight: "20",
      total: "9000",
      makingCost: "200",
      taxAmount: "30",
      kind: "jewelry" as const,
    },
    {
      name: "سبيكة فضة",
      metal: "silver" as const,
      grade: "999",
      weight: "1000",
      total: "5000",
      makingCost: "100",
      taxAmount: "0",
      kind: "bar" as const,
    },
  ],
  merchant: "متجر",
  invoiceNumber: "1",
  invoiceDate: "2026-12-01",
  metal: "gold" as const,
  grade: "24",
  weight: "20",
  total: "14000",
  makingCost: "",
  taxAmount: "",
};
const ok = validateInvoice(validInvoice, "2026-12-16");
assert.deepEqual(ok.errors, []);
assert.deepEqual(ok.warnings, []);

// Non-Saudi / metal-inappropriate grades are errors, not just > 0.
const badGrades = validateInvoice(
  {
    ...validInvoice,
    items: [
      { ...validInvoice.items[0], grade: "14" },
      { ...validInvoice.items[1], grade: "800" },
      { ...validInvoice.items[0], metal: "silver" as const, grade: "21" },
    ],
  },
  "2026-12-16",
);
assert.equal(badGrades.errors.length, 3);
assert.ok(badGrades.errors.every((e) => e.includes("غير مستخدم في السعودية")));

// Extra piece: item sum differs from invoice total -> clear warning.
const extraPiece = validateInvoice(
  {
    ...validInvoice,
    items: [
      ...validInvoice.items,
      { ...validInvoice.items[0], name: "قطعة زائدة", total: "9000" },
    ],
  },
  "2026-12-16",
);
assert.deepEqual(extraPiece.errors, []);
assert.equal(extraPiece.warnings.length, 1);
assert.ok(extraPiece.warnings[0].includes("لا يساوي إجمالي الفاتورة"));
assert.equal(extraPiece.totalDifference, -9000);

// One-halala rounding difference does not warn.
const halala = validateInvoice(
  { ...validInvoice, total: "14000.01" },
  "2026-12-16",
);
assert.deepEqual(halala.warnings, []);

// Missing invoice total warns that reconciliation is impossible.
const noTotal = validateInvoice({ ...validInvoice, total: "" }, "2026-12-16");
assert.ok(noTotal.warnings.some((w) => w.includes("إجمالي الفاتورة غير مدخل")));

// Tax / making charge exceeding the item price are errors; negative too.
const badCharges = validateInvoice(
  {
    ...validInvoice,
    items: [
      { ...validInvoice.items[0], makingCost: "9500" },
      { ...validInvoice.items[1], taxAmount: "6000" },
    ],
  },
  "2026-12-16",
);
assert.ok(badCharges.errors.some((e) => e.includes("المصنعية")));
assert.ok(badCharges.errors.some((e) => e.includes("الضريبة")));
const negative = validateInvoice(
  {
    ...validInvoice,
    items: [{ ...validInvoice.items[0], taxAmount: "-5" }],
  },
  "2026-12-16",
);
assert.ok(negative.errors.some((e) => e.includes("سالبة")));

// Real calendar dates only; future dates warn.
assert.equal(isRealDate("2026-02-29"), false);
assert.equal(isRealDate("2024-02-29"), true);
assert.equal(isRealDate("2026-13-01"), false);
assert.equal(isRealDate("01/12/2026"), false);
const badDate = validateInvoice(
  { ...validInvoice, invoiceDate: "2026-02-30" },
  "2026-12-16",
);
assert.ok(badDate.errors.some((e) => e.includes("ليس تاريخاً حقيقياً")));
const futureDate = validateInvoice(
  { ...validInvoice, invoiceDate: "2027-01-01" },
  "2026-12-16",
);
assert.deepEqual(futureDate.errors, []);
assert.ok(futureDate.warnings.some((w) => w.includes("في المستقبل")));

// Incomplete pieces and empty item lists are errors.
const incomplete = validateInvoice(
  {
    ...validInvoice,
    items: [{ ...validInvoice.items[0], weight: "", grade: "", total: "" }],
  },
  "2026-12-16",
);
assert.equal(incomplete.errors.length, 3);
const empty = validateInvoice({ ...validInvoice, items: [] }, "2026-12-16");
assert.ok(empty.errors.some((e) => e.includes("لم يتم اكتشاف أي قطعة")));
