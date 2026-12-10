import AsyncStorage from '@react-native-async-storage/async-storage';

// Public client configuration. EXPO_PUBLIC values override the legacy defaults;
// these values are public in a mobile bundle and must never be service-role secrets.
const SUPABASE_URL=(process.env.EXPO_PUBLIC_SUPABASE_URL??'https://uxirztyutpuqaprribwn.supabase.co').replace(/\/$/,'');
const SUPABASE_PUBLISHABLE_KEY=process.env.EXPO_PUBLIC_SUPABASE_KEY??'sb_publishable_aQaijUyjeKq23sWrsyJruQ_DDp3RNbF';
const REQUEST_TIMEOUT_MS=10_000;
const MAX_ATTEMPTS=3;
const CACHE_KEYS={gold:'gold-calculator.price-cache.gold.v1',silver:'gold-calculator.price-cache.silver.v1'} as const;
type Metal='gold'|'silver';
export type MetalPriceRow={metal:Metal;ts:string;price_usd_oz:number;created_at?:string};
type CachedMetalPrice={metal:Metal;pricePerGram:number;updatedAt:string};
export type LiveMetalPrices={
 gold24:number|null; silver999:number|null; gold:Record<number,number>; silver:Record<number,number>;
 goldUpdatedAt:string|null; silverUpdatedAt:string|null; updatedAt:string|null;
 goldStale:boolean; silverStale:boolean; loading:boolean; error:string|null;
};
export function parseMetalPriceRow(value:unknown,expectedMetal:Metal):MetalPriceRow{
 if(!value||typeof value!=='object')throw new Error('بيانات السعر غير صالحة');
 const row=value as Record<string,unknown>,price=Number(row.price_usd_oz),timestamp=typeof row.ts==='string'?row.ts:'';
 if(row.metal!==expectedMetal||!Number.isFinite(price)||price<=0||!timestamp||!Number.isFinite(Date.parse(timestamp)))throw new Error('بيانات سعر '+(expectedMetal==='gold'?'الذهب':'الفضة')+' غير مكتملة أو غير صالحة');
 return {metal:expectedMetal,ts:timestamp,price_usd_oz:price,created_at:typeof row.created_at==='string'?row.created_at:undefined};
}
const round=(v:number,digits:number)=>Number(v.toFixed(digits));
const toPricePerGram=(usdPerOunce:number)=>usdPerOunce*3.75/31.1035;
const isRetryable=(status:number)=>status===429||status>=500;
async function latest(metal:Metal):Promise<MetalPriceRow>{
 if(!SUPABASE_URL||!SUPABASE_PUBLISHABLE_KEY)throw new Error('إعدادات مصدر الأسعار غير مكتملة');
 const url=SUPABASE_URL+'/rest/v1/metal_hourly_prices?select=metal,ts,price_usd_oz,created_at&metal=eq.'+metal+'&order=ts.desc&limit=1';
 let lastError:unknown;
 for(let attempt=1;attempt<=MAX_ATTEMPTS;attempt++){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
  try{
   const response=await fetch(url,{signal:controller.signal,headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Accept:'application/json'}});
   if(!response.ok){const error=new Error('تعذر جلب أسعار '+(metal==='gold'?'الذهب':'الفضة')+' ('+response.status+')');if(!isRetryable(response.status)||attempt===MAX_ATTEMPTS)throw error;lastError=error}
   else{const rows:unknown=await response.json();if(!Array.isArray(rows)||rows.length===0)throw new Error('لا توجد بيانات سعر متاحة');return parseMetalPriceRow(rows[0],metal)}
  }catch(error){
   lastError=error;
   const retryable=error instanceof Error&&(error.name==='AbortError'||error.name==='TypeError'||/network|fetch|timeout/i.test(error.message));
   if(!retryable||attempt===MAX_ATTEMPTS){if(error instanceof Error&&error.name==='AbortError')throw new Error('انتهت مهلة الاتصال بمصدر الأسعار بعد 10 ثوانٍ');throw error}
  }finally{clearTimeout(timeout)}
  await new Promise(resolve=>setTimeout(resolve,400*Math.pow(2,attempt-1)));
 }
 throw lastError instanceof Error?lastError:new Error('تعذر الاتصال بمصدر الأسعار');
}
function fromRow(row:MetalPriceRow):CachedMetalPrice{return {metal:row.metal,pricePerGram:toPricePerGram(row.price_usd_oz),updatedAt:row.ts}}
function isValidCache(value:unknown,metal:Metal):value is CachedMetalPrice{
 if(!value||typeof value!=='object')return false;const x=value as Record<string,unknown>;
 return x.metal===metal&&typeof x.pricePerGram==='number'&&Number.isFinite(x.pricePerGram)&&x.pricePerGram>0&&typeof x.updatedAt==='string'&&Number.isFinite(Date.parse(x.updatedAt));
}
async function readCache(metal:Metal):Promise<CachedMetalPrice|null>{try{const raw=await AsyncStorage.getItem(CACHE_KEYS[metal]);if(!raw)return null;const parsed:unknown=JSON.parse(raw);return isValidCache(parsed,metal)?parsed:null}catch{return null}}
async function writeCache(value:CachedMetalPrice):Promise<void>{try{await AsyncStorage.setItem(CACHE_KEYS[value.metal],JSON.stringify(value))}catch{/* Cache failure must not block live prices. */}}
async function resolveMetal(metal:Metal):Promise<{value:CachedMetalPrice|null;stale:boolean;error:string|null}>{
 try{const value=fromRow(await latest(metal));if(!Number.isFinite(value.pricePerGram)||value.pricePerGram<=0)throw new Error('قيمة السعر المحوّلة غير صالحة');await writeCache(value);return {value,stale:false,error:null}}
 catch(error){const cached=await readCache(metal);return {value:cached,stale:cached!==null,error:error instanceof Error?error.message:'تعذر تحديث الأسعار'}}
}
function buildPrices(gold:CachedMetalPrice|null,silver:CachedMetalPrice|null,staleGold:boolean,staleSilver:boolean,error:string|null,loading:boolean):LiveMetalPrices{
 const gold24=gold?round(gold.pricePerGram,2):null,silver999=silver?round(silver.pricePerGram,3):null;
 const goldGrades:Record<number,number>={},silverGrades:Record<number,number>={};
 if(gold24!==null)for(const grade of [24,22,21,18,14])goldGrades[grade]=round(gold24*grade/24,2);
 if(silver999!==null)for(const grade of [999,925,900,800])silverGrades[grade]=round(silver999*grade/999,3);
 const dates=[gold?.updatedAt,silver?.updatedAt].filter((x):x is string=>Boolean(x)).sort();
 return {gold24,silver999,gold:goldGrades,silver:silverGrades,goldUpdatedAt:gold?.updatedAt??null,silverUpdatedAt:silver?.updatedAt??null,updatedAt:dates[dates.length-1]??null,goldStale:staleGold,silverStale:staleSilver,loading,error};
}
export async function loadCachedMetalPrices():Promise<LiveMetalPrices>{const [gold,silver]=await Promise.all([readCache('gold'),readCache('silver')]);return buildPrices(gold,silver,gold!==null,silver!==null,null,true)}
export async function fetchLiveMetalPrices():Promise<LiveMetalPrices>{
 const [gold,silver]=await Promise.all([resolveMetal('gold'),resolveMetal('silver')]),errors=[gold.error,silver.error].filter((x):x is string=>Boolean(x));
 return buildPrices(gold.value,silver.value,gold.stale,silver.stale,errors.length?errors.join(' · '):null,false);
}
