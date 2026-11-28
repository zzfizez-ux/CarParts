import {test} from "node:test";
import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {registerHooks} from "node:module";
import {googleProductLink,merchantLink,merchantHost,merchantSearchLink,offerOpeningLink} from "../supabase/functions/live-web-search/product-link.mjs";
import {merchantResult} from "../supabase/functions/live-web-search/offer-resolver.mjs";
import {buildComparison} from "../offer-comparison.js";
import {renderOfferComparison} from "../offer-comparison-ui.js";
import {openMerchantOffer,lookupMerchantOffer} from "../offer.js";
const offer={name:"BMC Luftfilter Nr. FB224/01 Mercedes S-Klasse (W222, V222, X222, C217, A217) S 500, 435 PS, 2013 bis 2017",merchant:"BMC-Sportluftfilter.de"};
const target="https://www.bmc-sportluftfilter.de/010.270.910%40224-01-193/Mercedes-S-Klasse-W222-V222-X222-C217-A217-S-500-435-PS-2013-bis-2017.htm";
const hit={url:target,title:offer.name.replace(" Mercedes"," für Mercedes")};
const legacy={...offer,url:"https://www.google.com/shopping/product/15601512735813868186",price:62.6,currency:"EUR",image:"https://example.com/filter.jpg",offer_link_type:"shopping"};

test("Google IDs and obsolete product URLs are never generated or opened, including cached comparisons",()=>{
 assert.equal(googleProductLink(undefined,"15601512735813868186"),"");assert.equal(googleProductLink(legacy.url),"");
 const row=buildComparison({products:[legacy]})[0];assert.equal(row.offerLinkType,"lookup");assert.equal(row.price,62.6);assert.ok(!row.url.includes("/shopping/product/"));
 assert.equal(merchantHost(offer.merchant),"bmc-sportluftfilter.de");assert.ok(new URL(merchantSearchLink(offer.name,offer.merchant)).searchParams.get("q").startsWith("site:bmc-sportluftfilter.de "));
 for(const url of ["javascript:alert(1)","http://shop.de/p","https://user:pass@shop.de/p","https://127.0.0.1/p","https://test.local/p","https://www.ebay.de/itm/123",legacy.url])assert.equal(merchantLink(url),"");
});
test("the screenshot offer resolves to its matching merchant page, rejecting other engines, packs and merchants",()=>{
 const wrong=[{...hit,url:target.replace("bmc-sportluftfilter.de","wrong-shop.de")},{...hit,title:hit.title.replace("435","455"),url:target.replace("435","455")},{...hit,title:hit.title.replace("FB224/01","FB956/20"),url:target.replace("224-01","956-20")},{...hit,title:hit.title.replace("FB224/01","FB224/01 (x2)")},{...hit,url:"https://www.bmc-sportluftfilter.de/"}];
 for(const row of wrong)assert.equal(merchantResult([row],offer),"",JSON.stringify(row));
 assert.equal(merchantResult([...wrong,hit],offer),target);
 // Real search titles are truncated. The full product path supplies the chassis and engine context.
 assert.equal(merchantResult([{...hit,title:"BMC Luftfilter Nr. FB224/01 für Mercedes S-Klasse (W222, ..."}],offer),target);
 assert.equal(merchantResult([{url:"https://www.kfzparts24.de/filter-hu-7020-z",title:"MANN-FILTER Ölfilter HU 7020 z"}],{name:"MANN-FILTER Ölfilter HU 7020 z",merchant:"KfzParts24"}),"https://www.kfzparts24.de/filter-hu-7020-z");
});
test("comparison buttons repair legacy links and keep actual merchant links direct",()=>{
 const {document}=parseHTML('<html><body><section id="comparison"></section></body></html>');globalThis.document=document;
 const container=document.getElementById("comparison");renderOfferComparison(container,{products:[legacy,{...legacy,url:target,name:"Direkter Händlerlink",offer_link_type:"merchant"}]});
 const links=[...container.querySelectorAll(".comparison-card .comparison-buy")];
 assert.equal(links[0].getAttribute("href"),offerOpeningLink(offer.name,offer.merchant));assert.equal(links[0].textContent,"Händlerangebot öffnen ↗");assert.equal(links[1].getAttribute("href"),target);
 assert.ok(!container.innerHTML.includes("/shopping/product/"));
});
test("an exact article reference resolves short merchant titles while excluding bundles and other article numbers",()=>{
 const oil={name:"Original VW Ölfilter Golf 7 Passat B8 Polo Tiguan Touran T6 1.6/2.0 TDI 03N115562B",merchant:"myparto.com"};
 const row={title:"Original VOLKSWAGEN Ölfilter - 03N 115 562 B",url:"https://www.myparto.com/de/i7058/vw-oelfilter-03n115562b"};
 assert.equal(merchantResult([row],oil),row.url);
 assert.equal(merchantResult([{...row,title:"Original VOLKSWAGEN Ölfilter - 06L115562B",url:row.url.replace("03n115562b","06l115562b")}],oil),"");
 assert.equal(merchantResult([{...row,title:row.title+", N90813202 + Schraube"}],oil),"");
 assert.equal(merchantResult([{...row,title:"2x "+row.title}],oil),"");
});
const config={url:"https://test.supabase.co",publishableKey:"public-test"};
function page(){return parseHTML('<html><body><h1 id="offerTitle"></h1><p id="offerMerchant"></p><p id="offerStatus"></p><a id="offerSearch" hidden></a></body></html>').document;}
test("the opening page navigates to the resolved retailer and provides a working search when resolution fails",async()=>{
 for(const outcome of [{status:"resolved",url:target},{status:"cached",url:target},{status:"search"},{status:"resolved",url:legacy.url}]){
  const document=page(),redirects=[],location={search:"?"+new URLSearchParams(offer),replace:url=>redirects.push(url)};
  await openMerchantOffer(document,location,config,async()=>Response.json(outcome));
  assert.equal(document.getElementById("offerTitle").textContent,offer.name);assert.equal(document.getElementById("offerSearch").hidden,false);
  assert.equal(document.getElementById("offerSearch").getAttribute("href"),merchantSearchLink(offer.name,offer.merchant));
  assert.deepEqual(redirects,outcome.url===target?[target]:[]);
  if(outcome.url!==target)assert.ok(document.getElementById("offerStatus").textContent.includes("keine eindeutige"));
 }
 assert.equal(await lookupMerchantOffer(offer,config,async()=>{throw new Error("network");}),"");
 const document=page();let called=false;await openMerchantOffer(document,{search:"?name=bad",replace:()=>{}},config,async()=>{called=true;});assert.equal(called,false);
});

