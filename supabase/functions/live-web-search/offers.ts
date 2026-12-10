import {exhaustPart,requestedProduct} from "./product-kind.mjs";
import {money, offerFacts} from "./offer-facts.mjs";
import {DOMParser} from "npm:linkedom@0.18.12";
import {estoreProduct,matchesCamshaftProduct,microdataProduct} from "./merchant-product.mjs";
import {merchantHost,merchantProductLink} from "./product-link.mjs";
import {sameMerchantArticle} from "./offer-resolver.mjs";
import {vehicleBrakeSource} from "./vehicle-brake-sources.mjs";
import {hasPartNumber,isInternalEnginePart,matchesPartText,matchesPosition,matchesSelectedEngine,mechanicalEngineConflict,modelInText,partNumber,selectedEngineCode,seriesEvidence,seriesKey,variantConflict,words,yearConflict} from "./vehicle-fitment.mjs";

const frankfurt = "shop.autoersatzteile-frankfurt.de";
const kunzmann = "www.kunzmann.de";
const stores: Record<string,string> = {
  [frankfurt]:"Autoersatzteile Frankfurt", [kunzmann]:"Autohaus Kunzmann",
  "www.autodoc.lu":"AUTODOC Luxemburg", "www.autodoc.at":"AUTODOC Österreich",
  "levoil.de":"levoil", "www.autodoc.de":"AUTODOC", "www.atp-autoteile.de":"ATP Autoteile",
  "www.kfzteile24.de":"kfzteile24", "www.kfzparts24.de":"KfzParts24",
  "www.motointegrator.de":"Motointegrator", "www.autoteiledirekt.de":"Autoteile Direkt",
  "www.filter-technik.de":"Filter-Technik",
  "www.avp-shop.de":"AVP Shop", "shop.ahw-shop.de":"ahw-shop",
  "volkswagen.steingruppe.de":"Steingruppe", "www.wagner-autoteile.de":"Wagner Autoteile",
  "www.bmc-sportluftfilter.de":"BMC-Sportluftfilter.de", "www.myparto.com":"myparto",
  "www.car-parts24.com":"Car-Parts24",
  "www.x1-autoteile.de":"X1 Autoteile", "autoteile-bielefeld.com":"Autoteile Bielefeld",
  "www.pkwteile.de":"PKWteile", "www.mister-auto.de":"Mister-Auto", "www.daparto.de":"Daparto",
  "www.cs-parts.de":"CS-Parts", "www.baum-bmwshop24.de":"Baum BMWshop24",
  "www.aze-tuning.de":"AZE Tuning", "dein-sportauspuff.de":"Dein-Sportauspuff",
  "sportauspuff-guenstiger.de":"Sportauspuff Günstiger", "wojstoperformance.de":"Wojsto Performance",
  "www.hubauer-shop.de":"HUBAUER-Shop", "www.estore-central.com":"eStore Central", "www.emiauto.eu":"EmiAuto",
  "www.rbmperformance.com":"RBM Performance", "www.rbmsaabparts.com":"RBM Performance", "ovoko.de":"Ovoko"
};
// A shop with many indexed pages should not crowd out the other retailers.
export function spreadRetailers<T>(rows:T[], key:(row:T)=>string):T[] {
  const groups=new Map<string,T[]>();
  for(const row of rows){
    const retailer=key(row);
    if(!groups.has(retailer))groups.set(retailer,[]);
    groups.get(retailer)!.push(row);
  }
  const groupsByRetailer=[...groups.values()];
  const ranked:T[]=[];
  for(let index=0;ranked.length<rows.length;index++){
    for(const group of groupsByRetailer)if(index<group.length)ranked.push(group[index]);
  }
  return ranked;
}

export function additionalRetailerHosts(existing:{url:string}[]) {
  const present=new Set(existing.map(product=>merchantUrl(product.url)?.hostname));
  return ["www.autodoc.de","www.atp-autoteile.de","www.motointegrator.de","www.kfzteile24.de",
    "www.kfzparts24.de","www.avp-shop.de","shop.ahw-shop.de","www.daparto.de"]
    .filter(host=>!present.has(host));
}

