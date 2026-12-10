import {test} from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,next){return next(specifier==="npm:linkedom@0.18.12"?"linkedom":specifier,context);}});
let handler;
const env={SUPABASE_PUBLISHABLE_KEYS:'{"default":"public-test"}',SUPABASE_SECRET_KEYS:'{"default":"private-test"}',SUPABASE_URL:"https://test.supabase.co"};
globalThis.Deno={env:{get:key=>env[key]},serve:fn=>{handler=fn;}};
await import("../supabase/functions/live-web-search/index.ts");
const vehicle={make:"Volkswagen",model:"Golf",series:"Golf VII",year:2015,engine:"Golf VII 2.0 TDI 150 PS (CRBC)",variant:"",part:"Ölfilter",category:"Ölfilter"};
const engine={id:7,designation:vehicle.engine,engine_code:"CRBC",series_keys:["golf vii"]};
const application={id:11,engine_id:7,series_keys:["golf vii"],source_url:"https://www.mann-filter.com/application",notes:"Motor und Baujahr laut Hersteller.",parts:{id:5,manufacturer:"MANN-FILTER",manufacturer_part_number:"HU 7020 z",part_name:"Ölfilter",category:"Ölfilter",oe_numbers:[{oe_number:"03N 115 562"}]}};
const product={"@type":"Product",name:"MANN-FILTER Ölfilter HU 7020 z Golf VII",brand:{name:"MANN-FILTER"},mpn:"HU 7020 z",description:"<b>Ölfiltereinsatz</b> für die dokumentierte Anwendung.",image:"https://levoil.de/hu7020z.jpg",offers:{price:"12.90",priceCurrency:"EUR"}};
const html=p=>new Response('<html><h1>'+p.name+'</h1><script type="application/ld+json">'+JSON.stringify(p)+'</script></html>',{headers:{"Content-Type":"text/html"}});
function request(body,key="public-test"){return new Request("https://test.supabase.co/functions/v1/live-web-search",{method:"POST",headers:{apikey:key,Origin:"https://zzfizez-ux.github.io","Content-Type":"application/json"},body:JSON.stringify(body)});}
function stub({electric=false,directUnavailable=false,equipmentCase=false,partialDirect=false,secondMerchant=false,fourShoppingSellers=false}={}){
 const calls=[];
 globalThis.fetch=async(raw,options={})=>{
  const u=new URL(raw);calls.push(u.href);
  assert.ok(!/ebay|rapidapi|mwmbl/.test(u.hostname));
  if(u.hostname==="test.supabase.co"){
   const table=u.pathname.split("/rest/v1/")[1];
   if(table?.startsWith("rpc/reserve"))return Response.json("reserved");
   if(table==="car_engines")return Response.json(electric?[]:[engine]);
   if(table==="part_fitments")return Response.json(electric?[]:[equipmentCase?{...application,notes:"PR-Codes: 1ZE."}:application]);
   return Response.json([]);
  }
  if(u.hostname==="google.serper.dev"){
   assert.equal(options.headers["X-API-KEY"],"serper-private-test");
   if(u.pathname==="/shopping"){
    const offers=electric?[{title:"Inverter Tesla Model 3 (2023)",link:"https://levoil.de/tesla-inverter/",source:"levoil",price:"12,90 €",imageUrl:"https://levoil.de/inverter.jpg"}]:[];
    if(fourShoppingSellers)offers.push(
     {...offers[0],source:"Motointegrator",link:"https://www.motointegrator.de/tesla-inverter/"},
     {...offers[0],source:"AUTODOC",link:"https://www.autodoc.de/tesla-inverter/"},
     {...offers[0],source:"KfzParts24",link:"https://www.kfzparts24.de/tesla-inverter/"});
    return Response.json({shopping:offers});
   }
   if(secondMerchant)return Response.json({organic:[{link:"https://www.motointegrator.de/artikel/hu-7020-z",title:"MANN-FILTER HU 7020 z Ölfilter",snippet:"Ölfilter HU 7020 z online kaufen"}]});
   if(directUnavailable||equipmentCase||partialDirect)return Response.json({organic:[{link:"https://levoil.de/sourced-filter/",title:"MANN-FILTER HU 7020 z Ölfilter",snippet:"Ölfilter HU 7020 z online kaufen"}]});
   return Response.json({organic:[{link:"https://levoil.de/tesla-inverter/",title:"Inverter Tesla Model 3 (2023)",snippet:"Inverter Elektro Long Range"}]});
  }
  if(u.pathname==="/tesla-inverter/")return html({...product,name:"Inverter Tesla Model 3 (2023)",mpn:"INV123",brand:"Tesla",description:"Inverter für Elektroantrieb",image:"https://levoil.de/inverter.jpg"});
  if(u.pathname==="/sourced-filter/")return html({...product,name:"MANN-FILTER HU 7020 z Ölfilter"});
  if(u.pathname==="/artikel/hu-7020-z")return html({...product,offers:{price:"11.75",priceCurrency:"EUR"}});
  if(u.pathname.startsWith("/produkt/")&&!directUnavailable)return html(partialDirect?{...product,image:undefined}:product);
  return new Response('<html></html>',{headers:{"Content-Type":"text/html"}});
 };
 return calls;
}

