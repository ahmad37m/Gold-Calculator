// Public Supabase publishable key recovered from the original client bundle.
// It is an app-level public key, not a user password or service-role secret.
const SUPABASE_URL='https://uxirztyutpuqaprribwn.supabase.co';
const SUPABASE_PUBLISHABLE_KEY='sb_publishable_aQaijUyjeKq23sWrsyJruQ_DDp3RNbF';

export type MetalPriceRow={metal:'gold'|'silver';ts:string;price_usd_oz:number;created_at?:string};
export type LiveMetalPrices={
  gold24:number|null; silver999:number|null;
  gold:Record<number,number>; silver:Record<number,number>;
  updatedAt:string|null; loading:boolean; error:string|null;
};
async function latest(metal:'gold'|'silver'):Promise<MetalPriceRow|null>{
  const url=SUPABASE_URL+'/rest/v1/metal_hourly_prices?select=metal,ts,price_usd_oz,created_at&metal=eq.'+metal+'&order=ts.desc&limit=1';
  const response=await fetch(url,{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Accept:'application/json'}});
  if(!response.ok)throw new Error('تعذر جلب أسعار '+(metal==='gold'?'الذهب':'الفضة')+' ('+response.status+')');
  const rows=(await response.json()) as MetalPriceRow[];
  return rows[0]??null;
}
const round=(v:number,digits:number)=>Number(v.toFixed(digits));
export async function fetchLiveMetalPrices(){
  const [goldRow,silverRow]=await Promise.all([latest('gold'),latest('silver')]);
  const gold24=goldRow?round(Number(goldRow.price_usd_oz)*3.75/31.1035,2):null;
  const silver999=silverRow?round(Number(silverRow.price_usd_oz)*3.75/31.1035,3):null;
  const gold:Record<number,number>={},silver:Record<number,number>={};
  if(gold24!==null)for(const grade of [24,22,21,18,14])gold[grade]=round(gold24*grade/24,2);
  if(silver999!==null)for(const grade of [999,925,900,800])silver[grade]=round(silver999*grade/999,3);
  const dates=[goldRow?.ts,silverRow?.ts].filter(Boolean).sort();
  return {gold24,silver999,gold,silver,updatedAt:dates[dates.length-1]??null};
}
