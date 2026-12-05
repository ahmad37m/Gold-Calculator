import { MAKING_RANGES, type PieceType } from './gold';

export type PurchaseAssessment = 'green' | 'yellow' | 'red';
export function analyzePurchase(input: {
  gold24Price: number; karat: number; weight: number; totalWithVat: number;
  vatRate: number; pieceType: PieceType;
}) {
  const weight = Math.max(0, input.weight);
  const karatPrice = Math.max(0, input.gold24Price) * input.karat / 24;
  const pureGoldValue = karatPrice * weight;
  const totalBeforeVat = input.totalWithVat / (1 + Math.max(0, input.vatRate));
  const vatAmount = input.totalWithVat - totalBeforeVat;
  const makingTotalWithVat = input.totalWithVat - pureGoldValue;
  const makingPerGram = weight > 0 ? (totalBeforeVat - pureGoldValue) / weight : 0;
  const makingWithVatPerGram = weight > 0 ? makingTotalWithVat / weight : 0;
  const makingAndVatRatio = input.totalWithVat > 0 ? makingTotalWithVat / input.totalWithVat : 0;
  const range = MAKING_RANGES[input.pieceType];
  const assessment: PurchaseAssessment = makingPerGram <= range.min ? 'green'
    : makingPerGram <= range.max ? 'yellow' : 'red';
  return {
    karatPrice, pureGoldValue, totalBeforeVat, vatAmount, makingTotalWithVat,
    makingPerGram, makingWithVatPerGram, makingAndVatRatio, range, assessment,
    breakdown: {
      gold: { amount: pureGoldValue, ratio: input.totalWithVat > 0 ? pureGoldValue / input.totalWithVat : 0 },
      making: { amount: totalBeforeVat - pureGoldValue, ratio: input.totalWithVat > 0 ? (totalBeforeVat - pureGoldValue) / input.totalWithVat : 0 },
      vat: { amount: vatAmount, ratio: input.totalWithVat > 0 ? vatAmount / input.totalWithVat : 0 },
    },
  };
}

export type SaleAssessment = 'green' | 'yellow' | 'red';
export function analyzeUsedGoldSale(input: {
  gold24Price: number; karat: number; grossWeight: number; stonesWeight: number;
  traderDeductionPerGram: number; offeredTotal: number;
}) {
  const netWeight = Math.max(0, input.grossWeight - input.stonesWeight);
  const rawKaratPrice = Math.max(0, input.gold24Price) * input.karat / 24;
  const usedGoldGramPrice = Math.max(0, rawKaratPrice - input.traderDeductionPerGram);
  const fullGoldValue = netWeight * rawKaratPrice;
  const traderDeductionTotal = netWeight * input.traderDeductionPerGram;
  const expectedNet = netWeight * usedGoldGramPrice;
  const acceptableThreshold = netWeight * (rawKaratPrice - 10);
  const assessment: SaleAssessment = input.offeredTotal <= 0 ? 'red'
    : input.offeredTotal >= expectedNet ? 'green'
    : input.offeredTotal >= acceptableThreshold ? 'yellow' : 'red';
  return { netWeight, rawKaratPrice, usedGoldGramPrice, fullGoldValue, traderDeductionTotal, expectedNet, acceptableThreshold, assessment,
    offerDifference: input.offeredTotal - expectedNet };
}
