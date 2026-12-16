import { Button, Choice, Field } from "../components/ui";
import { C, themedStyles } from "../theme";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as Clipboard from "expo-clipboard";
import { File, Paths } from "expo-file-system";
import {
  extractInvoicePdf,
  recognizeInvoiceImage,
} from "../services/invoiceOcr";
import {
  parseInvoiceText,
  repairArabicOcrText,
  type InvoiceFields,
  type InvoiceItemFields,
} from "../domain/invoiceParser";
import { validateInvoice } from "../domain/invoiceValidation";
import {
  loadInvoices,
  loadWallet,
  readStoredJson,
  writeStoredJson,
  saveInvoices,
  saveInvoicesAndWallet,
  type InvoiceRecord,
  type WalletItem as WalletRecord,
} from "../services/storage";

const MAX_FILE_SIZE = 20 * 1024 * 1024;
type PickedFile = {
  uri: string;
  name: string;
  type: "image" | "pdf";
  size: number;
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
export default function Invoices() {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState<PickedFile | null>(null);
  const [review, setReview] = useState<InvoiceFields | null>(null);
  const [rawText, setRawText] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [pages, setPages] = useState(1);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState("");
  const [viewing, setViewing] = useState<InvoiceRecord | null>(null);

  useEffect(() => {
    let active = true;
    readStoredJson("ocr-last-stage").then((stage) => {
      if (typeof stage === "string" && stage) {
        void writeStoredJson("ocr-last-stage", "");
        Alert.alert(
          "توقفت القراءة السابقة",
          "أُغلق التطبيق أثناء: " + stage + "\nجرّب مرة أخرى بعد التحديث.",
        );
      }
    });
    loadInvoices()
      .then((records) => {
        if (active) setInvoices(records);
      })
      .catch(() =>
        Alert.alert("تعذر فتح الأرشيف", "تعذر قراءة الفواتير المحفوظة محلياً."),
      )
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const chooseFile = (file: PickedFile) => {
    if (file.size > MAX_FILE_SIZE) {
      Alert.alert("حجم الملف كبير", "الحد الأقصى للفاتورة 20 ميجابايت.");
      return;
    }
    setSelected(file);
    setReview(null);
    setRawText("");
    setConfidence(0);
    setProgress("الملف جاهز للاستخراج.");
  };
  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      chooseFile({
        uri: asset.uri,
        name: asset.fileName ?? "فاتورة.jpg",
        type: "image",
        size: asset.fileSize ?? 0,
      });
    } catch {
      Alert.alert("تعذر اختيار الصورة", "لم نتمكن من فتح معرض الصور.");
    }
  };
  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "إذن الكاميرا مطلوب",
          "اسمح للتطبيق باستخدام الكاميرا لتصوير الفاتورة.",
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 1,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      chooseFile({
        uri: asset.uri,
        name: asset.fileName ?? "فاتورة-مصورة.jpg",
        type: "image",
        size: asset.fileSize ?? 0,
      });
    } catch {
      Alert.alert("تعذر تشغيل الكاميرا", "لم نتمكن من التقاط صورة الفاتورة.");
    }
  };
  const pickPdf = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/pdf",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      chooseFile({
        uri: asset.uri,
        name: asset.name,
        type: "pdf",
        size: asset.size ?? 0,
      });
    } catch {
      Alert.alert("تعذر اختيار PDF", "لم نتمكن من فتح ملف PDF.");
    }
  };

  const processFile = async () => {
    if (!selected) return;
    let lastStage = "بدء قراءة الفاتورة…";
    const reportStage = (stage: string) => {
      lastStage = stage;
      setProgress(stage);
      void writeStoredJson("ocr-last-stage", stage);
    };
    setProcessing(true);
    reportStage(
      selected.type === "pdf" ? "جارٍ فحص صفحات PDF…" : "جارٍ فحص صورة الفاتورة…",
    );
    try {
      const result =
        selected.type === "pdf"
          ? await extractInvoicePdf(
              selected.uri,
              (current, total) =>
                reportStage("معالجة صفحة " + current + " من " + total + "…"),
              reportStage,
            )
          : await recognizeInvoiceImage(selected.uri, reportStage);
      if (!result.text.trim()) {
        Alert.alert(
          "لم يُعثر على نص واضح",
          "جرّب صورة أوضح، أو ملف PDF يحتوي نصاً قابلاً للقراءة.",
        );
        reportStage("لم يُستخرج نص من الملف.");
        return;
      }
      const correctedText = repairArabicOcrText(result.text);
      setRawText(correctedText);
      setConfidence(result.confidence);
      setPages(result.pages);
      setReview(parseInvoiceText(correctedText));
      reportStage("اكتمل الاستخراج. راجع الحقول وصححها قبل الحفظ.");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "حدث خطأ أثناء قراءة الفاتورة.";
      Alert.alert(
        "تعذر استخراج الفاتورة",
        "آخر مرحلة: " +
          lastStage +
          "\n\n" +
          message +
          "\n\nأعد المحاولة. إذا تكرر الخطأ، أرسل لنا نص هذه الرسالة لتحديد موضع التعطل.",
      );
    } finally {
      void writeStoredJson("ocr-last-stage", "");
      setProcessing(false);
    }
  };

  const copyFullText = async () => {
    const textToCopy = viewing?.rawText ?? "";
    if (!textToCopy.trim()) {
      Alert.alert("لا يوجد نص", "لا يوجد نص لنسخه.");
      return;
    }
    try {
      await Clipboard.setStringAsync(textToCopy);
      Alert.alert("تم النسخ", "تم نسخ النص الكامل للفاتورة.");
    } catch {
      Alert.alert("تعذر النسخ", "لم يتمكن التطبيق من نسخ النص.");
    }
  };
  const update = (key: Exclude<keyof InvoiceFields, "items">, value: string) =>
    setReview((current) => (current ? { ...current, [key]: value } : current));
  function updateItem<K extends keyof InvoiceItemFields>(
    index: number,
    key: K,
    value: InvoiceItemFields[K],
  ) {
    setReview((current) =>
      current
        ? {
            ...current,
            items: current.items.map((item, i) =>
              i === index ? { ...item, [key]: value } : item,
            ),
          }
        : current,
    );
  }
  const saveInvoice = async (addToWallet: boolean, confirmed = false) => {
    if (!selected || !review) return;
    const items = review.items ?? [];
    const validation = validateInvoice(review);
    if (addToWallet && validation.errors.length) {
      Alert.alert("بيانات الفاتورة غير صالحة", validation.errors.join("\n"));
      return;
    }
    // Archive-only saving keeps the invoice itself, so problems are shown
    // for explicit confirmation instead of blocking; wallet adds already
    // returned above on errors, leaving only warnings to confirm.
    const confirmMessages = addToWallet
      ? validation.warnings
      : [...validation.errors, ...validation.warnings];
    if (!confirmed && confirmMessages.length) {
      Alert.alert("تحقق قبل الحفظ", confirmMessages.join("\n"), [
        { text: "مراجعة وتصحيح", style: "cancel" },
        {
          text: "حفظ رغم التحذير",
          onPress: () => void saveInvoice(addToWallet, true),
        },
      ]);
      return;
    }
    const id = String(Date.now());
    let savedUri = "";
    try {
      const extension =
        selected.type === "pdf"
          ? "pdf"
          : (selected.name
              .split(".")
              .pop()
              ?.toLowerCase()
              .match(/^(png|webp|jpg|jpeg)$/)?.[1] ?? "jpg");
      const sourceFile = new File(selected.uri);
      const destination = new File(
        Paths.document,
        "invoice-" + id + "." + extension,
      );
      await sourceFile.copy(destination);
      savedUri = destination.uri;
      const record: InvoiceRecord = {
        ...review,
        id,
        fileName: selected.name,
        fileUri: savedUri,
        fileType: selected.type,
        rawText,
        confidence,
        pages,
        createdAt: new Date().toISOString(),
      };
      const nextInvoices = [record, ...invoices];
      let nextWallet: WalletRecord[] | undefined;
      if (addToWallet) {
        const wallet = await loadWallet();
        const walletItems: WalletRecord[] = items.map((item, index) => ({
          id: "invoice-" + id + "-" + index,
          name: (item.name || review.merchant || "مقتنى من فاتورة").trim(),
          metal: item.metal,
          grade: number(item.grade),
          weight: number(item.weight),
          buyPrice: number(item.total),
          buyDate: review.invoiceDate || "",
          buyDateUnknown: !review.invoiceDate,
          buyPriceApprox: false,
          makingCost: number(item.makingCost),
          taxAmount: number(item.taxAmount),
          source: "purchase",
          kind: item.kind,
          zakatEnabled: true,
        }));
        nextWallet = [...walletItems, ...wallet];
      }
      await saveInvoicesAndWallet(nextInvoices, nextWallet);
      setInvoices(nextInvoices);
      setSelected(null);
      setReview(null);
      setRawText("");
      setProgress("");
      Alert.alert(
        "تم الحفظ",
        addToWallet
          ? "حُفظت الفاتورة وأُضيفت " +
              items.length +
              " قطعة مستقلة إلى المحفظة المحلية."
          : "حُفظت الفاتورة في الأرشيف المحلي فقط.",
      );
    } catch (error) {
      if (savedUri) {
        try {
          new File(savedUri).delete();
        } catch {}
      }
      Alert.alert(
        "تعذر الحفظ",
        "لم يتم حفظ الفاتورة. لم نغيّر المحفظة. حاول مرة أخرى.",
      );
    }
  };
  const deleteInvoice = (record: InvoiceRecord) =>
    Alert.alert(
      "حذف الفاتورة",
      "سيتم حذف سجل الفاتورة ونسختها المحلية من هذا الجهاز.",
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "حذف",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                const next = invoices.filter((item) => item.id !== record.id);
                await saveInvoices(next);
                setInvoices(next);
                try {
                  new File(record.fileUri).delete();
                } catch {}
                if (viewing?.id === record.id) setViewing(null);
              } catch {
                Alert.alert("تعذر الحذف", "حاول مرة أخرى.");
              }
            })();
          },
        },
      ],
    );

  const itemTotals = (review?.items ?? []).reduce(
    (sum, item) => sum + number(item.total),
    0,
  );
  const roundingHalala =
    review && review.items?.length
      ? Math.round((number(review.total) - itemTotals) * 100)
      : 0;
  const fieldInput = (
    key: Exclude<keyof InvoiceFields, "items">,
    label: string,
    keyboardType: "default" | "decimal-pad" | "numeric" = "default",
    placeholder = "",
  ) => (
    <Field
      label={label}
      value={review?.[key] ?? ""}
      onChange={(value) => update(key, value)}
      keyboardType={keyboardType}
      placeholder={placeholder || "لم يتم التعرف تلقائياً؛ أدخل القيمة"}
    />
  );
  return (
    <View>
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.eyebrow}>إدارة المشتريات</Text>
          <Text style={s.title}>الفواتير والمشتريات</Text>
          <Text style={s.subtitle}>
            اقرأ فواتير الذهب والفضة وراجع بياناتها قبل الحفظ.
          </Text>
        </View>
        <View style={s.headerIcon}>
          <Ionicons name="receipt-outline" size={24} color={C.gold} />
        </View>
      </View>
      <View style={s.card}>
        <Text style={s.cardTitle}>إضافة فاتورة جديدة</Text>
        <Text style={s.note}>
          اختر صورة من المعرض أو التقط صورة أو استورد ملف PDF. تتم قراءة المحتوى
          داخل الجهاز ولا تُرفع صور الفواتير إلى أي خادم.
        </Text>
        <View style={s.buttonRow}>
          <Button
            grow
            label="تصوير فاتورة"
            icon="camera-outline"
            onPress={() => void takePhoto()}
          />
          <Button
            grow
            label="اختيار صورة"
            icon="image-outline"
            onPress={() => void pickImage()}
            secondary
          />
        </View>
        <Button
          grow
          label="اختيار ملف PDF"
          icon="document-text-outline"
          onPress={() => void pickPdf()}
          secondary
        />
        {selected && (
          <View style={s.selected}>
            <Ionicons
              name={
                selected.type === "pdf"
                  ? "document-text-outline"
                  : "image-outline"
              }
              size={20}
              color={C.gold}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.white}>{selected.name}</Text>
              <Text style={s.muted}>
                {selected.type === "pdf" ? "ملف PDF" : "صورة فاتورة"}
                {selected.size
                  ? " · " + (selected.size / 1024 / 1024).toFixed(1) + " MB"
                  : ""}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                setSelected(null);
                setReview(null);
                setRawText("");
                setProgress("");
              }}
            >
              <Ionicons name="close-circle-outline" size={20} color={C.muted} />
            </Pressable>
          </View>
        )}
        {!!selected && !review && (
          <Button
            grow
            label={processing ? "جارٍ الاستخراج…" : "استخراج البيانات ومراجعتها"}
            icon="scan-outline"
            onPress={() => void processFile()}
            disabled={processing}
          />
        )}
        {!!progress && <Text style={s.status}>{progress}</Text>}
        {processing && (
          <Text style={s.note}>
            قد يستغرق أول استخدام وقتاً إضافياً لتنزيل نموذج القراءة العربية
            والإنجليزية وتخزينه على الجهاز. يُعاد استخدامه لاحقاً.
          </Text>
        )}
      </View>
      {review && (
        <View style={s.card}>
          <Text style={s.cardTitle}>مراجعة البيانات المستخرجة</Text>
          <Text style={s.note}>
            الثقة التقريبية للتعرف: {(confidence * 100).toFixed(0)}% · الصفحات:{" "}
            {pages}. هذه القيم مقترحة آلياً؛ صححها قبل الحفظ.
          </Text>
          {fieldInput("merchant", "المتجر / اسم البائع")}
          {fieldInput("invoiceNumber", "رقم الفاتورة")}
          {fieldInput("invoiceDate", "تاريخ الفاتورة (ميلادي YYYY-MM-DD)")}
          <Text style={s.cardTitle}>
            القطع المكتشفة ({review.items?.length ?? 0})
          </Text>
          {(review.items ?? []).map((item, index) => (
            <View key={index} style={s.itemCard}>
              <View style={s.listHeader}>
                <Text style={s.cardTitle}>القطعة {index + 1}</Text>
                <Pressable
                  accessibilityLabel={"حذف القطعة " + (index + 1)}
                  onPress={() =>
                    setReview((current) =>
                      current
                        ? {
                            ...current,
                            items: (current.items ?? []).filter(
                              (_, i) => i !== index,
                            ),
                          }
                        : current,
                    )
                  }
                >
                  <Ionicons name="trash-outline" size={20} color={C.red} />
                </Pressable>
              </View>
              <Field
                label="اسم القطعة"
                value={item.name}
                onChange={(value) => updateItem(index, "name", value)}
              />
              <Choice
                label="المعدن"
                value={item.metal}
                options={[
                  { id: "gold", label: "ذهب" },
                  { id: "silver", label: "فضة" },
                ]}
                onChange={(value) =>
                  updateItem(index, "metal", value as "gold" | "silver")
                }
              />
              <Field
                label="العيار"
                value={item.grade}
                onChange={(value) => updateItem(index, "grade", value)}
                keyboardType="numeric"
              />
              {item.metal === "silver" && item.kind === "bar" && (
                <Text style={s.note}>
                  لم يظهر عيار الفضة في الفاتورة؛ القيمة 999 افتراضية وقابلة
                  للتعديل. تحقق من ختم السبيكة قبل الحفظ.
                </Text>
              )}
              <Field
                label="الوزن بالجرام"
                value={item.weight}
                onChange={(value) => updateItem(index, "weight", value)}
                keyboardType="decimal-pad"
              />
              <Field
                label="سعر القطعة بعد الخصم (ريال)"
                value={item.total}
                onChange={(value) => updateItem(index, "total", value)}
                keyboardType="decimal-pad"
              />
              <Field
                label="المصنعية (ريال)"
                value={item.makingCost}
                onChange={(value) => updateItem(index, "makingCost", value)}
                keyboardType="decimal-pad"
              />
              <Field
                label="الضريبة (ريال)"
                value={item.taxAmount}
                onChange={(value) => updateItem(index, "taxAmount", value)}
                keyboardType="decimal-pad"
              />
              <Choice
                label="نوع المقتنى"
                value={item.kind}
                options={[
                  { id: "jewelry", label: "مشغولات" },
                  { id: "bar", label: "سبيكة" },
                  { id: "lira", label: "ليرة" },
                  { id: "scrap", label: "كسر" },
                ]}
                onChange={(value) =>
                  updateItem(index, "kind", value as InvoiceItemFields["kind"])
                }
              />
            </View>
          ))}
          {fieldInput(
            "total",
            "إجمالي الفاتورة المدفوع شامل الضريبة (ريال)",
            "decimal-pad",
          )}
          {!!review.items?.length && Math.abs(roundingHalala) === 1 && (
            <Text style={s.note}>
              فرق تقريب محاسبي: هللة واحدة بين مجموع أسعار القطع وإجمالي
              الفاتورة. سيُحفظ إجمالي الفاتورة كما ورد في المستند.
            </Text>
          )}
          {!!review.items?.length &&
            number(review.total) > 0 &&
            Math.abs(roundingHalala) > 1 && (
              <Text style={s.warningNote}>
                تنبيه: مجموع أسعار القطع {money(itemTotals)} ر.س لا يساوي إجمالي
                الفاتورة {money(number(review.total))} ر.س (الفرق{" "}
                {money(Math.abs(number(review.total) - itemTotals))} ر.س). قد
                توجد قطعة زائدة أو ناقصة؛ راجع القطع أو احذف الزائدة قبل الحفظ.
              </Text>
            )}
          <View style={s.divider} />
          <Text style={s.cardTitle}>النص المستخرج</Text>
          <Text style={s.extracted} numberOfLines={9}>
            {rawText}
          </Text>
          <Button
            grow
            label="عرض النص كاملاً"
            icon="document-text-outline"
            onPress={() =>
              setViewing({
                id: "preview",
                fileName: selected?.name ?? "",
                fileUri: selected?.uri ?? "",
                fileType: selected?.type ?? "image",
                rawText,
                confidence,
                pages,
                createdAt: "",
                ...review,
              })
            }
            secondary
          />
          <View style={s.divider} />
          <Button
            grow
            label="حفظ الفاتورة في الأرشيف فقط"
            icon="save-outline"
            onPress={() => void saveInvoice(false)}
          />
          <Text style={s.note}>
            ستُضاف كل قطعة كسجل مستقل وبنوع المقتنى المحدد داخل بطاقتها.
          </Text>
          <Button
            grow
            label="حفظ الفاتورة وإضافة القطعة للمحفظة"
            icon="wallet-outline"
            onPress={() => void saveInvoice(true)}
            secondary
          />
          <Text style={s.note}>
            لن تُضاف أي قطعة إلى المحفظة إلا عند ضغط زر الإضافة أعلاه. لا توجد
            خانة للفصوص؛ سجل المقتنيات يعتمد وزن الذهب الصافي.
          </Text>
        </View>
      )}
      <View style={s.card}>
        <View style={s.listHeader}>
          <Text style={s.cardTitle}>أرشيف الفواتير</Text>
          <Text style={s.count}>{invoices.length}</Text>
        </View>
        {!loaded ? (
          <Text style={s.note}>جارٍ تحميل الأرشيف المحلي…</Text>
        ) : invoices.length === 0 ? (
          <Text style={s.note}>لا توجد فواتير محفوظة حتى الآن.</Text>
        ) : (
          invoices.map((record) => (
            <View key={record.id} style={s.invoiceRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.white}>
                  {record.merchant || record.fileName}
                </Text>
                <Text style={s.muted}>
                  {record.items?.length
                    ? "عدد القطع: " + record.items.length
                    : (record.metal === "gold" ? "ذهب" : "فضة") +
                      (record.grade ? " · عيار " + record.grade : "") +
                      (record.weight ? " · " + record.weight + " جم" : "")}
                </Text>
                <Text style={s.muted}>
                  {record.invoiceDate || "التاريخ غير معروف"}
                  {number(record.total) > 0
                    ? " · " + money(number(record.total)) + " ر.س"
                    : ""}
                </Text>
              </View>
              <View style={s.rowActions}>
                <Pressable onPress={() => setViewing(record)}>
                  <Ionicons name="eye-outline" size={20} color={C.gold} />
                </Pressable>
                <Pressable onPress={() => deleteInvoice(record)}>
                  <Ionicons name="trash-outline" size={20} color={C.red} />
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>
      <Text style={s.footer}>
        الخصوصية: الفواتير والنصوص والمقتنيات تُحفظ محلياً على هذا الجهاز. حذف
        التطبيق أو بياناته قد يؤدي إلى فقدانها. نموذج OCR يُنزّل مرة واحدة عند أول
        استخدام ثم يُعاد استخدامه محلياً.
      </Text>
      <Modal
        visible={!!viewing}
        transparent
        animationType="fade"
        onRequestClose={() => setViewing(null)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modal}>
            <View style={s.listHeader}>
              <Text style={s.cardTitle}>النص الكامل للفاتورة</Text>
              <View style={s.modalActions}>
                <Pressable
                  style={s.copyButton}
                  onPress={() => void copyFullText()}
                >
                  <Ionicons name="copy-outline" size={16} color={C.gold} />
                  <Text style={s.copyText}>نسخ النص</Text>
                </Pressable>
                <Pressable onPress={() => setViewing(null)}>
                  <Ionicons name="close" size={22} color={C.muted} />
                </Pressable>
              </View>
            </View>
            <ScrollView>
              {viewing?.fileType === "image" && viewing.fileUri ? (
                <Image
                  source={{ uri: viewing.fileUri }}
                  style={s.invoiceImage}
                  resizeMode="contain"
                />
              ) : null}
              {(viewing?.items ?? []).map((item, index) => (
                <Text key={index} style={s.extracted}>
                  {index + 1}. {item.name} —{" "}
                  {item.metal === "gold" ? "ذهب" : "فضة"}
                  {item.grade ? " عيار " + item.grade : ""}
                  {item.weight ? " · " + item.weight + " جم" : ""}
                  {item.total ? " · " + item.total + " ر.س" : ""}
                  {item.makingCost
                    ? " · مصنعية " + item.makingCost + " ر.س"
                    : ""}
                  {item.taxAmount ? " · ضريبة " + item.taxAmount + " ر.س" : ""}
                </Text>
              ))}
              <Text selectable style={s.extracted}>
                {viewing?.rawText}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
const s = themedStyles(() =>
  StyleSheet.create({
    header: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 7,
      marginBottom: 10,
    },
    headerIcon: {
      width: 46,
      height: 46,
      borderRadius: 15,
      backgroundColor: C.panel2,
      alignItems: "center",
      justifyContent: "center",
    },
    eyebrow: { color: C.gold, fontSize: 10, textAlign: "right" },
    title: {
      color: C.text,
      fontSize: 23,
      fontWeight: "800",
      textAlign: "right",
      marginTop: 4,
    },
    subtitle: {
      color: C.muted,
      fontSize: 11,
      textAlign: "right",
      marginTop: 5,
      lineHeight: 17,
    },
    card: {
      backgroundColor: C.panel,
      borderColor: C.line,
      borderWidth: 1,
      borderRadius: 17,
      padding: 9,
      marginBottom: 8,
    },
    cardTitle: {
      color: C.text,
      fontSize: 14,
      fontWeight: "800",
      textAlign: "right",
      marginBottom: 5,
    },
    note: {
      color: C.muted,
      fontSize: 10,
      textAlign: "right",
      lineHeight: 17,
      marginTop: 6,
      marginBottom: 4,
    },
    warningNote: {
      color: C.red,
      fontSize: 11,
      fontWeight: "700",
      textAlign: "right",
      lineHeight: 18,
      marginTop: 6,
      marginBottom: 4,
    },
    buttonRow: { flexDirection: "row-reverse", gap: 5 },
    selected: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      padding: 7,
      backgroundColor: C.panel2,
      borderRadius: 12,
      marginTop: 7,
    },
    white: { color: C.text, fontSize: 12, textAlign: "right" },
    muted: { color: C.muted, fontSize: 10, textAlign: "right", marginTop: 4 },
    status: {
      color: C.gold,
      fontSize: 11,
      textAlign: "right",
      marginTop: 6,
      lineHeight: 18,
    },
    divider: { height: 1, backgroundColor: C.line, marginVertical: 7 },
    invoiceImage: {
      width: "100%",
      height: 320,
      borderRadius: 12,
      marginVertical: 5,
      backgroundColor: C.bg,
    },
    extracted: {
      color: C.text,
      fontSize: 11,
      lineHeight: 19,
      textAlign: "right",
      writingDirection: "rtl",
      marginVertical: 5,
    },
    listHeader: {
      flexDirection: "row-reverse",
      alignItems: "center",
      justifyContent: "space-between",
    },
    count: { color: C.gold, fontWeight: "800" },
    invoiceRow: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 6,
      paddingVertical: 7,
      borderTopWidth: 1,
      borderColor: C.line,
    },
    rowActions: { flexDirection: "row-reverse", gap: 10, paddingHorizontal: 5 },
    itemCard: {
      borderWidth: 1,
      borderColor: C.line,
      borderRadius: 12,
      padding: 6,
      marginTop: 7,
      backgroundColor: C.panel2,
    },
    footer: {
      color: C.muted,
      fontSize: 10,
      textAlign: "right",
      lineHeight: 18,
      marginVertical: 5,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: "#000B",
      justifyContent: "center",
      padding: 11,
    },
    modal: {
      maxHeight: "80%",
      backgroundColor: C.panel,
      borderColor: C.line,
      borderWidth: 1,
      borderRadius: 18,
      padding: 10,
    },
    modalActions: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 9,
    },
    copyButton: {
      flexDirection: "row-reverse",
      alignItems: "center",
      gap: 5,
      paddingVertical: 4,
      paddingHorizontal: 6,
      borderRadius: 9,
      backgroundColor: C.panel2,
      borderWidth: 1,
      borderColor: C.line,
    },
    copyText: { color: C.gold, fontSize: 11, fontWeight: "800" },
  }),
);