const articlePages: Record<string,string[]> = {
  CUK28013:["https://www.kfzparts24.de/de/i678145/mann-filter-filter-innenraumluft/2679988",
    "https://www.motointegrator.de/artikel/1803646-innenraumluftfilter-mit-aktivkohle-mann-filter-cuk-28-013",
    "https://www.wagner-autoteile.de/filter-innenraumluft-mann-filter-cuk-28-013--3181506"],
  FP28013:["https://www.kfzparts24.de/de/i672966/mann-filter-filter-innenraumluft-freciousplus/2679998"],
  W7015:["https://www.kfzparts24.de/de/i673041/mann-filter-oelfilter-w-7015/1187526","https://www.atp-autoteile.de/de/product/985661-mann-filter-oelfilter","https://levoil.de/produkt/mann-filter-oelfilter-w-7015-passend-fuer-ford-fiesta-focus-c-max-kuga-mondeo-transit-connect-volvo-land-rover/","https://www.motointegrator.de/artikel/1272184-oelfilter-mann-filter-w-7015"],
  W7008:["https://www.atp-autoteile.de/de/product/982896-mann-filter-oelfilter"],
  W7057:["https://www.kfzparts24.de/de/i673150/mann-filter-oelfilter-w-7057/1385303","https://www.motointegrator.de/artikel/1443977-oelfilter-mann-filter-w-7057","https://www.atp-autoteile.de/de/product/3830984-mann-filter-oelfilter"],
  W7034:["https://www.motointegrator.de/artikel/1346404-oelfilter-mann-filter-w-7034","https://levoil.de/produkt/mann-filter-oelfilter-w-7034-passend-fuer-ford-transit-transit-custom-tourneo-custom-vw-t7-transporter/"],
  HU7032Z:["https://www.kfzparts24.de/de/i360448/mann-filter-oelfilter-hu-7032-z/1540237","https://www.autodoc.de/mann-filter/13765959","https://www.motointegrator.de/artikel/1449103-oelfilter-mann-filter-hu-7032-z"],
  HU7162X:["https://www.atp-autoteile.de/de/product/982339-mann-filter-oelfilter","https://www.motointegrator.de/artikel/1071863-oelfilter-mann-filter-hu-7162-x"],
  HU71151X:["https://www.motointegrator.de/artikel/1071854-oelfilter-mann-filter-hu-71151-x","https://levoil.de/produkt/mann-filter-oelfilter-hu-711-51-x-passend-fuer-peugeot-207-208-308-3008-508-citroen-c3-c4-c5-berlingo-ford-focus-mini-cooper/"],
  HU7198X:["https://www.atp-autoteile.de/de/product/985581-mann-filter-oelfilter","https://www.motointegrator.de/artikel/1071872-oelfilter-mann-filter-hu-7198-x"],
  CUK25007:["https://www.kfzparts24.de/de/i677866/mann-filter-filter-innenraumluft-cuk-25-007/998046","https://www.motointegrator.de/artikel/1266283-innenraumluftfilter-mit-aktivkohle-mann-filter-cuk-25-007","https://www.atp-autoteile.de/de/product/983537-mann-filter-filter-innenraumluft"],
  HU7020Z:[
    "https://www.kfzparts24.de/de/i360552/mann-filter-oelfilter-hu-7020-z/1106439",
    "https://levoil.de/produkt/mann-filter-oelfilter-hu-7020-z-passend-fuer-vw-golf-7-passat-b8-audi-a3-skoda-octavia-1-6-2-0-tdi/",
    "https://www.autodoc.de/mann-filter/7624418"
  ],
  HU6004X:["https://www.kfzparts24.de/de/i360493/mann-filter-oelfilter/864602","https://levoil.de/produkt/mann-filter-oelfilter-hu-6004-x-passend-fuer-bmw-1er-f20-3er-e90-f30-5er-f10-x1-x3-x5-diesel-n47-n57/"],
  HU60141Z:["https://levoil.de/produkt/mann-filter-oelfilter-hu-6014-1-z-passend-fuer-bmw-3er-g20-f30-5er-g30-x3-g01-1er-f20-b47-b48-b57-b58/"],
  W71294:["https://www.atp-autoteile.de/de/product/986309-mann-filter-oelfilter"],
  W71295:["https://www.atp-autoteile.de/de/product/1117083-mann-filter-oelfilter",
    "https://www.motointegrator.de/artikel/1071966-oelfilter-mann-filter-w-71295"],
  PU8014:["https://www.autodoc.de/mann-filter/11928707"],
  "11317563663":["https://www.baum-bmwshop24.de/p/bmw-einlassnockenwelle-11317563663","https://www.hubauer-shop.de/de/einlassnockenwelle-11317563663.html","https://www.estore-central.com/part/11317563663/"],
  "11317563665":["https://www.baum-bmwshop24.de/p/bmw-auslassnockenwelle-11317563665","https://www.estore-central.com/part/11317563665/"],
  "11317567641":["https://www.hubauer-shop.de/de/einlassnockenwelle-11317567641.html","https://www.estore-central.com/part/11317567641/"],
  "11317567642":["https://www.baum-bmwshop24.de/p/bmw-auslassnockenwelle-11317567642","https://www.hubauer-shop.de/de/auslassnockenwelle-11317567642.html","https://www.estore-central.com/part/11317567642/"],
  "11317584803":["https://www.hubauer-shop.de/de/einlassnockenwelle-11317584803.html","https://www.estore-central.com/part/11317584803/"],
  "11317584804":["https://www.baum-bmwshop24.de/p/bmw-auslassnockenwelle-11317584804","https://www.hubauer-shop.de/de/auslassnockenwelle-11317584804.html","https://www.estore-central.com/part/11317584804/"],
  "11317576160":[
    "https://www.emiauto.eu/de/motor-mechanik/84872-genuine-bmw-inlet-camshaft-11317576160.html",
    "https://www.hubauer-shop.de/de/einlassnockenwelle-11317576160.html","https://www.estore-central.com/part/11317576160/"
  ],
  "11317576161":["https://www.hubauer-shop.de/de/auslassnockenwelle-11317576161.html","https://www.estore-central.com/part/11317576161/"]
};
const sciroccoRExhaust=[
  "https://www.aze-tuning.de/Fox-Duplex-Auspuff-Sportauspuff-fuer-VW-Scirocco-R-13-III-2.0l-R-188-195-206kW/VW033095-347",
  "https://sportauspuff-guenstiger.de/vw-scirocco-r-typ-13-fox-duplex-sportauspuff-vw033095-347"
].map(url=>({url,reviewedExhaust:"VW033095-347"}));
const focusRear = {
  sku:"08.A725.11",
  source:"https://www.bremboparts.com/europe/de/catalogue/ford-focus-iii-2-0-st/000055540-1",
  wagonSource:"https://www.bremboparts.com/europe/de/catalogue/ford-focus-iii-turnier-2-0-st/000055485-1",
  urls:[
    "https://www.atp-autoteile.de/de/product/3790940-brembo-bremsscheibe-voll-hinten",
    "https://www.atp-autoteile.de/de/product/4376562-brembo-2x-bremsscheibe-voll-hinten",
    "https://www.autodoc.de/brembo/12812202",
    "https://www.motointegrator.de/artikel/1382138-bremsscheibe-brembo-08a72511-1-stueck"
  ]
};
function focusStWagon(vehicle:Vehicle) {
  return seriesKey(vehicle.make,vehicle.model,vehicle.series)==="focus iii turnier" || /\b(?:wagon|turnier|kombi)\b/.test(words(vehicle.series));
}
function isFocusStRear(vehicle:Vehicle,term:string,category:string) {
  const engine=words(vehicle.engine);
  const series=seriesKey(vehicle.make,vehicle.model,vehicle.series);
  return words(vehicle.make)==="ford" && /^focus(?: st)?$/.test(words(vehicle.model)) &&
    ["focus iii","focus iii turnier"].includes(series) &&
    vehicle.year>=2012 && vehicle.year<=(focusStWagon(vehicle)?2020:2017) &&
    !/\b(?:rs|limousine|sedan|saloon|awd|4wd|4x4|allrad)\b/.test(words(vehicle.series+" "+vehicle.variant)) &&
    (!/\b(?:wagon|turnier|kombi|estate)\b/.test(words(vehicle.variant))||focusStWagon(vehicle)) &&
    /\b2 0l?\b/.test(engine) && /\b(?:250 (?:ps|hp)|184 kw)\b/.test(engine) &&
    !/\b(?:tdci|diesel|rs)\b/.test(engine) &&
    /\b(?:hinten|hinterachse|rear)\b/.test(words(term)) &&
    matchesPartText("Bremsscheiben hinten",term,category);
}
export function reviewedBrakeApplication(vehicle:Vehicle,term:string,category:string,offer:{name:string;sku:string;manufacturer:string}) {
  if(!isFocusStRear(vehicle,term,category) || !/\bbrembo\b/.test(words(offer.manufacturer+" "+offer.name)) ||
     !hasPartNumber(offer.name+" "+offer.sku,focusRear.sku))return;
  const through=focusStWagon(vehicle)?2019:2017;
  const yearPending=vehicle.year===2012||vehicle.year>through;
  return {fitment_status:yearPending?"application_found":"manufacturer_match",fitment_conflicts:[],
    fitment_unresolved:yearPending?["build_date"]:[],source_url:focusStWagon(vehicle)?focusRear.wagonSource:focusRear.source,
    sku:focusRear.sku,manufacturer:"Brembo",fitment_proof:{axle:"rear",diameter_mm:271}};
}
function sciroccoRPages(vehicle:Vehicle,term:string,category:string):Page[] {
  const type=exhaustPart(term,category);
  if(words(vehicle.make)!=="volkswagen" || !/^scirocco(?: r)?$/.test(words(vehicle.model)) ||
     !type || type==="mittelschalldampfer" || vehicle.year<2009 || vehicle.year>2017) return [];
  const engine=words(vehicle.engine);
  const r=/\bscirocco r\b/.test(words(vehicle.model+" "+vehicle.series));
  const power=/\b(?:265|280) (?:ps|hp)\b|\b(?:195|206) kw\b/.test(engine);
  const series=words(vehicle.series);
  if(!r && (!power || !/\bscirocco (?:iii|3|2008|2014)\b|^typ 13$/.test(series))) return [];
  if(engine && (!power || /\btdi\b/.test(engine))) return [];
  if (vehicle.year<2014 && /\b(?:280 (?:ps|hp)|206 kw)\b/.test(engine)) return [];
  const pages=type==="abgasanlage"?[]:[...sciroccoRExhaust];
  if(type!=="endschalldampfer"&&vehicle.year<=2016)pages.push({
    url:"https://wojstoperformance.de/Milltek-Sportauspuff-ab-Kat-passend-fuer-VW-Scirocco-R-ECE-76-mm-Endrohre-2x-100-mm-poliert/SSXVW159",
    reviewedExhaust:"SSXVW159"
  });
  return pages;
}
export function specialistSources(vehicle:Vehicle,term:string,category:string):{url:string; title:string; merchant:string; snippet:string; source_kind?:string}[] {
  if(isFocusStRear(vehicle,term,category))return [
    {url:focusStWagon(vehicle)?focusRear.wagonSource:focusRear.source,title:"Ford Focus III 2.0 ST · Brembo 08.A725.11 · Bremsscheibe hinten, 271 mm",
      merchant:"Brembo",snippet:"Herstelleranwendung für den Focus III ST mit 184 kW.",source_kind:"manufacturer_catalogue"},
    {url:focusRear.urls[0],title:"Ford Focus III · BREMBO 08.A725.11 Bremsscheibe hinten",
      merchant:"ATP Autoteile",snippet:"Produktseite · Preis und Lieferumfang beim Händler prüfen."}
  ];
  const make=words(vehicle.make),type=words(category);
  if(make==="tesla"&&words(vehicle.model)==="model 3"&&type==="ladebuchsenverriegelung"&&
      vehicle.year>=2024&&/highland|2023|2024/.test(words(vehicle.series)))
    return [{url:"https://parts.tesla.com/catalogs/",title:"Tesla Model 3 · Ladebuchsenverriegelung",
      merchant:"Tesla",snippet:"Model 3 ab 2024",source_kind:"manufacturer_catalogue"}];
  if(make==="saab" && words(vehicle.model)==="9 3" && type==="lenksaulenmodul" && vehicle.year>=2005 && vehicle.year<=2012)
    return [{url:"https://www.rbmsaabparts.com/saab-genuine-cim-unit-module-for-saab-9-3-2005-2012-_l_EN_r_79_p_1v10_i_2629.html",
      title:"Saab 9-3 Lenksäulenmodul (CIM) 2005–2012",merchant:"RBM Performance",snippet:"Der Anbieter nennt Fahrzeuge mit ESP."}];
  if(/^mercedes\b/.test(make) && /\bw221\b/.test(words(vehicle.series)) && type==="niveausensor" &&
      /\bhinten\b/.test(words(term)) && vehicle.year>=2005 && vehicle.year<=2013)
    return [{url:"https://ovoko.de/autos-liste/mercedes-benz--nrma/s-w221-2005-2013--weg5/hinterachse--sh1x/luftfederung-hinterachse--hewj/niveausensor-niveauregulierung-hinten--fr8k",
      title:"Mercedes-Benz W221 Niveauregulierung hinten",merchant:"Ovoko",snippet:"Händlerübersicht für gebrauchte Niveausensoren an der Hinterachse."}];
  return [];
}
const s63Discs = [
  "https://"+frankfurt+"/BREMBO-Bremsscheibe-VORNE-MERCEDES-BENZ-S-KLASSE-W222-A217-C217-AMG",
  "https://"+kunzmann+"/shop/de-de/p/s63-s65-amg-bremsscheiben-satz-vorne-s-klasse-w222-original-mercedes-benz-33967.htm"
];

