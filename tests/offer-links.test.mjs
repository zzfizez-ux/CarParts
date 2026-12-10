import {test} from "node:test";
import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {registerHooks} from "node:module";
import {merchantLink,merchantProductLink} from "../supabase/functions/live-web-search/product-link.mjs";
import {merchantResults} from "../supabase/functions/live-web-search/offer-resolver.mjs";
import {buildComparison} from "../offer-comparison.js";
import {renderOfferComparison} from "../offer-comparison-ui.js";
import {openMerchantOffer,lookupMerchantOffer} from "../offer.js";

const offer={name:"Pollenfilter Original VW Polo Audi A1 Innenraumfilter Staubfilter Aktivkohle",merchant:"AVP Shop"};
const title="Original Audi A1 VW Fox Polo SEAT Ibiza Skoda Fabia Staub- und Pollenfilter Aktivkohle";
const target="https://www.avp-shop.de/Original-Audi-A1-VW-Fox-Polo-SEAT-Ibiza-Skoda-Fabia-Staub-und-Pollenfilter-Aktivkohle/6R0819653";
const stale={...offer,url:"https://www.google.com/shopping/product/15601512735813868186",price:23.6,currency:"EUR",image:"https://example.com/filter.jpg",offer_link_type:"shopping"};
const resolved={...stale,url:target,name:title,offer_link_type:"merchant"};

test("cached Google offers and retailer search or checkout pages are excluded from comparisons",()=>{
 const urls=["https://www.avp-shop.de/","https://www.avp-shop.de/search?query=pollenfilter","https://www.avp-shop.de/?q=6R0819653",
   "https://www.avp-shop.de/de/","https://www.avp-shop.de/checkout/cart","https://www.avp-shop.de/index.php?s=6R0819653"];
 assert.deepEqual(buildComparison({products:[stale,...urls.map(url=>({...resolved,url})),{...resolved,offer_link_type:"lookup"}]}),[]);
 assert.equal(merchantProductLink(target+"?utm_source=shopping#details"),target);
 for(const url of ["javascript:alert(1)","http://shop.de/p","https://user:pass@shop.de/p","https://127.0.0.1/p","https://test.local/p","https://www.ebay.de/itm/123",stale.url])assert.equal(merchantLink(url),"");
});
test("the AVP listing finds the same charcoal filter despite the retailer's longer title",()=>{
 const wrong=[
  {url:target.replace("avp-shop.de","different-shop.de"),title},
  {url:target.replace("Aktivkohle","Standard"),title:title.replace(" Aktivkohle","")},
  {url:target.replace("6R0819653","double-pack"),title:"2x "+title},
  {url:"https://www.avp-shop.de/search",title}
 ];
 assert.deepEqual(merchantResults(wrong,{...offer,merchant:"www.avp-shop.de"}),[]);
 assert.deepEqual(merchantResults([...wrong,{url:target,title}],offer),[target]);
});
test("comparison opens the verified product page directly and has no legacy intermediary",()=>{
 const {document}=parseHTML('<html><body><section id="comparison"></section></body></html>');globalThis.document=document;
 const container=document.getElementById("comparison");
 renderOfferComparison(container,{products:[stale,resolved]});
 const links=[...container.querySelectorAll(".comparison-card .comparison-buy")];
 assert.deepEqual(links.map(link=>link.getAttribute("href")),[target]);
 assert.doesNotMatch(container.innerHTML,/offer\.html|google\.com/);
});
test("an exact article reference resolves short merchant titles while excluding bundles and other article numbers",()=>{
 const oil={name:"Original VW Ölfilter Golf 7 Passat B8 Polo Tiguan Touran T6 1.6/2.0 TDI 03N115562B",merchant:"myparto.com"};
 const row={title:"Original VOLKSWAGEN Ölfilter - 03N 115 562 B",url:"https://www.myparto.com/de/i7058/vw-oelfilter-03n115562b"};
 assert.deepEqual(merchantResults([row],oil),[row.url]);
 for(const item of [{...row,title:"Original VOLKSWAGEN Ölfilter - 06L115562B",url:row.url.replace("03n115562b","06l115562b")},
  {...row,title:row.title+", N90813202 + Schraube"},{...row,title:"2x "+row.title}])assert.deepEqual(merchantResults([item],oil),[]);
});
const config={url:"https://test.supabase.co",publishableKey:"public-test"};
test("old bookmarks open a verified product or keep the customer on the localized status page",async()=>{
 for(const outcome of [{status:"resolved",url:target},{status:"cached",url:target},{status:"unavailable"},{status:"resolved",url:stale.url}]){
  const document=parseHTML('<html lang="en"><body><p id="offerStatus"></p><a href="./">Back to PartKryx</a></body></html>').document;
  globalThis.document=document;
  const redirects=[],location={search:"?"+new URLSearchParams(offer),replace:url=>redirects.push(url)};
  await openMerchantOffer(document,location,config,async()=>Response.json(outcome));
  assert.deepEqual(redirects,outcome.url===target?[target]:[]);
  if(outcome.url!==target)assert.match(document.getElementById("offerStatus").textContent,/No verified retailer product page/);
  assert.deepEqual([...document.querySelectorAll("a")].map(link=>link.getAttribute("href")),["./"]);
 }
 assert.equal(await lookupMerchantOffer(offer,config,async()=>{throw new Error("network");}),"");
});

