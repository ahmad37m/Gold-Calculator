import { readStoredJson, writeStoredJson } from "./storage";
import { type MetalPriceRow, type Metal } from "./priceValidation";
import { fetchLatestMetalPrice } from "./priceApi";

// Public client configuration. EXPO_PUBLIC values override the legacy defaults;
// these values are public in a mobile bundle and must never be service-role secrets.
const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  "https://uxirztyutpuqaprribwn.supabase.co"
).replace(/\/$/, "");
const SUPABASE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_KEY ||
  "sb_publishable_aQaijUyjeKq23sWrsyJruQ_DDp3RNbF";
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const CACHE_KEYS = {
  gold: "gold-calculator.price-cache.gold.v1",
  silver: "gold-calculator.price-cache.silver.v1",
} as const;
type CachedMetalPrice = {
  metal: Metal;
  pricePerGram: number;
  updatedAt: string;
};
export type LiveMetalPrices = {
  gold24: number | null;
  silver999: number | null;
  gold: Record<number, number>;
  silver: Record<number, number>;
  goldUpdatedAt: string | null;
  silverUpdatedAt: string | null;
  updatedAt: string | null;
  goldStale: boolean;
  silverStale: boolean;
  loading: boolean;
  error: string | null;
};
const round = (v: number, digits: number) => Number(v.toFixed(digits));
const toPricePerGram = (usdPerOunce: number) => (usdPerOunce * 3.75) / 31.1035;
function fromRow(row: MetalPriceRow): CachedMetalPrice {
  return {
    metal: row.metal,
    pricePerGram: toPricePerGram(row.price_usd_oz),
    updatedAt: row.ts,
  };
}
function isValidCache(value: unknown, metal: Metal): value is CachedMetalPrice {
  if (!value || typeof value !== "object") return false;
  const x = value as Record<string, unknown>;
  return (
    x.metal === metal &&
    typeof x.pricePerGram === "number" &&
    Number.isFinite(x.pricePerGram) &&
    x.pricePerGram > 0 &&
    typeof x.updatedAt === "string" &&
    Number.isFinite(Date.parse(x.updatedAt))
  );
}
async function readCache(metal: Metal): Promise<CachedMetalPrice | null> {
  try {
    const parsed = await readStoredJson(CACHE_KEYS[metal]);
    return isValidCache(parsed, metal) ? parsed : null;
  } catch {
    return null;
  }
}
async function writeCache(value: CachedMetalPrice): Promise<void> {
  try {
    await writeStoredJson(CACHE_KEYS[value.metal], value);
  } catch {
    /* Cache failure must not block live prices. */
  }
}
async function resolveMetal(metal: Metal): Promise<{
  value: CachedMetalPrice | null;
  stale: boolean;
  error: string | null;
}> {
  try {
    const value = fromRow(
      await fetchLatestMetalPrice(metal, {
        supabaseUrl: SUPABASE_URL,
        publishableKey: SUPABASE_PUBLISHABLE_KEY,
        timeoutMs: REQUEST_TIMEOUT_MS,
        maxAttempts: MAX_ATTEMPTS,
      }),
    );
    if (!Number.isFinite(value.pricePerGram) || value.pricePerGram <= 0)
      throw new Error("قيمة السعر المحوّلة غير صالحة");
    await writeCache(value);
    return { value, stale: false, error: null };
  } catch (error) {
    const cached = await readCache(metal);
    return {
      value: cached,
      stale: cached !== null,
      error: error instanceof Error ? error.message : "تعذر تحديث الأسعار",
    };
  }
}
const STALE_AFTER_MS = 3 * 60 * 60_000;
const isStale = (value: CachedMetalPrice | null, flag: boolean) =>
  flag ||
  (value !== null && Date.now() - Date.parse(value.updatedAt) > STALE_AFTER_MS);
function buildPrices(
  gold: CachedMetalPrice | null,
  silver: CachedMetalPrice | null,
  staleGoldFlag: boolean,
  staleSilverFlag: boolean,
  error: string | null,
  loading: boolean,
): LiveMetalPrices {
  const staleGold = isStale(gold, staleGoldFlag),
    staleSilver = isStale(silver, staleSilverFlag);
  const gold24 = gold ? round(gold.pricePerGram, 2) : null,
    silver999 = silver ? round(silver.pricePerGram, 3) : null;
  const goldGrades: Record<number, number> = {},
    silverGrades: Record<number, number> = {};
  if (gold24 !== null)
    for (const grade of [24, 22, 21, 18, 14])
      goldGrades[grade] = round((gold24 * grade) / 24, 2);
  if (silver999 !== null)
    for (const grade of [999, 925, 900, 800])
      silverGrades[grade] = round((silver999 * grade) / 999, 3);
  const dates = [gold?.updatedAt, silver?.updatedAt]
    .filter((x): x is string => Boolean(x))
    .sort();
  return {
    gold24,
    silver999,
    gold: goldGrades,
    silver: silverGrades,
    goldUpdatedAt: gold?.updatedAt ?? null,
    silverUpdatedAt: silver?.updatedAt ?? null,
    updatedAt: dates[dates.length - 1] ?? null,
    goldStale: staleGold,
    silverStale: staleSilver,
    loading,
    error,
  };
}
export async function loadCachedMetalPrices(): Promise<LiveMetalPrices> {
  const [gold, silver] = await Promise.all([
    readCache("gold"),
    readCache("silver"),
  ]);
  return buildPrices(gold, silver, gold !== null, silver !== null, null, true);
}
export async function fetchLiveMetalPrices(): Promise<LiveMetalPrices> {
  const [gold, silver] = await Promise.all([
      resolveMetal("gold"),
      resolveMetal("silver"),
    ]),
    errors = [gold.error, silver.error].filter((x): x is string => Boolean(x));
  return buildPrices(
    gold.value,
    silver.value,
    gold.stale,
    silver.stale,
    errors.length ? errors.join(" · ") : null,
    false,
  );
}

export type PriceHistoryPoint = { ts: string; pricePerGram: number };

export async function fetchPriceHistory(
  metal: Metal,
  days: number,
): Promise<PriceHistoryPoint[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const url =
    SUPABASE_URL +
    "/rest/v1/metal_hourly_prices?select=ts,price_usd_oz&metal=eq." +
    metal +
    "&ts=gte." +
    encodeURIComponent(since) +
    "&order=ts.asc&limit=1000";
  const response = await fetch(url, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Accept: "application/json" },
  });
  if (!response.ok) throw new Error("تعذر جلب تاريخ الأسعار");
  const rows: unknown = await response.json();
  if (!Array.isArray(rows)) return [];
  const points = rows.flatMap((row) => {
    const r = row as { ts?: unknown; price_usd_oz?: unknown };
    const price = Number(r.price_usd_oz);
    return typeof r.ts === "string" && price > 0
      ? [{ ts: r.ts, pricePerGram: toPricePerGram(price) }]
      : [];
  });
  // Downsample to at most 60 points for a readable chart.
  if (points.length <= 60) return points;
  const step = points.length / 60;
  return Array.from({ length: 60 }, (_, i) => points[Math.floor(i * step)]);
}