export type Vehicle = {make:string; model:string; series:string; engine:string; year:number; variant:string};
export type Article = {
  part_id:number; manufacturer:string; manufacturer_part_number:string; condition:string;
  source_url:string; urls:string[];
  camshaft_position?:string;
};
type Page = {reviewedExhaust?: string; url:string; article?:Article; reviewed222?:boolean; reviewedFocusRear?:boolean; context?:string; expectedSku?:string;
  brakeDisc?:{brand:string;number:string;axle:string}};
type SourceFailure = {merchant:string; reason:string};
export type Product = {
  name:string; price:number|null; currency:string; image:string; url:string; merchant:string;
  description:string; manufacturer:string; facts:ReturnType<typeof offerFacts>; metadata_status:string; part_id?:number; sku:string; condition:string; source_url:string; evidence:string; engine_listed:boolean; observed_at:string
  general_candidate?:boolean; stale_price?:boolean;
};

function httpsUrl(raw:string, base?:string) {
  try {
    const url = new URL(raw,base);
    return raw && url.protocol==="https:" && !url.port && !url.username && !url.password ? url : null;
  } catch { return null; }
}

export function merchantUrl(raw:string, base?:string) {
  const url = httpsUrl(raw,base);
  if (!url || !Object.hasOwn(stores,url.hostname)) return null;
  url.hash = "";
  return url;
}

