export type Metal = 'gold' | 'silver';
export type PieceType = 'ring'|'bracelet'|'bangle'|'chain'|'necklace'|'earrings'|'set'|'anklet'|'pendant'|'bar'|'lira'|'fraction'|'watch'|'gold_piece'|'stones'|'brand'|'other';

export const MAKING_RANGES: Record<PieceType,{min:number;avg:number;max:number}> = {
  ring:{min:20,avg:25,max:45}, bracelet:{min:25,avg:30,max:45},
  bangle:{min:10,avg:15,max:25}, chain:{min:20,avg:25,max:45},
  necklace:{min:25,avg:35,max:60}, earrings:{min:25,avg:35,max:60},
  set:{min:30,avg:35,max:60}, anklet:{min:20,avg:30,max:50},
  pendant:{min:15,avg:25,max:50}, bar:{min:0,avg:0,max:0},
  lira:{min:0,avg:0,max:0}, fraction:{min:0,avg:0,max:0},
  watch:{min:50,avg:80,max:120}, gold_piece:{min:15,avg:25,max:35},
  stones:{min:40,avg:50,max:60}, brand:{min:50,avg:75,max:100}, other:{min:0,avg:0,max:0}
};

export const PIECE_TYPES: {id:PieceType;label:string}[] = [
  {id:'ring',label:'خاتم'},{id:'chain',label:'سلسال'},{id:'necklace',label:'قلادة'},
  {id:'bracelet',label:'سوار'},{id:'bangle',label:'غويشة'},{id:'earrings',label:'حلق'},
  {id:'set',label:'طقم'},{id:'anklet',label:'خلخال'},{id:'pendant',label:'تعليقة'},
  {id:'bar',label:'سبيكة'},{id:'lira',label:'ليرة'},{id:'fraction',label:'ذهب كسر'},
  {id:'watch',label:'ساعة'},{id:'gold_piece',label:'قطعة ذهب'},{id:'stones',label:'أحجار'},
  {id:'brand',label:'ماركة'},{id:'other',label:'أخرى'}
];

export function isVatExemptPiece(metal:Metal,grade:number,pieceType:PieceType):boolean {
  if(pieceType!=='bar') return false;
  return metal==='gold' ? Number(grade)===24 : Number(grade)>=999;
}

export interface FairPriceInput {
  metal:Metal; grade:number; pieceType:PieceType; weight:number; gramPrice:number;
  mfgPerGram?:number; mfgWeight?:number; marginPerGram?:number;
  minMfgPerGram?:number; minMarginPerGram?:number; vatRate?:number;
  shopPrice?:number;
}
export interface FairPriceResult {
  exempt:boolean; metalCost:number; mfgCost:number; marginCost:number; vatAmt:number;
  fairPrice:number; shopEstimate:number; sellPrice:number; sellMin:number; sellHigh:number;
  sellDeductPct:number|null; negotiateTarget:number; negotiateRoom:number;
  traderProfit:number; traderProfitPct:number;
}
const n=(v:unknown)=>Number.isFinite(Number(v))?Number(v):0;
const round=(v:number)=>Math.round(v);

