import assert from "node:assert/strict";
import {
  alertTriggered,
  chartHeights,
  hawlDates,
  profitLoss,
  savingsPlan,
} from "./features";

const alert = {
  id: "1",
  metal: "gold" as const,
  direction: "above" as const,
  target: 500,
  enabled: true,
};
assert.equal(alertTriggered(alert, 499, null), false);
assert.equal(alertTriggered(alert, 500, null), true);
assert.equal(
  alertTriggered({ ...alert, direction: "below", target: 480 }, 479, null),
  true,
);
assert.equal(alertTriggered({ ...alert, triggeredAt: "x" }, 600, null), false);

const plan = savingsPlan({
  weightGrams: 10,
  pricePerGram: 500,
  makingPerGram: 20,
  vatPercent: 15,
  saved: 980,
  months: 10,
  monthly: 500,
});
assert.equal(Math.round(plan.targetCost), 5980);
assert.equal(Math.round(plan.remaining), 5000);
assert.equal(Math.round(plan.monthlyNeeded), 500);
assert.equal(plan.monthsNeeded, 10);

const pl = profitLoss(1000, 1250);
assert.equal(pl.diff, 250);
assert.equal(pl.percent, 25);

const hawl = hawlDates("2026-01-01");
assert.ok(hawl);
assert.equal(hawl.due.toISOString().slice(0, 10), "2026-12-21");
assert.equal(hawl.remind.toISOString().slice(0, 10), "2026-11-21");

assert.deepEqual(chartHeights([100, 110], 90), [4, 90]);
console.log("Feature logic tests passed");
