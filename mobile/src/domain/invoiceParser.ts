export type InvoiceFields = {
  merchant: string;
  invoiceNumber: string;
  invoiceDate: string;
  metal: 'gold' | 'silver';
  grade: string;
  weight: string;
  total: string;
  makingCost: string;
  taxAmount: string;
};

const digits = (value: string) => value
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
  .replace(/[٬,]/g, '')
  .replace(/٫/g, '.')
  .replace(/[ \t]+/g, ' ')
  .trim();

const amountAfter = (line: string): string => {
  const normalized = digits(line);
  const matches = normalized.match(/(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,3})?/g);
  return matches?.[matches.length - 1] ?? '';
};

const validIsoDate = (year: number, month: number, day: number) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
};

function parseDate(text: string): string {
  const source = digits(text);
  const iso = source.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return validIsoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const local = source.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (local) return validIsoDate(Number(local[3]), Number(local[2]), Number(local[1]));
  return '';
}

export function parseInvoiceText(rawText: string): InvoiceFields {
  const text = digits(rawText);
  const lines = text.split(/[\r\n]+/).map(x => x.trim()).filter(Boolean);
  const firstUseful = lines.find(line => line.length > 2 && !/^صفحة\s*\d+$/i.test(line) && !/(فاتورة|invoice|tax invoice|رقم الفاتورة)/i.test(line)) ?? '';
  const invoiceLine = lines.find(line => /(رقم الفاتورة|رقم الفاتوره|invoice\s*(no|number|#)|inv\s*#)/i.test(line)) ?? '';
  const totalLine = lines.find(line => /(الإجمالي شامل|الإجمالي النهائي|إجمالي الفاتورة|المبلغ المستحق|المجموع الكلي|grand\s*total|amount\s*due|total\s*amount|total\s*incl)/i.test(line))
    ?? [...lines].reverse().find(line => /(^|\s)(الإجمالي|المجموع|total)(\s|:|$)/i.test(line) && !/(قبل الضريبة|before tax|subtotal)/i.test(line))
    ?? '';
  const taxLine = lines.find(line => /(ضريبة القيمة المضافة|ضريبة|\bvat\b|\btax\b)/i.test(line)) ?? '';
  const makingLine = lines.find(line => /(المصنعية|أجور الصياغة|أجرة الصياغة|making\s*(charge|cost)|labour)/i.test(line)) ?? '';
  const weightLine = lines.find(line => /(الوزن الصافي|الوزن|وزن القطعة|net\s*weight|\bweight\b|\bwt\b)/i.test(line)) ?? '';
  const weightMatch = digits(weightLine).match(/(?:الوزن الصافي|الوزن|وزن القطعة|net\s*weight|weight|wt)\s*[:：#-]?\s*(\d+(?:\.\d+)?)/i);
  const gradeMatch = text.match(/(?:عيار|كارات?)\s*(24|22|21|18|14)\b|\b(24|22|21|18|14)\s*k\b|\b(999|925|900|800)\b/i);
  const grade = gradeMatch ? (gradeMatch[1] || gradeMatch[2] || gradeMatch[3] || '') : '';
  const invoiceNoMatch = digits(invoiceLine).match(/(?:رقم الفاتورة|رقم الفاتوره|invoice\s*(?:no|number|#)|inv\s*#)\s*[:：#-]?\s*([a-z0-9\-/]+)/i);
  const tax = amountAfter(taxLine);
  const making = amountAfter(makingLine);
  const total = amountAfter(totalLine);
  const metal = /(فضة|فضي|silver|925|999)/i.test(text) && !/(ذهب|gold)/i.test(text) ? 'silver' : 'gold';
  return {
    merchant: firstUseful.slice(0, 70),
    invoiceNumber: invoiceNoMatch?.[1] ?? '',
    invoiceDate: parseDate(text),
    metal,
    grade: grade || (metal === 'silver' ? '925' : '21'),
    weight: weightMatch?.[1] ?? '',
    total,
    makingCost: making,
    taxAmount: tax,
  };
}
