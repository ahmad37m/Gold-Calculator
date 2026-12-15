import AsyncStorage from "@react-native-async-storage/async-storage";
import type { InvoiceFields } from "../domain/invoiceParser";
import type { Metal } from "../domain/gold";

export const WALLET_KEY = "gold-calculator.wallet.v1";
// Raw invalid wallet entries are preserved here, never silently discarded.
export const WALLET_QUARANTINE_KEY = "gold-calculator.wallet.quarantine.v1";
export const INVOICE_KEY = "gold-calculator.invoices.v1";
export const REMINDER_KEY = "gold-calculator.reminders.v1";
export const SETTINGS_KEY = "gold-calculator.settings.v1";

export type WalletItem = {
  id: string;
  name: string;
  metal: Metal;
  grade: number;
  weight: number;
  buyPrice: number;
  buyDate: string;
  buyDateUnknown?: boolean;
  buyPriceApprox?: boolean;
  makingCost: number;
  taxAmount: number;
  source: "purchase" | "gift" | "inheritance";
  kind: "jewelry" | "bar" | "lira" | "scrap";
  zakatEnabled: boolean;
};
export type Reminder = {
  id: string;
  title: string;
  date: string;
  note: string;
  enabled: boolean;
  notificationId?: string;
};
export type AppSettings = {
  zakatMethod: string;
  nisab: string;
  currency: string;
  notifications: boolean;
};
export type InvoiceRecord = InvoiceFields & {
  id: string;
  fileName: string;
  fileUri: string;
  fileType: "image" | "pdf";
  rawText: string;
  confidence: number;
  pages: number;
  createdAt: string;
};
export const DEFAULT_SETTINGS: AppSettings = {
  zakatMethod: "all",
  nisab: "silver",
  currency: "SAR",
  notifications: true,
};

const obj = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;
const str = (v: unknown, fallback = "") =>
  typeof v === "string" ? v : fallback;
const num = (v: unknown) => {
  const n = typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const bool = (v: unknown, fallback = false) =>
  typeof v === "boolean" ? v : fallback;
const oneOf = <T extends string>(
  v: unknown,
  allowed: readonly T[],
  fallback: T,
): T =>
  typeof v === "string" && (allowed as readonly string[]).includes(v)
    ? (v as T)
    : fallback;

export type InvalidWalletEntry = {
  index: number;
  reason: string;
  raw: unknown;
};
export type WalletLoadResult = {
  items: WalletItem[];
  invalid: InvalidWalletEntry[];
  /** True when the stored payload itself was unreadable (bad JSON/shape). */
  corrupted: boolean;
};

/**
 * Validate persisted wallet data. Valid items are returned alongside every
 * invalid entry with its reason and raw value, so nothing is silently lost.
 */
export function parseWalletDetailed(value: unknown): WalletLoadResult {
  if (value === null || value === undefined)
    return { items: [], invalid: [], corrupted: false };
  if (!Array.isArray(value))
    return {
      items: [],
      invalid: [{ index: -1, reason: "بيانات المحفظة ليست قائمة", raw: value }],
      corrupted: true,
    };
  const items: WalletItem[] = [];
  const invalid: InvalidWalletEntry[] = [];
  value.forEach((entry, index) => {
    const x = obj(entry);
    if (!x || !str(x.id)) {
      invalid.push({ index, reason: "سجل ناقص أو بلا معرّف", raw: entry });
      return;
    }
    const metal = oneOf(x.metal, ["gold", "silver"] as const, "gold");
    const grade = num(x.grade);
    const validGrades = metal === "gold" ? [24, 22, 21, 18] : [999, 925];
    if (x.metal !== "gold" && x.metal !== "silver") {
      invalid.push({ index, reason: "نوع معدن غير معروف", raw: entry });
      return;
    }
    if (!validGrades.includes(grade)) {
      invalid.push({
        index,
        reason: `عيار غير مدعوم في السعودية: ${String(x.grade)}`,
        raw: entry,
      });
      return;
    }
    if (!(num(x.weight) > 0)) {
      invalid.push({ index, reason: "وزن غير صالح", raw: entry });
      return;
    }
    items.push({
      id: str(x.id),
      name: str(x.name, "قطعة"),
      metal,
      grade,
      weight: num(x.weight),
      buyPrice: Math.max(0, num(x.buyPrice)),
      buyDate: str(x.buyDate),
      buyDateUnknown: bool(x.buyDateUnknown),
      buyPriceApprox: bool(x.buyPriceApprox),
      makingCost: Math.max(0, num(x.makingCost)),
      taxAmount: Math.max(0, num(x.taxAmount)),
      source: oneOf(
        x.source,
        ["purchase", "gift", "inheritance"] as const,
        "purchase",
      ),
      kind: oneOf(
        x.kind,
        ["jewelry", "bar", "lira", "scrap"] as const,
        "jewelry",
      ),
      zakatEnabled: bool(x.zakatEnabled, true),
    });
  });
  return { items, invalid, corrupted: false };
}

export function parseWalletItems(value: unknown): WalletItem[] {
  return parseWalletDetailed(value).items;
}

export function parseReminders(value: unknown): Reminder[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const x = obj(entry);
    if (!x || !str(x.id) || !/^\d{4}-\d{2}-\d{2}$/.test(str(x.date))) return [];
    return [
      {
        id: str(x.id),
        title: str(x.title),
        date: str(x.date),
        note: str(x.note),
        enabled: bool(x.enabled, true),
        notificationId:
          typeof x.notificationId === "string" ? x.notificationId : undefined,
      },
    ];
  });
}

