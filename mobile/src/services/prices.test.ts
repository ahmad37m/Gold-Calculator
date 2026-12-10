import {parseMetalPriceRow} from './priceValidation';
function assert(condition:boolean,message:string){if(!condition)throw new Error(message)}
const gold=parseMetalPriceRow({metal:'gold',ts:'2026-12-10T10:00:00Z',price_usd_oz:4200},'gold');
assert(gold.price_usd_oz===4200,'valid gold row should be parsed');
for(const bad of [{metal:'silver',ts:'2026-12-10T10:00:00Z',price_usd_oz:4200},{metal:'gold',ts:'invalid-date',price_usd_oz:4200},{metal:'gold',ts:'2026-12-10T10:00:00Z',price_usd_oz:0},{metal:'gold',ts:'2026-12-10T10:00:00Z',price_usd_oz:'NaN'},{metal:'gold',ts:'2026-12-10T10:00:00Z',price_usd_oz:true}]){
 let rejected=false;try{parseMetalPriceRow(bad,'gold')}catch{rejected=true}assert(rejected,'invalid price row must be rejected');
}
console.log('Price row validation tests passed');
