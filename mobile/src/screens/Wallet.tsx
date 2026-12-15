import React, { useEffect, useState } from "react";
import {
  Share,
  View,
  Text,
  Pressable,
  TextInput,
  Alert,
  Modal,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C, s, money } from "../theme";
import { Header, Card } from "../components/ui";
import { type Metal } from "../domain/gold";
import type { LiveMetalPrices } from "../services/prices";
import {
  loadWalletDetailed,
  saveWallet,
  type WalletItem,
} from "../services/storage";

function WalletDatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  const [visible, setVisible] = useState(false),
    [calendar, setCalendar] = useState<"gregorian" | "hijri">("gregorian"),
    [anchor, setAnchor] = useState(new Date(value || Date.now()));
  const hijri = calendar === "hijri";
  const parts = (date: Date) => {
    const fmt = new Intl.DateTimeFormat(
      hijri
        ? "en-US-u-ca-islamic-umalqura-nu-latn"
        : "en-US-u-ca-gregory-nu-latn",
      { year: "numeric", month: "numeric", day: "numeric" },
    );
    const p = fmt.formatToParts(date);
    return {
      year: Number(p.find((x) => x.type === "year")?.value),
      month: Number(p.find((x) => x.type === "month")?.value),
      day: Number(p.find((x) => x.type === "day")?.value),
    };
  };
  const firstOfMonth = (date: Date) => {
    const d = new Date(date);
    for (let i = 0; i < 35; i++) {
      if (parts(d).day === 1) return d;
      d.setDate(d.getDate() - 1);
    }
    return new Date(date);
  };
  const first = firstOfMonth(anchor),
    firstParts = parts(first),
    days: Date[] = [];
  for (let i = 0; i < 31; i++) {
    const d = new Date(first);
    d.setDate(first.getDate() + i);
    const p = parts(d);
    if (p.year !== firstParts.year || p.month !== firstParts.month) break;
    days.push(d);
  }
  const monthTitle = new Intl.DateTimeFormat(
    hijri ? "ar-SA-u-ca-islamic-umalqura" : "ar-SA-u-ca-gregory",
    { month: "long", year: "numeric" },
  ).format(first);
  const move = (delta: number) => {
    const d = new Date(first);
    d.setDate(d.getDate() + (delta > 0 ? 35 : -1));
    setAnchor(firstOfMonth(d));
  };
  const iso = (d: Date) => {
    const y = d.getFullYear(),
      m = String(d.getMonth() + 1).padStart(2, "0"),
      day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  };
  return (
    <View>
      <Pressable
        onPress={() => {
          setAnchor(new Date(value || Date.now()));
          setVisible(true);
        }}
        style={s.input}
      >
        <Text
          style={{
            color: value ? C.text : C.muted,
            textAlign: "right",
            paddingTop: 11,
          }}
        >
          {value
            ? new Intl.DateTimeFormat("ar-SA", { dateStyle: "long" }).format(
                new Date(value + "T12:00:00"),
              )
            : "اختر تاريخ الشراء"}
        </Text>
      </Pressable>
      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#0009",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <View
            style={{
              backgroundColor: C.panel,
              borderColor: C.line,
              borderWidth: 1,
              borderRadius: 18,
              padding: 16,
            }}
          >
            <Text
              style={{
                color: C.text,
                textAlign: "right",
                fontSize: 16,
                fontWeight: "800",
                marginBottom: 12,
              }}
            >
              تاريخ الشراء
            </Text>
            <View
              style={{
                flexDirection: "row-reverse",
                justifyContent: "center",
                gap: 8,
                marginBottom: 12,
              }}
            >
              <Pressable
                onPress={() => setCalendar("gregorian")}
                style={[s.chip, calendar === "gregorian" && s.active]}
              >
                <Text
                  style={{ color: calendar === "gregorian" ? C.gold : C.muted }}
                >
                  ميلادي
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setCalendar("hijri")}
                style={[s.chip, calendar === "hijri" && s.active]}
              >
                <Text
                  style={{ color: calendar === "hijri" ? C.gold : C.muted }}
                >
                  هجري
                </Text>
              </Pressable>
            </View>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <Pressable onPress={() => move(-1)}>
                <Text style={{ color: C.gold, fontSize: 24 }}>‹</Text>
              </Pressable>
              <Text style={{ color: C.text, fontWeight: "700" }}>
                {monthTitle}
              </Text>
              <Pressable onPress={() => move(1)}>
                <Text style={{ color: C.gold, fontSize: 24 }}>›</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: "row-reverse", flexWrap: "wrap" }}>
              {["أحد", "اثن", "ثلا", "أرب", "خمي", "جمع", "سبت"].map((x) => (
                <Text
                  key={x}
                  style={{
                    width: "14.28%",
                    textAlign: "center",
                    color: C.muted,
                    fontSize: 10,
                    paddingVertical: 7,
                  }}
                >
                  {x}
                </Text>
              ))}
              {Array.from({ length: first.getDay() }, (_, i) => (
                <View
                  key={"blank" + i}
                  style={{ width: "14.28%", height: 40 }}
                />
              ))}
              {days.map((d) => {
                const selected = value === iso(d);
                return (
                  <Pressable
                    key={iso(d)}
                    onPress={() => {
                      onChange(iso(d));
                      setVisible(false);
                    }}
                    style={{
                      width: "14.28%",
                      height: 40,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: selected ? "#302B20" : "transparent",
                      borderRadius: 10,
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? C.gold : C.text,
                        fontWeight: selected ? "800" : "400",
                      }}
                    >
                      {parts(d).day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => setVisible(false)}
              style={{
                marginTop: 12,
                padding: 12,
                alignItems: "center",
                borderTopWidth: 1,
                borderColor: C.line,
              }}
            >
              <Text style={{ color: C.muted }}>إغلاق</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

export default function Wallet({ prices }: { prices: LiveMetalPrices }) {
  const [items, setItems] = useState<WalletItem[]>([]);
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState(""),
    [metal, setMetal] = useState<Metal>("gold"),
    [grade, setGrade] = useState("21");
  const [weight, setWeight] = useState(""),
    [buyPrice, setBuyPrice] = useState(""),
    [buyDate, setBuyDate] = useState(""),
    [buyDateUnknown, setBuyDateUnknown] = useState(true),
    [buyPriceApprox, setBuyPriceApprox] = useState(false);
  const [makingCost, setMakingCost] = useState("0"),
    [taxAmount, setTaxAmount] = useState("0");
  const [source, setSource] = useState<"purchase" | "gift" | "inheritance">(
    "purchase",
  );
  const [kind, setKind] = useState<"jewelry" | "bar" | "lira" | "scrap">(
    "jewelry",
  );
  const [zakatEnabled, setZakatEnabled] = useState(true);
  useEffect(() => {
    let active = true;
    loadWalletDetailed()
      .then(({ items, invalid, corrupted }) => {
        if (!active) return;
        setItems(items);
        if (invalid.length) {
          Alert.alert(
            "تنبيه: قطع تحتاج مراجعة",
            corrupted
              ? "بيانات المحفظة المحفوظة تالفة ولم تُحذف؛ حُفظت نسخة منها داخل التطبيق للمراجعة، ولم تُستبدل بياناتك الأصلية."
              : `وجدنا ${invalid.length} قطعة ببيانات غير صالحة (${invalid
                  .map((entry) => entry.reason)
                  .join(
                    "، ",
                  )}). لم تُحذف؛ حُفظت نسخة منها داخل التطبيق للمراجعة، وبقيت بقية قطعك كما هي.`,
          );
        }
      })
      .catch(() =>
        Alert.alert(
          "تعذر قراءة المحفظة",
          "تعذر فتح البيانات المحفوظة على هذا الجهاز.",
        ),
      )
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);
  const persist = async (next: WalletItem[]) => {
    setItems(next);
    await saveWallet(next);
  };
  const reset = () => {
    setEditing(null);
    setName("");
    setMetal("gold");
    setGrade("21");
    setWeight("");
    setBuyPrice("");
    setBuyDate("");
    setBuyDateUnknown(true);
    setBuyPriceApprox(false);
    setMakingCost("0");
    setTaxAmount("0");
    setSource("purchase");
    setKind("jewelry");
    setZakatEnabled(true);
    setShowForm(false);
  };
  const beginEdit = (item: WalletItem) => {
    setEditing(item.id);
    setName(item.name);
    setMetal(item.metal);
    setGrade(String(item.grade));
    setWeight(String(item.weight));
    setBuyPrice(item.buyPrice ? String(item.buyPrice) : "");
    setBuyDate(item.buyDate || "");
    setBuyDateUnknown(item.buyDateUnknown ?? !item.buyDate);
    setBuyPriceApprox(item.buyPriceApprox ?? false);
    setMakingCost(String(item.makingCost));
    setTaxAmount(String(item.taxAmount));
    setSource(item.source);
    setKind(item.kind);
    setZakatEnabled(item.zakatEnabled);
    setShowForm(true);
  };
  const save = async () => {
    const w = Number(weight),
      cost = buyPrice.trim() === "" ? 0 : Number(buyPrice),
      making = Number(makingCost),
      tax = Number(taxAmount);
    if (
      !name.trim() ||
      !Number.isFinite(w) ||
      w <= 0 ||
      !Number.isFinite(cost) ||
      cost < 0 ||
      !Number.isFinite(making) ||
      making < 0 ||
      !Number.isFinite(tax) ||
      tax < 0 ||
      (!buyDateUnknown &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(buyDate) ||
          Number.isNaN(new Date(buyDate + "T12:00:00").getTime())))
    ) {
      Alert.alert(
        "تحقق من البيانات",
        "أدخل اسماً صحيحاً، ووزناً أكبر من صفر، وتأكد أن الأسعار والتكاليف غير سالبة وأن التاريخ صحيح.",
      );
      return;
    }
    const item: WalletItem = {
      id: editing ?? String(Date.now()),
      name: name.trim(),
      metal,
      grade: Number(grade),
      weight: w,
      buyPrice: cost,
      buyDate: buyDateUnknown ? "" : buyDate,
      buyDateUnknown,
      buyPriceApprox: cost > 0 && buyPriceApprox,
      makingCost: making,
      taxAmount: tax,
      source,
      kind,
      zakatEnabled,
    };
    const next = editing
      ? items.map((x) => (x.id === editing ? item : x))
      : [item, ...items];
    try {
      await persist(next);
      reset();
    } catch {
      Alert.alert(
        "تعذر الحفظ",
        "لم يتم حفظ القطعة. تحقق من مساحة التخزين وحاول مجدداً.",
      );
    }
  };
  const remove = (id: string) =>
    Alert.alert("حذف القطعة", "هل تريد حذف هذه القطعة من المحفظة؟", [
      { text: "إلغاء", style: "cancel" },
      {
        text: "حذف",
        style: "destructive",
        onPress: () => {
          void persist(items.filter((x) => x.id !== id)).catch(() =>
            Alert.alert("تعذر الحذف", "حاول مرة أخرى."),
          );
        },
      },
    ]);
  const current = (item: WalletItem) => {
    const unit =
      item.metal === "gold"
        ? prices.gold[item.grade]
        : prices.silver[item.grade];
    return unit ? unit * item.weight : null;
  };
  const total = items.reduce((sum, x) => sum + (current(x) ?? 0), 0),
    cost = items.reduce((sum, x) => sum + x.buyPrice, 0),
    profit = total - cost,
    hasUnknownCost = items.some((x) => x.buyPrice <= 0),
    profitPct = !hasUnknownCost && cost > 0 ? (profit / cost) * 100 : null;
  const field = (
    label: string,
    value: string,
    set: (v: string) => void,
    placeholder = "0",
    keyboardType: "default" | "decimal-pad" = "decimal-pad",
  ) => (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={set}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        style={s.input}
      />
    </View>
  );
  const choice = <T extends string>(
    label: string,
    value: T,
    options: { id: T; label: string }[],
    set: (v: T) => void,
  ) => (
    <View>
      <Text style={s.label}>{label}</Text>
      <View style={s.chips}>
        {options.map((x) => (
          <Pressable
            key={x.id}
            onPress={() => set(x.id)}
            style={[s.chip, value === x.id && s.active]}
          >
            <Text style={value === x.id ? s.gold : s.muted}>{x.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
  return (
    <>
      <Header title="محفظتي" sub="سجّل مقتنيات الذهب والفضة وتابع قيمتها" />
      <Card style={s.hero}>
        <Text style={s.muted}>القيمة السوقية الحالية التقديرية</Text>
        <Text style={s.total}>
          {money(total)} <Text style={s.gold}>ر.س</Text>
        </Text>
        <View style={s.resultRow}>
          <Text style={s.white}>تكلفة الشراء المسجلة</Text>
          <Text style={s.resultValue}>{money(cost)} ر.س</Text>
        </View>
        <View style={s.resultRow}>
          <Text style={s.white}>الربح / الخسارة التقديرية</Text>
          <Text
            style={[s.resultValue, { color: profit >= 0 ? C.gold : "#E58B83" }]}
          >
            {hasUnknownCost
              ? "—"
              : (profit >= 0 ? "+" : "") + money(profit) + " ر.س"}
          </Text>
        </View>
        <View style={s.resultRow}>
          <Text style={s.white}>نسبة الربح / الخسارة</Text>
          <Text
            style={[
              s.resultValue,
              {
                color:
                  profitPct === null
                    ? C.muted
                    : profitPct >= 0
                      ? C.gold
                      : "#E58B83",
              },
            ]}
          >
            {profitPct === null
              ? "—"
              : (profitPct >= 0 ? "+" : "") + profitPct.toFixed(2) + "%"}
          </Text>
        </View>
        <Text style={s.note}>
          عدد القطع: {items.length} · النسبة محسوبة من تكلفة الشراء المسجلة.
          القيمة تقديرية ولا تشمل خصومات إعادة البيع.
        </Text>
        <Pressable
          style={[s.addButton, { marginTop: 8 }]}
          onPress={() =>
            void Share.share({
              message:
                "تقرير محفظة حاسبة الذهب\nالقيمة الحالية: " +
                money(total) +
                " ر.س\nتكلفة الشراء: " +
                money(cost) +
                " ر.س\nالربح/الخسارة: " +
                (hasUnknownCost ? "—" : money(profit) + " ر.س") +
                "\nعدد القطع: " +
                items.length +
                "\n" +
                items
                  .map(
                    (x) =>
                      "- " +
                      x.name +
                      " · " +
                      (x.metal === "gold" ? "ذهب" : "فضة") +
                      " عيار " +
                      x.grade +
                      " · " +
                      x.weight +
                      " جم",
                  )
                  .join("\n"),
            })
          }
        >
          <Ionicons name="share-outline" size={18} color={C.bg} />
          <Text style={s.addButtonText}>مشاركة تقرير المحفظة</Text>
        </Pressable>
      </Card>
      <Pressable
        onPress={() => {
          reset();
          setShowForm(true);
        }}
        style={[s.addButton]}
      >
        <Ionicons name="add-circle-outline" size={19} color={C.bg} />
        <Text style={s.addButtonText}>إضافة قطعة جديدة</Text>
      </Pressable>
      {showForm && (
        <Card>
          <Text style={s.section}>
            {editing ? "تعديل بيانات القطعة" : "إضافة مقتنى للمحفظة"}
          </Text>
          {field("اسم القطعة", name, setName, "مثال: خاتم ذهب", "default")}
          {choice(
            "المعدن",
            metal,
            [
              { id: "gold", label: "ذهب" },
              { id: "silver", label: "فضة" },
            ],
            (v) => {
              setMetal(v);
              setGrade(v === "gold" ? "21" : "925");
            },
          )}
          {choice(
            "العيار",
            grade,
            (metal === "gold"
              ? ["24", "22", "21", "18", "14"]
              : ["999", "925", "900", "800"]
            ).map((x) => ({ id: x, label: x })),
            setGrade,
          )}
          {field("الوزن بالجرام", weight, setWeight)}
          {field(
            "إجمالي سعر الشراء (ريال)",
            buyPrice,
            setBuyPrice,
            "اتركه فارغاً إذا لم تعرفه",
          )}
          <Pressable
            onPress={() => setBuyPriceApprox((v) => !v)}
            style={s.menu}
          >
            <Text style={s.white}>سعر الشراء تقريبي</Text>
            <Text style={s.gold}>{buyPriceApprox ? "مفعّل" : "غير مفعّل"}</Text>
          </Pressable>
          <View>
            <Text style={s.label}>تاريخ الشراء / الاستلام</Text>
            {!buyDateUnknown && (
              <WalletDatePicker value={buyDate} onChange={setBuyDate} />
            )}
            <Pressable
              onPress={() => {
                setBuyDateUnknown((v) => !v);
                if (!buyDateUnknown) setBuyDate("");
              }}
              style={s.menu}
            >
              <Text style={s.white}>لا أتذكر تاريخ الشراء</Text>
              <Text style={s.gold}>{buyDateUnknown ? "مفعّل" : "غير مفعّل"}</Text>
            </Pressable>
            <Text style={s.note}>
              يمكن اختيار التاريخ بالتقويم الهجري أو الميلادي.
            </Text>
          </View>
          {field("المصنعية (ريال)", makingCost, setMakingCost)}
          {field("الضريبة (ريال)", taxAmount, setTaxAmount)}
          {choice(
            "المصدر",
            source,
            [
              { id: "purchase", label: "شراء" },
              { id: "gift", label: "هدية" },
              { id: "inheritance", label: "ورث" },
            ],
            setSource,
          )}
          {choice(
            "نوع القطعة",
            kind,
            [
              { id: "jewelry", label: "مشغولات" },
              { id: "bar", label: "سبيكة" },
              { id: "lira", label: "ليرة" },
              { id: "scrap", label: "كسر" },
            ],
            setKind,
          )}
          <Pressable
            onPress={() => setZakatEnabled(!zakatEnabled)}
            style={s.menu}
          >
            <Text style={s.white}>تُحتسب ضمن مقتنيات الزكاة</Text>
            <Text style={s.gold}>{zakatEnabled ? "مفعّل" : "متوقف"}</Text>
          </Pressable>
          <View style={s.formActions}>
            <Pressable onPress={reset} style={s.secondaryButton}>
              <Text style={s.white}>إلغاء</Text>
            </Pressable>
            <Pressable onPress={() => void save()} style={s.primaryButton}>
              <Text style={s.primaryButtonText}>حفظ القطعة</Text>
            </Pressable>
          </View>
        </Card>
      )}
      {!ready ? (
        <Card>
          <Text style={s.note}>جارٍ تحميل المحفظة…</Text>
        </Card>
      ) : items.length === 0 ? (
        <Card style={{ alignItems: "center", padding: 24 }}>
          <Ionicons name="wallet-outline" size={34} color={C.gold} />
          <Text style={s.white}>محفظتك فارغة</Text>
          <Text style={s.note}>
            أضف أول قطعة لتبدأ متابعة قيمتها وتكلفة شرائها.
          </Text>
        </Card>
      ) : (
        items.map((item) => {
          const value = current(item),
            delta =
              value === null || item.buyPrice <= 0
                ? null
                : value - item.buyPrice,
            deltaPct =
              delta === null || item.buyPrice <= 0
                ? null
                : (delta / item.buyPrice) * 100;
          return (
            <Card key={item.id}>
              <View style={s.resultRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.white}>{item.name}</Text>
                  <Text style={s.note}>
                    {item.metal === "gold" ? "ذهب" : "فضة"} عيار {item.grade} ·{" "}
                    {item.weight} جم
                  </Text>
                </View>
                <Text style={s.price}>
                  {value === null ? "—" : money(value) + " ر.س"}
                </Text>
              </View>
              <View style={s.resultRow}>
                <Text style={s.muted}>
                  سعر الشراء:{" "}
                  {item.buyPrice > 0
                    ? money(item.buyPrice) + " ر.س"
                    : "غير مسجل"}
                  {item.buyPriceApprox ? " · تقريبي" : ""}
                  {item.buyDateUnknown || !item.buyDate
                    ? " · تاريخ الشراء غير معروف"
                    : " · " + item.buyDate}
                </Text>
                <Text
                  style={[
                    s.resultValue,
                    {
                      color:
                        delta === null
                          ? C.muted
                          : delta >= 0
                            ? C.gold
                            : "#E58B83",
                    },
                  ]}
                >
                  {delta === null
                    ? "السعر غير متاح"
                    : (delta >= 0 ? "+" : "") + money(delta) + " ر.س"}
                </Text>
              </View>
              <View style={s.resultRow}>
                <Text style={s.muted}>نسبة التغير عن الشراء</Text>
                <Text
                  style={[
                    s.resultValue,
                    {
                      color:
                        deltaPct === null
                          ? C.muted
                          : deltaPct >= 0
                            ? C.gold
                            : "#E58B83",
                    },
                  ]}
                >
                  {deltaPct === null
                    ? "—"
                    : (deltaPct >= 0 ? "+" : "") + deltaPct.toFixed(2) + "%"}
                </Text>
              </View>
              <View style={s.formActions}>
                <Pressable
                  onPress={() => remove(item.id)}
                  style={s.secondaryButton}
                >
                  <Text style={{ color: "#E58B83" }}>حذف</Text>
                </Pressable>
                <Pressable
                  onPress={() => beginEdit(item)}
                  style={s.secondaryButton}
                >
                  <Text style={s.gold}>تعديل</Text>
                </Pressable>
              </View>
            </Card>
          );
        })
      )}
      <Text style={s.note}>
        حفظ محلي على هذا الجهاز حالياً. مزامنة الحساب السحابي وتسجيل الدخول لم
        تُفعّل بعد، لذلك لن تنتقل هذه البيانات تلقائياً إلى جهاز آخر.
      </Text>
    </>
  );
}