export function retailerFromLink(raw:string) {
  const url=merchantUrl(raw);
  return url&&merchantProductLink(url.href)?stores[url.hostname]:"";
}

export function retailerDomains(merchant:string) {
  const domain=merchantHost(merchant),brand=words(merchant).replaceAll(" ","");
  return Object.keys(stores).filter(host=>{
    const simple=host.replace(/^www\./,"");
    return domain ? simple===domain || simple.endsWith("."+domain)
      : words(stores[host]).replaceAll(" ","")===brand || simple.split(".")[0].replaceAll("-","")===brand;
  });
}

const parseShopDocument=(html:string)=>new DOMParser().parseFromString(html,"text/html");
type ShopDocument=ReturnType<typeof parseShopDocument>;

async function shopPage(input:string) {
  let url = merchantUrl(input);
  const signal = AbortSignal.timeout(4500);
  for (let hop=0; url && hop<=2; hop++) {
    const response = await fetch(url, {redirect:"manual", signal, headers:{Accept:"text/html"}});
    if ([301,302,303,307,308].includes(response.status)) {
      await response.body?.cancel();
      url = merchantUrl(response.headers.get("location")||"",url.href);
      continue;
    }
    if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
      await response.body?.cancel();
      throw new Error("http_"+response.status);
    }
    const reader = response.body?.getReader();
    if (!reader) throw new Error("missing_page");
    const decoder = new TextDecoder();
    let html="", size=0;
    try {
      for (;;) {
        const {value,done} = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 2500000) {
          await reader.cancel();
          throw new Error("page_size");
        }
        html += decoder.decode(value,{stream:true});
      }
    } finally { reader.releaseLock(); }
    return {doc:parseShopDocument(html+decoder.decode()),url};
  }
  throw new Error("redirect");
}

function is222Search(vehicle:Vehicle, term:string, category:string) {
  const model = words(vehicle.model);
  const series = words(vehicle.series);
  const engine = words(vehicle.engine);
  const variant = words(vehicle.variant);
  const amgFacelift = words(vehicle.make)==="mercedes amg" && model==="s class" &&
    series==="s class 2017" && vehicle.year>=2017 && /\b612 (hp|ps)\b/.test(engine);
  const sedan222 = /^(w|v) ?222$/.test(series);
  return ["mercedes benz","mercedes amg"].includes(words(vehicle.make)) &&
    ["s klasse","s class"].includes(model) && (sedan222 || amgFacelift) &&
    /\bs ?6[35]\b|\b612 (hp|ps)\b/.test(engine) && vehicle.year>=2013 && vehicle.year<=2020 &&
    !/\b(coupe|cabrio|cabriolet|keramik|ceramic|w221|w223|c217|a217)\b/.test(variant+" "+words(term)) &&
    (matchesPartText("Bremsscheiben vorne Vorderachse brake discs front",term,category) ||
      partNumber(term)==="A2224212612");
}

