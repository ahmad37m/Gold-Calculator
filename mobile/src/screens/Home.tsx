import React, { useEffect, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { s, money } from "../theme";
import { Header, Card, Section, Price } from "../components/ui";
import type { LiveMetalPrices } from "../services/prices";
import { loadWallet, type WalletItem } from "../services/storage";
import type { Tab } from "../navigation";

export function Home({
  go,
  prices,
}: {
  go: (t: Tab) => void;
  prices: LiveMetalPrices;
}) {
  const [walletItems, setWalletItems] = useState<WalletItem[]>([]);
  useEffect(() => {
    let active = true;
    loadWallet()
      .then((items) => {
        if (active) setWalletItems(items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const walletValues = walletItems.map((item) => {
    const unit =
      item.metal === "gold"
        ? prices.gold[item.grade]
        : prices.silver[item.grade];
    return unit && unit > 0 ? unit * item.weight : null;
  });
  const walletTotal = walletValues.reduce<number>(
    (sum, value) => sum + (value ?? 0),
    0,
  );
  const walletValueReady =
    walletItems.length === 0 || walletValues.every((value) => value !== null);
  const updated = prices.goldUpdatedAt
    ? new Date(prices.goldUpdatedAt).toLocaleString("ar-SA")
    : "غير متاح";
  return (
    <>
      <Header title="مرحباً بك" sub="كل ما يخص الذهب والفضة في مكان واحد" />
      <Card style={s.hero}>
        <Text style={s.muted}>قيمة محفظتك</Text>
        <Text style={s.total}>
          {walletValueReady ? money(walletTotal) : "—"}{" "}
          <Text style={s.gold}>ر.س</Text>
        </Text>
        <Text style={s.muted}>
          {walletItems.length === 0
            ? "أضف مقتنياتك لعرض إجمالي القيمة"
            : walletValueReady
              ? "القيمة السوقية التقديرية لمقتنياتك"
              : "تظهر القيمة عند توفر أسعار جميع العيارات"}
        </Text>
        <View style={s.row}>
          <Text style={s.muted}>عدد القطع: {walletItems.length}</Text>
          <Pressable onPress={() => go("wallet")}>
            <Text style={s.gold}>محفظتي ←</Text>
          </Pressable>
        </View>
      </Card>
      <Section>أسعار الذهب المباشرة</Section>
      <Card>
        <Price label="24" value={prices.gold[24] ?? null} />
        <View style={s.line} />
        <Price label="22" value={prices.gold[22] ?? null} />
        <View style={s.line} />
        <Price label="21" value={prices.gold[21] ?? null} />
        <View style={s.line} />
        <Price label="18" value={prices.gold[18] ?? null} />
        <Text style={s.note}>
          {prices.loading
            ? "جارٍ تحديث الأسعار…"
            : (prices.goldStale
                ? "بيانات محفوظة — آخر تحديث: "
                : "آخر تحديث: ") +
              updated +
              (prices.error ? " · " + prices.error : "")}
        </Text>
      </Card>
      <Section>أدوات سريعة</Section>
      <View style={s.grid}>
        {[
          ["حاسبة الذهب", "calculator"],
          ["مقارنة الأسعار", "prices"],
          ["مقتنياتي", "wallet"],
          ["المزيد من الأدوات", "more"],
        ].map(([l, t]) => (
          <Pressable key={l} style={s.tile} onPress={() => go(t as Tab)}>
            <Text style={s.gold}>◇</Text>
            <Text style={s.white}>{l}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}
export function Prices({ prices }: { prices: LiveMetalPrices }) {
  const goldUpdated = prices.goldUpdatedAt
    ? new Date(prices.goldUpdatedAt).toLocaleString("ar-SA")
    : "غير متاح";
  const silverUpdated = prices.silverUpdatedAt
    ? new Date(prices.silverUpdatedAt).toLocaleString("ar-SA")
    : "غير متاح";
  return (
    <>
      <Header title="أسعار المعادن" sub="أسعار مباشرة من مصدر التطبيق الأصلي" />
      <Card>
        <Text style={s.gold}>الذهب · ريال / جرام</Text>
        {[24, 22, 21, 18, 14].map((k, i) => (
          <React.Fragment key={k}>
            <Price label={String(k)} value={prices.gold[k] ?? null} />
            {i !== 4 && <View style={s.line} />}
          </React.Fragment>
        ))}
        <Text style={s.note}>
          {prices.goldStale
            ? "بيانات محفوظة دون اتصال — آخر تحديث: " + goldUpdated
            : "آخر تحديث: " + goldUpdated}
        </Text>
      </Card>
      <Card>
        <Text style={s.gold}>الفضة · ريال / جرام</Text>
        {[999, 925, 900, 800].map((k, i) => (
          <React.Fragment key={k}>
            <Price
              label={String(k)}
              value={prices.silver[k] ?? null}
              metal="silver"
            />
            {i !== 3 && <View style={s.line} />}
          </React.Fragment>
        ))}
        <Text style={s.note}>
          {prices.silverStale
            ? "بيانات محفوظة دون اتصال — آخر تحديث: " + silverUpdated
            : "آخر تحديث: " + silverUpdated}
        </Text>
      </Card>
      <Text style={s.note}>
        {prices.loading ? "جارٍ تحديث الأسعار…" : (prices.error ?? "")}
      </Text>
    </>
  );
}
