export type InvoiceItemFields = {
  name: string;
  metal: "gold" | "silver";
  grade: string;
  weight: string;
  total: string;
  makingCost: string;
  taxAmount: string;
  kind: "jewelry" | "bar" | "lira" | "scrap";
};

export type InvoiceFields = {
  items: InvoiceItemFields[];
  merchant: string;
  invoiceNumber: string;
  invoiceDate: string;
  metal: "gold" | "silver";
  grade: string;
  weight: string;
  total: string;
  makingCost: string;
  taxAmount: string;
};

const digits = (value: string) =>
  value
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٬,]/g, "")
    .replace(/٫/g, ".")
    .replace(/[ \t]+/g, " ")
    .trim();

const arabicTerms = [
  "المنتج",
  "الكمية",
  "السعر",
  "المجموع",
  "تعليقة",
  "سبيكة",
  "إماراتية",
  "الاتحاد",
  "جرام",
  "ضريبية",
  "قبل",
  "التخفيض",
  "رقم",
  "الطلب",
  "رمز",
  "الفاتورة",
  "التاريخ",
  "تاريخ",
  "السعودية",
  "الذهب",
  "للذهب",
  "الفضة",
  "فضة",
  "ذهب",
  "المجوهرات",
  "مصدرة",
  "من",
  "الرقم",
  "الضريبي",
  "الوزن",
  "الصافي",
  "عيار",
  "كارات",
  "المصنعية",
  "الإجمالي",
  "النهائي",
  "شامل",
  "الضريبة",
  "المبلغ",
  "المستحق",
  "فاتورة",
  "الجملة",
  "خيارك",
  "للتوفير",
  "الذكي",
  "جدة",
  "الورود",
  "شارع",
  "ملك",
  "عبدالله",
  "ضريبة",
  "القيمة",
  "المضافة",
  "أجور",
  "الصياغة",
  "وزن",
  "قطعة",
  "تفاصيل",
  "الدفع",
  "طريقة",
  "مصرف",
  "الراجحي",
  "الشحن",
  "بواسطة",
  "عدد",
  "الأيام",
  "متوقعة",
  "تكلفة",
  "السلة",
  "رائعاً",
  "لشرائك",
  "المتجر",
  "كتابة",
  "الصحيح",
  "لصاحب",
  "إحضار",
  "الهوية",
  "عند",
  "حيث",
  "سيتم",
  "المطابقة",
  "ولن",
  "تسليم",
  "مباشرة",
  "استلام",
  "الطلب",
  "بيانات",
  "تحويل",
  "بنكي",
  "إلغاء",
  "الاسم",
  "الثلاثي",
  "أحمد",
  "محمد",
  "حسني",
  "الرمال",
  "الرياض",
  "العنوان",
  "البريدي",
  "المبنى",
  "الإضافي",
  "الإقرار",
  "مجموع",
  "السعر",
  "شامل",
  "التحويل",
  "البنك",
  "كوبون",
  "عادي",
  "خصم",
  "إجمالي",
];
const arabicReverse = new Map(
  arabicTerms.map((term) => [Array.from(term).reverse().join(""), term]),
);
const arabicAliases: Record<string, string> = {
  التوفري: "التوفير",
  للتوفري: "للتوفير",
  الذيك: "الذكي",
  الرضييب: "الضريبي",
  ةيبيضر: "ضريبية",
  الرضيبي: "الضريبي",
  ةردصم: "مصدرة",
  نم: "من",
  مرصف: "مصرف",
  ةيواست: "تسوية",
  ليصافت: "تفاصيل",
  عفدلا: "الدفع",
  ةقيرط: "طريقة",
  ":غلبملا": ":المبلغ",
  يحجارلا: "الراجحي",
  نحشلا: "الشحن",
  ةطساوب: "بواسطة",
  ددع: "عدد",
  ةعقوتم: "متوقعة",
  مايأ: "أيام",
  ةفلكت: "تكلفة",
  ةلسلا: "السلة",
  رجتملا: "المتجر",
  ةباتك: "كتابة",
  حيحصلا: "الصحيح",
  بحاصل: "لصاحب",
  ةيوهلا: "الهوية",
  دنع: "عند",
  ثيح: "حيث",
  متيس: "سيتم",
  ةقباطملا: "المطابقة",
  نلو: "ولن",
  ميلست: "تسليم",
  ةرشابم: "مباشرة",
  ملاتسا: "استلام",
  تانايب: "بيانات",
  ليوحتلا: "التحويل",
  يكنبلا: "البنكي",
  ءاغلا: "إلغاء",
  مسالا: "الاسم",
  يثلاثلا: "الثلاثي",
  دمحأ: "أحمد",
  دمحم: "محمد",
  يحارلا: "الراجحي",
  ناونعلا: "العنوان",
  يديربلا: "البريدي",
  ىنبملا: "المبنى",
  يفاضلإا: "الإضافي",
  رارقلإا: "الإقرار",
  عومجم: "مجموع",
  مصخ: "خصم",
  ليامجإ: "إجمالي",
  إجمايل: "إجمالي",
  اجمايل: "إجمالي",
};