function metadata(doc:ShopDocument, key:string) {
  const value = doc.querySelector('meta[property="'+key+'"],meta[name="'+key+'"],[itemprop="'+key+'"][content]');
  return value?.getAttribute("content") || "";
}

function reviewedMechanicalPages(vehicle:Vehicle, term:string, category:string):Page[] {
  const needsCamshaft=matchesPartText("Nockenwelle Nockenwellenmodul Einlass Auslass",term,category);
  if (!needsCamshaft || selectedEngineCode(vehicle)!=="crbc" || vehicle.year<2012 || vehicle.year>2017 ||
      !["volkswagen","audi","seat","škoda","skoda"].includes(vehicle.make.toLowerCase())) return [];
  // The retailer lists CRBC and the two shafts. Check those details on every fetch.
  return [{url:"https://www.cs-parts.de/Nockenwellenmodul-04L103044AE",expectedSku:"04L103044AE"}];
}

function merchantItems(doc:ShopDocument,url:URL,includeMicrodata=false) {
  const nodes = [];
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      for (const item of [JSON.parse(script.textContent||"null")].flat()) {
        if (item && typeof item==="object") {
          nodes.push(item);
          if (Array.isArray(item["@graph"])) nodes.push(...item["@graph"]);
        }
      }
    } catch { /* Other metadata on the page may still contain the product. */ }
  }
  const productNodes=nodes.filter(node=>node && [node["@type"]].flat().some(t=>t==="Product"||t==="https://schema.org/Product"));
  if (!productNodes.length || includeMicrodata) {
    const selector=["www.rbmperformance.com","www.rbmsaabparts.com"].includes(url.hostname) ? '.detail-produit[itemscope][itemtype="http://data-vocabulary.org/Product"]'
      : ["www.emiauto.eu","www.kfzparts24.de","www.aze-tuning.de","dein-sportauspuff.de","sportauspuff-guenstiger.de","wojstoperformance.de","www.avp-shop.de","shop.ahw-shop.de"].includes(url.hostname)
      ? '[itemscope][itemtype$="/Product"]' : undefined;
    const structured=microdataProduct(doc,selector) || (url.hostname==="www.estore-central.com"?estoreProduct(doc):undefined);
    if (structured) productNodes.push(structured);
  }
  return productNodes;
}

function merchantDetails(doc:ShopDocument,url:URL,item:any) {
  const pageOffers=[item?.offers].flat().filter(value=>value && typeof value==="object");
  const matchingOffers=pageOffers.filter(value=>httpsUrl(value.url,url.href)?.href===url.href);
  const offer=pageOffers.length===1 ? pageOffers[0] : matchingOffers.length===1 ? matchingOffers[0] : undefined;
  const ambiguous=pageOffers.length>1&&!offer;
  const parsedPrice=ambiguous ? null : money(offer?.price ?? (metadata(doc,"product:price:amount") || metadata(doc,"price")));
  const currency=String(offer?.priceCurrency || metadata(doc,"product:price:currency") || metadata(doc,"priceCurrency"));
  const price=currency==="EUR" && parsedPrice!==null && parsedPrice>0 ? parsedPrice : null;
  const image=[item?.image].flat()[0];
  const imageRaw=(typeof image==="string" ? image : image?.url || image?.contentUrl) || metadata(doc,"og:image");
  const photo=typeof imageRaw==="string" ? httpsUrl(imageRaw,url.href) : null;
  const listingTitle=String(item?.name || doc.querySelector("h1")?.textContent || "").trim();
  const name=url.hostname==="ovoko.de" ? listingTitle.replace(/,\s*[\d.,\s]+\s*€\s*\|\s*OVOKO$/i,"") : listingTitle;
  const sku=String(item?.mpn || item?.sku || metadata(doc,"mpn") || metadata(doc,"sku") || "");
  const brand=typeof item?.brand==="string" ? item.brand : item?.brand?.name;
  return {name,sku,brand,price,currency:price===null?"":currency,image:photo?.href||"",facts:offerFacts(item,offer),
    metadata_status:price!==null&&photo?"complete":price!==null?"price_only":photo?"image_only":"identity_only"};
}

function identifiesProduct(item:any) {
  return Boolean(item?.sku || item?.mpn || item?.gtin || item?.gtin13 ||
    [item?.offers].flat().some(offer=>offer?.priceCurrency && money(offer.price)!==null));
}

