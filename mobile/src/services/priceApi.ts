import {
  parseMetalPriceRow,
  type Metal,
  type MetalPriceRow,
} from "./priceValidation";

export type PriceApiOptions = {
  supabaseUrl: string;
  publishableKey: string;
  timeoutMs?: number;
  maxAttempts?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

const isRetryableStatus = (status: number) => status === 429 || status >= 500;
const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function fetchLatestMetalPrice(
  metal: Metal,
  options: PriceApiOptions,
): Promise<MetalPriceRow> {
  const { supabaseUrl, publishableKey } = options;
  const timeoutMs = options.timeoutMs ?? 10_000,
    maxAttempts = options.maxAttempts ?? 3,
    baseDelayMs = options.baseDelayMs ?? 400;
  const fetchImpl = options.fetchImpl ?? fetch,
    sleep = options.sleep ?? defaultSleep;
  if (!supabaseUrl || !publishableKey)
    throw new Error("إعدادات مصدر الأسعار غير مكتملة");
  const url =
    supabaseUrl.replace(/\/$/, "") +
    "/rest/v1/metal_hourly_prices?select=metal,ts,price_usd_oz,created_at&metal=eq." +
    metal +
    "&order=ts.desc&limit=1";
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController(),
      timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { apikey: publishableKey, Accept: "application/json" },
      });
      if (!response.ok) {
        const error = new Error(
          "تعذر جلب أسعار " +
            (metal === "gold" ? "الذهب" : "الفضة") +
            " (" +
            response.status +
            ")",
        );
        if (!isRetryableStatus(response.status) || attempt === maxAttempts)
          throw error;
        lastError = error;
      } else {
        const rows: unknown = await response.json();
        if (!Array.isArray(rows) || rows.length === 0)
          throw new Error("لا توجد بيانات سعر متاحة");
        return parseMetalPriceRow(rows[0], metal);
      }
    } catch (error) {
      lastError = error;
      const retryable =
        error instanceof Error &&
        (error.name === "AbortError" ||
          error.name === "TypeError" ||
          /network|fetch|timeout/i.test(error.message));
      if (!retryable || attempt === maxAttempts) {
        if (error instanceof Error && error.name === "AbortError")
          throw new Error("انتهت مهلة الاتصال بمصدر الأسعار");
        throw error;
      }
    } finally {
      clearTimeout(timeout);
    }
    await sleep(baseDelayMs * Math.pow(2, attempt - 1));
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("تعذر الاتصال بمصدر الأسعار");
}