export function parseSettings(value: unknown): AppSettings {
  const x = obj(value) ?? {};
  return {
    zakatMethod: oneOf(x.zakatMethod, ["all", "investment"] as const, "all"),
    nisab: oneOf(x.nisab, ["gold", "silver"] as const, "silver"),
    currency: str(x.currency, "SAR") || "SAR",
    notifications: bool(x.notifications, true),
  };
}

export function parseInvoices(value: unknown): InvoiceRecord[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const x = obj(entry);
    if (!x || !str(x.id)) return [];
    return [x as unknown as InvoiceRecord];
  });
}

async function loadJson(key: string): Promise<unknown> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
async function quarantineInvalidWalletEntries(
  invalid: InvalidWalletEntry[],
): Promise<void> {
  if (!invalid.length) return;
  const existing = await loadJson(WALLET_QUARANTINE_KEY);
  const kept: unknown[] = Array.isArray(existing) ? existing : [];
  const seen = new Set(kept.map((entry) => JSON.stringify(entry)));
  for (const entry of invalid) {
    const record = {
      reason: entry.reason,
      raw: entry.raw,
      quarantinedAt: new Date().toISOString(),
    };
    const fingerprint = JSON.stringify({
      reason: entry.reason,
      raw: entry.raw,
    });
    if (
      !seen.has(fingerprint) &&
      !kept.some(
        (k) =>
          JSON.stringify({ reason: obj(k)?.reason, raw: obj(k)?.raw }) ===
          fingerprint,
      )
    ) {
      kept.push(record);
      seen.add(fingerprint);
    }
  }
  await AsyncStorage.setItem(WALLET_QUARANTINE_KEY, JSON.stringify(kept));
}

/**
 * Load the wallet without ever overwriting the original stored data.
 * Invalid entries are quarantined (raw, under a separate key) and reported
 * to the caller so the UI can warn the user instead of dropping them silently.
 */
export async function loadWalletDetailed(): Promise<WalletLoadResult> {
  const raw = await AsyncStorage.getItem(WALLET_KEY);
  if (!raw) return { items: [], invalid: [], corrupted: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const invalid = [
      { index: -1, reason: "بيانات المحفظة تالفة (JSON غير صالح)", raw },
    ];
    await quarantineInvalidWalletEntries(invalid);
    return { items: [], invalid, corrupted: true };
  }
  const result = parseWalletDetailed(parsed);
  await quarantineInvalidWalletEntries(result.invalid);
  return result;
}
export const loadWallet = async () => (await loadWalletDetailed()).items;
export const loadInvoices = async () =>
  parseInvoices(await loadJson(INVOICE_KEY));
