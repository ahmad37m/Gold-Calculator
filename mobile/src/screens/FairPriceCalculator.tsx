import React, { useMemo, useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { C, s, money } from "../theme";
import { Header, Card } from "../components/ui";
import {
  computeFairPrice,
  MAKING_RANGES,
  PIECE_TYPES,
  type Metal,
  type PieceType,
} from "../domain/gold";
import type { LiveMetalPrices } from "../services/prices";

export default function FairPriceCalculator({
  prices,
}: {
  prices: LiveMetalPrices;
}) {
  const [metal, setMetal] = useState<Metal>("gold");
  const [karat, setKarat] = useState("21");
  const [piece, setPiece] = useState<PieceType>("ring");
  const [w, W] = useState("10"),
    [p, P] = useState(""),
    [m, M] = useState(String(MAKING_RANGES.ring.avg));
  const [margin, Margin] = useState("0"),
    [vat, Vat] = useState("15"),
    [shop, Shop] = useState("");
  const grades =
    metal === "gold"
      ? ["24", "22", "21", "18", "14"]
      : ["999", "925", "900", "800"];
  const range = MAKING_RANGES[piece];
  const livePrice =
    metal === "gold"
      ? (prices.gold[Number(karat)] ?? 0)
      : (prices.silver[Number(karat)] ?? 0);
  const effectivePrice = Number(p) > 0 ? Number(p) : livePrice;
  const result = useMemo(
    () =>
      computeFairPrice({
        metal,
        grade: Number(karat),
        pieceType: piece,
        weight: Number(w) || 0,
        gramPrice: effectivePrice,
        mfgPerGram: Number(m) || 0,
        marginPerGram: Number(margin) || 0,
        minMfgPerGram: range.min,
        vatRate: (Number(vat) || 0) / 100,
        shopPrice: Number(shop) || 0,
      }),
    [metal, karat, piece, w, effectivePrice, m, margin, vat, shop, range.min],
  );
  const field = (label: string, value: string, set: (v: string) => void) => (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        keyboardType="decimal-pad"
        placeholder="0"
        placeholderTextColor={C.muted}
        style={s.input}
      />
    </View>
  );
  const line = (label: string, value: number) => (
    <View style={s.resultRow}>
      <Text style={s.white}>{label}</Text>
      <Text style={s.resultValue}>{money(value)} ر.س</Text>
    </View>
  );
  return (
    <>
      <Header
        title="حاسبة الذهب"
        sub="معادلات التقييم المستعادة من التطبيق الأصلي"
      />
      <Card>
        <Text style={s.white}>المعدن</Text>
        <View style={s.chips}>
          {(
            [
              { id: "gold", label: "ذهب" },
              { id: "silver", label: "فضة" },
            ] as { id: Metal; label: string }[]
          ).map((x) => (
            <Pressable
              key={x.id}
              onPress={() => {
                setMetal(x.id);
                setKarat(x.id === "gold" ? "21" : "999");
              }}
              style={[s.chip, metal === x.id && s.active]}
            >
              <Text style={metal === x.id ? s.gold : s.muted}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>العيار</Text>
        <View style={s.chips}>
          {grades.map((x) => (
            <Pressable
              key={x}
              onPress={() => setKarat(x)}
              style={[s.chip, karat === x && s.active]}
            >
              <Text style={karat === x ? s.gold : s.muted}>{x}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.label}>نوع القطعة</Text>
        <View style={s.chips}>
          {PIECE_TYPES.map((x) => (
            <Pressable
              key={x.id}
              onPress={() => {
                setPiece(x.id);
                M(String(MAKING_RANGES[x.id].avg));
              }}
              style={[s.chip, piece === x.id && s.active]}
            >
              <Text style={piece === x.id ? s.gold : s.muted}>{x.label}</Text>
            </Pressable>
          ))}
        </View>
        {field("الوزن بالجرام", w, W)}
        <View>
          <Text style={s.label}>
            سعر الجرام (ريال) · يملأ تلقائياً من السعر المباشر
          </Text>
          <TextInput
            value={p}
            onChangeText={P}
            keyboardType="decimal-pad"
            placeholder={livePrice > 0 ? money(livePrice) : "لا يوجد سعر مباشر"}
            placeholderTextColor={C.muted}
            style={s.input}
          />
        </View>
        {field("المصنعية لكل جرام (ريال)", m, M)}
        {field("هامش المحل لكل جرام (ريال)", margin, Margin)}
        {field("ضريبة القيمة المضافة (%)", vat, Vat)}
        {field("سعر المحل المعروض للمقارنة (اختياري)", shop, Shop)}
        <Text style={s.note}>
          نطاق المصنعية المرجعي لهذا النوع: {range.min} – {range.max} ريال/جرام،
          والمتوسط {range.avg}. الحد الأدنى يُستخدم في هدف التفاوض.
        </Text>
        {result.exempt && (
          <Text style={[s.note, { color: C.gold }]}>
            هذا العيار معفى من الضريبة وفق قاعدة الإعفاء المستعادة من النسخة
            الأصلية.
          </Text>
        )}
      </Card>
      <Card style={s.hero}>
        <Text style={s.muted}>السعر العادل التقديري</Text>
        <Text style={s.total}>
          {money(result.fairPrice)} <Text style={s.gold}>ر.س</Text>
        </Text>
        {line("قيمة المعدن", result.metalCost)}
        {line("المصنعية", result.mfgCost)}
        {line("هامش المحل", result.marginCost)}
        {line("الضريبة", result.vatAmt)}
        <View style={s.line} />
        <Text style={s.section}>تقدير البيع للتاجر</Text>
        {line("أفضل تقدير", result.sellPrice)}
        {line("الحد الأدنى", result.sellMin)}
        {line("التقدير المتوقع", result.sellHigh)}
        {result.sellDeductPct !== null && (
          <Text style={s.note}>
            نسبة الخصم المرجعية المتوقعة: {result.sellDeductPct}%
          </Text>
        )}
        {Number(shop) > 0 && (
          <>
            <View style={s.line} />
            <Text style={s.section}>مقارنة عرض المحل</Text>
            {line("هدف التفاوض", result.negotiateTarget)}
            {line("فرق العرض عن السعر العادل", result.traderProfit)}
            <Text style={s.note}>النسبة: {result.traderProfitPct}%</Text>
          </>
        )}
        <Text style={s.note}>
          تمت مطابقة بنية المعادلة مع الدوال المستعادة. قد تختلف النتيجة عند
          وجود مدخلات خاصة أو إعفاءات إضافية في النسخة الأصلية.
        </Text>
      </Card>
    </>
  );
}
