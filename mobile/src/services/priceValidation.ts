export type Metal = "gold" | "silver";
export type MetalPriceRow = {
  metal: Metal;
  ts: string;
  price_usd_oz: number;
  created_at?: string;
};
const PRICE_BOUNDS: Record<Metal, { min: number; max: number }> = {
  gold: { min: 100, max: 20000 },
  silver: { min: 1, max: 1000 },
};
export function parseMetalPriceRow(
  value: unknown,
  expectedMetal: Metal,
  now: number = Date.now(),
): MetalPriceRow {
  if (!value || typeof value !== "object")
    throw new Error("بيانات السعر غير صالحة");
  const row = value as Record<string, unknown>,
    rawPrice = row.price_usd_oz,
    price =
      typeof rawPrice === "number" || typeof rawPrice === "string"
        ? Number(rawPrice)
        : NaN,
    timestamp = typeof row.ts === "string" ? row.ts : "";
  const bounds = PRICE_BOUNDS[expectedMetal];
  if (
    row.metal !== expectedMetal ||
    !Number.isFinite(price) ||
    price < bounds.min ||
    price > bounds.max ||
    !timestamp ||
    !Number.isFinite(Date.parse(timestamp)) ||
    Date.parse(timestamp) > now + 15 * 60_000
  )
    throw new Error(
      "بيانات سعر " +
        (expectedMetal === "gold" ? "الذهب" : "الفضة") +
        " غير مكتملة أو غير صالحة",
    );
  return {
    metal: expectedMetal,
    ts: timestamp,
    price_usd_oz: price,
    created_at: typeof row.created_at === "string" ? row.created_at : undefined,
  };
}
