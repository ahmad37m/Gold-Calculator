import assert from "node:assert/strict";
import {
  computeFairPrice,
  derivePiecePrice,
  ringSizeForDiameter,
  portfolioItemRawValue,
  zakatItemValue,
} from "./gold";

const jewelry = computeFairPrice({
  metal: "gold",
  grade: 21,
  pieceType: "ring",
  weight: 10,
  gramPrice: 500,
  mfgPerGram: 25,
  vatRate: 0.15,
});
assert.equal(jewelry.metalCost, 5000);
assert.equal(jewelry.mfgCost, 250);
assert.equal(jewelry.vatAmt, 788);
assert.equal(jewelry.fairPrice, 6038);
assert.equal(jewelry.exempt, false);

const goldBar = computeFairPrice({
  metal: "gold",
  grade: 24,
  pieceType: "bar",
  weight: 10,
  gramPrice: 600,
  vatRate: 0.15,
});
assert.equal(goldBar.exempt, true);
assert.equal(goldBar.vatAmt, 0);
assert.equal(goldBar.fairPrice, 6000);

const goldJewelry24 = computeFairPrice({
  metal: "gold",
  grade: 24,
  pieceType: "ring",
  weight: 10,
  gramPrice: 600,
  vatRate: 0.15,
});
assert.equal(goldJewelry24.exempt, false);
assert.equal(goldJewelry24.fairPrice, 6900);

const silverBar = computeFairPrice({
  metal: "silver",
  grade: 999,
  pieceType: "bar",
  weight: 100,
  gramPrice: 4,
  vatRate: 0.15,
});
assert.equal(silverBar.exempt, true);
assert.equal(silverBar.vatAmt, 0);

const total = derivePiecePrice({
  priceSource: "total",
  totalInput: 1150,
  gramInput: 0,
  weight: 1,
  taxInclusive: true,
  vatRate: 15,
  exempt: false,
});
assert.ok(Math.abs((total.preTax ?? 0) - 1000) < 1e-9);
assert.ok(Math.abs((total.fullPrice ?? 0) - 1150) < 1e-9);
assert.ok(Math.abs((total.tax ?? 0) - 150) < 1e-9);

const ring = ringSizeForDiameter(17.3);
assert.equal(ring?.us, "7");
assert.equal(ring?.eu, "54");

assert.equal(
  portfolioItemRawValue(
    { metal: "gold", grade: 21, weight: 10 },
    { 21: 500 },
    {},
  ),
  5000,
);
assert.equal(
  zakatItemValue(
    { metal: "gold", grade: 21, weight: 10, kind: "ring" },
    { 21: 500 },
    {},
  ),
  5000,
);
assert.ok(
  jewelry.sellMin <= jewelry.sellPrice && jewelry.sellPrice <= jewelry.sellHigh,
);

console.log(
  "Gold domain checks passed: fair price, VAT exemptions, VAT-inclusive total, ring sizing and portfolio/zakat values.",
);