export function repairArabicOcrText(rawText: string): string {
  rawText = rawText
    .replace(/[\uE000-\uF8FF]/g, "ر.س ")
    .replace(/ی/g, "ي")
    .replace(/ک/g, "ك");
  return rawText
    .split(/(\r?\n)/)
    .map((part) => {
      if (/^\r?\n$/.test(part)) return part;
      const tokens = part.split(/(\s+)/);
      const words = tokens
        .map((token, index) => ({ token, index }))
        .filter(
          (x) => !/^\s+$/.test(x.token) && /[\u0600-\u06FF]/.test(x.token),
        );
      const replacements = new Map<number, { count: number; value: string }>();
      for (let i = 0; i < words.length; i++) {
        for (let count = Math.min(4, words.length - i); count >= 1; count--) {
          const group = words.slice(i, i + count);
          if (group.some((x) => !/^[\u0600-\u06FF]+$/.test(x.token))) continue;
          const repaired = arabicReverse.get(
            group.map((x) => x.token).join(""),
          );
          if (repaired) {
            replacements.set(group[0].index, { count, value: repaired });
            for (let n = 1; n < count; n++)
              replacements.set(group[n].index, { count: 0, value: "" });
            i += count - 1;
            break;
          }
        }
      }
      return tokens
        .map((token, index) => {
          const replacement = replacements.get(index);
          return replacement
            ? replacement.value
            : (arabicAliases[token] ?? token);
        })
        .join("")
        .replace(/الطلب\s+تاريخ/g, "تاريخ الطلب")
        .replace(/[ \t]{2,}/g, " ")
        .trim();
    })
    .join("");
}

const validIsoDate = (year: number, month: number, day: number) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return "";
  return [
    year,
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
};