export const loadReminders = async () =>
  parseReminders(await loadJson(REMINDER_KEY));
export const loadSettings = async () =>
  parseSettings(await loadJson(SETTINGS_KEY));
export const saveWallet = async (items: WalletItem[]) => {
  // Protect any invalid entries still in storage before overwriting them.
  await loadWalletDetailed();
  await AsyncStorage.setItem(WALLET_KEY, JSON.stringify(items));
};
export const saveInvoices = (items: InvoiceRecord[]) =>
  AsyncStorage.setItem(INVOICE_KEY, JSON.stringify(items));
export const saveReminders = (items: Reminder[]) =>
  AsyncStorage.setItem(REMINDER_KEY, JSON.stringify(items));
export const saveSettings = (settings: AppSettings) =>
  AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
// Atomic write so an invoice and its wallet items are never half-saved.
export const saveInvoicesAndWallet = async (
  invoices: InvoiceRecord[],
  wallet?: WalletItem[],
) => {
  if (wallet) await loadWalletDetailed();
  return AsyncStorage.multiSet(
    wallet
      ? [
          [INVOICE_KEY, JSON.stringify(invoices)],
          [WALLET_KEY, JSON.stringify(wallet)],
        ]
      : [[INVOICE_KEY, JSON.stringify(invoices)]],
  );
};
// Generic JSON access for other services (e.g. the price cache) so
// AsyncStorage is only touched inside this module.
export const readStoredJson = loadJson;
export const writeStoredJson = (key: string, value: unknown) =>
  AsyncStorage.setItem(key, JSON.stringify(value));

export type Backup = {
  app: "gold-calculator";
  version: 1;
  exportedAt: string;
  wallet: WalletItem[];
  invoices: InvoiceRecord[];
  reminders: Reminder[];
  settings: AppSettings;
};

export async function createBackup(): Promise<string> {
  const [wallet, invoices, reminders, settings] = await Promise.all([
    loadWallet(),
    loadInvoices(),
    loadReminders(),
    loadSettings(),
  ]);
  const backup: Backup = {
    app: "gold-calculator",
    version: 1,
    exportedAt: new Date().toISOString(),
    wallet,
    invoices,
    reminders,
    settings,
  };
  return JSON.stringify(backup);
}

/** Parse and validate a backup payload without writing anything. */
export function parseBackup(text: string): Backup {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error("النسخة الاحتياطية ليست JSON صالحاً");
  }
  const x = obj(value);
  if (!x || x.app !== "gold-calculator" || x.version !== 1) {
    throw new Error("هذه ليست نسخة احتياطية مدعومة من حاسبة الذهب");
  }
  if (
    !Array.isArray(x.wallet) ||
    !Array.isArray(x.invoices) ||
    !Array.isArray(x.reminders) ||
    !obj(x.settings)
  ) {
    throw new Error("النسخة الاحتياطية ناقصة أو تالفة؛ لم تُستبدل بياناتك");
  }
  if (parseWalletItems(x.wallet).length !== x.wallet.length) {
    throw new Error("تحتوي النسخة على قطع غير صالحة؛ لم تُستبدل محفظتك الحالية");
  }
  return {
    app: "gold-calculator",
    version: 1,
    exportedAt: str(x.exportedAt),
    wallet: parseWalletItems(x.wallet),
    invoices: parseInvoices(x.invoices),
    reminders: parseReminders(x.reminders),
    settings: parseSettings(x.settings),
  };
}

export async function restoreBackup(text: string): Promise<Backup> {
  const backup = parseBackup(text);
  await loadWalletDetailed();
  await AsyncStorage.multiSet([
    [WALLET_KEY, JSON.stringify(backup.wallet)],
    [INVOICE_KEY, JSON.stringify(backup.invoices)],
    [REMINDER_KEY, JSON.stringify(backup.reminders)],
    [SETTINGS_KEY, JSON.stringify(backup.settings)],
  ]);
  return backup;
}