export async function verifyMerchantListing(raw:string,input:{name:string;merchant:string}) {
  const link=merchantProductLink(raw),domains=retailerDomains(input.merchant);
  if(!link||!domains.includes(new URL(link).hostname))return null;
  const {doc,url}=await shopPage(link);
  const destination=merchantProductLink(url.href);
  if(!destination||!domains.includes(url.hostname))return null;
  const canonicalProduct=(raw:string)=>{
    const link=merchantProductLink(httpsUrl(raw,url.href)?.href||"");
    if(!link||url.hostname!=="shop.ahw-shop.de")return link;
    const canonical=new URL(link);
    canonical.searchParams.delete("c");
    return canonical.href;
  };
  const items=merchantItems(doc,url);
  const matches=items.filter(item=>item.url&&canonicalProduct(item.url)===canonicalProduct(destination));
  const item=matches.length===1 ? matches[0] : items.length===1 && !items[0].url ? items[0] : null;
  if(!item?.name||!identifiesProduct(item))return null;
  const {name,sku,brand,...details}=merchantDetails(doc,url,item);
  if(!sameMerchantArticle(input.name,name,[name,sku,decodeURIComponent(url.pathname)].join(" ")))return null;
  return {...details,name:name.slice(0,200),sku:sku.slice(0,90),manufacturer:String(brand||"").slice(0,120),merchant:stores[url.hostname],
    url:canonicalProduct(destination),observed_at:new Date().toISOString()};
}

async function product(source:Page, vehicle:Vehicle, term:string, category:string, loaded?:Awaited<ReturnType<typeof shopPage>>):Promise<Product|null> {
  const {doc,url} = loaded||await shopPage(source.url);
  if(!merchantProductLink(url.href))throw new Error("product_metadata");
  const productNodes=merchantItems(doc,url,!!source.reviewedExhaust);
  const requiredNumber=source.article?.manufacturer_part_number||source.reviewedExhaust||source.brakeDisc?.number||(source.reviewedFocusRear?focusRear.sku:undefined);
  const item=requiredNumber
    ? productNodes.find(node=>hasPartNumber([node.name,node.mpn,node.sku].join(" "),requiredNumber))
    : productNodes.length===1 ? productNodes[0] : productNodes.find(node=>httpsUrl(node.url)?.href===url.href);
  if(item?.url && httpsUrl(item.url,url.href)?.href!==url.href && !source.article)throw new Error("product_metadata");
  const {name,sku,brand,...details}=merchantDetails(doc,url,item);
  if (!name || !identifiesProduct(item)) throw new Error("product_metadata");

  if(!requestedProduct(name,term,category))return null;
  const identity = [name,sku,decodeURI(url.pathname)].join(" ");
  const detail=url.hostname==="www.cs-parts.de" ? doc.querySelector('[itemprop="mainEntity"] #tab-description .desc')?.cloneNode(true) : null;
  for (const lineBreak of detail?.querySelectorAll("br") || []) lineBreak.replaceWith(" ");
  const description=String(item?.description || detail?.textContent || metadata(doc,"description") || name)
    .replace(/<[^>]*>|\{oenumbers\}/gi," ").replace(/\s+/g," ").trim().slice(0,1400);
  const evidence = seriesEvidence(vehicle,identity);
  const article = source.article;
  const brake = source.brakeDisc;
  const axle = brake && (brake.axle==="front"?"Vorderachse":"Hinterachse");
  const positionLabels=[name,source.expectedSku||source.context?description:"",axle||""];
  const mechanical=isInternalEnginePart(term,category);
  const engineListed=mechanical&&matchesSelectedEngine(vehicle,[identity,description].join(" "));
  if ((!article?.camshaft_position&&evidence==="conflict") || (!article && (variantConflict(vehicle,identity)||yearConflict(vehicle,name))) ||
      (!article && !matchesPosition(term,...positionLabels))) return null;
  if (mechanical && !article && mechanicalEngineConflict(vehicle,identity)) return null;
  if (article) {
    if (!hasPartNumber(identity,article.manufacturer_part_number)) return null;
    // A retailer may use a different SKU. The manufacturer and article number must still agree.
    const brand = words(article.manufacturer);
    const listedBrand = words(typeof item?.brand==="string" ? item.brand : item?.brand?.name);
    if (!(words(name).includes(brand) || listedBrand===brand)) return null;
    if (article.camshaft_position && !matchesCamshaftProduct(item,article)) return null;
  } else if (brake) {
    if (!hasPartNumber([name,sku].join(" "),brake.number) ||
        ![words(brand),...words(name).split(" ")].includes(words(brake.brand)) ||
        !matchesPartText(name+" "+axle,term,category) ||
        matchesPosition(brake.axle==="front"?"hinten":"vorne",name)) return null;
  } else if (source.reviewedExhaust) {
    const brand=source.reviewedExhaust==="SSXVW159"?"milltek":"fox";
    if(!hasPartNumber(identity,source.reviewedExhaust) || !words(name).split(" ").includes(brand) ||
       !/\bscirocco r\b/.test(words(name)))return null;
  } else if (source.reviewedFocusRear) {
    if (!hasPartNumber(identity,focusRear.sku)||!words(identity).includes("brembo"))return null;
  } else if (source.reviewed222) {
    if (!/\b(w222|v222)\b/.test(words(identity))) return null;
  } else if (source.expectedSku) {
    if (!hasPartNumber([name,sku].join(" "),source.expectedSku) || !engineListed || !matchesPartText(name+" "+description,term,category)) return null;
  } else {
    if (mechanical && !engineListed) return null;
    const application=[identity,description].join(" ");
    const broaderEvidence=seriesEvidence(vehicle,application);
    const make=words(vehicle.make);
    const namedModel=modelInText(vehicle,application) && (" "+words(application)+" ").includes(" "+make+" ");
    if (broaderEvidence==="conflict" || (broaderEvidence!=="match" && !engineListed && !namedModel && seriesEvidence(vehicle,source.context||"")!=="match") ||
        !matchesPartText(name+(source.context?" "+description:""),term,category)) return null;
    // These remain unconfirmed merchant candidates, including safety-relevant parts.
  }

  const condition = article?.condition || (source.reviewedExhaust
    ? "Händlerzuordnung für Scirocco R Typ 13 mit R-Heck. Fahrzeuganwendung und Genehmigung beim Händler abgleichen."
    : source.reviewedFocusRear
    ? "Brembo führt die 271-mm-Scheibe für die Hinterachse des Focus III 2.0 ST mit 184 kW. Ausführung und Lieferumfang abgleichen."
    : source.reviewed222
    ? "Händlerzuordnung für die Vorderachse der Baureihe 222. Bremssystem und OE-Nummer am Fahrzeug abgleichen."
    : engineListed ? "Der Händler führt deinen Motorcode auf. Einbaulage und Ausführung vor der Bestellung beim Händler abgleichen."
    : "Fahrzeuganwendung beim Händler prüfen. Motor, Ausstattung und OE-Nummer am Fahrzeug abgleichen.");
  return {
    ...details,description,name:(axle&&!matchesPosition(axle,name)?name+" · "+axle:name).slice(0,200),
    manufacturer:(article?.manufacturer || brake?.brand || brand || "").slice(0,120),url:url.href,merchant:stores[url.hostname],
    part_id:article?.part_id,
    sku:(article?.manufacturer_part_number || (source.reviewedFocusRear ? focusRear.sku : undefined) || source.reviewedExhaust || brake?.number || sku).slice(0,90), condition,
    source_url:article?.source_url||(source.reviewedFocusRear?(focusStWagon(vehicle)?focusRear.wagonSource:focusRear.source):""), evidence:article ? "manufacturer" : "merchant", engine_listed:engineListed,
    observed_at:new Date().toISOString()
  };
}

