// Source-backed search. Price and fitment evidence come from their respective sources.
import {catalogueEngines, catalogueParts} from "./catalogue.mjs";
import {additionalRetailerHosts,offersFromWeb,searchOffers,retailerDomains,retailerFromLink,reviewedBrakeApplication,specialistSources,spreadRetailers,verifyMerchantListing} from "./offers.ts";
import type {Article, Product, Vehicle} from "./offers.ts";
import {hasPartNumber,isInternalEnginePart,matchesPartText,matchesSelectedEngine,mechanicalEngineConflict,modelInText,selectedEngineCode,seriesEvidence,variantConflict,words,yearConflict} from "./vehicle-fitment.mjs";
import {siteRequest} from "../_shared/site-config.mjs";
import {JsonBodyError, readJson} from "../_shared/read-json.mjs";
import {assessApplication, conflictsWithApplications, effectiveVehicle, filterApplications, filterProducts, matchesRequestedReference, searchPlan, searchTerm, validateSearchDetails} from "./search-guide.mjs";
import {brakeCatalogueSources} from "./vehicle-brake-sources.mjs";
import {lookupSerper,lookupShopping,organicPartsQuery,researchSourceUrl} from "./search-providers.mjs";
import {retailerPartQuery,understandPartQuery} from "./part-search.mjs";
import {batteryMarketQuery,shoppingProducts,shoppingQuery,combineProducts} from "./shopping-products.mjs";
import {offerObservations} from "./offer-observations.mjs";
import {merchantProductLink,offerInput} from "./product-link.mjs";
import {merchantQuery,merchantResults} from "./offer-resolver.mjs";
import {batterySearch,batterySpecifications,requestedProduct} from "./product-kind.mjs";
import {catalogueVehicle,e92Camshaft} from "./e92-camshafts.mjs";

const publishableKeys = () => Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
const serviceKey = () => JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
// Bounded comparison snapshots retain source attribution; they are separate from the verified parts catalogue.
const fields = new Set(["make","model","year","engine","series","variant","part","category","details","literal"]);

async function database(table:string, filter:Record<string,string>, body?:unknown) {
  const key = serviceKey();
  if (!key) throw new Error("service_key");
  const url = new URL("/rest/v1/"+table,Deno.env.get("SUPABASE_URL") || "https://umhzxsryqhwzxrmkbmwp.supabase.co");
  url.search = new URLSearchParams(filter).toString();
  const response = await fetch(url,{
    method:body===undefined?"GET":"POST",
    headers:{apikey:key,"Content-Type":"application/json",Accept:"application/json",
      Prefer:"return=representation,resolution=merge-duplicates"},
    body:body===undefined?undefined:JSON.stringify(body),
    signal:AbortSignal.timeout(4000)
  });
  if (!response.ok) throw new Error(table+" "+response.status);
  if (response.status===204) return null;
  return await response.json();
}

