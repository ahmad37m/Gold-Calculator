import { parseMetalPriceRow } from "./priceValidation";
function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}
const gold = parseMetalPriceRow(
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: 4200 },
  "gold",
);
assert(gold.price_usd_oz === 4200, "valid gold row should be parsed");
for (const bad of [
  { metal: "silver", ts: "2026-12-10T10:00:00Z", price_usd_oz: 4200 },
  { metal: "gold", ts: "invalid-date", price_usd_oz: 4200 },
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: 0 },
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: "NaN" },
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: true },
]) {
  let rejected = false;
  try {
    parseMetalPriceRow(bad, "gold");
  } catch {
    rejected = true;
  }
  assert(rejected, "invalid price row must be rejected");
}
for (const bad of [
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: 50 },
  { metal: "gold", ts: "2026-12-10T10:00:00Z", price_usd_oz: 99999 },
  { metal: "silver", ts: "2026-12-10T10:00:00Z", price_usd_oz: 4200 },
]) {
  let rejected = false;
  try {
    parseMetalPriceRow(
      bad,
      bad.metal as "gold" | "silver",
      Date.parse("2026-12-10T11:00:00Z"),
    );
  } catch {
    rejected = true;
  }
  assert(rejected, "out-of-bounds price must be rejected");
}
let futureRejected = false;
try {
  parseMetalPriceRow(
    { metal: "gold", ts: "2027-01-01T00:00:00Z", price_usd_oz: 4200 },
    "gold",
    Date.parse("2026-12-10T11:00:00Z"),
  );
} catch {
  futureRejected = true;
}
assert(futureRejected, "future-dated price must be rejected");
console.log("Price row validation tests passed");