async function findPages(input:string, article:Article|undefined, vehicle:Vehicle, term:string, category:string, loaded?:Awaited<ReturnType<typeof shopPage>>) {
  const {doc,url} = loaded||await shopPage(input);
  const pages:Page[] = [];
  const atpCatalogue=url.hostname==="www.atp-autoteile.de"&&/^\/de\/search\/mo-\d+\/n-\d+\//.test(url.pathname);
  const catalogueHeading=doc.querySelector("h1")?.textContent||"";
  if(atpCatalogue&&seriesEvidence(vehicle,catalogueHeading)!=="match")return [];
  const links = doc.querySelectorAll(atpCatalogue ? 'a[href^="/de/product/"]'
    : url.hostname==="ovoko.de" ? 'a[href*="/gebrauchte-ersatzteile/"]'
    : '.productbox a[href], .product-wrapper a[href], .listing-item a[href], .listing-item__name a[href], .product-list__item a[href], a.woocommerce-LoopProduct-link[href], a.woocommerce-loop-product__link[href]');
  const context=[doc.querySelector("h1")?.textContent,doc.title].filter(Boolean).join(" ");
  const candidates=[...links].map(link=>({href:link.getAttribute("href")||"",text:link.textContent||""}));
  for(const script of doc.querySelectorAll('script[type="application/ld+json"]')){
   try{
    const roots=[JSON.parse(script.textContent||"null")].flat();
    const nodes=roots.flatMap(root=>[root,...(Array.isArray(root?.["@graph"])?root["@graph"]:[])]);
    for(const node of nodes){
     for(const list of [node?.itemListElement].flat().filter(Boolean)){
      const item=list.item||list;candidates.push({href:typeof item==="string"?item:item.url||item["@id"]||"",text:item.name||list.name||""});
     }
     if([node?.["@type"]].flat().some(type=>type==="Product"||type==="https://schema.org/Product"))candidates.push({href:node.url||"",text:node.name||""});
    }
   }catch{ /* Only explicit links can be followed. */ }
  }
  for (const link of candidates) {
    const target = merchantUrl(link.href,url.href);
    if (!target || target.hostname!==url.hostname || target.search || !merchantProductLink(target.href) ||
        pages.some(page=>page.url===target.href)) continue;
    const text = decodeURI(target.pathname)+" "+link.text;
    if(!requestedProduct(link.text||text,term,category))continue;
    const relevant = article ? hasPartNumber(text,article.manufacturer_part_number)
      : (seriesEvidence(vehicle,text+" "+context)==="match" ||
        isInternalEnginePart(term,category)&&matchesSelectedEngine(vehicle,text)) && matchesPartText(text,term,category);
    if (relevant) pages.push({url:target.href,article,context});
    if (pages.length===(atpCatalogue?6:2)) break;
  }
  return pages;
}


async function productsAt(source:Page,vehicle:Vehicle,term:string,category:string){
 let loaded:Awaited<ReturnType<typeof shopPage>>|undefined=await shopPage(source.url);
 try{const found=await product(source,vehicle,term,category,loaded);if(found)return [found];}catch(error){if(!(error instanceof Error)||error.message!=="product_metadata")throw error;}
 const pages=await findPages(source.url,source.article,vehicle,term,category,loaded);
 const targets=pages.filter(page=>page.url!==loaded!.url.href);
 loaded=undefined;
 const rows=await Promise.all(targets.map(async page=>{
  try{return await product(page,vehicle,term,category);}catch{return null;}
 }));
 return rows.filter((row):row is Product=>row!==null);
}
function recordFailure(failures:SourceFailure[], url:string, error:unknown) {
  const merchant = merchantUrl(url)?.hostname;
  if (!merchant) return;
  const message = error instanceof Error ? error.message : "";
  const reason = ["missing_page","page_size","redirect","product_metadata"].includes(message) || /^http_\d{3}$/.test(message)
    ? message : error instanceof Error && error.name==="TimeoutError" ? "timeout" : "unreachable";
  if (!failures.some(f=>f.merchant===merchant && f.reason===reason)) failures.push({merchant,reason});
}