export function computeFairPrice(input:FairPriceInput):FairPriceResult {
  const weight=Math.max(0,n(input.weight));
  const gramPrice=Math.max(0,n(input.gramPrice));
  const mfgWeight=Math.max(0,n(input.mfgWeight ?? weight));
  const mfgPerGram=Math.max(0,n(input.mfgPerGram));
  const marginPerGram=Math.max(0,n(input.marginPerGram));
  const minMfgPerGram=Math.max(0,n(input.minMfgPerGram));
  const minMarginPerGram=Math.max(0,n(input.minMarginPerGram));
  const exempt=isVatExemptPiece(input.metal,input.grade,input.pieceType);
  const vatRate=exempt?0:Math.max(0,n(input.vatRate ?? 0.15));
  const metalCost=gramPrice*weight;
  const mfgCost=mfgPerGram*mfgWeight;
  const marginCost=marginPerGram*weight;
  const base=metalCost+mfgCost+marginCost;
  const vatAmt=base*vatRate;
  const fairPrice=round(base+vatAmt);
  let sellPrice:number,sellMin:number,sellHigh:number,sellDeductPct:number|null;
  if(input.metal==='silver'){
    sellPrice=round(Math.max(metalCost*0.97,metalCost*0.8));
    sellMin=round(Math.max(metalCost*0.95,metalCost*0.8));
    sellHigh=round(Math.max(metalCost*0.97,metalCost*0.8));
    sellDeductPct=null;
  }else{
    const bullion=['bar','lira','fraction'].includes(input.pieceType);
    const rates=bullion?{expected:0.0075,best:0.005,worst:0.015}:{expected:0.01,best:0.005,worst:0.02};
    sellPrice=round(Math.max(metalCost*(1-rates.best),metalCost*0.8));
    sellMin=round(Math.max(metalCost*(1-rates.worst),metalCost*0.8));
    sellHigh=round(Math.max(metalCost*(1-rates.expected),metalCost*0.8));
    sellDeductPct=rates.expected*100;
  }
  const negotiationBase=metalCost+minMfgPerGram*mfgWeight+minMarginPerGram*weight;
  const negotiateTarget=round(negotiationBase*(1+vatRate));
  const shopPrice=Math.max(0,n(input.shopPrice));
  const negotiateRoom=shopPrice>negotiateTarget&&negotiateTarget>0?round(shopPrice-negotiateTarget):0;
  const traderProfit=shopPrice>0?round(shopPrice-fairPrice):0;
  const traderProfitPct=shopPrice>0&&fairPrice>0?Number(((shopPrice-fairPrice)/fairPrice*100).toFixed(1)):0;
  return {exempt,metalCost:round(metalCost),mfgCost:round(mfgCost),marginCost:round(marginCost),vatAmt:round(vatAmt),fairPrice,shopEstimate:fairPrice,sellPrice,sellMin,sellHigh,sellDeductPct,negotiateTarget,negotiateRoom,traderProfit,traderProfitPct};
}

export function derivePiecePrice(input:{
  priceSource:'gram'|'total'; totalInput:number; gramInput:number; weight:number;
  taxInclusive:boolean; vatRate:number; exempt:boolean; storedTax?:number|null;
}){
  const weight=Math.max(0,n(input.weight)),rate=input.exempt?0:Math.max(0,n(input.vatRate))/100;
  let preTax:number|null=null,fullPrice:number|null=null;
  if(input.priceSource==='gram'){
    if(n(input.gramInput)>0&&weight>0){preTax=n(input.gramInput)*weight;fullPrice=preTax*(1+rate);}
  }else if(n(input.totalInput)>0){
    const total=n(input.totalInput),stored=input.storedTax;
    if(stored!==null&&stored!==undefined){preTax=total-n(stored);fullPrice=total;}
    else if(input.taxInclusive){preTax=total/(1+rate);fullPrice=total;}
    else{preTax=total;fullPrice=total*(1+rate);}
  }
  if(preTax===null||fullPrice===null)return {preTax:null,fullPrice:null,tax:null,perGram:null,totalField:null};
  return {preTax,fullPrice,tax:fullPrice-preTax,perGram:weight>0?preTax/weight:null,totalField:input.taxInclusive||input.storedTax!=null?fullPrice:preTax};
}

export function portfolioItemRawValue(item:{metal:Metal;grade:number;weight:number},goldPrices:Record<number,number>,silverPrices:Record<number,number>):number{
  const price=item.metal==='gold'?goldPrices[Number(item.grade)]:silverPrices[Number(item.grade)];
  return Math.max(0,n(price))*Math.max(0,n(item.weight));
}
export function pureGoldGrams(item:{metal:Metal;grade:number;weight:number}):number{
  return item.metal==='gold'?Math.max(0,n(item.weight))*((n(item.grade)||24)/24):0;
}
export function pureSilverGrams(item:{metal:Metal;grade:number;weight:number}):number{
  return item.metal==='silver'?Math.max(0,n(item.weight))*((n(item.grade)||999)/1000):0;
}
export function zakatItemValue(item:{metal:Metal;grade:number;weight:number;kind?:PieceType},goldPrices:Record<number,number>,silverPrices:Record<number,number>):number{
  const raw=portfolioItemRawValue(item,goldPrices,silverPrices);
  if(item.metal!=='gold')return raw;
  const bullion=['bar','lira','fraction'].includes(item.kind??'other');
  return raw*(1-(bullion?0.0075:0.01));
}
export function computeZakatValue(items:{metal:Metal;grade:number;weight:number;kind?:PieceType}[],goldPrices:Record<number,number>,silverPrices:Record<number,number>):number{
  return round(items.reduce((sum,item)=>sum+zakatItemValue(item,goldPrices,silverPrices),0));
}
