import assert from "node:assert/strict";
import { analyzePurchase, analyzeUsedGoldSale } from "./workbook";

const purchase = analyzePurchase({
  gold24Price: 457.43,
  karat: 21,
  weight: 3.5,
  totalWithVat: 1675.9,
  vatRate: 0.15,
  pieceType: "ring",
});
assert.ok(Math.abs(purchase.karatPrice - 400.25125) < 1e-8);
assert.ok(Math.abs(purchase.pureGoldValue - 1400.879375) < 1e-8);
assert.ok(Math.abs(purchase.totalBeforeVat - 1457.3043478260872) < 1e-8);
assert.ok(Math.abs(purchase.vatAmount - 218.59565217391287) < 1e-8);
assert.ok(Math.abs(purchase.makingPerGram - 16.121420807453497) < 1e-8);
assert.equal(purchase.assessment, "green");
assert.ok(
  Math.abs(
    purchase.breakdown.gold.amount +
      purchase.breakdown.making.amount +
      purchase.breakdown.vat.amount -
      1675.9,
  ) < 1e-8,
);

const sale = analyzeUsedGoldSale({
  gold24Price: 534.46,
  karat: 21,
  grossWeight: 21.3,
  stonesWeight: 0,
  traderDeductionPerGram: 3,
  offeredTotal: 9800,
});
assert.equal(sale.netWeight, 21.3);
assert.ok(Math.abs(sale.rawKaratPrice - 467.6525) < 1e-8);
assert.ok(Math.abs(sale.expectedNet - 9897.09825) < 1e-8);
assert.equal(sale.assessment, "yellow");
assert.equal(
  analyzeUsedGoldSale({
    gold24Price: 534.46,
    karat: 21,
    grossWeight: 21.3,
    stonesWeight: 0,
    traderDeductionPerGram: 3,
    offeredTotal: 9700,
  }).assessment,
  "red",
);
const exemptBar = analyzePurchase({
  gold24Price: 600,
  karat: 24,
  weight: 10,
  totalWithVat: 6100,
  vatRate: 0.15,
  pieceType: "bar",
});
assert.equal(exemptBar.vatAmount, 0);
assert.equal(exemptBar.totalBeforeVat, 6100);
const belowMetal = analyzePurchase({
  gold24Price: 600,
  karat: 21,
  weight: 10,
  totalWithVat: 4000,
  vatRate: 0.15,
  pieceType: "ring",
});
assert.ok(belowMetal.makingPerGram < 0);
assert.equal(belowMetal.assessment, "red");
console.log(
  "Workbook regression checks passed: purchase sheet and used-gold sale sheet match Excel sample formulas.",
);
