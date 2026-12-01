import {merchantLink,merchantSearchLink} from "./product-link.mjs";
import {money} from "./offer-facts.mjs";
import {electricDrive,hasPartNumber,isInternalEnginePart,matchesPartText,matchesSelectedEngine,mechanicalEngineConflict,selectedEngineCode,seriesEvidence,variantConflict,words} from "./vehicle-fitment.mjs";
import {safeSourceUrl} from "./search-providers.mjs";
import {matchesRequestedReference} from "./search-guide.mjs";
import {batteryCriteria,batterySearch,batterySpecifications,exhaustPart,requestedProduct} from "./product-kind.mjs";

export function shoppingQuery(vehicle,term,applications=[],details={}){
 const reference=details.oe_number||applications.find(part=>part.oe?.length)?.oe[0];
 if(reference)return [term,reference,vehicle.make,vehicle.model,details.transmission].filter(Boolean).join(" ");
 const series=String(vehicle.series||vehicle.model||"");
 if (batterySearch(term)) {
  const {technology,capacity,voltage}=batteryCriteria(term,details);
  if(electricDrive(vehicle)||technology||capacity||voltage)return batteryMarketQuery(vehicle,term,details);
 }
 if (exhaustPart(term)) {
  const model=words(series).startsWith(words(vehicle.model))?"":vehicle.model;
  const engine=String(vehicle.engine||"").replace(/\b[4-9](?:mt|at)\b|\b(?:fwd|awd|rwd)\b/gi,"").trim();
  return [term,vehicle.make,model,series,vehicle.year,engine].filter(Boolean).join(" ").replace(/\s+/g," ");
 }
 const label=String(vehicle.engine||"").split(/\s+[–—]\s+|\s+-\s+/)[0].replace(series,"").trim();
 const mechanical=isInternalEnginePart(term);
 const engine=mechanical?selectedEngineCode(vehicle)||label:label.split(/\s+/).slice(0,2).join(" ");
 if(mechanical){
  const model=words(series).startsWith(words(vehicle.model))?"":vehicle.model;
  return [term,vehicle.make,model,series,engine,String(vehicle.year||"")].filter(Boolean).join(" ");
 }
 return [term,vehicle.make,series,engine,details.transmission].filter(Boolean).join(" ");
}
export function batteryMarketQuery(vehicle,term,details={}) {
 const series=String(vehicle.series||vehicle.model||"");
 const model=words(series).startsWith(words(vehicle.model))?"":vehicle.model;
 const {technology,capacity,voltage}=batteryCriteria(term,details);
 const auxiliary=electricDrive(vehicle) || voltage && voltage!=="12";
 const part=auxiliary?"Niedervolt Zusatzbatterie":"Starterbatterie Autobatterie";
 return [part,voltage?voltage+"V":auxiliary?"":"12V",vehicle.make,model,series,vehicle.year,
  technology?.toUpperCase(),capacity&&capacity+"Ah"].filter(Boolean).join(" ");
}
export function shoppingPrice(raw){
 if(typeof raw!=="string"||!/(€|\bEUR\b)/i.test(raw)||/ab |from |\/|monat|month|rate|–|—/i.test(raw))return null;
 const value=raw.replace(/EUR|€/gi,"").trim();
 if(!/^[\d.,\s\u00a0]+$/.test(value))return null;
 const amount=money(value);return amount!==null&&amount>0?amount:null;
}
export function shoppingProducts(rows,vehicle,term,category,applications=[],details={},checked=new Date(),engineReferences=[],stalePrice=false){
 const products=new Map(), general=new Map();
 const mechanical=isInternalEnginePart(term,category),battery=batterySearch(term,category);
 const allowGeneral=!mechanical&&!details.oe_number&&(battery||!/\d/.test(term))&&!/steuergerat|mechatronik|hochvolt/.test(words(term))&&!applications.length;
 for(const row of Array.isArray(rows)?rows.slice(0,40):[]){
  if(/\bebay\b/i.test(String(row.source||"")+" "+String(row.title||"")))continue;
  const original=safeSourceUrl(row.link);
  if(row.link&&(!original||/(^|\.)ebay\.[a-z.]+$/i.test(original.hostname)))continue;
  const name=typeof row.title==="string"?row.title.trim().slice(0,200):"";
  const direct=merchantLink(row.link),merchant=typeof row.source==="string"&&row.source.trim()?row.source.trim().slice(0,120):direct?new URL(direct).hostname:"";
  const destination=direct||merchantSearchLink(name,merchant);
  const url=destination?new URL(destination):null,image=safeSourceUrl(row.imageUrl),price=shoppingPrice(row.price);
  if(!url||price===null||!name||!requestedProduct(name,term,category)||(!battery&&!matchesPartText(name,term,category))||(battery&&!batterySpecifications(name,details,term)))continue;
  const identity=[name,url.pathname.replaceAll("-"," ")].join(" ");
  const evidence=seriesEvidence(vehicle,identity);if(evidence==="conflict")continue;
  const article=applications.find(part=>hasPartNumber(identity,part.manufacturer_part_number)&&
    words(name).startsWith(words(part.manufacturer)+" "));
  if (!article && variantConflict(vehicle, identity)) continue;
  if (mechanical&&!article&&mechanicalEngineConflict(vehicle,identity)) continue;
  const engineEvidence=mechanical&&(matchesSelectedEngine(vehicle,identity) ||
    engineReferences.some(reference=>hasPartNumber(identity,reference)));
  const byReference=!!details.oe_number;
  if(!matchesRequestedReference(identity,details.oe_number,applications))continue;
  if (mechanical&&!article&&!engineEvidence&&!byReference) continue;
  const knownOE=applications.flatMap(part=>part.oe||[]);
  const listedOE=identity.match(/\b\d[A-Z0-9]{2}[ ._-]?\d{3}[ ._-]?\d{3}[A-Z]{0,3}\b/gi)||[];
  if(/volkswagen|audi|seat|skoda/.test(words(vehicle.make))&&knownOE.length&&listedOE.length&&!knownOE.some(number=>hasPartNumber(identity,number)))continue;
  const originalBrand=/^(?:original vw|vw original|volkswagen original|original volkswagen)\b/.test(words(name));
  const referenceArticle=!article&&originalBrand?applications.find(part=>(part.oe||[]).some(number=>hasPartNumber(identity,number))):undefined;
  const referenceNumber=referenceArticle?.oe.find(number=>hasPartNumber(identity,number));
  const model=words(vehicle.model),text=words(identity);
  const hasModel=!!model && (" "+text+" ").includes(" "+model+" ");
  const generalCandidate=!article&&!referenceArticle&&evidence!=="match"&&!byReference&&!engineEvidence&&!hasModel;
  if (generalCandidate) {
   const otherVehicle=text.match(/\b(audi|bmw|citroen|ford|honda|hyundai|kia|mazda|mercedes|nissan|opel|peugeot|renault|seat|skoda|tesla|toyota|volkswagen|volvo|vw)\b/)?.[1];
   if(!allowGeneral || otherVehicle || battery&&electricDrive(vehicle))continue;
  }
  const rating=typeof row.rating==="number"&&row.rating>=1&&row.rating<=5&&Number.isInteger(row.ratingCount)&&row.ratingCount>0
    ? {value:row.rating,best:5,worst:1,count:row.ratingCount}:null;
  const item={name,general_candidate:generalCandidate,description:typeof row.snippet==="string"?row.snippet.slice(0,1400):name,
   price,currency:"EUR",image:image?.href||"",url:url.href,merchant,manufacturer:article?.manufacturer||(referenceArticle?"Volkswagen (laut Angebot)":""),sku:article?.manufacturer_part_number||referenceNumber||"",
   offer_link_type:direct?"merchant":"lookup",part_id:article?.id,reference_part_id:referenceArticle?.id,source_url:article?.fitment?.source_url||article?.source_url||referenceArticle?.fitment?.source_url||referenceArticle?.source_url||"",evidence:"shopping",price_source:"Google Shopping via Serper",image_source:"Google Shopping",
   condition:article?.fitment?.notes||referenceArticle?.fitment?.notes||(battery?"Batterietyp, Spannung, Ah, Maße und Polanordnung mit der Fahrzeugvorgabe abgleichen.":"Händlerangebot gefunden. Motor, Getriebe, Baujahr und genaue Ausführung mit dem Anbieter abgleichen."),
   facts:{rating,rating_source:"Google Shopping",pack_quantity:/^\d{1,3}\s*x\b/i.test(name)?Number(name.match(/^(\d{1,3})/)[1]):null,item_condition:/\b(gebraucht|used)\b/i.test(name)?"used":/\b(uberholt|refurbished)\b/.test(words(name))?"refurbished":"unknown",availability:"",shipping_price:null,shipping_currency:null,
    delivery_note:typeof row.delivery==="string"?row.delivery.slice(0,160):""},
   observed_at:checked.toISOString(),stale_price:stalePrice,metadata_status:image?"complete":"price_only"};
  const group=generalCandidate?general:products;
  if(!group.has(item.url))group.set(item.url,item);
  if(products.size>=20)break;
 }
 return [...products.values(),...[...general.values()].slice(0,Math.max(0,8-products.size))];
}