test("real handler returns sourced price, photo, description and an assessed reference",async()=>{
 const calls=stub();
 const response=await handler(request({...vehicle,details:{oe_number:"03N115562"}}));
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.products[0].price,12.9);assert.equal(body.products[0].currency,"EUR");
 assert.equal(body.products[0].image,"https://levoil.de/hu7020z.jpg");
 assert.equal(body.products[0].description,"Ölfiltereinsatz für die dokumentierte Anwendung.");
 assert.equal(body.products[0].fitment_status,"reference_match");
 assert.equal(body.search_plan.status,"reference_match");
 assert.equal(body.external_searches,undefined);assert.equal(body.marketplace_offers,undefined);
 assert.ok(!JSON.stringify(body).includes("private-test"));
 assert.ok(!calls.some(url=>url.includes("google.serper")),"known complete products do not spend a Serper query");
});

test("Serper finds a complete EV product, which remains unconfirmed without manufacturer linkage",async()=>{
 env.SERPER_API_KEY="serper-private-test";
 const calls=stub({electric:true});
 const response=await handler(request({...vehicle,make:"Tesla",model:"Model 3",series:"Model 3 (2023)",year:2024,engine:"Elektro Long Range",part:"Inverter",category:"Inverter"}));
 const body=await response.json();
 assert.equal(response.status,200);
 assert.equal(body.provider,"serper");assert.equal(body.products.length,1);
 assert.equal(body.products[0].fitment_status,"unconfirmed");
 assert.equal(body.search_plan.status,"needs_source");
 assert.ok(body.search_plan.questions.every(q=>q.optional));
 assert.ok(body.search_plan.questions.some(q=>q.key==="oe_number"));
 assert.equal(calls.filter(url=>url.includes("google.serper.dev")).length,3);
 delete env.SERPER_API_KEY;
});

test("one complete offer triggers discovery of a second seller for the same article",async(t)=>{
 env.SERPER_API_KEY="serper-private-test";
 t.after(()=>delete env.SERPER_API_KEY);
 const calls=stub({secondMerchant:true});
 const body=await (await handler(request({...vehicle,details:{oe_number:"03N115562"}}))).json();
 assert.deepEqual(body.products.map(item=>item.price).sort((a,b)=>a-b),[11.75,12.9]);
 assert.equal(new Set(body.products.map(item=>item.merchant)).size,2);
 assert.ok(body.products.every(item=>item.fitment_status==="reference_match"));
 assert.equal(calls.filter(url=>url.includes("google.serper.dev")).length,3);
});

test("four shopping sellers with vehicle-related priced photos need no further paid query",async(t)=>{
 env.SERPER_API_KEY="serper-private-test";
 t.after(()=>delete env.SERPER_API_KEY);
 const calls=stub({electric:true,fourShoppingSellers:true});
 const body=await (await handler(request({...vehicle,make:"Tesla",model:"Model 3",series:"Model 3 (2023)",year:2024,engine:"Elektro Long Range",part:"Inverter",category:"Inverter"}))).json();
 assert.equal(body.products.length,4);
 assert.equal(body.web_status,"skipped");
 assert.equal(calls.filter(url=>url.includes("google.serper.dev")).length,1);
});

