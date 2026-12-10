export type Metal='gold'|'silver';
export type MetalPriceRow={metal:Metal;ts:string;price_usd_oz:number;created_at?:string};
export function parseMetalPriceRow(value:unknown,expectedMetal:Metal):MetalPriceRow{
 if(!value||typeof value!=='object')throw new Error('بيانات السعر غير صالحة');
 const row=value as Record<string,unknown>,rawPrice=row.price_usd_oz,price=typeof rawPrice==='number'||typeof rawPrice==='string'?Number(rawPrice):NaN,timestamp=typeof row.ts==='string'?row.ts:'';
 if(row.metal!==expectedMetal||!Number.isFinite(price)||price<=0||!timestamp||!Number.isFinite(Date.parse(timestamp)))throw new Error('بيانات سعر '+(expectedMetal==='gold'?'الذهب':'الفضة')+' غير مكتملة أو غير صالحة');
 return {metal:expectedMetal,ts:timestamp,price_usd_oz:price,created_at:typeof row.created_at==='string'?row.created_at:undefined};
}