export function combineProducts(products){
 const found=new Map();
 for(const item of products){
  const prior=found.get(item.url);
  if(!prior||prior.sku&&item.sku&&words(prior.sku)!==words(item.sku)){found.set(item.url,item);continue;}
  const ownPrice=Number.isFinite(item.price)&&item.price>0 && (!item.stale_price || !Number.isFinite(prior.price) || prior.stale_price);
  const priceRecord=ownPrice?item:prior;
  const rating=item.facts?.rating||prior.facts?.rating||null;
  const merged={...prior,...item,price:priceRecord.price,currency:priceRecord.currency,
   observed_at:priceRecord.observed_at,stale_price:priceRecord.stale_price===true,
   image:item.image||prior.image,manufacturer:item.manufacturer||prior.manufacturer,
   price_source:ownPrice?item.price_source||"":prior.price_source||"",image_source:item.image?item.image_source||"":prior.image_source||"",
   facts:{...prior.facts,...item.facts,rating,rating_source:item.facts?.rating?item.facts.rating_source||"Händler":prior.facts?.rating_source||""}};
  merged.metadata_status=merged.price!==null&&merged.image?"complete":merged.price!==null?"price_only":merged.image?"image_only":"identity_only";
  found.set(item.url,merged);
 }
 return [...found.values()];
}
