import {test} from "node:test";
import assert from "node:assert/strict";
import {shoppingPrice,shoppingProducts,combineProducts} from "../supabase/functions/live-web-search/shopping-products.mjs";
import {lookupShopping} from "../supabase/functions/live-web-search/search-providers.mjs";
import {requestedProduct} from "../supabase/functions/live-web-search/product-kind.mjs";
import {filterProducts,searchPlan,validateSearchDetails} from "../supabase/functions/live-web-search/search-guide.mjs";
const vehicle={make:"BMW",model:"3er",series:"E92",year:2011,engine:"335i xDrive 3.0",variant:""};
const raw={title:"Getriebesteuergerät BMW E92 335i xDrive",link:"https://www.shop-example.de/tcu",source:"Händler A",price:"699,90 €",imageUrl:"https://encrypted-tbn0.gstatic.com/shopping?sample=1",rating:4.8,ratingCount:40};
test("explicit engine variants and supplied transmission codes exclude known mismatches",()=>{
 const wrong=shoppingProducts([{...raw,title:"Getriebesteuergerät BMW E92 320d"}],vehicle,"Getriebesteuergerät","Getriebesteuergerät");assert.equal(wrong.length,0);
 const details=validateSearchDetails({transmission:"ZF 6HP21"});
 const products=[{name:"Getriebesteuergerät BMW E92 6HP21",url:raw.link},{name:"Getriebesteuergerät BMW E92 8HP45",url:raw.link+"8"}];
 assert.equal(filterProducts(products,[],"Getriebesteuergerät",details).length,1);
 const plan=searchPlan(vehicle,"Getriebesteuergerät","Getriebesteuergerät",{},[],[]);
 assert.equal(plan.questions.find(question=>question.key==="transmission")?.optional,true);
 assert.equal(searchPlan(vehicle,"Getriebesteuergerät","Getriebesteuergerät",{},[],[],{preflight:true}).status,"ready_to_search");
 assert.equal(requestedProduct("Getriebesteuergerät Verteilergetriebe BMW E92","Getriebesteuergerät"),false);
});
test("Shopping uses the existing secret and one standard German provider request",async()=>{
 let calls=0;const result=await lookupShopping("Getriebesteuergerät BMW E92","private-test",async(url,options)=>{
  calls++;assert.equal(url,"https://google.serper.dev/shopping");assert.equal(options.headers["X-API-KEY"],"private-test");assert.deepEqual(JSON.parse(options.body),{q:"Getriebesteuergerät BMW E92",gl:"de",hl:"de",num:20});return Response.json({shopping:[raw]});
 });assert.equal(calls,1);assert.equal(result.results.length,1);assert.ok(!JSON.stringify(result).includes("private-test"));
});
test("only actual EUR prices are parsed; ranges, financing and missing values are not prices",()=>{
 assert.equal(shoppingPrice("1.234,56 €"),1234.56);assert.equal(shoppingPrice("€ 12.90"),12.9);assert.equal(shoppingPrice("EUR 12,90"),12.9);
 for(const value of ["ab 10 €","10 € / Monat","$10","10 - 20 €","gratis",null,"0,00 €"])assert.equal(shoppingPrice(value),null,value);
});
test("Shopping creates individual priced, imaged offers with review attribution and deduplicates URLs",()=>{
 const result=shoppingProducts([raw,raw],vehicle,"Getriebesteuergerät","Getriebesteuergerät");assert.equal(result.length,1);assert.equal(result[0].price,699.9);assert.equal(result[0].evidence,"shopping");assert.equal(result[0].facts.rating.count,40);assert.equal(result[0].facts.rating_source,"Google Shopping");assert.equal(result[0].part_id,undefined);
 assert.equal(shoppingProducts([{...raw,imageUrl:""}],vehicle,"Getriebesteuergerät","Getriebesteuergerät")[0].metadata_status,"price_only");
 for(const value of [{...raw,price:""},{...raw,link:"https://www.ebay.de/itm/123"},{...raw,link:"javascript:alert(1)"},{...raw,title:"Getriebesteuergerät Mercedes W222"}])assert.deepEqual(shoppingProducts([value],vehicle,"Getriebesteuergerät","Getriebesteuergerät"),[]);
});
test("connector housings, seals, repair tools and repair services are not sold as a full control unit",()=>{
 for(const name of ["Steckgehäuse Automatikgetriebe-Steuereinheit BMW E92","Dichthülsen Getriebesteuergerät BMW E92","T-Griff Werkzeug Mechatronik BMW E92","Reparaturservice Getriebesteuergerät BMW E92"]){assert.equal(requestedProduct(name,"Getriebesteuergerät","Getriebesteuergerät"),false,name);assert.equal(shoppingProducts([{...raw,title:name}],vehicle,"Getriebesteuergerät","Getriebesteuergerät").length,0);}
 assert.equal(requestedProduct(raw.title,"Getriebesteuergerät","Getriebesteuergerät"),true);
});
test("fresh merchant facts retain same-product Shopping ratings and attribution",()=>{
 const shopping=shoppingProducts([raw],vehicle,"Getriebesteuergerät","Getriebesteuergerät")[0];
 const merged=combineProducts([shopping,{...shopping,evidence:"merchant",price:650,price_source:"",facts:{rating:null,item_condition:"new"}}])[0];
 assert.equal(merged.price,650);assert.equal(merged.facts.rating.count,40);assert.equal(merged.facts.rating_source,"Google Shopping");assert.equal(merged.price_source,"");
});


