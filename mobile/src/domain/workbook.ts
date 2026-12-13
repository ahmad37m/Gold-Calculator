import { MAKING_RANGES, type PieceType } from "./gold";

export type PurchaseAssessment = "green" | "yellow" | "red";
export function analyzePurchase(input: {
  gold24Price: number;
  karat: number;
  weight: number;
  totalWithVat: number;
  vatRate: number;
  pieceType: PieceType;
}) {
  const safe = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  const weight = safe(input.weight);
  const karatPrice = (safe(input.gold24Price) * safe(input.karat)) / 24;
  const pureGoldValue = karatPrice * weight;
  // Qualifying 24k bullion bars are VAT-exempt, as in computeFairPrice.
  const exempt = input.pieceType === "bar" && safe(input.karat) === 24;
  const totalBeforeVat = exempt
    ? safe(input.totalWithVat)
    : safe(input.totalWithVat) / (1 + safe(input.vatRate));
  const vatAmount = safe(input.totalWithVat) - totalBeforeVat;
  const makingTotalWithVat = safe(input.totalWithVat) - pureGoldValue;
  const makingPerGram =
    weight > 0 ? (totalBeforeVat - pureGoldValue) / weight : 0;
  const makingWithVatPerGram = weight > 0 ? makingTotalWithVat / weight : 0;
  const makingAndVatRatio =
    safe(input.totalWithVat) > 0
      ? makingTotalWithVat / safe(input.totalWithVat)
      : 0;
  const range = MAKING_RANGES[input.pieceType];
  // Negative making means the total is below the metal value: flag it
  // for input checking instead of calling it an excellent deal.
  const assessment: PurchaseAssessment =
    makingPerGram < 0
      ? "red"
      : makingPerGram <= range.min
        ? "green"
        : makingPerGram <= range.max
          ? "yellow"
          : "red";
  return {
    karatPrice,
    pureGoldValue,
    totalBeforeVat,
    vatAmount,
    makingTotalWithVat,
    makingPerGram,
    makingWithVatPerGram,
    makingAndVatRatio,
    range,
    assessment,
    breakdown: {
      gold: {
        amount: pureGoldValue,
        ratio:
          safe(input.totalWithVat) > 0
            ? pureGoldValue / safe(input.totalWithVat)
            : 0,
      },
      making: {
        amount: totalBeforeVat - pureGoldValue,
        ratio:
          safe(input.totalWithVat) > 0
            ? (totalBeforeVat - pureGoldValue) / safe(input.totalWithVat)
            : 0,
      },
      vat: {
        amount: vatAmount,
        ratio:
          safe(input.totalWithVat) > 0
            ? vatAmount / safe(input.totalWithVat)
            : 0,
      },
    },
  };
}

export type SaleAssessment = "green" | "yellow" | "red";
export function analyzeUsedGoldSale(input: {
  gold24Price: number;
  karat: number;
  grossWeight: number;
  stonesWeight: number;
  traderDeductionPerGram: number;
  offeredTotal: number;
}) {
  const netWeight = Math.max(0, input.grossWeight - input.stonesWeight);
  const rawKaratPrice = (Math.max(0, input.gold24Price) * input.karat) / 24;
  const usedGoldGramPrice = Math.max(
    0,
    rawKaratPrice - input.traderDeductionPerGram,
  );
  const fullGoldValue = netWeight * rawKaratPrice;
  const traderDeductionTotal = netWeight * input.traderDeductionPerGram;
  const expectedNet = netWeight * usedGoldGramPrice;
  const acceptableThreshold = netWeight * (rawKaratPrice - 10);
  const assessment: SaleAssessment =
    input.offeredTotal <= 0
      ? "red"
      : input.offeredTotal >= expectedNet
        ? "green"
        : input.offeredTotal >= acceptableThreshold
          ? "yellow"
          : "red";
  return {
    netWeight,
    rawKaratPrice,
    usedGoldGramPrice,
    fullGoldValue,
    traderDeductionTotal,
    expectedNet,
    acceptableThreshold,
    assessment,
    offerDifference: input.offeredTotal - expectedNet,
  };
}