registerHooks({resolve(specifier,context,next){return next(specifier==="npm:linkedom@0.18.12"?"linkedom":specifier,context);}});
let handler;
const env={SUPABASE_PUBLISHABLE_KEYS:'{"default":"public-test"}',SUPABASE_SECRET_KEYS:'{"default":"private-test"}',SUPABASE_URL:config.url,SERPER_API_KEY:"serper-test-private"};
globalThis.Deno={env:{get:key=>env[key]},serve:fn=>handler=fn};
await import("../supabase/functions/live-web-search/index.ts");
function request(body,apikey="public-test"){
 return new Request(config.url+"/functions/v1/live-web-search",{method:"POST",headers:{apikey,Origin:"https://zzfizez-ux.github.io","Content-Type":"application/json"},body:JSON.stringify(body)});
}
function stub({quota=false,indexed=true,available=true}={}){
 const cache=new Map(),counts={provider:0,budget:0,page:0};
 globalThis.fetch=async(raw,options={})=>{
  const url=new URL(raw);
  if(url.hostname==="test.supabase.co"){
   if(url.pathname.endsWith("reserve_parts_web_lookup")){counts.budget++;return Response.json(quota?"quota":"reserved");}
   if(url.pathname.endsWith("reserve_parts_merchant_lookup"))return Response.json("reserved");
   if(url.pathname.endsWith("shared_parts_research")){
    if(options.method==="POST"){const row=JSON.parse(options.body)[0];cache.set(row.query_hash,row);return Response.json([]);}
    const row=cache.get(url.searchParams.get("query_hash").slice(3));
    return Response.json(row?[row]:[]);
   }
   return Response.json([]);
  }
  if(url.hostname==="google.serper.dev"){
   assert.equal(options.headers["X-API-KEY"],env.SERPER_API_KEY);counts.provider++;
   const query=JSON.parse(options.body);
   if(url.pathname==="/shopping")return Response.json({shopping:[{title:offer.name,source:offer.merchant,price:"23,60 €"}]});
   if(query.q.startsWith("site:"))assert.ok(query.q.startsWith("site:avp-shop.de "));assert.equal(query.num,10);
   return Response.json({organic:indexed?[{link:target,title,snippet:"Produktnummer 6R0819653"}]:[]});
  }
  if(url.href===target){
   counts.page++;
   if(!available)return new Response("Not found",{status:404});
   return new Response(`<article itemscope itemtype="https://schema.org/Product">
    <h1 itemprop="name">${title}</h1><meta itemprop="sku" content="6R0819653"><img itemprop="image" src="/filter.jpg">
    <div itemscope itemprop="offers" itemtype="https://schema.org/Offer"><meta itemprop="priceCurrency" content="EUR">
    <span itemprop="price" content="29.00">29,00 €</span></div></article>`,{headers:{"Content-Type":"text/html"}});
  }
  return new Response("Not found",{status:404});
 };return counts;
}
test("a legacy lookup verifies the real product and caches the result",async()=>{
 const counts=stub(),payload={action:"resolve_offer",...offer};
 const result=await(await handler(request(payload))).json();
 assert.equal(result.url,target);assert.equal(result.status,"resolved");
 const cached=await(await handler(request(payload))).json();
 assert.equal(cached.url,target);assert.equal(cached.status,"cached");assert.deepEqual(counts,{provider:1,budget:1,page:1});
 assert.ok(!JSON.stringify(cached).includes("private"));
});
test("the ordinary parts search resolves a feed entry before showing a price and link",async()=>{
 const payload={make:"Volkswagen",model:"Polo",series:"Polo V",year:2013,part:"Innenraumfilter"};
 const counts=stub();
 const result=await(await handler(request(payload))).json();
 assert.deepEqual(result.products.map(product=>[product.url,product.price,product.offer_link_type]),[[target,29,"merchant"]]);
 assert.ok(counts.page>=1);
 stub({available:false});
 const withdrawn=await(await handler(request(payload))).json();
 assert.deepEqual(withdrawn.products,[]);assert.deepEqual(withdrawn.results,[]);
});
test("quota, missing pages and malformed input never create a placeholder or redirect",async()=>{
 for(const options of [{quota:true},{indexed:false},{available:false}]){
  const counts=stub(options),result=await(await handler(request({action:"resolve_offer",...offer}))).json();
  assert.equal(result.status,"unavailable");assert.equal(result.url,undefined);assert.equal(result.search_url,undefined);
  assert.equal(counts.provider,options.quota?0:1);
 }
 const counts=stub();
 for(const body of [{action:"resolve_offer",...offer,url:"https://evil.test/"},{action:"resolve_offer",name:"<script>",merchant:offer.merchant}])assert.equal((await handler(request(body))).status,422);
 assert.equal((await handler(request({action:"resolve_offer",...offer},"wrong"))).status,401);
 assert.deepEqual(counts,{provider:0,budget:0,page:0});
});

test("the kfzteile24 vehicle catalogue is a link for selecting a vehicle and never an offer",()=>{
 const url="https://www.kfzteile24.de/auto/dacia/sandero-ii/bremsanlage/scheibenbremse/bremsscheibe";
 assert.equal(merchantProductLink(url),"");
 const {document}=parseHTML('<html><body><section id="comparison"></section></body></html>');globalThis.document=document;
 const state=renderOfferComparison(document.getElementById("comparison"),{
  products:[{name:"Bremsscheibe für Dacia Sandero II",url,merchant:"kfzteile24",price:39,currency:"EUR"}],
  sources:[{title:"Dacia Sandero II",url,source_kind:"retailer_catalogue"}]
 });
 assert.equal(state.offers.length,0);
 assert.equal(state.rows[0].kind,"source");
 assert.equal(document.querySelector(".comparison-incomplete a").href,url);
});