async function poloCabinOffers(vehicle:Vehicle,term:string,category:string) {
  const group=seriesKey(vehicle.make,vehicle.model,vehicle.series);
  if(words(vehicle.make)!=="volkswagen"||words(vehicle.model)!=="polo"||group!=="polo v"||
     vehicle.year<2011||vehicle.year>2017||category!=="Innenraumfilter"||!matchesPartText("Innenraumfilter Aktivkohle",term,category))return [];
  const sources=[
    "https://www.avp-shop.de/Original-Audi-A1-VW-Fox-Polo-SEAT-Ibiza-Skoda-Fabia-Staub-und-Pollenfilter-Aktivkohle/6R0819653",
    "https://shop.ahw-shop.de/pollenfilter-original-vw-polo-audi-a1-innenraumfilter-staubfilter-aktivkohle",
    "https://www.myparto.com/de/i462/vw-innenraumfilter-6r0819653",
    "https://volkswagen.steingruppe.de/karosserie/klimatisierung/pollenfilter/6r0819653/original-vw/audi-pollenfilter-6r0819653"
  ];
  const results=await Promise.all(sources.map(url=>verifyMerchantListing(url,{
    name:"Original VW Innenraumfilter 6R0819653",merchant:new URL(url).hostname
  }).catch(()=>null)));
  return results.flatMap(product=>product?[{...product,sku:"6R0819653",manufacturer:"Volkswagen",evidence:"merchant",
    engine_listed:false,description:"",condition:"",source_url:""}]:[]);
}

export async function searchOffers(vehicle:Vehicle, term:string, category:string, articles:Article[]) {
  const pages:Page[] = is222Search(vehicle,term,category) ? s63Discs.map(url=>({url,reviewed222:true}))
    : isFocusStRear(vehicle,term,category) ? focusRear.urls.map(url=>({url,reviewedFocusRear:true}))
    : [...sciroccoRPages(vehicle,term,category),...reviewedMechanicalPages(vehicle,term,category),...specialistSources(vehicle,term,category)];
  const brakeSource=vehicleBrakeSource(vehicle,term,category);
  if(brakeSource){
    for (const brakeDisc of brakeSource.offers) {
      if(matchesPosition(term,brakeDisc.axle==="front"?"Vorderachse":"Hinterachse"))pages.push({url:brakeDisc.url,brakeDisc});
    }
    pages.push({url:brakeSource.catalogue});
  }
  const failures:SourceFailure[] = [];
  for (const article of articles.slice(0,3)) {
    for (const url of [...article.urls, ...(articlePages[partNumber(article.manufacturer_part_number)]||[])]) {
      if (merchantProductLink(url) && merchantUrl(url) && !pages.some(page=>page.url===url)) pages.push({url,article});
    }
  }
  const fetchProducts = (sources:Page[]) => Promise.all(spreadRetailers(sources,source=>merchantUrl(source.url)?.hostname||"").slice(0,9).map(async source => {
    try { return await productsAt(source,vehicle,term,category); }
    catch(error) { recordFailure(failures,source.url,error); return []; }
  })).then(rows => rows.flat());

  const [direct,polo]=await Promise.all([fetchProducts(pages),poloCabinOffers(vehicle,term,category)]);
  let products:Product[]=[...direct,...polo];
  if (!products.length) {
    const article = articles[0];
    const needle = article?.manufacturer_part_number || [term,vehicle.make,vehicle.model,vehicle.series].filter(Boolean).join(" ");
    const query = encodeURIComponent(needle);
    const searchPages = [
      "https://"+frankfurt+"/?qs="+query,
      "https://levoil.de/?s="+query+"&post_type=product"
    ];
    const discovered = await Promise.all(searchPages.map(async url => {
      try { return await findPages(url,article,vehicle,term,category); }
      catch(error) { recordFailure(failures,url,error); return []; }
    }));
    const eligible = [...new Map(discovered.flat().map(page=>[page.url,page])).values()];
    products = await fetchProducts(eligible.filter(page=>!pages.some(previous=>previous.url===page.url)));
  }
  return {products:[...new Map(products.map(item=>[item.url,item])).values()].sort((a,b)=>(a.price??Infinity)-(b.price??Infinity)),failures};
}

export async function offersFromWeb(hits:{url:string}[], vehicle:Vehicle, term:string, category:string, articles:Article[] = []) {
  const failures:SourceFailure[] = [];
  const unique=[...new Map(hits.filter(hit=>merchantUrl(hit.url)).map(hit=>[hit.url,hit])).values()];
  const sources=spreadRetailers(unique,hit=>new URL(hit.url).hostname).slice(0,8);
  let cursor=0;
  const rows:Product[][]=[];
  const worker=async()=>{while(cursor<sources.length){const hit=sources[cursor++];
   const result=await (async()=>{
    try {
      const text=[(hit as any).title,(hit as any).snippet].join(" ");
      const article=articles.find(article=>hasPartNumber(text,article.manufacturer_part_number));
      return await productsAt({...hit,article},vehicle,term,category);
    }
    catch(error) { recordFailure(failures,hit.url,error); return []; }
   })();rows.push(result);
  }};
  await Promise.all([worker(),worker(),worker(),worker()]);
  return {products:rows.flat().sort((a,b)=>(a.price??Infinity)-(b.price??Infinity)),failures};
}