test("missing merchant links preserve the offer with a merchant lookup, never an invented Google product page",()=>{
 const rows=shoppingProducts([{...raw,link:undefined,productId:"1234567890123456789"}],vehicle,"Getriebesteuergerät","Getriebesteuergerät");
 assert.equal(rows.length,1);assert.equal(new URL(rows[0].url).pathname,"/search");assert.ok(new URL(rows[0].url).searchParams.get("q").includes(raw.title));assert.equal(rows[0].offer_link_type,"lookup");assert.ok(!rows[0].url.includes("1234567890123456789"));
 assert.deepEqual(shoppingProducts([{...raw,source:"eBay",link:undefined,productId:"1234567890123456789"}],vehicle,"Getriebesteuergerät","Getriebesteuergerät"),[]);
});

test("an advertised original VW part can link an exact documented OE reference without becoming a MANN article",()=>{
 const car={make:"Volkswagen",model:"Golf",series:"Golf VII",year:2015,engine:"2.0 TDI",variant:""};
 const applications=[{id:24,manufacturer:"MANN-FILTER",manufacturer_part_number:"HU 7020 z",oe:["03N 115 562","03N 115 562 B"],fitment:{source_url:"https://www.mann-filter.com/verified"}}];
 const [item]=shoppingProducts([{...raw,title:"Original VW Ölfilter Golf 7 2.0 TDI 03N115562B"}],car,"Ölfilter","Ölfilter",applications);
 assert.equal(item.part_id,undefined);assert.equal(item.reference_part_id,24);assert.equal(item.manufacturer,"Volkswagen (laut Angebot)");assert.equal(item.sku,"03N 115 562 B");
 assert.deepEqual(shoppingProducts([{...raw,title:"06D115562OE VW Ölfilter Golf"}],car,"Ölfilter","Ölfilter",applications),[]);
});

test("generic car batteries are discoverable without a model in the title and cannot gain fitment evidence",()=>{
 const car={make:"Ford",model:"Focus",series:"Focus III",year:2015,engine:"1.0 EcoBoost"};
 const starter={...raw,title:"VARTA Silver Dynamic AGM Starterbatterie 12V 70Ah"};
 const wrong=[
  {...raw,title:"Batterie 12V 70Ah Ford Focus 4"},
  {...raw,title:"AGM Batterie 12V 70Ah Opel Astra"},
  {...raw,title:"12V Batterieladegerät für Starterbatterie Ford Focus III"},
  {...raw,title:"Hochvoltbatterie 48V für Ford Focus III"}
 ];
 const hits=shoppingProducts([...wrong,starter],car,"Batterie","Batterie");
 assert.deepEqual(hits.map(row=>row.name),[starter.title]);
 assert.equal(hits[0].general_candidate,true);
 assert.equal(hits[0].part_id,undefined);
 assert.deepEqual(shoppingProducts([starter],car,"Batterie","Batterie",[],{battery_technology:"efb",battery_capacity:"70"}),[]);
 assert.equal(shoppingProducts([starter],car,"Batterie","Batterie",[],{battery_technology:"agm",battery_capacity:"70"}).length,1);
 assert.equal(shoppingProducts([starter],{...car,make:"Tesla",model:"Model 3",series:"Model 3"},"Batterie","Batterie").length,0);
 const plan=searchPlan({...car,engine:""},"Batterie","Batterie");
 assert.ok(plan.questions.every(question=>question.optional));
 assert.ok(plan.questions.some(question=>question.key==="battery_technology"));
});