test("invalid answers are rejected before provider calls; a wrong reference cannot produce a match",async()=>{
 const calls=stub();
 assert.equal((await handler(request({...vehicle,details:{equipment_code:"INVALID"}}))).status,422);
 assert.equal(calls.length,0);
 const body=await (await handler(request({...vehicle,details:{oe_number:"WRONG1234"}}))).json();
 assert.equal(body.products.length,0);assert.equal(body.search_plan.status,"needs_source");
 assert.equal(body.web_status,"not_configured");
});

test("Serper cannot bypass a supplied reference by returning generic search hits",async()=>{
 env.SERPER_API_KEY="serper-private-test";stub({electric:true});
 const body=await (await handler(request({...vehicle,make:"Tesla",model:"Model 3",series:"Model 3 (2023)",year:2024,engine:"Elektro Long Range",part:"Inverter",category:"Inverter",details:{oe_number:"FALSCH1234"}}))).json();
 assert.equal(body.web_status,"live");assert.deepEqual(body.results,[]);assert.deepEqual(body.products,[]);
 assert.equal(body.search_plan.status,"needs_source");delete env.SERPER_API_KEY;
});

test("conflicting position answers return 422 before any database or provider request",async()=>{
 const calls=stub();
 const response=await handler(request({...vehicle,part:"Bremsscheiben vorne",category:"Bremsscheiben",details:{axle:"rear"}}));
 assert.equal(response.status,422);assert.equal(calls.length,0);
});

test("Serper discovers a retailer by reviewed article number even if the title lacks the vehicle",async()=>{
 env.SERPER_API_KEY="serper-private-test";stub({directUnavailable:true});
 const body=await (await handler(request({...vehicle,details:{oe_number:"03N115562"}}))).json();
 assert.equal(body.web_status,"live");assert.equal(body.provider,"serper");
 assert.equal(body.products.length,1);assert.equal(body.products[0].url,"https://levoil.de/sourced-filter/");
 assert.equal(body.products[0].fitment_status,"reference_match");
 assert.equal(body.products[0].price,12.9);assert.ok(body.products[0].image);assert.ok(body.products[0].description);
 delete env.SERPER_API_KEY;
});


test("a known PR-code conflict excludes matching article references from Serper too",async()=>{
 env.SERPER_API_KEY="serper-private-test";stub({equipmentCase:true});
 const body=await (await handler(request({...vehicle,details:{oe_number:"HU7020Z",equipment_code:"ZZZ"}}))).json();
 assert.equal(body.web_status,"live");assert.deepEqual(body.products,[]);assert.deepEqual(body.results,[]);
 assert.equal(body.search_plan.status,"needs_source");delete env.SERPER_API_KEY;
});


test("a complete vehicle finds priced catalogue products without asking for a mandatory reference",async()=>{
 stub();
 const body=await (await handler(request({...vehicle,details:{}}))).json();
 assert.ok(body.products.length>0);assert.equal(body.search_plan.status,"application_found");
 assert.ok(body.search_plan.questions.every(question=>question.optional));
 assert.ok(body.products.every(product=>product.fitment_status!=="reference_match"));
 assert.ok(body.products.every(product=>product.price>0&&product.image&&product.description));
});


test("a price-only direct product survives alongside a complete web-discovered product",async()=>{
 env.SERPER_API_KEY="serper-private-test";
 try{const calls=stub({partialDirect:true});
 const body=await (await handler(request({...vehicle,details:{}}))).json();
 assert.ok(body.products.some(p=>p.metadata_status==="price_only"&&p.price===12.9&&p.image===""));
 assert.ok(body.products.some(p=>p.metadata_status==="complete"&&p.url==="https://levoil.de/sourced-filter/"));
 assert.equal(calls.filter(url=>url.includes("google.serper.dev")).length,3);
 assert.ok(body.products.every(p=>Array.isArray(p.fitment_conflicts)&&Array.isArray(p.fitment_unresolved)));
 }finally{delete env.SERPER_API_KEY;}
});