function parseDate(text: string): string {
  const source = digits(text);
  const iso = source.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) return validIsoDate(+iso[1], +iso[2], +iso[3]);
  const local = source.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (local) return validIsoDate(+local[3], +local[2], +local[1]);
  const months: Record<string, number> = {
    january: 1,
    february: 2,
    march: 3,
    april: 4,
    may: 5,
    june: 6,
    july: 7,
    august: 8,
    september: 9,
    october: 10,
    november: 11,
    december: 12,
  };
  const named =
    source.match(
      /\b(20\d{2})\s+(?:(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+)?(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    ) ??
    source.match(
      /\b(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(20\d{2})\b/i,
    ) ??
    source.match(
      /\b(20\d{2})\s+\w+\s+(\d{1,2})\s+(january|february|march|april|may|june|july|august|september|october|november|december)\b/i,
    );
  if (!named) return "";
  if (/^20\d{2}$/.test(named[1]))
    return validIsoDate(+named[1], months[named[3].toLowerCase()], +named[2]);
  return validIsoDate(+named[3], months[named[2].toLowerCase()], +named[1]);
}

const numberPattern = /(?:\d+\s*\/\s*\d+|\d+(?:\.\d{1,4})?)/;
function valueAfterLabel(
  lines: string[],
  label: RegExp,
  options: { allowNextLine?: boolean; exclude?: RegExp } = {},
): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!label.test(line) || (options.exclude?.test(line) ?? false)) continue;
    const rest = line.replace(label, " ").replace(/^\s*[:：#-]?\s*/, " ");
    const match = rest.match(numberPattern);
    if (match) return match[0].replace(/\s/g, "");
    // RTL OCR may place a labeled amount before its Arabic label.
    const labelIndex = line.search(label);
    const prefix = labelIndex >= 0 ? line.slice(0, labelIndex) : "";
    const prefixMatches = [
      ...prefix.matchAll(/(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}/g),
    ];
    if (prefixMatches.length)
      return prefixMatches[prefixMatches.length - 1][0].replace(/,/g, "");
    if (options.allowNextLine) {
      for (let n = i + 1; n < Math.min(lines.length, i + 3); n++) {
        if (/^(?:رقم|التاريخ|تاريخ الطلب|مصدرة|صادرة)/i.test(lines[n])) break;
        const next = lines[n].match(numberPattern);
        if (next) return next[0].replace(/\s/g, "");
      }
    }
  }
  return "";
}

function parseInvoiceItems(text: string): InvoiceItemFields[] {
  const lines = text
    .split(/[\r\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const found: {
    index: number;
    name: string;
    metal: "gold" | "silver";
    grade: string;
    weight: string;
    kind: "jewelry" | "bar" | "lira" | "scrap";
  }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      /(?:الإجمالي|المجموع|الخصم|الشحن|subtotal|grand\s*total|total\s*weight|\bkg\b)/i.test(
        line,
      )
    )
      continue;
    const hasProductDescriptor =
      /(?:تعليقة|سبيكة|خاتم|دبلة|قلادة|سوار|أسوارة|إسوارة|حلق|أقراط|سلسال|سلسلة|ليرة|جنيه|أونصة|اونصة|طقم|خلخال|مسبحة|بروش|ميدالية|عملة|قطعة|bar|ingot|coin|pendant|bracelet|bangle|necklace|chain|earrings?|ring|set)/i.test(
        line,
      ) ||
      /(?:ذهب|فضة|gold|silver).*(?:عيار|كارات?|karat).*(?:جرام|غرام|جم|غم|g)/i.test(
        line,
      ) ||
      /(?:ذهب|فضة|gold|silver)[^\n]*\d+(?:[.,]\d+)?\s*(?:جرام|غرام|جم|غم|g\b)/i.test(
        line,
      ) ||
      /\d+(?:[.,]\d+)?\s*(?:جرام|غرام|جم|غم|g\b)[^\n]*(?:ذهب|فضة|gold|silver)/i.test(
        line,
      );
    if (!hasProductDescriptor) continue;
    const nextDescriptorIndex = lines.findIndex(
      (candidate, index) =>
        index > i &&
        /(?:تعليقة|سبيكة|خاتم|دبلة|قلادة|سوار|أسوارة|إسوارة|حلق|أقراط|سلسال|سلسلة|ليرة|جنيه|أونصة|اونصة|طقم|خلخال|مسبحة|بروش|ميدالية|عملة|قطعة|bar|ingot|coin|pendant|bracelet|bangle|necklace|chain|earrings?|ring|set)/i.test(
          candidate,
        ),
    );
    const windowEnd = Math.min(
      lines.length,
      i + 4,
      nextDescriptorIndex >= 0 ? nextDescriptorIndex : lines.length,
    );
    const window = lines.slice(i, windowEnd).join(" ");
    const lineMetal = window.match(/(ذهب|فضة|gold|silver)/i);
    const detectedGrade =
      window.match(
        /(?:عيار|كارات?)\s*[:：-]?\s*(24|22|21|18|14|999|995|916|875|750|585|925|900|800)\b/i,
      )?.[1] ??
      window.match(/\b(24|22|21|18|14)\s*k\b/i)?.[1] ??
      window
        .match(/\b(999\.9|999|995|916|875|750|585|925|900|800)\b/)?.[1]
        ?.replace(".9", "") ??
      "";
    // If a silver bar's invoice omits purity, use an editable provisional 999 and flag it in review.
    const grade =
      detectedGrade ||
      (/(?:سبيكة|bar)/i.test(window) && /(?:فضة|silver)/i.test(window)
        ? "999"
        : "");
    const weight = (
      window.match(
        /(?:\[|\(|وزن)?\s*(\d+(?:[.,]\d+)?)\s*(?:جرام(?:اً)?|غرام(?:اً)?|جم|غم|grams?|g\b)/i,
      )?.[1] ??
      window.match(
        /(?:الوزن(?:\s+الصافي)?|وزن|weight|wt)\s*[:：-]?\s*(\d+(?:[.,]\d+)?)/i,
      )?.[1] ??
      ""
    ).replace(",", ".");
    if (!weight || (!lineMetal && !grade)) continue;
    const weightIndex = window.search(
      /\d+(?:[.,]\d+)?\s*(?:جرام|غرام|جم|غم|g\b)/i,
    );
    const metalMatches = [...window.matchAll(/(ذهب|فضة|gold|silver)/gi)];
    const nearestMetal =
      weightIndex >= 0 && metalMatches.length
        ? metalMatches.reduce((best, m) =>
            Math.abs((m.index ?? 0) - weightIndex) <
            Math.abs((best.index ?? 0) - weightIndex)
              ? m
              : best,
          )
        : lineMetal;
    const metal: "gold" | "silver" =
      nearestMetal && /(فضة|silver)/i.test(nearestMetal[1]) ? "silver" : "gold";
    // Invoices often repeat an item as title + subtitle lines; same
    // metal+weight close together is one piece, not two.
    if (
      found.some(
        (item) =>
          item.metal === metal &&
          item.weight === weight &&
          (!item.grade || !grade || item.grade === grade) &&
          i - item.index <= 8,
      )
    )
      continue;
    const name =
      line.replace(/^[\d\s.,:؛-]+/, "").slice(0, 90) ||
      (metal === "gold" ? "ذهب" : "فضة");
    const kind: "jewelry" | "bar" | "lira" | "scrap" = /سبيكة|bar/i.test(window)
      ? "bar"
      : /ليرة/i.test(window)
        ? "lira"
        : /كسر/i.test(window)
          ? "scrap"
          : "jewelry";
    found.push({ index: i, name, metal, grade, weight, kind });
  }
  // Product prices may appear before descriptions in PDF reading order.
  // Prefer explicit discounted values, including RTL lines where the amount precedes its label.
  const explicitDiscounts = lines
    .flatMap((line) => {
      const isBefore =
        /السعر\s*قبل\s*(?:التخفيض|الخصم)|before\s*discount/i.test(line);
      const isAfter =
        /السعر\s*(?:بعد|بعد\s+الخصم)|بعد\s*(?:التخفيض|الخصم)|after\s*discount|net\s*price/i.test(
          line,
        );
      if (!isBefore && !isAfter) return [];
      const values = [
        ...line.matchAll(/(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}/g),
      ].map((m) => Number(m[0].replace(/,/g, "")));
      if (isBefore && values.length >= 2) return [values[0]];
      if (isAfter && values.length) return [values[values.length - 1]];
      return [];
    })
    .filter((value) => Number.isFinite(value) && value > 0);
  const result: InvoiceItemFields[] = [];
  for (let itemIndex = 0; itemIndex < found.length; itemIndex++) {
    const item = found[itemIndex];
    const nextItem = found[itemIndex + 1];
    const nearby = lines
      .slice(
        item.index,
        Math.min(nextItem?.index ?? lines.length, item.index + 7),
      )
      .join(" ");
    const amounts = [
      ...nearby.matchAll(/(?:ر\.س\s*)?(\d{1,3}(?:,\d{3})+|\d+)\.(\d{2})/g),
    ]
      .map((match) => Number(match[0].replace(/[^0-9.]/g, "")))
      .filter((value) => Number.isFinite(value) && value > 100);
    const unique = [...new Set(amounts)];
    const fallback =
      unique.length >= 2
        ? Math.min(...unique)
        : unique.length === 1
          ? unique[0]
          : 0;
    const total =
      explicitDiscounts[itemIndex] !== undefined
        ? explicitDiscounts[itemIndex].toFixed(2)
        : fallback
          ? fallback.toFixed(2)
          : "";
    const nearbyLines = lines.slice(
      item.index,
      Math.min(nextItem?.index ?? lines.length, item.index + 7),
    );
    result.push({
      name: item.name,
      metal: item.metal,
      grade: item.grade,
      weight: item.weight,
      total,
      makingCost: valueAfterLabel(
        nearbyLines,
        /(?:المصنعية|أجور\s+الصياغة|أجرة\s+الصياغة|making\s*(?:charge|cost)|labour)/i,
      ),
      taxAmount: valueAfterLabel(
        nearbyLines,
        /(?:ضريبة\s+القيمة\s+المضافة|قيمة\s+الضريبة|مبلغ\s+الضريبة|vat|tax\s*amount)/i,
        { exclude: /فاتورة\s+ضريبية|رقم|الرقم\s+الضريبي/i },
      ),
      kind: item.kind,
    });
  }
  return result;
}

export function parseInvoiceText(rawText: string): InvoiceFields {
  const repaired = repairArabicOcrText(rawText);
  const text = digits(repaired);
  const lines = text
    .split(/[\r\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);

  const merchantIndex = lines.findIndex((line) =>
    /(?:مصدرة\s*من|صادرة\s*من)/i.test(line),
  );
  const merchantLine = merchantIndex >= 0 ? lines[merchantIndex] : "";
  const merchantInline = merchantLine
    .replace(/.*?(?:مصدرة\s*من|صادرة\s*من)\s*[:：]?\s*/i, "")
    .trim();
  const merchant = (
    merchantInline ||
    (merchantIndex >= 0 ? (lines[merchantIndex + 1] ?? "") : "")
  )
    .replace(/\s+(?:السعودية|جدة|الرياض|مكة).*$/i, "")
    .trim();
  const firstUseful =
    lines.find(
      (line) =>
        line.length > 2 &&
        !/^صفحة\s*\d+$/i.test(line) &&
        !/(فاتورة|invoice|tax invoice|رقم الفاتورة|المنتج|الكمية|السعر|المجموع)/i.test(
          line,
        ),
    ) ?? "";

  const invoiceLabel =
    /(?:رقم الفاتورة|رقم الفاتوره|invoice\s*(?:no|number|#)|inv\s*#)/i;
  let invoiceNumber = "";
  for (let i = 0; i < lines.length && !invoiceNumber; i++) {
    if (invoiceLabel.test(lines[i])) {
      const tail = lines[i]
        .replace(invoiceLabel, " ")
        .replace(/^\s*[:：#-]?\s*/, " ");
      invoiceNumber = tail.match(/[a-z0-9][a-z0-9/-]*/i)?.[0] ?? "";
      if (!invoiceNumber && lines[i + 1])
        invoiceNumber = lines[i + 1].match(/[a-z0-9][a-z0-9/-]*/i)?.[0] ?? "";
    }
  }
  if (!invoiceNumber)
    invoiceNumber =
      lines
        .map(
          (line) =>
            line.match(/فاتورة\s+ضريبية\s*[:：#-]?\s*(\d{3,})/i)?.[1] ?? "",
        )
        .find(Boolean) ?? "";

  const total = valueAfterLabel(
    lines,
    /(?:الإجمالي\s*(?:النهائي|شامل(?:\s+الضريبة)?)?|إجمالي\s+(?:الفاتورة|الطلب|الطلبية)|المبلغ(?:\s+المستحق)?|المجموع\s+الكلي|grand\s*total|amount\s*due|total\s*amount|total\s*incl(?:usive)?)/i,
    { allowNextLine: true },
  );
  const tax = valueAfterLabel(
    lines,
    /(?:ضريبة\s+القيمة\s+المضافة|قيمة\s+الضريبة|مبلغ\s+الضريبة|vat\s*(?:amount)?|tax\s*amount)/i,
    { allowNextLine: true, exclude: /فاتورة\s+ضريبية|رقم|الرقم\s+الضريبي/i },
  );
  const making = valueAfterLabel(
    lines,
    /(?:المصنعية|أجور\s+الصياغة|أجرة\s+الصياغة|making\s*(?:charge|cost)|labour)/i,
    { allowNextLine: true },
  );
  const weight = valueAfterLabel(
    lines,
    /(?:الوزن\s+الصافي|وزن\s+القطعة|الوزن|وزن|net\s*weight|weight|\bwt\b)/i,
    { allowNextLine: true, exclude: /وزن\s*(?:الإجمالي|الشحن)/i },
  );

  const gradeLabel =
    text.match(
      /(?:عيار|كارات?)\s*[:：-]?\s*(24|22|21|18|14|999|995|916|875|750|585|925|900|800)\b/i,
    ) ?? text.match(/\b(24|22|21|18|14)\s*k\b/i);
  let grade = gradeLabel?.[1] ?? "";
  const isSilver = /(فضة|فضي|silver)/i.test(text);
  if (!grade && isSilver && /\b925\b/.test(text)) grade = "925";
  if (!grade && !isSilver && /\b999\b/.test(text) && /(ذهب|gold)/i.test(text))
    grade = "999";
  const metal: "gold" | "silver" =
    isSilver && !/(ذهب|gold)/i.test(text) ? "silver" : "gold";

  const items = parseInvoiceItems(text);

  return {
    items,
    merchant: (merchant || firstUseful).slice(0, 100),
    invoiceNumber,
    invoiceDate: parseDate(text),
    metal,
    grade,
    weight,
    total,
    makingCost: making,
    taxAmount: tax,
  };
}
