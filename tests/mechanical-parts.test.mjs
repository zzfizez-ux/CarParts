import {test} from "node:test";
import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {understandPartQuery} from "../supabase/functions/live-web-search/part-search.mjs";
import {shoppingProducts,shoppingQuery} from "../supabase/functions/live-web-search/shopping-products.mjs";
import {matchesCamshaftProduct,microdataProduct} from "../supabase/functions/live-web-search/merchant-product.mjs";
import {searchPlan,searchTerm,validateSearchDetails} from "../supabase/functions/live-web-search/search-guide.mjs";

const golf={make:"Volkswagen",model:"Golf",year:2015,series:"Golf VII",engine:"Golf VII 2.0 TDI 150 PS (CRBC) – mit Wassersensor"};
const offer={source:"parts.example",link:"https://parts.example/crbc-04l103044ae",imageUrl:"https://parts.example/04l103044ae.jpg",price:"1.590,00 €"};

test("camshaft typos keep the correct type and exclude accessory or wrong-engine listings",()=>{
 const query=understandPartQuery("knockenwelle");
 assert.equal(query.query,"Nockenwelle");
 assert.equal(understandPartQuery("Einlassnockenwelle").query,"Nockenwelle Einlass");
 assert.equal(understandPartQuery("nockenwellensenor").query,"Nockenwellensensor");
 assert.equal(understandPartQuery("Kurbel Welle").query,"Kurbelwelle");
 assert.match(shoppingQuery(golf,query.query),/Golf VII crbc/i);
 const results=shoppingProducts([
  {...offer,title:"Nockenwellenmodul VW 04L103044AE"},
  {...offer,link:"https://parts.example/tool",title:"Arretierwerkzeug Nockenwelle Golf VII"},
  {...offer,link:"https://parts.example/sensor",title:"Sensor Nockenwelle Golf VII"},
  {...offer,link:"https://parts.example/tsi",title:"Nockenwelle Golf VII 1.4 TSI"},
  {...offer,link:"https://parts.example/gti",title:"Einlassnockenwelle für VW Golf 7 GTI 2.0 CJX DNU DJH 06J109021AD"},
  {...offer,link:"https://parts.example/unclear",title:"Nockenwelle VW Golf VII 5G 04C103469J"},
  {...offer,link:"https://parts.example/no-photo-crbc",title:"Nockenwelle CRBC",imageUrl:""}
 ],golf,query.query,query.category);
 assert.deepEqual(results.map(row=>[row.name,row.price,row.image,row.url]),
  [["Nockenwellenmodul VW 04L103044AE",1590,offer.imageUrl,offer.link],
   ["Nockenwelle CRBC",1590,"","https://parts.example/no-photo-crbc"]]);
 const sameNumber=shoppingProducts([{...offer,link:"https://parts.example/vw-04l103044ae",title:"Nockenwellenmodul VW 04L103044AE"}],
  golf,query.query,query.category,[],{},new Date(),["04L103044AE"]);
 assert.equal(sameNumber.length,1);
});

test("mechanical refinement uses the chosen camshaft position without blocking other real engine labels",()=>{
 const engine="Golf VII 1.6 TDI 105 PS (5G1, 77 kW; Brems-PR prüfen)";
 assert.deepEqual(validateSearchDetails({engine}),{engine});
 const plan=searchPlan(golf,"Nockenwelle","Nockenwelle",{},[{designation:"Different engine"}],[],{preflight:true});
 assert.equal(plan.status,"ready_to_search");
 assert.ok(plan.questions.some(q=>q.key==="camshaft_position"));
 assert.equal(searchTerm("Nockenwelle",{camshaft_position:"exhaust"}),"Nockenwelle Auslass");
 assert.throws(()=>searchTerm("Nockenwelle Einlass",{camshaft_position:"exhaust"}));
 assert.equal(searchPlan({...golf,make:"Tesla",engine:"Hinterradantrieb – Elektro"},"Nockenwelle","Nockenwelle").status,"unsupported");
});

test("microdata reads the main product's offer without pulling in related prices",()=>{
 const {document}=parseHTML(`<div itemprop="mainEntity" itemscope itemtype="https://schema.org/Product">
  <h1 itemprop="name">Nockenwellenmodul 04L103044AE</h1>
  <meta itemprop="image" content="https://parts.example/main.jpg">
  <span itemprop="mpn">04L103044AE</span>
  <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
   <meta itemprop="price" content="1590.00"><meta itemprop="priceCurrency" content="EUR">
  </div>
  <div itemprop="isRelatedTo" itemscope itemtype="https://schema.org/Product">
   <div itemprop="offers" itemscope itemtype="https://schema.org/Offer"><meta itemprop="price" content="4.95"></div>
  </div></div>`);
 const data=microdataProduct(document);
 assert.equal(data.mpn,"04L103044AE");
 assert.equal(data.image,"https://parts.example/main.jpg");
 assert.deepEqual(data.offers.map(offer=>[offer.price,offer.priceCurrency]),[["1590.00","EUR"]]);
});

test("a confirmed camshaft offer uses the displayed EUR price and exact maker, number and position",()=>{
 const {document}=parseHTML(`<main itemscope itemtype="https://schema.org/Product">
  <h1 itemprop="name">Original BMW Einlassnockenwelle (11317576160)</h1>
  <meta itemprop="mpn" content="11317576160">
  <link itemprop="itemCondition" href="https://schema.org/NewCondition">
  <div itemprop="brand"><meta itemprop="name" content="BMW"></div>
  <p itemprop="offers" itemscope itemtype="https://schema.org/Offer">
   <span itemprop="price" content="1188.3816">1 188,38 €</span><meta itemprop="priceCurrency" content="EUR">
  </p></main>`);
 const item=microdataProduct(document,'[itemscope][itemtype$="/Product"]');
 const article={manufacturer:"BMW",manufacturer_part_number:"11317576160",camshaft_position:"intake"};
 assert.equal(item.offers[0].price,1188.38);
 assert.equal(item.itemCondition,"https://schema.org/NewCondition");
 assert.equal(matchesCamshaftProduct(item,article),true);
 assert.equal(matchesCamshaftProduct({...item,brand:"Andere Marke"},article),false);
 assert.equal(matchesCamshaftProduct({...item,mpn:"11317576161"},article),false);
 assert.equal(matchesCamshaftProduct({...item,name:item.name.replace("Einlass","Auslass")},article),false);
});