test("ambiguous clutch wording is clarified before any database, merchant or paid request",async()=>{
 const calls=stub();
 const body=await (await handler(request({...vehicle,part:"kupllung steuergeret",category:"Kupplung",details:{}}))).json();
 assert.equal(body.status,"needs_clarification");assert.equal(body.understanding.suggestions.length,3);assert.equal(body.products.length,0);assert.equal(calls.length,0);
});
test("the complete handler searches a corrected part while keeping supplied reference constraints",async()=>{
 stub();
 const body=await (await handler(request({...vehicle,part:"oelfillter",category:"",details:{oe_number:"03N115562"}}))).json();
 assert.equal(body.understanding.query,"Ölfilter");assert.equal(body.understanding.status,"corrected");assert.ok(body.products.length>0);assert.ok(body.products.every(p=>p.fitment_status==="reference_match"));
 stub();const wrong=await (await handler(request({...vehicle,part:"oelfillter",category:"",details:{oe_number:"FALSCH1234"}}))).json();assert.deepEqual(wrong.products,[]);
});
test("explicit literal search keeps the original wording and normal safety checks still apply",async()=>{
 stub();
 const body=await (await handler(request({...vehicle,part:"Kupplung Steuergerät",literal:true,details:{}}))).json();
 assert.equal(body.understanding.status,"literal");assert.equal(body.understanding.query,"Kupplung Steuergerät");assert.notEqual(body.status,"needs_clarification");
 const calls=stub();assert.equal((await handler(request({...vehicle,literal:"true"}))).status,422);assert.equal(calls.length,0);
 const conflict=await handler(request({...vehicle,part:"bremsbelege vorne hinten",details:{}}));assert.equal(conflict.status,422);
});

test("a rare part retries with its retailer name without accepting another generation or login pages",async()=>{
 env.SERPER_API_KEY="serper-private-test";
 const originalFetch=globalThis.fetch;
 const defaultFetch=(() => {stub({electric:true});return globalThis.fetch;})();
 const paid=[];
 const name="Widerstand, Innenraumgebläse Ford Focus III";
 globalThis.fetch=async(raw,options={})=>{
  const url=new URL(raw);
  if(url.hostname==="www.motointegrator.de"&&url.pathname==="/artikel/widerstand-342094")
   return html({...product,name,mpn:"342094",offers:{price:"29.90",priceCurrency:"EUR"}});
  if(url.hostname!=="google.serper.dev")return defaultFetch(raw,options);
  const {q}=JSON.parse(options.body);paid.push([url.pathname,q]);
  if (url.pathname==="/search")return Response.json({organic:[
   {link:"https://shop.example/login",title:name,snippet:"Ersatzteil"},
   {link:"https://shop.example/fahrzeuge/ford",title:"Ford Fahrzeugübersicht",snippet:name}
  ]});
  const listing={title:name,link:"https://www.motointegrator.de/artikel/widerstand-342094",price:"29,90 €",imageUrl:"https://www.motointegrator.de/342094.jpg",source:"Motointegrator"};
  return Response.json({shopping:q.startsWith("Widerstand Innenraumgebläse")?
   [listing,{...listing,title:"Widerstand, Innenraumgebläse Ford Focus IV",link:"https://shop.example/focus-iv"}]:[]});
 };
 try{
  const input={...vehicle,make:"Ford",model:"Focus",series:"Focus III",year:2014,engine:"",part:"geblaesewiederstand"};
  const response=await handler(request(input));
  const body=await response.json();
  assert.equal(response.status,200);
  assert.equal(body.understanding.query,"Gebläsewiderstand");
  assert.equal(body.relaxed_shopping_status,"live");
  assert.equal(body.products.length,1);
  assert.equal(body.products[0].name,name);
  assert.equal(body.products[0].fitment_status,"unconfirmed");
  assert.equal(body.products[0].price,29.9);
  assert.ok(body.search_plan.questions.find(q=>q.key==="engine")?.optional);
  assert.deepEqual(body.results,[]);
  assert.deepEqual(paid.map(([path])=>path),["/shopping","/search","/shopping"]);
 }finally{globalThis.fetch=originalFetch;delete env.SERPER_API_KEY;}
});

