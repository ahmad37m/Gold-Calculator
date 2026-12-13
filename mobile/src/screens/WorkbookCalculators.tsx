import { Field } from "../components/ui";
import { C, themedStyles } from "../theme";
import React, { useMemo, useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { PIECE_TYPES, type PieceType } from "../domain/gold";
import { analyzePurchase, analyzeUsedGoldSale } from "../domain/workbook";
import type { LiveMetalPrices } from "../services/prices";

type Mode = "buy" | "sell" | "karats";
const money = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
function ReadValue({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <View style={s.readRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.readLabel}>{label}</Text>
        {!!hint && <Text style={s.hint}>{hint}</Text>}
      </View>
      <Text style={s.readValue}>{value}</Text>
    </View>
  );
}
function Pill({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[s.pill, active && s.pillActive]}>
      <Text
        style={{
          color: active ? C.gold : C.muted,
          fontWeight: "700",
          fontSize: 12,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function Panel({ children }: { children: React.ReactNode }) {
  return <View style={s.panel}>{children}</View>;
}
function Badge({
  tone,
  children,
}: {
  tone: "green" | "yellow" | "red";
  children: string;
}) {
  const color =
    tone === "green" ? C.green : tone === "yellow" ? C.yellow : C.red;
  return (
    <View style={[s.badge, { borderColor: color }]}>
      <Text style={{ color, fontWeight: "800", textAlign: "right" }}>
        {children}
      </Text>
    </View>
  );
}
export default function WorkbookCalculators({
  prices,
}: {
  prices: LiveMetalPrices;
}) {
  const [mode, setMode] = useState<Mode>("buy");
  const [manual, setManual] = useState(false);
  const [manualPrice, setManualPrice] = useState("");
  const [karat, setKarat] = useState("21");
  const [weight, setWeight] = useState("3.5");
  const [quote, setQuote] = useState("1675.9");
  const [vat, setVat] = useState("15");
  const [piece, setPiece] = useState<PieceType>("ring");
  const [gross, setGross] = useState("21.3");
  const [stones, setStones] = useState("0");
  const [deduction, setDeduction] = useState("3");
  const [offer, setOffer] = useState("9800");
  const gold24 = prices.gold24 ?? 0;
  const effectiveGold24 = manual
    ? manualPrice.trim() !== "" &&
      Number.isFinite(Number(manualPrice)) &&
      Number(manualPrice) > 0
      ? Number(manualPrice)
      : 0
    : gold24;
  const validNumber = (v: string) =>
    v.trim() !== "" && Number.isFinite(Number(v));
  const manualValid =
    !manual || (validNumber(manualPrice) && num(manualPrice) > 0);
  const buyValid =
    manualValid &&
    validNumber(weight) &&
    num(weight) > 0 &&
    validNumber(quote) &&
    num(quote) > 0 &&
    validNumber(vat) &&
    num(vat) >= 0 &&
    num(vat) <= 100;
  const saleValid =
    manualValid &&
    validNumber(gross) &&
    num(gross) > 0 &&
    validNumber(stones) &&
    num(stones) >= 0 &&
    num(stones) <= num(gross) &&
    validNumber(deduction) &&
    num(deduction) >= 0 &&
    (!offer.trim() || (validNumber(offer) && num(offer) >= 0));
  const buyError = !manualValid
    ? "أدخل سعراً يدوياً صحيحاً أكبر من صفر، أو عُد إلى السعر التلقائي."
    : !validNumber(weight) || num(weight) <= 0
      ? "وزن القطعة يجب أن يكون أكبر من صفر."
      : !validNumber(quote) || num(quote) <= 0
        ? "أدخل إجمالي السعر المعروض أكبر من صفر."
        : !validNumber(vat) || num(vat) < 0 || num(vat) > 100
          ? "نسبة الضريبة يجب أن تكون بين 0 و100%."
          : "";
  const saleError = !manualValid
    ? "أدخل سعراً يدوياً صحيحاً أكبر من صفر، أو عُد إلى السعر التلقائي."
    : !validNumber(gross) || num(gross) <= 0
      ? "الوزن الإجمالي يجب أن يكون أكبر من صفر."
      : !validNumber(stones) || num(stones) < 0
        ? "وزن الفصوص لا يمكن أن يكون سالباً."
        : num(stones) > num(gross)
          ? "وزن الفصوص والحجارة لا يمكن أن يتجاوز الوزن الإجمالي."
          : !validNumber(deduction) || num(deduction) < 0
            ? "خصم التاجر لا يمكن أن يكون سالباً."
            : offer.trim() && (!validNumber(offer) || num(offer) < 0)
              ? "قيمة عرض المحل يجب أن تكون صفراً أو أكثر."
              : "";
  const updated = prices.updatedAt
    ? new Date(prices.updatedAt).toLocaleString("ar-SA")
    : "غير متاح";
  const purchase = useMemo(
    () =>
      analyzePurchase({
        gold24Price: effectiveGold24,
        karat: num(karat),
        weight: num(weight),
        totalWithVat: num(quote),
        vatRate: num(vat) / 100,
        pieceType: piece,
      }),
    [effectiveGold24, karat, weight, quote, vat, piece],
  );
  const sale = useMemo(
    () =>
      analyzeUsedGoldSale({
        gold24Price: effectiveGold24,
        karat: num(karat),
        grossWeight: num(gross),
        stonesWeight: num(stones),
        traderDeductionPerGram: num(deduction),
        offeredTotal: num(offer),
      }),
    [effectiveGold24, karat, gross, stones, deduction, offer],
  );
  const sourceText = manual
    ? "سعر يدوي أدخلته أنت"
    : "سعر عيار 24 من مصدر الأسعار المباشر داخل التطبيق";
  const gradeOptions = ["18", "21", "22", "24"];
  const statusText =
    purchase.assessment === "green"
      ? "مصنعية منخفضة وممتازة"
      : purchase.assessment === "yellow"
        ? "مصنعية متوسطة ومقبولة"
        : "مصنعية مرتفعة وتتجاوز الحد الأعلى";
  const saleStatus =
    sale.assessment === "green"
      ? "عرض ممتاز وعادل جداً"
      : sale.assessment === "yellow"
        ? "عرض مقبول مع خصم إضافي بسيط"
        : "عرض ضعيف أو بخس";
  const rateColor =
    purchase.assessment === "green"
      ? C.green
      : purchase.assessment === "yellow"
        ? C.yellow
        : C.red;
  const saleTone = sale.assessment;
  const sourceHeader = (
    <Panel>
      <View style={s.sourceHead}>
        <Ionicons name="pulse-outline" size={18} color={C.gold} />
        <Text style={s.panelTitle}>سعر الذهب المرجعي</Text>
      </View>
      <ReadValue
        label="سعر جرام عيار 24"
        value={
          effectiveGold24 > 0 ? money(effectiveGold24) + " ر.س" : "غير متاح"
        }
        hint={sourceText + " · آخر تحديث: " + updated}
      />
      <Pressable style={s.textButton} onPress={() => setManual((v) => !v)}>
        <Text style={s.link}>
          {manual ? "العودة إلى السعر التلقائي" : "إدخال سعر عيار 24 يدوياً"}
        </Text>
      </Pressable>
      {manual && (
        <Field
          keyboardType="decimal-pad"
          label="السعر اليدوي لجرام 24 (ريال)"
          value={manualPrice}
          onChange={setManualPrice}
          hint="يُستخدم هذا السعر بدلاً من السعر المباشر لهذه الحاسبة فقط."
        />
      )}
      {manual && !manualValid && (
        <Text style={[s.hint, { color: C.red }]}>
          أدخل سعراً يدوياً صحيحاً أكبر من صفر؛ لن يتم استخدام السعر المباشر
          تلقائياً.
        </Text>
      )}
      {prices.loading && !manual && (
        <Text style={s.hint}>جارٍ تحميل السعر المباشر…</Text>
      )}
      {!!prices.error && !manual && (
        <Text style={[s.hint, { color: C.red }]}>
          {prices.error} · يمكنك إدخال السعر يدوياً.
        </Text>
      )}
    </Panel>
  );
  const commonGrade = (
    <Panel>
      <Text style={s.panelTitle}>عيار الذهب</Text>
      <View style={s.pills}>
        {gradeOptions.map((g) => (
          <Pill
            key={g}
            label={g}
            active={karat === g}
            onPress={() => setKarat(g)}
          />
        ))}
      </View>
      <ReadValue
        label="نسبة الذهب حسب العيار"
        value={((num(karat) / 24) * 100).toFixed(2) + "%"}
        hint="النسبة محسوبة من العيار المختار ÷ 24."
      />
    </Panel>
  );
  return (
    <View style={s.content}>
      <Text style={s.eyebrow}>حاسبة الذهب · بديل ملف Excel</Text>
      <Text style={s.title}>حاسبات الشراء والبيع</Text>
      <Text style={s.subtitle}>
        نفس مدخلات ومعادلات ملفك، مع عرض مصدر الأسعار والنتائج تلقائياً.
      </Text>
      <View style={s.tabs}>
        <Pill
          label="شراء الذهب"
          active={mode === "buy"}
          onPress={() => setMode("buy")}
        />
        <Pill
          label="بيع المستعمل"
          active={mode === "sell"}
          onPress={() => setMode("sell")}
        />
        <Pill
          label="دليل العيارات"
          active={mode === "karats"}
          onPress={() => setMode("karats")}
        />
      </View>
      {mode === "karats" ? (
        <>
          <Panel>
            <Text style={s.panelTitle}>دليل عيارات الذهب ونسبة النقاء</Text>
            {[
              {
                g: "24",
                purity: "99.9% (24/24)",
                use: "السبائك والجنيهات الاستثمارية",
              },
              {
                g: "22",
                purity: "91.6% (22/24)",
                use: "المجوهرات التقليدية الهندية والآسيوية",
              },
              {
                g: "21",
                purity: "87.5% (21/24)",
                use: "الأكثر شيوعاً ومبيعاً في السعودية والخليج",
              },
              {
                g: "18",
                purity: "75.0% (18/24)",
                use: "المجوهرات الحديثة والمرصعة بالزركون/الألماس",
              },
            ].map((x) => (
              <View key={x.g} style={s.karatRow}>
                <View style={s.karatCircle}>
                  <Text style={s.gold}>{x.g}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.white}>
                    عيار {x.g} · {x.purity}
                  </Text>
                  <Text style={s.hint}>{x.use}</Text>
                </View>
              </View>
            ))}
          </Panel>
          <Text style={s.footnote}>
            محتوى دليل العيارات من ورقة «جدول عيارات الذهب» في ملف Excel المرفق.
          </Text>
        </>
      ) : (
        <>
          {sourceHeader}
          {commonGrade}
          {mode === "buy" ? (
            <>
              <Panel>
                <Text style={s.panelTitle}>مدخلات الشراء من المحل</Text>
                <Field
                  keyboardType="decimal-pad"
                  label="وزن القطعة الكلي (جرام)"
                  value={weight}
                  onChange={setWeight}
                />
                <Field
                  keyboardType="decimal-pad"
                  label="السعر الإجمالي المعروض شامل الضريبة (ريال)"
                  value={quote}
                  onChange={setQuote}
                />
                <Field
                  keyboardType="decimal-pad"
                  label="ضريبة القيمة المضافة (%)"
                  value={vat}
                  onChange={setVat}
                  hint="القيمة الافتراضية في ملفك 15%، ويمكن تعديلها."
                />
                <Text style={s.label}>نوع القطعة لتقييم المصنعية</Text>
                <View style={s.pills}>
                  {PIECE_TYPES.map((p) => (
                    <Pill
                      key={p.id}
                      label={p.label}
                      active={piece === p.id}
                      onPress={() => setPiece(p.id)}
                    />
                  ))}
                </View>
                <Text style={s.hint}>
                  حدود المصنعية تُقرأ تلقائياً من جدول النوع داخل التطبيق، ولا
                  تحتاج إلى إدخالها.
                </Text>
              </Panel>
              {effectiveGold24 > 0 && buyValid ? (
                <Panel>
                  <Text style={s.panelTitle}>تحليل السعر والمصنعية</Text>
                  <ReadValue
                    label="سعر جرام العيار المختار"
                    value={money(purchase.karatPrice) + " ر.س"}
                    hint="سعر عيار 24 × العيار ÷ 24."
                  />
                  <ReadValue
                    label="قيمة الذهب الصافي"
                    value={money(purchase.pureGoldValue) + " ر.س"}
                  />
                  <ReadValue
                    label="إجمالي القطعة قبل الضريبة"
                    value={money(purchase.totalBeforeVat) + " ر.س"}
                  />
                  <ReadValue
                    label="مبلغ الضريبة"
                    value={money(purchase.vatAmount) + " ر.س"}
                  />
                  <ReadValue
                    label="صافي المصنعية لكل جرام قبل الضريبة"
                    value={money(purchase.makingPerGram) + " ر.س"}
                  />
                  <ReadValue
                    label="المصنعية لكل جرام شاملة الضريبة"
                    value={money(purchase.makingWithVatPerGram) + " ر.س"}
                  />
                  <View style={s.divider} />
                  <Text style={s.label}>تقييم المصنعية حسب نوع القطعة</Text>
                  <Badge tone={purchase.assessment}>{statusText}</Badge>
                  <ReadValue
                    label="النطاق المرجعي"
                    value={
                      purchase.range.min +
                      " – " +
                      purchase.range.max +
                      " ر.س/جرام"
                    }
                    hint={
                      "المتوسط المرجعي: " + purchase.range.avg + " ر.س/جرام."
                    }
                  />
                  <Text style={[s.hint, { color: rateColor }]}>
                    الأخضر: عند الحد الأدنى أو أقل · الأصفر: أعلى من الحد الأدنى
                    حتى الحد الأعلى · الأحمر: أعلى من الحد الأعلى.
                  </Text>
                </Panel>
              ) : (
                <Panel>
                  <Text style={s.hint}>
                    {effectiveGold24 <= 0
                      ? "لا يمكن الحساب قبل توفر سعر عيار 24. حدّث الأسعار أو أدخل السعر يدوياً."
                      : buyError || "تحقق من بيانات الشراء قبل عرض النتائج."}
                  </Text>
                </Panel>
              )}
              {effectiveGold24 > 0 && buyValid ? (
                <Panel>
                  <Text style={s.panelTitle}>توزيع المبلغ المدفوع</Text>
                  <ReadValue
                    label="قيمة الذهب الخام"
                    value={money(purchase.breakdown.gold.amount) + " ر.س"}
                    hint={
                      (purchase.breakdown.gold.ratio * 100).toFixed(2) +
                      "% من الإجمالي"
                    }
                  />
                  <ReadValue
                    label="صافي المصنعية"
                    value={money(purchase.breakdown.making.amount) + " ر.س"}
                    hint={
                      (purchase.breakdown.making.ratio * 100).toFixed(2) +
                      "% من الإجمالي"
                    }
                  />
                  <ReadValue
                    label="ضريبة القيمة المضافة"
                    value={money(purchase.breakdown.vat.amount) + " ر.س"}
                    hint={
                      (purchase.breakdown.vat.ratio * 100).toFixed(2) +
                      "% من الإجمالي"
                    }
                  />
                  <View style={s.divider} />
                  <ReadValue
                    label="إجمالي السعر النهائي"
                    value={money(num(quote)) + " ر.س"}
                  />
                  <ReadValue
                    label="المصنعية والضريبة من الإجمالي"
                    value={(purchase.makingAndVatRatio * 100).toFixed(2) + "%"}
                  />
                </Panel>
              ) : null}
            </>
          ) : (
            <>
              <Panel>
                <Text style={s.panelTitle}>مدخلات الذهب المستعمل</Text>
                <Field
                  keyboardType="decimal-pad"
                  label="الوزن الإجمالي (جرام)"
                  value={gross}
                  onChange={setGross}
                />
                <Field
                  keyboardType="decimal-pad"
                  label="وزن الفصوص والحجارة غير الذهب (جرام)"
                  value={stones}
                  onChange={setStones}
                  hint="يُخصم هذا الوزن تلقائياً من الوزن الإجمالي."
                />
                <Field
                  keyboardType="decimal-pad"
                  label="خصم التاجر لكل جرام (ريال)"
                  value={deduction}
                  onChange={setDeduction}
                  hint="القيمة الافتراضية 3 ريالات كما في ملفك؛ غيّرها حسب عرض التاجر."
                />
                <Field
                  keyboardType="decimal-pad"
                  label="المبلغ الإجمالي الذي عرضه المحل (ريال)"
                  value={offer}
                  onChange={setOffer}
                  placeholder="أدخل العرض أو اتركه 0"
                />
              </Panel>
              {effectiveGold24 > 0 && saleValid ? (
                <Panel>
                  <Text style={s.panelTitle}>تفاصيل قيمة البيع</Text>
                  <ReadValue
                    label="الوزن الصافي بعد خصم الفصوص"
                    value={money(sale.netWeight) + " جرام"}
                  />
                  <ReadValue
                    label="سعر جرام العيار الخام"
                    value={money(sale.rawKaratPrice) + " ر.س"}
                  />
                  <ReadValue
                    label="سعر شراء الجرام بعد خصم التاجر"
                    value={money(sale.usedGoldGramPrice) + " ر.س"}
                  />
                  <ReadValue
                    label="القيمة الكاملة للذهب دون خصم"
                    value={money(sale.fullGoldValue) + " ر.س"}
                  />
                  <ReadValue
                    label="إجمالي خصم التاجر"
                    value={money(sale.traderDeductionTotal) + " ر.س"}
                  />
                  <View style={s.divider} />
                  <ReadValue
                    label="المبلغ الصافي المفترض استلامه"
                    value={money(sale.expectedNet) + " ر.س"}
                  />
                  {num(offer) > 0 && (
                    <>
                      <View style={s.divider} />
                      <Text style={s.label}>تقييم عرض المحل</Text>
                      <Badge tone={saleTone}>{saleStatus}</Badge>
                      <ReadValue
                        label="فرق العرض عن المبلغ المتوقع"
                        value={
                          (sale.offerDifference >= 0 ? "+" : "") +
                          money(sale.offerDifference) +
                          " ر.س"
                        }
                      />
                      <Text style={s.hint}>
                        أخضر: العرض يساوي أو يتجاوز المبلغ الصافي المتوقع ·
                        أصفر: لا يقل عن حد الخصم المرجعي (10 ريالات/جرام) ·
                        أحمر: أقل من ذلك.
                      </Text>
                    </>
                  )}
                </Panel>
              ) : (
                <Panel>
                  <Text style={s.hint}>
                    {effectiveGold24 <= 0
                      ? "لا يمكن حساب قيمة البيع قبل توفر سعر عيار 24. حدّث الأسعار أو أدخل السعر يدوياً."
                      : saleError || "تحقق من بيانات البيع قبل عرض النتائج."}
                  </Text>
                </Panel>
              )}
            </>
          )}
        </>
      )}
      <Text style={s.footnote}>
        النتائج تقديرية وتتبع صيغ ملف Excel المرفق. سعر الذهب المباشر يُحدّث من
        مصدر الأسعار داخل التطبيق؛ عند عدم توفره لن تُعرض قيمة سوقية مؤكدة، ويمكن
        إدخال السعر يدوياً.
      </Text>
    </View>
  );
}
const s = themedStyles(() =>
  StyleSheet.create({
    content: { paddingBottom: 17, backgroundColor: C.bg },
    eyebrow: { fontSize: 10, color: C.gold, textAlign: "right" },
    title: {
      fontSize: 24,
      fontWeight: "800",
      color: C.text,
      textAlign: "right",
      marginTop: 5,
    },
    subtitle: {
      fontSize: 11,
      color: C.muted,
      textAlign: "right",
      lineHeight: 18,
      marginTop: 5,
      marginBottom: 9,
    },
    tabs: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 4,
      marginBottom: 9,
    },
    pill: {
      backgroundColor: C.panel2,
      borderWidth: 1,
      borderColor: C.line,
      borderRadius: 11,
      paddingHorizontal: 7,
      paddingVertical: 6,
    },
    pillActive: { borderColor: C.gold, backgroundColor: "#302B20" },
    pills: {
      flexDirection: "row-reverse",
      flexWrap: "wrap",
      gap: 4,
      marginTop: 6,
      marginBottom: 5,
    },
    panel: {
      backgroundColor: C.panel,
      borderColor: C.line,
      borderWidth: 1,
      borderRadius: 17,
      padding: 9,
      marginBottom: 7,
    },
    panelTitle: {
      color: C.text,
      fontSize: 14,
      fontWeight: "800",
      textAlign: "right",
      marginBottom: 5,
    },
    sourceHead: { flexDirection: "row-reverse", alignItems: "center", gap: 4 },
    label: {
      color: C.muted,
      fontSize: 11,
      textAlign: "right",
      marginBottom: 6,
    },
    hint: {
      fontSize: 10,
      color: C.muted,
      textAlign: "right",
      lineHeight: 16,
      marginTop: 5,
    },
    readRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 7,
      paddingVertical: 6,
      borderBottomWidth: 1,
      borderBottomColor: C.line,
    },
    readLabel: { fontSize: 11, color: C.text, textAlign: "right" },
    readValue: {
      fontSize: 13,
      color: C.gold,
      fontWeight: "800",
      textAlign: "left",
    },
    textButton: { alignSelf: "flex-start", paddingVertical: 6 },
    link: { color: C.gold, fontSize: 11, fontWeight: "700" },
    divider: { height: 1, backgroundColor: C.line, marginVertical: 5 },
    badge: {
      borderWidth: 1,
      borderRadius: 10,
      padding: 7,
      marginTop: 4,
      backgroundColor: C.panel2,
    },
    karatRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
      paddingVertical: 8,
      borderBottomWidth: 1,
      borderBottomColor: C.line,
    },
    karatCircle: {
      width: 43,
      height: 43,
      borderRadius: 14,
      backgroundColor: "#302B20",
      alignItems: "center",
      justifyContent: "center",
    },
    gold: { color: C.gold, fontWeight: "800" },
    white: { color: C.text, fontSize: 12, textAlign: "right" },
    footnote: {
      fontSize: 10,
      color: C.muted,
      textAlign: "right",
      lineHeight: 17,
      marginTop: 3,
    },
  }),
);
