import { Button, Card, Field } from "../components/ui";
import { C } from "../theme";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import * as Notifications from "expo-notifications";
import { Ionicons } from "@expo/vector-icons";
import type { LiveMetalPrices } from "../services/prices";
import * as Clipboard from "expo-clipboard";
import {
  createBackup,
  loadReminders,
  loadSettings,
  loadWallet,
  restoreBackup,
  saveReminders,
  saveSettings,
  type Reminder,
  type WalletItem,
} from "../services/storage";

type Section =
  "menu" | "zakat" | "wedding" | "markets" | "reminders" | "settings";
const money = (n: number) =>
  n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const parse = (v: string) => {
  const n = Number(v.replace(/[,٬]/g, "").replace(/٫/g, "."));
  return Number.isFinite(n) ? n : 0;
};
function Heading({
  title,
  sub,
  onBack,
}: {
  title: string;
  sub: string;
  onBack: () => void;
}) {
  return (
    <View style={s.heading}>
      <Pressable onPress={onBack} style={s.back}>
        <Ionicons name="arrow-forward" size={20} color={C.gold} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.sub}>{sub}</Text>
      </View>
    </View>
  );
}
export default function MoreFeatures({
  prices,
  go,
}: {
  prices: LiveMetalPrices;
  go: (t: "ring" | "invoices" | "fair") => void;
}) {
  const [section, setSection] = useState<Section>("menu");
  const [wallet, setWallet] = useState<WalletItem[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [settings, setSettings] = useState({
    zakatMethod: "all",
    nisab: "silver",
    currency: "SAR",
    notifications: true,
  });
  const [ready, setReady] = useState(false);
  const [haulConfirmed, setHaulConfirmed] = useState(false);
  const [budget, setBudget] = useState("15000"),
    [weddingKarat, setWeddingKarat] = useState("21"),
    [making, setMaking] = useState("25"),
    [vat, setVat] = useState("15"),
    [city, setCity] = useState(""),
    [marketQuery, setMarketQuery] = useState("سوق ذهب");
  const [backupText, setBackupText] = useState("");
  const [reminderTitle, setReminderTitle] = useState(""),
    [reminderDate, setReminderDate] = useState(""),
    [reminderNote, setReminderNote] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [w, r, p] = await Promise.all([
          loadWallet(),
          loadReminders(),
          loadSettings(),
        ]);
        if (!active) return;
        setWallet(w);
        setReminders(r);
        setSettings(p);
      } catch {
        Alert.alert("تنبيه", "تعذر تحميل بعض البيانات المحلية.");
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const persistSettings = async (next: typeof settings) => {
    setSettings(next);
    await saveSettings(next);
  };
  const persistReminders = async (next: Reminder[]) => {
    setReminders(next);
    await saveReminders(next);
  };
  const price = (item: WalletItem) =>
    item.metal === "gold"
      ? (prices.gold[item.grade] ?? 0)
      : (prices.silver[item.grade] ?? 0);
  const included = wallet.filter(
    (x) =>
      x.zakatEnabled &&
      (settings.zakatMethod === "all" ||
        x.metal === "silver" ||
        x.kind !== "jewelry"),
  );
  const zakatValue = included.reduce((sum, x) => sum + x.weight * price(x), 0);
  const pureGold = included
    .filter((x) => x.metal === "gold")
    .reduce((sum, x) => sum + (x.weight * x.grade) / 24, 0);
  const pureSilver = included
    .filter((x) => x.metal === "silver")
    .reduce((sum, x) => sum + (x.weight * x.grade) / 1000, 0);
  const nisabValue =
    settings.nisab === "gold"
      ? 85 * (prices.gold[24] ?? 0)
      : 595 * (prices.silver[999] ?? 0);
  const eligible = nisabValue > 0 && zakatValue >= nisabValue;
  const due = reminders.filter((x) => x.enabled && x.date <= today());
  const gramPrice = prices.gold[Number(weddingKarat)] ?? 0;
  const estimatedGrams =
    budget && gramPrice > 0
      ? parse(budget) /
        (gramPrice * (1 + parse(making) / gramPrice) * (1 + parse(vat) / 100))
      : 0;
  const estimatedMetalCost = estimatedGrams * gramPrice;
  const dateValid = (v: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    !Number.isNaN(new Date(v + "T12:00:00").getTime());
  const scheduleNotification = async (reminder: Reminder) => {
    if (Platform.OS === "android")
      await Notifications.setNotificationChannelAsync("reminders", {
        name: "التذكيرات",
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status !== "granted")
      permission = await Notifications.requestPermissionsAsync();
    if (permission.status !== "granted") return null;
    const triggerDate = new Date(reminder.date + "T09:00:00");
    if (triggerDate.getTime() <= Date.now())
      triggerDate.setTime(Date.now() + 60000);
    return Notifications.scheduleNotificationAsync({
      content: {
        title: reminder.title,
        body: reminder.note || "لديك تذكير من حاسبة الذهب",
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: "reminders",
      },
    });
  };
  const toggleReminder = async (reminder: Reminder, enabled: boolean) => {
    try {
      let notificationId = reminder.notificationId;
      if (!enabled && notificationId) {
        await Notifications.cancelScheduledNotificationAsync(notificationId);
        notificationId = undefined;
      } else if (enabled && settings.notifications) {
        notificationId = (await scheduleNotification(reminder)) ?? undefined;
      }
      await persistReminders(
        reminders.map((x) =>
          x.id === reminder.id ? { ...x, enabled, notificationId } : x,
        ),
      );
    } catch {
      Alert.alert(
        "تعذر تحديث التذكير",
        "تحقق من إذن الإشعارات وحاول مرة أخرى.",
      );
    }
  };
  const addReminder = async () => {
    if (!reminderTitle.trim() || !dateValid(reminderDate)) {
      Alert.alert(
        "تحقق من التذكير",
        "أدخل عنواناً وتاريخاً صحيحاً بصيغة YYYY-MM-DD.",
      );
      return;
    }
    try {
      const reminder: Reminder = {
        id: String(Date.now()),
        title: reminderTitle.trim(),
        date: reminderDate,
        note: reminderNote.trim(),
        enabled: true,
      };
      if (settings.notifications)
        reminder.notificationId =
          (await scheduleNotification(reminder)) ?? undefined;
      await persistReminders([reminder, ...reminders]);
      setReminderTitle("");
      setReminderDate("");
      setReminderNote("");
      if (settings.notifications && !reminder.notificationId)
        Alert.alert(
          "تم حفظ التذكير",
          "لم يُمنح إذن الإشعارات؛ سيبقى التذكير ظاهراً داخل التطبيق.",
        );
    } catch {
      Alert.alert("تعذر الحفظ", "لم يتم حفظ التذكير.");
    }
  };
  const openMarket = async () => {
    const query = [marketQuery, city, "السعودية"].filter(Boolean).join(" ");
    const url =
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent(query);
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("تعذر فتح الخرائط", "تحقق من وجود متصفح أو تطبيق خرائط.");
    }
  };
  const open = (next: Section) => setSection(next);
  const header = (title: string, sub: string) => (
    <Heading title={title} sub={sub} onBack={() => open("menu")} />
  );
  if (!ready)
    return (
      <View style={s.wrap}>
        <Text style={s.sub}>جارٍ تحميل الخدمات…</Text>
      </View>
    );
  if (section === "menu")
    return (
      <View style={s.wrap}>
        <Text style={s.title}>الخدمات والأدوات</Text>
        <Text style={s.sub}>أدوات مترابطة مع محفظتك وأسعار الذهب والفضة.</Text>
        {[
          {
            id: "zakat",
            name: "حساب الزكاة",
            desc: "قيمة النصاب والحول ومبلغ الزكاة",
            icon: "calculator-outline",
          },
          {
            id: "wedding",
            name: "مستشار ذهب الزواج",
            desc: "توزيع الميزانية وتقدير الأوزان",
            icon: "heart-outline",
          },
          {
            id: "markets",
            name: "دليل أسواق الذهب",
            desc: "ابحث عن الأسواق ومحلات الذهب على الخريطة",
            icon: "map-outline",
          },
          {
            id: "reminders",
            name: "التنبيهات والتذكيرات",
            desc: "مواعيد الزكاة ومراجعة المحفظة",
            icon: "notifications-outline",
          },
          {
            id: "settings",
            name: "الإعدادات",
            desc: "الخصوصية وتفضيلات الحساب",
            icon: "settings-outline",
          },
        ].map((x) => (
          <Pressable
            key={x.id}
            onPress={() => open(x.id as Section)}
            style={s.menu}
          >
            <Ionicons
              name={x.icon as React.ComponentProps<typeof Ionicons>["name"]}
              size={23}
              color={C.gold}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.menuTitle}>{x.name}</Text>
              <Text style={s.sub}>{x.desc}</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={C.muted} />
          </Pressable>
        ))}
        {[
          {
            id: "invoices",
            name: "الفواتير والمشتريات",
            desc: "تصوير الفاتورة وقراءتها وإضافتها للمحفظة",
            icon: "receipt-outline",
          },
          {
            id: "fair",
            name: "حاسبة السعر العادل",
            desc: "تقدير السعر العادل والمصنعية والتفاوض",
            icon: "scale-outline",
          },
          {
            id: "ring",
            name: "مقاسات الخواتم",
            desc: "تحويل المقاسات وأقرب قطر",
            icon: "ellipse-outline",
          },
        ].map((x) => (
          <Pressable
            key={x.id}
            onPress={() => go(x.id as "ring" | "invoices" | "fair")}
            style={s.menu}
          >
            <Ionicons
              name={x.icon as React.ComponentProps<typeof Ionicons>["name"]}
              size={23}
              color={C.gold}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.menuTitle}>{x.name}</Text>
              <Text style={s.sub}>{x.desc}</Text>
            </View>
            <Ionicons name="chevron-back" size={18} color={C.muted} />
          </Pressable>
        ))}
      </View>
    );
  if (section === "zakat")
    return (
      <View style={s.wrap}>
        {header("حساب الزكاة", "تقدير أولي لمقتنيات الذهب والفضة في المحفظة")}
        <Card>
          <Text style={s.cardTitle}>طريقة احتساب المقتنيات</Text>
          <View style={s.choiceRow}>
            {[
              { id: "all", label: "احتساب جميع الذهب" },
              { id: "investment", label: "استبعاد حليّ الاستعمال" },
            ].map((x) => (
              <Pressable
                key={x.id}
                onPress={() =>
                  void persistSettings({ ...settings, zakatMethod: x.id })
                }
                style={[s.choice, settings.zakatMethod === x.id && s.selected]}
              >
                <Text style={s.choiceText}>{x.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={s.hint}>
            توجد اختلافات فقهية في زكاة حليّ الاستعمال المباح؛ اختر الطريقة التي
            تتبعها، واستشر جهة إفتاء موثوقة عند الحاجة.
          </Text>
          <Text style={s.cardTitle}>النصاب المرجعي</Text>
          <View style={s.choiceRow}>
            {[
              { id: "silver", label: "نصاب الفضة (595 جم)" },
              { id: "gold", label: "نصاب الذهب (85 جم)" },
            ].map((x) => (
              <Pressable
                key={x.id}
                onPress={() =>
                  void persistSettings({ ...settings, nisab: x.id })
                }
                style={[s.choice, settings.nisab === x.id && s.selected]}
              >
                <Text style={s.choiceText}>{x.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>قيمة النصاب التقريبية</Text>
            <Text style={s.big}>
              {nisabValue ? money(nisabValue) + " ر.س" : "السعر غير متاح"}
            </Text>
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>قيمة المقتنيات الداخلة في الحساب</Text>
            <Text style={s.big}>{money(zakatValue)} ر.س</Text>
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>الذهب الخالص / الفضة الخالصة</Text>
            <Text style={s.value}>
              {pureGold.toFixed(2)} جم ذهب · {pureSilver.toFixed(2)} جم فضة
            </Text>
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>النتيجة</Text>
            <Text style={[s.big, { color: eligible ? C.gold : C.muted }]}>
              {eligible ? "بلغت قيمة النصاب" : "لم تبلغ قيمة النصاب المختار"}
            </Text>
          </View>
          <Pressable onPress={() => setHaulConfirmed((v) => !v)} style={s.haul}>
            <Text style={s.choiceText}>
              أؤكد مرور حول قمري كامل على بلوغ النصاب
            </Text>
            <Ionicons
              name={haulConfirmed ? "checkbox" : "square-outline"}
              size={21}
              color={haulConfirmed ? C.gold : C.muted}
            />
          </Pressable>
          <View style={s.metric}>
            <Text style={s.hint}>الزكاة التقديرية (2.5%)</Text>
            <Text style={s.big}>
              {eligible && haulConfirmed
                ? money(zakatValue * 0.025) + " ر.س"
                : eligible
                  ? "أكد اكتمال الحول أولاً"
                  : "0.00 ر.س"}
            </Text>
          </View>
          <Text style={s.hint}>
            الحساب على القيمة السوقية الكاملة للمعادن دون خصم مصاريف إعادة
            البيع. هذا تقدير للمقتنيات المسجلة فقط، ولا يحسب الأموال أو الديون
            أو بقية الأموال الزكوية. لا يُثبت التطبيق تحقق الحول تلقائياً؛ يلزم
            التأكد من مرور سنة قمرية على بلوغ النصاب. الأسعار الحالية تقديرية
            وقد تختلف قيمة التصفية.
          </Text>
        </Card>
        <Card>
          <Text style={s.cardTitle}>المحفظة المحتسبة</Text>
          {included.length ? (
            included.map((x) => (
              <Text key={x.id} style={s.rowText}>
                {x.name} · {x.weight} جم · {money(x.weight * price(x))} ر.س
              </Text>
            ))
          ) : (
            <Text style={s.hint}>
              لا توجد قطع مؤهلة مفعّل لها احتساب الزكاة.
            </Text>
          )}
        </Card>
      </View>
    );
  if (section === "wedding")
    return (
      <View style={s.wrap}>
        {header(
          "مستشار ذهب الزواج",
          "قدّر كمية الذهب الممكن شراؤها ضمن ميزانيتك",
        )}
        <Card>
          <Field
            keyboardType="decimal-pad"
            label="الميزانية الإجمالية (ريال)"
            value={budget}
            onChange={setBudget}
          />
          <Text style={s.label}>العيار</Text>
          <View style={s.choiceRow}>
            {["24", "22", "21", "18"].map((x) => (
              <Pressable
                key={x}
                onPress={() => setWeddingKarat(x)}
                style={[s.choice, weddingKarat === x && s.selected]}
              >
                <Text style={s.choiceText}>{x}</Text>
              </Pressable>
            ))}
          </View>
          <Field
            keyboardType="decimal-pad"
            label="المصنعية التقديرية لكل جرام (ريال)"
            value={making}
            onChange={setMaking}
          />
          <Field
            keyboardType="decimal-pad"
            label="ضريبة القيمة المضافة (%)"
            value={vat}
            onChange={setVat}
          />
          <View style={s.metric}>
            <Text style={s.hint}>سعر الذهب المباشر للجرام</Text>
            <Text style={s.big}>
              {gramPrice ? money(gramPrice) + " ر.س" : "غير متاح حالياً"}
            </Text>
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>الوزن التقريبي ضمن الميزانية</Text>
            <Text style={s.big}>
              {estimatedGrams > 0
                ? estimatedGrams.toFixed(2) + " جرام"
                : "أدخل ميزانية وانتظر السعر المباشر"}
            </Text>
          </View>
          <View style={s.metric}>
            <Text style={s.hint}>قيمة المعدن التقديرية</Text>
            <Text style={s.value}>{money(estimatedMetalCost)} ر.س</Text>
          </View>
          <Text style={s.hint}>
            تقدير حسابي يفترض مصنعية ثابتة لكل جرام وضريبة حسب المدخل. لا يشمل
            الأحجار أو رسوم التصميم أو فروق المتاجر. الأسعار النهائية تتطلب عرض
            سعر من البائع.
          </Text>
        </Card>
      </View>
    );
  if (section === "markets")
    return (
      <View style={s.wrap}>
        {header(
          "دليل أسواق الذهب",
          "ابحث عن الأسواق والمحلات القريبة في الخرائط",
        )}
        <Card>
          <Field
            label="المدينة أو الحي"
            value={city}
            onChange={setCity}
            placeholder="مثال: الرياض، جدة، مكة"
            keyboard="default"
          />
          <Field
            label="ما الذي تبحث عنه؟"
            value={marketQuery}
            onChange={setMarketQuery}
            placeholder="سوق ذهب أو محلات سبائك"
            keyboard="default"
          />
          <Button
            label="البحث في خرائط Google"
            onPress={() => void openMarket()}
          />
          <Text style={s.hint}>
            يعرض البحث الأماكن ونتائجها وتقييماتها ومواقعها من الخرائط مباشرة.
            لا يعرض التطبيق حالياً قائمة محلات محلية مخزنة أو يتحقق من ساعات
            العمل بنفسه؛ تأكد من بيانات المتجر قبل زيارته.
          </Text>
        </Card>
      </View>
    );
  if (section === "reminders")
    return (
      <View style={s.wrap}>
        {header(
          "التنبيهات والتذكيرات",
          "أنشئ مواعيد محلية لمتابعتها داخل التطبيق",
        )}
        <Card>
          <Field
            label="عنوان التذكير"
            value={reminderTitle}
            onChange={setReminderTitle}
            placeholder="مثال: موعد مراجعة الزكاة"
            keyboard="default"
          />
          <Field
            label="التاريخ (YYYY-MM-DD)"
            value={reminderDate}
            onChange={setReminderDate}
            placeholder={today()}
          />
          <Field
            label="ملاحظة (اختياري)"
            value={reminderNote}
            onChange={setReminderNote}
            placeholder="تفاصيل إضافية"
            keyboard="default"
          />
          <Button label="إضافة تذكير" onPress={() => void addReminder()} />
          <Text style={s.hint}>
            تُجدول إشعارات محلية على الجهاز في الساعة 9 صباحاً من التاريخ المحدد،
            ويمكن تعديلها أو إيقافها. يتطلب ذلك السماح بإشعارات التطبيق.
          </Text>
        </Card>
        {due.length > 0 && (
          <Card>
            <Text style={s.cardTitle}>تذكيرات مستحقة</Text>
            {due.map((x) => (
              <Text key={x.id} style={[s.rowText, { color: C.gold }]}>
                {x.title} · {x.date}
              </Text>
            ))}
          </Card>
        )}
        <Card>
          <Text style={s.cardTitle}>قائمة التذكيرات</Text>
          {reminders.length ? (
            reminders.map((x) => (
              <View key={x.id} style={s.reminder}>
                <View style={{ flex: 1 }}>
                  <Text style={s.menuTitle}>{x.title}</Text>
                  <Text style={s.hint}>
                    {x.date}
                    {x.note ? " · " + x.note : ""}
                  </Text>
                </View>
                <Switch
                  value={x.enabled}
                  onValueChange={(v) => void toggleReminder(x, v)}
                  trackColor={{ true: C.gold, false: C.line }}
                />
                <Pressable
                  onPress={() =>
                    Alert.alert("حذف التذكير", "هل تريد حذفه؟", [
                      { text: "إلغاء", style: "cancel" },
                      {
                        text: "حذف",
                        style: "destructive",
                        onPress: () => {
                          if (x.notificationId)
                            void Notifications.cancelScheduledNotificationAsync(
                              x.notificationId,
                            );
                          void persistReminders(
                            reminders.filter((r) => r.id !== x.id),
                          );
                        },
                      },
                    ])
                  }
                >
                  <Ionicons name="trash-outline" size={19} color={C.red} />
                </Pressable>
              </View>
            ))
          ) : (
            <Text style={s.hint}>لا توجد تذكيرات بعد.</Text>
          )}
        </Card>
      </View>
    );
  return (
    <View style={s.wrap}>
      {header("الإعدادات", "إدارة التفضيلات والبيانات المحلية")}
      <Card>
        <Text style={s.cardTitle}>التفضيلات</Text>
        <View style={s.reminder}>
          <View style={{ flex: 1 }}>
            <Text style={s.menuTitle}>إشعارات التذكيرات المحلية</Text>
            <Text style={s.hint}>السماح بإشعارات النظام عند حلول الموعد</Text>
          </View>
          <Switch
            value={settings.notifications}
            onValueChange={(v) =>
              void (async () => {
                try {
                  if (!v) {
                    for (const r of reminders)
                      if (r.notificationId)
                        await Notifications.cancelScheduledNotificationAsync(
                          r.notificationId,
                        );
                    await persistSettings({
                      ...settings,
                      notifications: false,
                    });
                    await persistReminders(
                      reminders.map((r) => ({
                        ...r,
                        notificationId: undefined,
                      })),
                    );
                  } else {
                    const next = [...reminders];
                    for (let i = 0; i < next.length; i++)
                      if (next[i].enabled)
                        next[i].notificationId =
                          (await scheduleNotification(next[i])) ?? undefined;
                    await persistSettings({ ...settings, notifications: true });
                    await saveReminders(next);
                  }
                } catch {
                  Alert.alert(
                    "تعذر تحديث الإعداد",
                    "تحقق من أذونات الإشعارات.",
                  );
                }
              })()
            }
            trackColor={{ true: C.gold, false: C.line }}
          />
        </View>
        <View style={s.metric}>
          <Text style={s.hint}>العملة</Text>
          <Text style={s.value}>الريال السعودي (SAR)</Text>
        </View>
        <View style={s.metric}>
          <Text style={s.hint}>حفظ البيانات</Text>
          <Text style={s.value}>محلي على هذا الجهاز فقط</Text>
        </View>
        <View style={s.metric}>
          <Text style={s.hint}>عدد القطع في المحفظة</Text>
          <Text style={s.value}>{wallet.length}</Text>
        </View>
        <Text style={s.hint}>
          لا يوجد تسجيل دخول أو مزامنة سحابية. حذف التطبيق أو بياناته قد يؤدي
          إلى فقدان المحفظة والفواتير والتذكيرات المحفوظة محلياً.
        </Text>
      </Card>
      <Card>
        <Text style={s.cardTitle}>حول التطبيق</Text>
        <Text style={s.rowText}>حاسبة الذهب · إصدار 1.3.0</Text>
        <Text style={s.hint}>
          أسعار الذهب والفضة تتطلب اتصالاً بالإنترنت. عند انقطاع الاتصال قد لا
          تتوفر بيانات محدثة.
        </Text>
      </Card>
      <Card>
        <Text style={s.cardTitle}>النسخ الاحتياطي</Text>
        <Text style={s.hint}>
          انسخ نسخة JSON من المحفظة والفواتير والتذكيرات والإعدادات واحفظها في
          مكان آمن، أو الصق نسخة سابقة لاستعادتها. ملفات صور الفواتير نفسها لا
          تنتقل مع النسخة.
        </Text>
        <Button
          label="نسخ النسخة الاحتياطية"
          onPress={() =>
            void (async () => {
              try {
                await Clipboard.setStringAsync(await createBackup());
                Alert.alert(
                  "تم النسخ",
                  "حُفظت النسخة الاحتياطية في الحافظة. الصقها في مكان آمن.",
                );
              } catch {
                Alert.alert("تعذر النسخ", "حاول مرة أخرى.");
              }
            })()
          }
        />
        <Field
          label="الصق نسخة احتياطية للاستعادة"
          value={backupText}
          onChange={setBackupText}
          placeholder="JSON"
          keyboard="default"
        />
        <Button
          label="استعادة النسخة"
          secondary
          onPress={() =>
            void (async () => {
              try {
                const b = await restoreBackup(backupText);
                setWallet(b.wallet);
                setReminders(b.reminders);
                setSettings(b.settings);
                setBackupText("");
                Alert.alert(
                  "تمت الاستعادة",
                  "استُعيدت المحفظة والتذكيرات والإعدادات. أعد فتح شاشة الفواتير لعرض الأرشيف المستعاد.",
                );
              } catch (e) {
                Alert.alert(
                  "تعذرت الاستعادة",
                  e instanceof Error
                    ? e.message
                    : "تحقق من النسخة وحاول مرة أخرى.",
                );
              }
            })()
          }
        />
      </Card>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { paddingBottom: 14 },
  heading: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
  },
  back: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.panel2,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 22, fontWeight: "800", color: C.text, textAlign: "right" },
  sub: { fontSize: 11, color: C.muted, textAlign: "right", marginTop: 4 },
  cardTitle: {
    color: C.gold,
    fontWeight: "800",
    textAlign: "right",
    fontSize: 14,
    marginBottom: 9,
  },
  label: {
    color: C.muted,
    textAlign: "right",
    fontSize: 11,
    marginTop: 10,
    marginBottom: 6,
  },
  menu: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.panel,
    borderColor: C.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 9,
  },
  menuTitle: {
    color: C.text,
    fontWeight: "700",
    textAlign: "right",
    fontSize: 13,
  },
  hint: {
    color: C.muted,
    fontSize: 10,
    textAlign: "right",
    lineHeight: 17,
    marginTop: 8,
  },
  choiceRow: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 7,
    marginVertical: 8,
  },
  choice: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: C.panel2,
    borderWidth: 1,
    borderColor: C.line,
  },
  selected: { borderColor: C.gold, backgroundColor: "#302B20" },
  choiceText: { color: C.text, fontSize: 11 },
  metric: {
    borderTopWidth: 1,
    borderColor: C.line,
    paddingTop: 10,
    marginTop: 10,
  },
  big: {
    color: C.text,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "right",
    marginTop: 4,
  },
  value: {
    color: C.gold,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
    marginTop: 4,
  },
  rowText: {
    color: C.text,
    fontSize: 12,
    textAlign: "right",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderColor: C.line,
  },
  haul: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    marginTop: 10,
    borderTopWidth: 1,
    borderColor: C.line,
  },
  reminder: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: C.line,
  },
});