test("the Saab retailer's scoped price and photo are read without promoting year conflicts",async()=>{
 env.SERPER_API_KEY="serper-private-test";
 const originalFetch=globalThis.fetch;
 const defaultFetch=(() => {stub({electric:true});return globalThis.fetch;})();
 const url="https://www.rbmsaabparts.com/saab-genuine-cim-unit-2629.html";
 const name="SAAB genuine CIM unit module for saab 9.3 2005-2012";
 globalThis.fetch=async(raw,options={})=>{
  if(String(raw)===url)return new Response(`<article class="detail-produit" itemscope itemtype="http://data-vocabulary.org/Product">
   <h1 itemprop="name">${name}</h1><img itemprop="image" src="/cim.jpg">
   <p itemprop="description">For versions with ESP.</p><div itemprop="offerDetails" itemtype="http://data-vocabulary.org/Offer">
   <meta itemprop="currency" content="EUR"><span itemprop="price" content="850.00">850,00 €</span></div></article>`,{headers:{"Content-Type":"text/html"}});
  if(String(raw)==="https://google.serper.dev/shopping")return Response.json({shopping:[]});
  if(String(raw)==="https://google.serper.dev/search")return Response.json({organic:[{link:url,title:name,snippet:"For versions with ESP."}]});
  return defaultFetch(raw,options);
 };
 try{
  const input={...vehicle,make:"Saab",model:"9-3",series:"9-3 Sport Sedan (2007)",year:2008,part:"CIM Modul"};
  const result=await (await handler(request(input))).json();
  assert.deepEqual(result.products.map(p=>[p.price,p.description,p.image,p.fitment_status]),[[850,"For versions with ESP.","https://www.rbmsaabparts.com/cim.jpg","unconfirmed"]]);
  const wrong=await (await handler(request({...input,year:2003}))).json();
  assert.deepEqual(wrong.products,[]);
  assert.deepEqual(wrong.results,[]);
 }finally{globalThis.fetch=originalFetch;delete env.SERPER_API_KEY;}
});

test("a valid model name with punctuation can use the fallback without a local catalogue",async()=>{
 const calls=stub({electric:true});
 const input={...vehicle,model:"e-up!",series:"e-up! (2019)",year:2020,engine:"Elektro 36,8 kWh",part:"ABS-Hydraulikblock"};
 const response=await handler(request(input));
 assert.equal(response.status,200);
 const body=await response.json();
 assert.equal(body.understanding.query,"ABS-Hydraulikblock");
 assert.ok(calls.some(url=>url.includes("reserve_parts_merchant_lookup")));
});

test("a specialist category resolves only its actual unconfirmed offers, with merchant price and photo",async()=>{
 env.SERPER_API_KEY="serper-private-test";
 const originalFetch=globalThis.fetch;
 const defaultFetch=(()=>{stub({electric:true});return globalThis.fetch;})();
 const category="https://ovoko.de/autos-liste/mercedes-w221/niveausensor-hinten";
 const url="https://ovoko.de/gebrauchte-ersatzteile/w221-niveausensor-hinten";
 const title="Mercedes-Benz S W221 Niveausensor hinten";
 globalThis.fetch=async(raw,options={})=>{
  if(String(raw)===category)return new Response('<h1>'+title+'</h1><a href="'+url+'">Niveausensor hinten</a>',{headers:{"Content-Type":"text/html"}});
  if(String(raw)===url)return html({...product,name:title+", 21,48 € | OVOKO",brand:undefined,mpn:"A0105427717",image:"https://images.ovoko.com/part.jpg",offers:{price:21.48,priceCurrency:"EUR",itemCondition:"UsedCondition"}});
  if(String(raw)==="https://google.serper.dev/shopping")return Response.json({shopping:[]});
  if(String(raw)==="https://google.serper.dev/search")return Response.json({organic:[{link:category,title}]});
  return defaultFetch(raw,options);
 };
 try{
  const input={...vehicle,make:"Mercedes-Benz",model:"S-Klasse",series:"W221",year:2010,engine:"S 500",part:"Niveauregulierungssensor hinten"};
  const body=await (await handler(request(input))).json();
  assert.deepEqual(body.products.map(p=>[p.name,p.price,p.facts.item_condition,p.fitment_status]),[[title,21.48,"used","unconfirmed"]],JSON.stringify(body));
  assert.deepEqual(body.products.map(p=>p.image),["https://images.ovoko.com/part.jpg"]);
 }finally{globalThis.fetch=originalFetch;delete env.SERPER_API_KEY;}
});


