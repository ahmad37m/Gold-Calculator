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

// Paddle OCR can return Arabic glyphs in visual (right-to-left) order,
// sometimes splitting one word into several tokens. Repair only sequences
// whose reversed spelling is a known invoice term; leave other Arabic intact.
const arabicTerms = [
  'المنتج','الكمية','السعر','المجموع','ضريبية','قبل','التخفيض','رقم','الطلب','رمز','الفاتورة',
  'التاريخ','تاريخ','رمز','السعودية','الذهب','للذهب','الفضة','فضة','ذهب','المجوهرات',
  'مصدرة','من','الرقم','الضريبي','الوزن','الصافي','عيار','كارات','المصنعية',
  'الإجمالي','النهائي','شامل','الضريبة','المبلغ','المستحق','فاتورة','الجملة',
  'خيارك','للتوفير','الذكي','جدة','الورود','شارع','ملك','عبدالله','الكمية'
];
const arabicReverse = new Map(arabicTerms.map(term => [Array.from(term).reverse().join(''), term]));
const arabicAliases: Record<string, string> = {
  'التوفري': 'التوفير',\n  'للتوفري': 'للتوفير',
  'الذيك': 'الذكي',
  'الرضييب': 'الضريبي',
  'ةيبيضر': 'ضريبية',
  'الرضيبي': 'الضريبي',
};

export function repairArabicOcrText(rawText: string): string {
  rawText = rawText.replace(/ی/g, 'ي').replace(/ک/g, 'ك');
  return rawText.split(/(\r?\n)/).map(part => {
    if (/^\r?\n$/.test(part)) return part;
    const tokens = part.split(/(\s+)/);
    const words = tokens.map((token, index) => ({token, index})).filter(x => /^\s+$/.test(x.token) === false && /[\u0600-\u06FF]/.test(x.token));
    const replacements = new Map<number, {count:number; value:string}>();
    for (let i = 0; i < words.length; i++) {
      for (let count = Math.min(4, words.length - i); count >= 1; count--) {
        const group = words.slice(i, i + count);
        if (group.some(x => !/^[\u0600-\u06FF]+$/.test(x.token))) continue;
        const joined = group.map(x => x.token).join('');
        const repaired = arabicReverse.get(joined);
        if (repaired) {
          replacements.set(group[0].index, {count, value: repaired});
          for (let n = 1; n < count; n++) replacements.set(group[n].index, {count:0,value:''});
          i += count - 1;
          break;
        }
      }
    }
    return tokens.map((token, index) => {
      const replacement = replacements.get(index);
      if (replacement) return replacement.value;
      if (replacement?.count === 0) return '';
      return arabicAliases[token] ?? token;
    }).join('').replace(/الطلب\s+تاريخ/g, 'تاريخ الطلب').replace(/[ \t]{2,}/g, ' ').trim();
  }).join('');
}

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
  const monthNames: Record<string, number> = {
    january:1,february:2,march:3,april:4,may:5,june:6,
    july:7,august:8,september:9,october:10,november:11,december:12
  };
  const named = source.match(/\b(20\d{2})\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday\s+)?(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i)
    ?? source.match(/\b(20\d{2})\s+\w+\s+(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i);
  if (named) return validIsoDate(Number(named[1]), monthNames[named[3].toLowerCase()], Number(named[2]));
  return '';
}

export function parseInvoiceText(rawText: string): InvoiceFields {
  const text = digits(repairArabicOcrText(rawText));
  const lines = text.split(/[\r\n]+/).map(x => x.trim()).filter(Boolean);
  const merchantIndex = lines.findIndex(line => /(?:مصدرة\s*من|صادرة\s*من)\s*[:：]?/i.test(line));
  const merchantLine = merchantIndex >= 0 ? lines[merchantIndex] : '';
  const merchantInline = merchantLine.replace(/.*?(?:مصدرة\s*من|صادرة\s*من)\s*[:：]?\s*/i, '').trim();
  const merchant = (merchantInline || (merchantIndex >= 0 ? (lines[merchantIndex + 1] ?? '') : ''))
    .replace(/\s+(?:السعودية|جدة|الرياض|مكة).*$/i, '')
    .trim();
  const firstUseful = lines.find(line => line.length > 2 && !/^صفحة\s*\d+$/i.test(line) && !/(فاتورة|invoice|tax invoice|رقم الفاتورة|المنتج|الكمية|السعر|المجموع)/i.test(line)) ?? '';
  const invoiceLine = lines.find(line => /(رقم الفاتورة|رقم الفاتوره|invoice\s*(no|number|#)|inv\s*#)/i.test(line))
    ?? lines.find(line => /فاتورة\s+ضريبية\s+\d+/i.test(line))
    ?? '';
  const totalLine = lines.find(line => /(الإجمالي شامل|الإجمالي النهائي|إجمالي الفاتورة|المبلغ المستحق|المجموع الكلي|grand\s*total|amount\s*due|total\s*amount|total\s*incl)/i.test(line))
    ?? [...lines].reverse().find(line => /(^|\s)(الإجمالي|المجموع|total)(\s|:|$)/i.test(line) && !/(قبل الضريبة|before tax|subtotal)/i.test(line))
    ?? '';
  const taxLine = lines.find(line => /(ضريبة القيمة المضافة|ضريبة|\bvat\b|\btax\b)/i.test(line)) ?? '';
  const makingLine = lines.find(line => /(المصنعية|أجور الصياغة|أجرة الصياغة|making\s*(charge|cost)|labour)/i.test(line)) ?? '';
  const weightLine = lines.find(line => /(الوزن الصافي|الوزن|وزن القطعة|net\s*weight|\bweight\b|\bwt\b)/i.test(line)) ?? '';
  const weightMatch = digits(weightLine).match(/(?:الوزن الصافي|الوزن|وزن القطعة|net\s*weight|weight|wt)\s*[:：#-]?\s*(\d+(?:\.\d+)?)/i);
  const gradeMatch = text.match(/(?:عيار|كارات?)\s*(24|22|21|18|14)\b|\b(24|22|21|18|14)\s*k\b|\b(999|925|900|800)\b/i);
  const grade = gradeMatch ? (gradeMatch[1] || gradeMatch[2] || gradeMatch[3] || '') : '';
  const invoiceNoMatch = digits(invoiceLine).match(/(?:رقم الفاتورة|رقم الفاتوره|invoice\s*(?:no|number|#)|inv\s*#|فاتورة\s+ضريبية)\s*[:：#-]?\s*([-a-z0-9/]+)/i);
  const tax = amountAfter(taxLine);
  const making = amountAfter(makingLine);
  const total = amountAfter(totalLine);
  const metal = /(فضة|فضي|silver|925|999)/i.test(text) && !/(ذهب|gold)/i.test(text) ? 'silver' : 'gold';
  return {
    merchant: (merchant || firstUseful).slice(0, 100),
    invoiceNumber: invoiceNoMatch?.[1] ?? '',
    invoiceDate: parseDate(text),
    metal,
    grade,
    weight: weightMatch?.[1] ?? '',
    total,
    makingCost: making,
    taxAmount: tax,
  };
}
