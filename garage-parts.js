import {numberLocale} from "./ui-language.js?v=68";
import {googleProductLink,merchantProductLink,offerInput} from "./supabase/functions/live-web-search/product-link.mjs?v=71";
import {comparisonUrl} from "./offer-comparison.js?v=71";

export function garageVehicle(vehicle) {
 if (!vehicle?.make || !vehicle.model || !Number.isInteger(Number(vehicle.year)) || Number(vehicle.year)<1886) return null;
 return {
  make:String(vehicle.make),model:String(vehicle.model),series:String(vehicle.series||""),year:Number(vehicle.year),
  engine:String(vehicle.engine||""),variant:String(vehicle.variant||"")
 };
}
export const garageVehicleKey=vehicle=>JSON.stringify(garageVehicle(vehicle));
export const garagePrice=value=>new Intl.NumberFormat(numberLocale(),{style:"currency",currency:"EUR"}).format(value);

export function garageItem(row,vehicle,now=new Date().toISOString()) {
 const car=garageVehicle(vehicle);
 if (!car || !row?.name) return null;
 const text=(value,max)=>typeof value==="string"?value.slice(0,max):"";
 const sku=text(row.sku,90),merchant=text(row.merchant,120);
 const kind=row.kind==="reference"?"reference":"product";
 const legacyUrl=googleProductLink(row.url)||(row.lookup===true?comparisonUrl(row.url):"");
 const lookup=kind==="product"&&!!legacyUrl&&!!offerInput(row);
 const url=kind==="reference"?comparisonUrl(row.url):lookup?legacyUrl:merchantProductLink(row.url);
 if(!url)return null;
 const price=kind==="product"&&Number.isFinite(row.price)&&row.price>0?row.price:null;
 return {
  id:JSON.stringify([garageVehicleKey(car),url,sku]),vehicle:car,url,sku,merchant,price,
  name:text(row.name,200),image:comparisonUrl(row.image),fitment:text(row.fitment,40),
  observedAt:Number.isFinite(Date.parse(row.observedAt))?row.observedAt:"",
  savedAt:now,kind,
  lookup,quantity:Math.min(99,Math.max(1,Math.trunc(Number(row.quantity))||1))
 };
}

export function garageTotals(items) {
 let quantity=0,pricedQuantity=0,cents=0;
 for(const item of items){
  if(item.kind!=="product")continue;
  quantity+=item.quantity;
  if(item.lookup||item.price===null)continue;
  pricedQuantity+=item.quantity;
  cents+=Math.round(item.price*100)*item.quantity;
 }
 return {quantity,pricedQuantity,subtotal:pricedQuantity?cents/100:null};
}

export function readGarageParts(raw) {
 try {
  const entries=JSON.parse(raw);
  if (!Array.isArray(entries)) return [];
  return [...new Map(entries.slice(0,200).map(row=>garageItem(row,row?.vehicle,row?.savedAt))
   .filter(Boolean).map(row=>[row.id,row])).values()];
 } catch { return []; }
}