test("Focus III ST rear brake search shows the exact Brembo source and verifies retailer pages before listing them",async()=>{
 const calls=stub();
 const focus={make:"Ford",model:"Focus",series:"Focus III",year:2016,engine:"2.0 ST 250 PS",variant:"",part:"rear brake discs"};
 const result=await (await handler(request(focus))).json();
 assert.ok(calls.some(url=>url.includes("/brembo/12812202")));
 assert.ok(result.results.some(row=>row.url.includes("000055540-1")&&row.title.includes("271 mm")));
 assert.ok(calls.some(url=>url.includes("/3790940-")));assert.deepEqual(result.products,[]);
 const modelSpecific=await (await handler(request({...focus,model:"Focus ST",series:"Focus ST 5 doors (2014)",engine:"2.0L EcoBoost 6MT FWD (250 HP)"}))).json();
 assert.ok(modelSpecific.results.some(row=>row.url.includes("000055540-1")));
 for(const change of [{part:"front brake discs"},{engine:"2.0 TDCi 185 PS"},{series:"Focus IV"}]){
  const body=await (await handler(request({...focus,...change}))).json();
  assert.ok(!body.results.some(row=>row.url.includes("000055540-1")));
 }
});

test("conflicting English axle selections are resolved before any provider request",async()=>{
 const calls=stub();
 const body=await (await handler(request({...vehicle,part:"rear brake discs",category:"",details:{axle:"front"}}))).json();
 assert.equal(body.search_plan.status,"conflict");
 assert.equal(body.understanding.query,"Bremsscheiben hinten");
 assert.deepEqual(body.products,[]);
 assert.equal(calls.length,0);
});

test("the verified Tesla catalogue appears as a source when a rare charging lock has no priced offer",async()=>{
 stub();
 const response=await handler(request({...vehicle,make:"Tesla",model:"Model 3",series:"Model 3 (2023)",year:2024,engine:"Elektro Long Range",part:"charge port latch",category:""}));
 const body=await response.json();
 assert.equal(response.status,200);
 assert.equal(body.understanding.category,"Ladebuchsenverriegelung");
 assert.deepEqual(body.products,[]);
 assert.equal(body.results.length,1);
 assert.equal(body.results[0].source_kind,"manufacturer_catalogue");
 assert.equal(body.results[0].url,"https://parts.tesla.com/catalogs/");
});

test("Sandero and E61 recover direct brake disc offers with no axle or engine selected",async()=>{
 const sanderoCatalogue="https://www.atp-autoteile.de/de/search/mo-7335/n-248/dacia-sandero-ii-bremsscheibe";
 const front="https://www.atp-autoteile.de/de/product/225325-ate-bremsscheibe-belueftet-vorne";
 const bmw="https://www.atp-autoteile.de/de/product/3830875-brembo-bremsscheibe";
 const fake="https://www.kfzteile24.de/auto/dacia/sandero-ii/bremsanlage/scheibenbremse/bremsscheibe";
 const brief=(name,brand,mpn)=>html({"@type":"Product",name,brand:{name:brand},mpn,offers:{price:"38.00",priceCurrency:"EUR"}});
 stub({electric:true});
 const db=globalThis.fetch;
 globalThis.fetch=async(raw,options={})=>{
  const url=new URL(raw);
  if(url.hostname==="test.supabase.co")return db(raw,options);
  if(url.href===sanderoCatalogue)return new Response('<h1>Bremsscheiben für Dacia Sandero II</h1><a href="'+new URL(front).pathname+'">ATE Bremsscheibe belüftet vorne</a><a href="'+fake+'">Bremsscheibe</a>',
   {headers:{"Content-Type":"text/html"}});
  if(url.href===front)return brief("ATE Bremsscheibe belüftet vorne","ATE","24.0122-0270.1");
  if(url.href===bmw)return brief("BREMBO Bremsscheibe 09.C894.11","Brembo","09.C894.11");
  return new Response("",{status:404});
 };
 for(const [car,link] of [
  [{make:"Dacia",model:"Sandero",series:"Sandero (2016)",year:2017},front],
  [{make:"BMW",model:"5er",series:"E61",year:2008},bmw],
 ]){
  const res=await handler(request({...car,part:"Bremsscheiben"}));
  assert.equal(res.status,200);
  const body=await res.json();
  assert.equal(body.products.length,1);
  assert.equal(body.products[0].url,link);
  assert.equal(body.products[0].fitment_status,"unconfirmed");
  assert.ok(body.search_plan.questions.find(q=>q.key==="axle").optional);
  assert.deepEqual(body.results,[]);
 }
 const rear=await(await handler(request({make:"Dacia",model:"Sandero",series:"Sandero II",year:2017,part:"Bremsscheiben hinten"}))).json();
 assert.deepEqual(rear.products,[]);
 assert.equal(rear.results[0].source_kind,"retailer_catalogue");
 assert.equal(rear.results[0].url,sanderoCatalogue);
});