test("market discovery also accepts generic products for other plain component searches",()=>{
 const candidate={...raw,title:"BOSCH Scheibenwischer Aerotwin A864S"};
 const hits=shoppingProducts([candidate],vehicle,"Scheibenwischer","Scheibenwischer");
 assert.equal(hits[0].general_candidate,true);
 assert.deepEqual(shoppingProducts([candidate],vehicle,"Scheibenwischer","Scheibenwischer",[],{oe_number:"12345678"}),[]);
});

test("Scirocco R exhaust search keeps model, year and power in the Shopping query",async()=>{
 const {shoppingQuery}=await import("../supabase/functions/live-web-search/shopping-products.mjs");
 const {understandPartQuery}=await import("../supabase/functions/live-web-search/part-search.mjs");
 const car={make:"Volkswagen",model:"Scirocco R",series:"Scirocco R (2009)",year:2009,engine:"R 2.0 TSI 265 PS"};
 const query=shoppingQuery(car,"Auspuff");
 assert.match(query,/^Auspuff Volkswagen Scirocco R/);
 assert.match(query,/265 PS/);
 assert.equal(understandPartQuery("Sportauspuff").category,"Auspuff");
 const end=understandPartQuery("Endtopf");
 assert.equal(end.category,"Endschalldämpfer");
 const fox={...raw,title:"FOX Endschalldämpfer für VW Scirocco R"};
 const milltek={...raw,title:"Milltek Abgasanlage für VW Scirocco R",link:"https://shop.example/anlage"};
 assert.deepEqual(shoppingProducts([fox,milltek],car,end.query,end.category).map(row=>row.name),[fox.title]);
 assert.equal(shoppingProducts([fox,milltek],car,"Auspuff","Auspuff").length,2);
 assert.equal(requestedProduct("Klappensteuerung für VW Scirocco R Auspuff","Auspuff"),false);
 assert.equal(requestedProduct("FOX Sportauspuff für VW Scirocco R","Auspuff"),true);
});

test("a reused Shopping price retains its time and never overrides a newer merchant price",()=>{
 const when=new Date("2026-11-29T10:00:00Z");
 const [saved]=shoppingProducts([raw],vehicle,"Getriebesteuergerät","Getriebesteuergerät",[],{},when,[],true);
 assert.equal(saved.stale_price,true);
 assert.equal(saved.observed_at,when.toISOString());
 const direct={...saved,price:630,evidence:"merchant",stale_price:false,price_source:"",observed_at:"2026-11-29T13:00:00Z"};
 assert.equal(combineProducts([direct,saved])[0].price,direct.price);
 assert.equal(combineProducts([saved,{...direct,price:null}])[0].observed_at,saved.observed_at);
});

test("model-specific rare parts keep generation evidence and reject incompatible lookalikes",async()=>{
 const {shoppingQuery}=await import("../supabase/functions/live-web-search/shopping-products.mjs");
 const leaf={make:"Nissan",model:"Leaf",series:"Leaf II (ZE1)",year:2019,engine:"Elektro 40 kWh"};
 const included={...raw,title:"Onboard Charger Nissan Leaf ZE1",link:"https://shop.example/leaf-ze1"};
 const rows=[included,{...raw,title:"Onboard Charger Nissan Leaf ZE0"},{...raw,title:"Ladekabel für Onboard Charger Nissan Leaf ZE1"}];
 assert.deepEqual(shoppingProducts(rows,leaf,"Onboard-Ladegerät","Onboard-Ladegerät").map(p=>p.name),[included.title]);
 assert.equal(searchPlan(leaf,"Ölfilter","Ölfilter").status,"unsupported");
 const mercedes={make:"Mercedes-Benz",model:"S-Klasse",series:"W221",year:2010,engine:"S 500"};
 assert.match(shoppingQuery(mercedes,"Niveausensor"),/Mercedes-Benz S-Klasse W221/);
 const beetle={make:"Volkswagen",model:"Käfer",series:"Typ 1",year:1972,engine:"1302 1.6 50 PS"};
 assert.deepEqual(shoppingProducts([{...raw,title:"VW Käfer 1200 Heizbirne"}],beetle,"Heizbirne","Heizbirne"),[]);
 assert.equal(shoppingProducts([{...raw,title:"Heizbirne VW Käfer 1302 rechts"}],beetle,"Heizbirne","Heizbirne").length,1);
 const scirocco={make:"Volkswagen",model:"Scirocco R",series:"Scirocco R (2009)",year:2009};
 assert.deepEqual(shoppingProducts([{...raw,title:"BOSAL Endschalldämpfer"}],scirocco,"Endschalldämpfer","Endschalldämpfer"),[]);
});