registerHooks({resolve(specifier,context,next){return next(specifier==="npm:linkedom@0.18.12"?"linkedom":specifier,context);}});
let handler;const env={SUPABASE_PUBLISHABLE_KEYS:'{"default":"public-test"}',SUPABASE_SECRET_KEYS:'{"default":"private-test"}',SUPABASE_URL:config.url,SERPER_API_KEY:"serper-test-private"};
globalThis.Deno={env:{get:key=>env[key]},serve:fn=>handler=fn};
await import("../supabase/functions/live-web-search/index.ts");
function request(body,apikey="public-test"){return new Request(config.url+"/functions/v1/live-web-search",{method:"POST",headers:{apikey,Origin:"https://zzfizez-ux.github.io","Content-Type":"application/json"},body:JSON.stringify(body)});}
function stub({quota=false,results=[hit]}={}){
 let cached;const counts={provider:0,budget:0};
 globalThis.fetch=async(raw,options={})=>{
  const url=new URL(raw);
  if(url.hostname==="test.supabase.co"){
   if(url.pathname.endsWith("reserve_parts_web_lookup")){counts.budget++;return Response.json(quota?"quota":"reserved");}
   assert.ok(url.pathname.endsWith("shared_parts_research"));
   if(options.method==="POST"){cached=JSON.parse(options.body)[0];return Response.json([]);}
   return Response.json(cached?[cached]:[]);
  }
  assert.equal(raw,"https://google.serper.dev/search");assert.equal(options.headers["X-API-KEY"],env.SERPER_API_KEY);counts.provider++;
  const query=JSON.parse(options.body);assert.ok(query.q.startsWith("site:bmc-sportluftfilter.de "));assert.equal(query.num,10);
  return Response.json({organic:results.map(row=>({link:row.url,title:row.title,snippet:""}))});
 };return counts;
}
test("the live handler reserves one lookup per click and serves subsequent clicks from the shared URL cache",async()=>{
 const counts=stub(),payload={action:"resolve_offer",...offer};
 const result=await(await handler(request(payload))).json();assert.equal(result.url,target);assert.equal(result.status,"resolved");
 const cached=await(await handler(request(payload))).json();assert.equal(cached.url,target);assert.equal(cached.status,"cached");assert.deepEqual(counts,{provider:1,budget:1});assert.ok(!JSON.stringify(cached).includes("private"));
});
test("quota, ambiguous results and malformed requests never create a guessed product redirect",async()=>{
 for(const options of [{quota:true},{results:[]}]){const counts=stub(options),result=await(await handler(request({action:"resolve_offer",...offer}))).json();assert.equal(result.url,undefined);assert.equal(result.search_url,merchantSearchLink(offer.name,offer.merchant));assert.equal(counts.provider,options.quota?0:1);}
 const counts=stub();for(const body of [{action:"resolve_offer",...offer,url:"https://evil.test/"},{action:"resolve_offer",name:"<script>",merchant:offer.merchant}])assert.equal((await handler(request(body))).status,422);
 assert.equal((await handler(request({action:"resolve_offer",...offer},"wrong"))).status,401);assert.deepEqual(counts,{provider:0,budget:0});
});
