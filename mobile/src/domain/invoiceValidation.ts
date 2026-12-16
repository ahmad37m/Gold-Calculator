import type { InvoiceFields } from "./invoiceParser";

/**
 * Pre-save validation for reviewed invoice data (plan PR 2).
 *
 * Errors block adding pieces to the wallet; warnings (e.g. the item sum
 * differing from the invoice total, which can mean an extra/missing piece
 * or a shipping/discount line) require explicit user confirmation so the
 * user can review and correct before anything is saved. No financial
 * formula is changed here — values are only checked for plausibility.
 */
export type InvoiceValidation = {
  errors: string[];
  warnings: string[];
  itemTotals: number;
  totalDifference: number;
};

export const SAUDI_GRADES: Record<"gold" | "silver", number[]> = {
  gold: [24, 22, 21, 18],
  silver: [999, 925],
};

const number = (value: string) => {
  const normalized = value
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٬,]/g, "")
    .replace(/٫/g, ".")
    .trim();
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
};

const money = (value: number) =>
  value.toLocaleString("en-US", { maximumFractionDigits: 2 });

/** True only for a real calendar date in YYYY-MM-DD form. */
export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function validateInvoice(
  review: InvoiceFields,
  today: string = new Date().toISOString().slice(0, 10),
): InvoiceValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const items = review.items ?? [];

  if (!items.length) {
    errors.push("لم يتم اكتشاف أي قطعة. راجع بيانات الفاتورة.");
  }

  items.forEach((item, index) => {
    const label = "القطعة " + (index + 1);
    const grade = number(item.grade);
    const weight = number(item.weight);
    const total = number(item.total);
    const making = number(item.makingCost);
    const tax = number(item.taxAmount);

    if (!(weight > 0)) errors.push(label + ": الوزن غير مدخل أو غير صالح.");
    if (!(grade > 0)) {
      errors.push(label + ": العيار غير مدخل.");
    } else if (!SAUDI_GRADES[item.metal].includes(grade)) {
      errors.push(
        label +
          ": عيار " +
          grade +
          " غير مستخدم في السعودية لـ" +
          (item.metal === "gold" ? "الذهب" : "الفضة") +
          " (المسموح: " +
          SAUDI_GRADES[item.metal].join("، ") +
          "). صحّح العيار أو نوع المعدن.",
      );
    }
    if (!(total > 0)) errors.push(label + ": السعر غير مدخل أو غير صالح.");
    if (making < 0) errors.push(label + ": المصنعية سالبة.");
    if (tax < 0) errors.push(label + ": الضريبة سالبة.");
    if (total > 0 && making > total) {
      errors.push(
        label +
          ": المصنعية (" +
          money(making) +
          " ر.س) أكبر من سعر القطعة (" +
          money(total) +
          " ر.س).",
      );
    }
    if (total > 0 && tax > total) {
      errors.push(
        label +
          ": الضريبة (" +
          money(tax) +
          " ر.س) أكبر من سعر القطعة (" +
          money(total) +
          " ر.س).",
      );
    }
    if (total > 0 && making + tax > total) {
      warnings.push(
        label +
          ": مجموع المصنعية والضريبة (" +
          money(making + tax) +
          " ر.س) أكبر من سعر القطعة (" +
          money(total) +
          " ر.س)؛ تحقق أنهما جزء من السعر لا مضافان إليه.",
      );
    }
  });

  if (review.invoiceDate) {
    if (!isRealDate(review.invoiceDate)) {
      errors.push(
        "تاريخ الفاتورة «" +
          review.invoiceDate +
          "» ليس تاريخاً حقيقياً بصيغة YYYY-MM-DD. صحّحه أو اتركه فارغاً.",
      );
    } else if (review.invoiceDate > today) {
      warnings.push(
        "تاريخ الفاتورة (" + review.invoiceDate + ") في المستقبل؛ تحقق منه.",
      );
    }
  }

  const itemTotals = items.reduce((sum, item) => sum + number(item.total), 0);
  const invoiceTotal = number(review.total);
  const totalDifference = invoiceTotal - itemTotals;
  if (items.length && !(invoiceTotal > 0)) {
    warnings.push(
      "إجمالي الفاتورة غير مدخل، فلا يمكن مطابقة مجموع أسعار القطع (" +
        money(itemTotals) +
        " ر.س) معه.",
    );
  } else if (items.length && Math.abs(Math.round(totalDifference * 100)) > 1) {
    warnings.push(
      "مجموع أسعار القطع (" +
        money(itemTotals) +
        " ر.س) لا يساوي إجمالي الفاتورة (" +
        money(invoiceTotal) +
        " ر.س)، والفرق " +
        money(Math.abs(totalDifference)) +
        " ر.س. قد توجد قطعة زائدة أو ناقصة أو خطأ في سعر. راجع القطع قبل الحفظ.",
    );
  }

  return { errors, warnings, itemTotals, totalDifference };
}