function validText(value:unknown,max:number,required=false):value is string {
  return typeof value==="string" && value.length<=max && (!required||!!value.trim()) &&
    /^[\p{L}\p{N}\p{M} &'’".,+!?()#;:/_–—-]*$/u.test(value) &&
    !/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(value);
}

function normalize(value:string) {
  return value.normalize("NFKC").trim().replace(/\s+/g," ");
}

async function hashKey(parts:unknown[]) {
  const encoded = new TextEncoder().encode(JSON.stringify(parts).toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256",encoded);
  return Array.from(new Uint8Array(digest), byte=>byte.toString(16).padStart(2,"0")).join("");
}

async function savedResearch(key:string) {
  const rows = await database("shared_parts_research",{
    select:"payload,checked_at",query_hash:"eq."+key,expires_at:"gt."+new Date().toISOString(),limit:"1"
  });
  return rows[0] ? {...rows[0].payload,status:"cached",fetched_at:rows[0].checked_at} : null;
}

async function saveResearch(key:string, payload:any, minutes:number, checked = new Date()) {

  try {
    await database("shared_parts_research",{on_conflict:"query_hash"},[{
      query_hash:key,payload,checked_at:checked.toISOString(),
      expires_at:new Date(+checked+minutes*60000).toISOString()
    }]);
  } catch { console.warn("PartKryx search cache write failed"); }
}

type ShoppingResult = Awaited<ReturnType<typeof lookupShopping>> & { checkedAt?: string; attempted?: boolean };
type AssessedApplication=Awaited<ReturnType<typeof catalogueParts>>[number] & {assessment:ReturnType<typeof assessApplication>};
type SearchProduct=Omit<Product,"engine_listed"> & {offer_link_type?:string; reference_part_id?:number; price_source?:string; image_source?:string};
type SearchPlan={
  status:string;questions:ReturnType<typeof searchPlan>["questions"];matched_parts?:number[];
  requires_catalogue_match?:boolean;message?:string;english_message?:string;
};

// Vehicle-specific checks run after retrieving the shared provider result.
async function queryShopping(phrase:string, secret:string):Promise<ShoppingResult> {
  const key = await hashKey(["serper-shopping-v1",normalize(phrase)]);
  const snapshot = await savedResearch(key).catch(()=>null);
  if (Array.isArray(snapshot?.shopping)) {
    const age = Date.now()-Date.parse(snapshot.fetched_at);
    if (age>=0 && age<60*60*1000)
      return {status:"cached",provider:"serper",results:snapshot.shopping,checkedAt:snapshot.fetched_at};
  }
  const claim = await database("rpc/reserve_parts_web_lookup",{},{key_hash:key}).catch(()=>"provider_error");
  const result = claim==="reserved"
    ? await lookupShopping(phrase,secret)
    : {status:claim,provider:"serper",results:[]};
  if (result.status==="live") {
    const checked = new Date();
    await saveResearch(key,{shopping:result.results},result.results.length?1440:5,checked);
    return {...result,checkedAt:checked.toISOString()};
  }
  const age=snapshot&&Date.now()-Date.parse(snapshot.fetched_at);
  if (Array.isArray(snapshot?.shopping) && snapshot.shopping.length && age>=0 && age<24*60*60*1000)
    return {status:"stale",provider:"serper",results:snapshot.shopping,checkedAt:snapshot.fetched_at,attempted:claim==="reserved"};
  return {...result,attempted:claim==="reserved"};
}

async function manufacturerReferences(vehicle:Vehicle, category:string) {
  if (!category) return [];
  const rows = await database("research_part_candidates",{
    select:"manufacturer,manufacturer_part_number,part_name,source_vehicle_variant,fitment_conditions,source_url",
    make:"eq."+vehicle.make,model:"eq."+vehicle.model,category:"eq."+category,fitment_status:"eq.research_only",
    and:"(or(year_from.is.null,year_from.lte."+vehicle.year+"),or(year_to.is.null,year_to.gte."+vehicle.year+"))",
    order:"manufacturer.asc,manufacturer_part_number.asc",limit:"20"
  });
  return rows.filter((row:{source_vehicle_variant:string})=>seriesEvidence(vehicle,row.source_vehicle_variant)!=="conflict");
}

async function webResearch(secret:string|undefined, vehicle:Vehicle, term:string, category:string, details:any, applications:any[], excluded:any[], domains:string[] = []) {
  if(!secret) return {status:"not_configured",provider:"none",results:[]};
  const reference=details.oe_number || applications[0]?.manufacturer_part_number;
  const phrase=reference
    ? [term,reference,applications[0]?.manufacturer,vehicle.make,vehicle.model,details.transmission].filter(Boolean).join(" ")
    : batterySearch(term,category) ? batteryMarketQuery(vehicle,term,details)
    : organicPartsQuery(vehicle,retailerPartQuery(term,category,vehicle.make),category,details);
  const scope=domains.length?" ("+domains.map(host=>"site:"+host).join(" OR ")+")":"";
  const query=phrase+" Ersatzteil kaufen"+scope+" -site:ebay.de -site:ebay.com";
  const key=await hashKey(["serper-organic-v1",normalize(query)]);
  const snapshot=await savedResearch(key).catch(()=>null);
  let web;
  if (Array.isArray(snapshot?.organic)) {
    web={status:"cached",provider:"serper",results:snapshot.organic};
  } else {
    const claim=await database("rpc/reserve_parts_web_lookup",{},{key_hash:key}).catch(()=>"provider_error");
    if (claim!=="reserved") return {status:claim,provider:"serper",results:[]};
    web=await lookupSerper(query,secret);
    if (web.status!=="live") return web;
    await saveResearch(key,{organic:web.results},web.results.length?60:5);
  }
  try {
    const links = new Map();
    const mechanical=isInternalEnginePart(term,category);
    for (const row of web.results) {
      const link = typeof row?.url==="string" && researchSourceUrl(row.url);
      if (!link || domains.length&&!domains.includes(link.hostname) || typeof row.title!=="string" || links.has(link.href)) continue;
      const snippet = typeof row.content==="string" ? row.content.slice(0,350) : "";
      let path=link.pathname;
      try {path=decodeURIComponent(path);}catch { /* The title may still identify the part. */ }
      const identity=[row.title,path].join(" ");
      const description = [identity,snippet].join(" ");
      if(conflictsWithApplications(description,excluded))continue;
      const evidence = seriesEvidence(vehicle,description);
      const knownReference=applications.some(part=>hasPartNumber(description,part.manufacturer_part_number));
      const explicitReference=!!details.oe_number&&hasPartNumber(identity,details.oe_number);
      if (batterySearch(term,category) && !batterySpecifications(description,details,term)) continue;
      if (!requestedProduct(row.title,term,category) || mechanical&&mechanicalEngineConflict(vehicle,description)) continue;
      const engineListed=mechanical&&matchesSelectedEngine(vehicle,description);
      if (mechanical && selectedEngineCode(vehicle) && !knownReference && !engineListed && !details.oe_number) continue;
      if (!matchesRequestedReference(description,details.oe_number,applications) || evidence==="conflict" || variantConflict(vehicle,identity) || yearConflict(vehicle,row.title) ||
          (!knownReference && !explicitReference && (!matchesPartText(identity,category||term,category) || !matchesPartText(description,term,category))) ||
          (evidence!=="match" && !knownReference && !explicitReference && !engineListed && !modelInText(vehicle,description))) continue;
      links.set(link.href,{title:row.title.slice(0,140),snippet,url:link.href,merchant:link.hostname});
      if (links.size===8) break;
    }
    return {status:web.status,provider:web.provider,results:[...links.values()]};
  } catch { return {status:"provider_error",provider:web.provider,results:[]}; }
}

async function research(vehicle:Vehicle, term:string, category:string, key:string, details:any) {
  const cached = await savedResearch(key);
  if (cached) return cached;
  const brakeCatalogue=brakeCatalogueSources(vehicle,term,category,details);
  const merchantClaim = await database("rpc/reserve_parts_merchant_lookup",{},{key_hash:key});
  if (merchantClaim==="busy") {
    for (const delay of [400,800,1500,2500]) {
      await new Promise(resolve=>setTimeout(resolve,delay));
      const hit = await savedResearch(key);
      if (hit) return hit;
    }
    return {status:"busy",products:[],references:[],results:brakeCatalogue};
  }

  const engines = await catalogueEngines(database,vehicle).catch(()=>[]);
  const reviewedCamshaft=e92Camshaft(vehicle,term,category,details);
  const [reviewed, catalogue] = await Promise.allSettled([
    manufacturerReferences(vehicle,category),
    catalogueParts(database,engines,catalogueVehicle(vehicle,term,category,details),reviewedCamshaft?.number||term,category,true)
  ]);
  if (reviewed.status==="rejected" || catalogue.status==="rejected") {
    console.warn("PartKryx source lookup unavailable", reviewed.status, catalogue.status);
  }
  const applications = catalogue.status==="fulfilled" ? catalogue.value : [];
  const eligible:AssessedApplication[]=filterApplications(applications,vehicle,term,details);
  const foundParts = [...new Map(eligible.map(part=>[part.id,part])).values()];
  const excluded=applications.filter(part=>!foundParts.some(accepted=>accepted.id===part.id));
  let plan:SearchPlan = searchPlan(vehicle,term,category,details,engines,applications);
  if (reviewedCamshaft && plan.status!=="catalogue_match") {
    return {status:"empty",products:[],results:[],references:[],search_plan:plan,provider:"none"};
  }
  const oldOffers = merchantClaim==="reserved" && foundParts.length ? await database("part_offers",{
    select:"part_id,product_url",part_id:"in.("+foundParts.map(p=>p.id).join(",")+")",
    verification_status:"eq.verified",limit:"40"
  }).catch(()=>[]) : [];
  const articles:Article[] = foundParts.map(row=>({
    part_id:row.id, manufacturer:row.manufacturer, manufacturer_part_number:row.manufacturer_part_number,
    source_url:row.fitment.source_url || row.source_url,
    condition:row.fitment.notes || row.engine,
    camshaft_position:row.assessment.status==="catalogue_match"?reviewedCamshaft?.position:undefined,
    urls:oldOffers.filter((offer:{part_id:number})=>offer.part_id===row.id).map((offer:{product_url:string})=>offer.product_url)
  }));
  const conditional = foundParts.filter(p=>p.match==="conditional").map(p=>({
    manufacturer:p.manufacturer,manufacturer_part_number:p.manufacturer_part_number,part_name:p.part_name,
    source_vehicle_variant:p.engine,fitment_conditions:p.fitment.notes,source_url:p.fitment.source_url
  }));
  const references = [...conditional,...(reviewed.status==="fulfilled" ? reviewed.value : [])];
  const secret=Deno.env.get("SERPER_API_KEY");
  const phrase=shoppingQuery(vehicle,term,foundParts,details);
  const [direct,shopping] = await Promise.all([
    merchantClaim==="reserved" ? searchOffers(vehicle,term,category,articles) : {products:[],failures:[]},
    secret&&!reviewedCamshaft ? queryShopping(phrase,secret) : {status:"not_configured",provider:"none",results:[],checkedAt:undefined}
  ]);
  const engineReferences=direct.products.filter(product=>product.engine_listed && product.metadata_status==="complete").map(product=>product.sku).filter(Boolean);
  const isMatched=(product:{part_id?:number,evidence?:string})=> !reviewedCamshaft ||
    product.evidence==="manufacturer"&&foundParts.some(part=>part.id===product.part_id && part.assessment.status==="catalogue_match");
  const marketProducts = (batch:ShoppingResult):SearchProduct[] => filterProducts(
    shoppingProducts(batch.results,vehicle,term,category,foundParts,details,
      batch.checkedAt ? new Date(batch.checkedAt) : new Date(),engineReferences,batch.status==="stale"),
    foundParts,term,details,excluded).filter(isMatched);
  let candidates=marketProducts(shopping);
  let repeatedShopping=false;
  let delayedShopping=shopping.status==="stale";
  if(secret && ["live","cached"].includes(shopping.status) && batterySearch(term,category) &&
      !details.oe_number && !foundParts.length && candidates.filter(product=>product.image).length<6) {
    const broader=batteryMarketQuery(vehicle,term,details);
    if(broader!==phrase){
      const extra=await queryShopping(broader,secret);
      repeatedShopping=extra.attempted===true || ["live","cached","stale"].includes(extra.status);
      delayedShopping=delayedShopping||extra.status==="stale";
      const combined:SearchProduct[]=combineProducts([...marketProducts(extra),...candidates]);
      const specific=combined.filter(product=>!product.general_candidate).slice(0,20);
      candidates=[...specific,...combined.filter(product=>product.general_candidate).slice(0,Math.max(0,8-specific.length))];
    }
  }
  const market=merchantClaim==="reserved" ? await verifyMarketCandidates(candidates,direct.products) : [];
  const comparable:SearchProduct[]=filterProducts(combineProducts([...market,...direct.products]),foundParts,term,details,excluded);
  const complete=comparable
    .filter(product=>isMatched(product)&&product.price!==null&&product.image&&!product.general_candidate&&!product.stale_price);
  const sellers=new Set(complete.map(product=>words(product.merchant.replace(/^www\./i,"").replace(/\.[a-z.]+$/i,"")).replaceAll(" ","")).filter(Boolean));
  const enough=reviewedCamshaft?complete.length>0:sellers.size>=4;
  const web = enough || repeatedShopping ? {status:"skipped",provider:"",results:[]} : await webResearch(secret,vehicle,term,category,details,foundParts,excluded);
  const fallback = merchantClaim==="reserved" && web.results.length
    ? await offersFromWeb(web.results,vehicle,term,category,articles) : {products:[],failures:[]};
  const alternateTerm=retailerPartQuery(term,category,vehicle.make);
  let additionalStatus="skipped";
  const seen=combineProducts([...market,...direct.products,...fallback.products]);
  const comparableSources:SearchProduct[]=seen;
  const distinct=new Set(comparableSources
    .filter(item=>item.price!==null&&!item.general_candidate&&merchantProductLink(item.url))
    .map(item=>new URL(item.url).hostname.replace(/^www\./,"")));
  if(merchantClaim==="reserved"&&secret&&!reviewedCamshaft&&distinct.size<4&&
     (foundParts.length||seen.length||alternateTerm===term)&&["live","cached","skipped"].includes(web.status)){
    const extra=await webResearch(secret,vehicle,term,category,details,foundParts,excluded,additionalRetailerHosts(seen));
    additionalStatus=extra.status;
    const visited=new Set(seen.map((item:SearchProduct)=>merchantProductLink(item.url)));
    const other=await offersFromWeb(extra.results.filter((row:{url:string})=>!visited.has(merchantProductLink(row.url))),vehicle,term,category,articles);
    fallback.products.push(...other.products);
    fallback.failures.push(...other.failures);
  }
  let alternateStatus="skipped";
  if (secret && alternateTerm!==term && !details.oe_number && !foundParts.length &&
      ["live","cached"].includes(shopping.status) && ["live","cached"].includes(web.status) &&
      ![...market,...direct.products,...fallback.products].some(product=>product.price!==null && !product.general_candidate)) {
    const widerPhrase=organicPartsQuery(vehicle,alternateTerm,category,details);
    if (widerPhrase!==phrase) {
      const extra=await queryShopping(widerPhrase,secret);
      alternateStatus=extra.status;
      delayedShopping=delayedShopping||extra.status==="stale";
      if(merchantClaim==="reserved")market.push(...await verifyMarketCandidates(marketProducts(extra),[...market,...direct.products,...fallback.products],1));
    }
  }
  const partsById=new Map(foundParts.map(part=>[part.id,part]));
  const filtered:SearchProduct[]=filterProducts(combineProducts([...market,...direct.products,...fallback.products]),foundParts,term,details,excluded);
  const products = filtered.filter(product=>
    isMatched(product)&&merchantProductLink(product.url)&&product.offer_link_type!=="lookup").map(product=>{
    const reviewedBrake=reviewedBrakeApplication(vehicle,term,category,product);
    if(reviewedBrake)return {...product,...reviewedBrake,general_candidate:false};
    const part=partsById.get(product.part_id||product.reference_part_id);
    const assessment=part?.assessment;
    const crossReference=product.reference_part_id&&assessment&&["application_found","reference_match","manufacturer_match"].includes(assessment.status);
    return {...product,
      fitment_status:crossReference?"cross_reference_found":assessment?.status||"unconfirmed",
      fitment_conflicts:assessment?.conflicts||[],fitment_unresolved:assessment?.unresolved||[],
      fitment_proof:assessment?{oe_numbers:part?.oe||[],equipment_codes:assessment.equipment_codes}:undefined
    };
  });
  if(!reviewedCamshaft&&products.some(product=>product.fitment_status==="manufacturer_match")){
    plan={...plan,status:"manufacturer_match",
      message:"Die Angebote mit Herstellerbeleg passen laut Katalog zu deiner Auswahl. Öffne den Abgleich am jeweiligen Artikel.",
      english_message:"Manufacturer-backed offers match your selection according to the catalogue. Open the fitment check on the specific offer."};
  }
  const observations=offerObservations(products);
  if (observations.length) {
    await database("rpc/save_catalogue_offer_observations",{},{records:observations})
      .catch(()=>console.warn("PartKryx merchant observations could not be stored"));
  }
  const failures = [...direct.failures,...fallback.failures];
  for (const {merchant,reason} of failures) console.warn("PartKryx merchant",merchant,reason);
  const results=products.length||details.oe_number||details.transmission?[]:[
    ...specialistSources(vehicle,term,category).filter(row=>row.source_kind==="manufacturer_catalogue"),
    ...brakeCatalogue
  ];
  const payload = {
    products, search_plan:plan, shopping_status:shopping.status, relaxed_shopping_status:alternateStatus, additional_retailer_status:additionalStatus,
    results:reviewedCamshaft?[]:results, references:reviewedCamshaft?[]:references, web_status:web.status,
    merchant_status:merchantClaim==="reserved"?(failures.length?"partial":"searched"):merchantClaim,
    merchant_failures:failures,
    provider:web.provider || (Deno.env.get("SERPER_API_KEY") ? "serper" : "none"),
    license:Deno.env.get("SERPER_API_KEY") ? "Serper Search API" : "Hersteller- und Händlerquellen"
  };
  const checked = new Date();
  const hasResults = products.length || payload.results.length || payload.references.length || plan.matched_parts?.length;
  const minutes = delayedShopping ? 5 : products.length ? 60 : hasResults ? 30
    : failures.length || web.status!=="live" ? 5 : 20;
  await saveResearch(key,payload,minutes,checked);
  return {...payload,status:hasResults?"live":"empty",fetched_at:checked.toISOString()};
}

type MerchantCandidate={name:string;merchant:string};
type VerifiedListing=NonNullable<Awaited<ReturnType<typeof verifyMerchantListing>>>;
type OfferResolution={status:string;url?:string;product?:VerifiedListing;reason?:string};

async function resolveOffer(value:MerchantCandidate):Promise<OfferResolution>{
  const fallback={status:"unavailable"};
  const input=offerInput(value);
  if(!input)return fallback;
  const key=await hashKey(["merchant-product-page-v1",input]);
  const cached=await savedResearch(key).catch(()=>null);
  if(cached)return cached;
  const domains=retailerDomains(input.merchant),secret=Deno.env.get("SERPER_API_KEY");
  if(!domains.length||!secret)return fallback;
  const claim=await database("rpc/reserve_parts_web_lookup",{},{key_hash:key}).catch(()=>"provider_error");
  if(claim!=="reserved")return {...fallback,reason:claim};
  const merchant=domains[0];
  const result=await lookupSerper(merchantQuery({...input,merchant}),secret);
  const attempts=merchantResults(result.results,{...input,merchant}).slice(0,2);
  const pages=await Promise.all(attempts.map(url=>verifyMerchantListing(url,input).catch(()=>null)));
  const product=pages.find(Boolean);
  const payload=product?{status:"resolved",url:product.url,product}:{...fallback,reason:result.status};
  await saveResearch(key,payload,product?60:5);
  return payload;
}

async function verifyMarketCandidates(candidates:SearchProduct[],alreadyLinked:{url:string}[],lookupLimit=5):Promise<SearchProduct[]> {
  const linked=new Set(alreadyLinked.map(product=>merchantProductLink(product.url)));
  const attributed=candidates.map(candidate=>{
    const retailer=retailerFromLink(candidate.url);
    return retailer?{...candidate,merchant:retailer}:candidate;
  });
  const eligible=spreadRetailers(attributed.filter(product=>retailerDomains(product.merchant).length&&(!product.url||!linked.has(product.url))),
    product=>retailerDomains(product.merchant)[0]);
  const withDirect=eligible.filter(product=>product.url).slice(0,12);
  const withoutDirect=eligible.filter(product=>!product.url).slice(0,lookupLimit);
  const [direct,resolved]=await Promise.all([
    Promise.all(withDirect.map(async candidate=>({
      candidate,product:await verifyMerchantListing(candidate.url,candidate).catch(()=>null)
    }))),
    Promise.all(withoutDirect.map(async candidate=>({candidate,product:(await resolveOffer(candidate)).product})))
  ]);
  if(withoutDirect.length<lookupLimit){
    const retry=direct.filter(row=>!row.product).slice(0,lookupLimit-withoutDirect.length);
    resolved.push(...await Promise.all(retry.map(async ({candidate})=>({candidate,product:(await resolveOffer(candidate)).product}))));
  }
  return [...direct,...resolved].flatMap(({candidate,product})=>{
    if(!product)return [];
    return [{...candidate,...product,sku:candidate.sku||product.sku,manufacturer:candidate.manufacturer||product.manufacturer,
      image:product.image||candidate.image,offer_link_type:"merchant",price_source:product.price!==null?"Händler-Produktseite":"",
      image_source:product.image?"Händler-Produktseite":"Google Shopping",stale_price:false}];
  });
}

Deno.serve(async (request:Request)=>{
  const {allowed, headers, json} = siteRequest(request, "content-type, apikey");
  if (!allowed) return json({error:"Origin not permitted"},403);
  if (request.method==="OPTIONS") return new Response(null,{status:204,headers});
  if (request.method!=="POST") return json({error:"Method not allowed"},405);
  try {
    if (!publishableKeys().includes(request.headers.get("apikey")||"")) return json({error:"Invalid publishable key"},401);
    const p = await readJson(request,4000);
    if(p?.action==="resolve_offer"){
      const input=offerInput(p);
      if(!input||Object.keys(p).some(key=>!["action","name","merchant"].includes(key)))return json({error:"Invalid offer"},422);
      const {status,url,reason}=await resolveOffer(input);
      return json({status,url,reason});
    }
    if (!p || typeof p!=="object" || Array.isArray(p) || Object.keys(p).some(key=>!fields.has(key))) {
      return json({error:"Invalid input"},422);
    }
    if (!validText(p.make,90,true) || !validText(p.model,140,true) || !validText(p.part,80,true) ||
        !Number.isInteger(p.year) || p.year<1885 || p.year>new Date().getUTCFullYear()+1 ||
        !validText(p.engine??"",160) || !validText(p.series??"",160) ||
        !validText(p.variant??"",100) || !validText(p.category??"",80) ||
        (p.literal!==undefined && typeof p.literal!=="boolean")) {
      return json({error:"Invalid vehicle/part"},422);
    }
    let details;
    try { details = validateSearchDetails(p.details); } catch { return json({error:"Ungültige Zusatzangaben. Bitte Eingaben prüfen."},422); }
    const vehicle = effectiveVehicle({
      make:normalize(p.make),model:normalize(p.model),series:normalize(p.series||""),
      year:p.year,engine:normalize(p.engine||""),variant:normalize(p.variant||"")
    },details);
    const understanding=understandPartQuery(normalize(p.part),{literal:p.literal===true});
    if(understanding.status==="ambiguous")return json({status:"needs_clarification",understanding,products:[],results:[],references:[],provider:"none"});
    const category=p.literal ? "" : understanding.category || (understanding.status==="identifier"?normalize(p.category||""):"");
    const plan:SearchPlan=searchPlan(vehicle,understanding.query,category,details,[],[],{preflight:true});
    if (plan.status==="conflict") return json({error:plan.message,search_plan:plan,understanding,products:[],results:[],references:[]},422);
    if (plan.status==="unsupported") return json({status:"empty",search_plan:plan,understanding,products:[],results:[],references:[],provider:"none"});
    if (plan.requires_catalogue_match && plan.status==="needs_details") {
      return json({status:"needs_fitment_details",search_plan:plan,understanding,products:[],results:[],references:[],provider:"none"});
    }
    const term=searchTerm(understanding.query,details);
    const version=plan.requires_catalogue_match?"bmw-camshaft-v4":"market-direct-products-v4";
    const key = await hashKey([version,Boolean(Deno.env.get("SERPER_API_KEY")),vehicle,term,category,details,p.literal===true]);
    return json({...await research(vehicle,term,category,key,details),understanding});
  } catch (error) {
    if (error instanceof JsonBodyError) return json({error:error.message},error.status);
    console.error("PartKryx research",error instanceof Error ? error.message : "unknown");
    return json({status:"error",products:[],results:[],references:[]},503);
  }
});
