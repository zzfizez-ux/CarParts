import {test} from "node:test";
import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {renderOfferComparison} from "../offer-comparison-ui.js";
function setup(){const {document}=parseHTML('<html><body><section id="comparison" hidden></section></body></html>');globalThis.document=document;return document.getElementById("comparison");}
const product={url:"https://levoil.de/filter",name:'Ölfilter <script>alert(1)</script>',merchant:"levoil",manufacturer:"MANN-FILTER",sku:"HU 7020 z",description:"Herstellerbeschreibung",price:12.9,currency:"EUR",observed_at:"2026-11-27T11:00:00Z",fitment_status:"application_found",source_url:"https://catalogue.example/part",image:"https://levoil.de/item.jpg"};
const showCards=container=>container.querySelector('[data-comparison-control="cards"]').onclick();
const now=Date.parse("2026-11-27T12:00:00Z");
test("priced offers stay in the comparison without an image and category links are omitted",()=>{
 const container=setup();renderOfferComparison(container,{products:[product,{...product,url:"https://levoil.de/missing-photo",image:""}],sources:[{url:"https://www.autodoc.de/category",title:"Thermostat-Kategorie",snippet:"Baureihe"}]},{now});
 showCards(container);
 assert.equal(container.hidden,false);assert.equal(container.querySelectorAll(".comparison-card").length,2);assert.equal(container.querySelector("script"),null);
 assert.equal(container.querySelector(".comparison-incomplete"),null);
 assert.ok(container.textContent.includes("12,90"));assert.ok(!container.querySelector(".comparison-grid").textContent.includes("Preis nicht verfügbar"));assert.ok(container.querySelector(".comparison-grid").textContent.includes("Produktfoto beim Händler ansehen"));
 assert.ok([...container.querySelectorAll("a")].every(link=>link.rel==="noopener noreferrer"));
});
test("the English comparison localizes the headings and keeps the original title available",()=>{
 const container=setup();
 document.documentElement.lang="en";
 const original="Volkswagen Staub- und Pollenfilter Aktivkohle";
 renderOfferComparison(container,{products:[{...product,name:original,image_source:"Händler-Produktseite",price_source:"Händler-Produktseite"}]},
  {now,fitmentContext:{term:"Innenraumfilter"}});
 const card=container.querySelector(".comparison-card");
 assert.equal(card.querySelector("h3").textContent,"Cabin filter");
 assert.equal(card.querySelector(".comparison-photo-note").textContent,"Preview · Retailer product page");
 assert.ok(card.querySelector(".comparison-offer-details").textContent.includes(original));
});
test("a failed photo removes the photo and recommendation without hiding the offer or price",()=>{
 const container=setup();const state=renderOfferComparison(container,{products:[{...product,facts:{rating:{value:4.8,best:5,worst:1,count:40}}}]},{now});
 assert.ok(container.querySelector(".comparison-recommended-badge"));
 container.querySelector(".comparison-card img").dispatchEvent(new document.defaultView.Event("error"));
 assert.equal(container.querySelectorAll(".comparison-card").length,1);assert.equal(state.offers.length,1);assert.equal(container.querySelector(".comparison-recommended-badge"),null);assert.ok(container.querySelector(".comparison-photo-missing").textContent.includes("nicht abrufbar"));
});
test("a catalogue-matched direct offer retains its price and purchase link if the image fails",()=>{
 const container=setup();
 const url="https://dealer.example/bmw/11317567642";
 renderOfferComparison(container,{products:[{...product,url,fitment_status:"catalogue_match",sku:"11317567642",price:952.54}]},{now});
 container.querySelector(".comparison-card img").dispatchEvent(new document.defaultView.Event("error"));
 const offer=container.querySelector(".comparison-card");
 assert.ok(offer.querySelector(".comparison-photo-missing"));
 assert.match(offer.textContent,/952,54/);
 assert.match(offer.textContent,/Passform laut BMW-Teilekatalog bestätigt/);
 assert.equal(offer.querySelector(".comparison-buy").href,url);
});
test("local sorting and merchant filtering work without another search request",()=>{
 const container=setup();let requests=0;globalThis.fetch=()=>{requests++;throw new Error("must stay local");};
 renderOfferComparison(container,{products:[product,{...product,url:"https://levoil.de/cheap",name:"Günstiger",merchant:"Anderer Händler",price:7}],sources:[{url:"https://www.autodoc.de/category"}]},{now});
 let select=container.querySelector('[aria-label="Angebote sortieren"]');Object.defineProperty(select,"value",{value:"price",configurable:true});select.onchange();assert.ok(container.querySelector(".comparison-retailers tbody tr").textContent.includes("Günstiger"));
 select=container.querySelector('[aria-label="Händler filtern"]');Object.defineProperty(select,"value",{value:"levoil",configurable:true});select.onchange();assert.equal(container.querySelectorAll(".comparison-card").length,1);assert.equal(requests,0);
 renderOfferComparison(container,{});assert.equal(container.hidden,true);assert.equal(container.childElementCount,0);
});
test("Empfohlen is shown with evidence and never awarded to the cheapest item or an unconfirmed fitment",()=>{
 const container=setup();renderOfferComparison(container,{products:[{...product,price:1},{...product,url:"https://levoil.de/quality",name:"Belegtes Produkt",price:20,facts:{rating:{value:4.7,best:5,worst:1,count:85}}}]},{now});
 const featured=container.querySelector(".comparison-featured");assert.ok(featured.textContent.includes("Empfohlen"));assert.ok(featured.textContent.includes("Belegtes Produkt"));assert.ok(featured.textContent.includes("85 Produktbewertungen"));assert.ok(featured.textContent.includes("Warum empfohlen"));
 renderOfferComparison(container,{products:[{...product,fitment_status:"unconfirmed",facts:{rating:{value:5,best:5,worst:1,count:100}}}]},{now});assert.equal(container.querySelector(".comparison-recommended-badge"),null);assert.ok(container.querySelector(".comparison-featured-empty"));
});

test("two or three chosen offers show their exact totals and fitment side by side",()=>{
 const container=setup();
 renderOfferComparison(container,{products:[
  {...product,name:"Erster Filter",price:12.9,facts:{shipping_price:4.9,shipping_currency:"EUR"}},
  {...product,name:"Zweiter Filter",url:"https://anders.example/filter",merchant:"Anderer Händler",price:10,image:"",fitment_status:"unconfirmed"},
  {...product,name:"Dritter Filter",url:"https://anders.example/filter-3",price:7},
  {...product,name:"Vierter Filter",url:"https://anders.example/filter-4",price:8}
 ]},{now});
 const buttons=()=>[...container.querySelectorAll("button[data-compare-offer]")];
 const byName=name=>buttons().find(button=>button.getAttribute("aria-label").startsWith(name+" bei "));
 byName("Erster Filter").onclick();byName("Zweiter Filter").onclick();
 assert.equal(byName("Zweiter Filter").getAttribute("aria-pressed"),"true");
 container.querySelector(".comparison-selection-open").onclick();
 const table=container.querySelector(".comparison-selection .comparison-table");
 assert.match(table.textContent,/17,80/);
 assert.match(table.textContent,/Versand noch offen/);
 assert.match(table.textContent,/Passform nicht bestätigt/);
 byName("Dritter Filter").onclick();
 assert.equal(byName("Vierter Filter").disabled,true);
 showCards(container);
 container.querySelector(".comparison-card img").dispatchEvent(new document.defaultView.Event("error"));
 assert.equal(container.querySelectorAll(".comparison-selection th[scope=col]").length,3);
 container.querySelector(".comparison-selection-clear").onclick();
 assert.equal(container.querySelector(".comparison-selection").hidden,true);
 assert.equal(byName("Vierter Filter").disabled,false);
});

test("merchant-only offers explain how to verify the selected car and do not claim a match",()=>{
 const container=setup();
 renderOfferComparison(container,{products:[{...product,name:"Bremsbeläge",fitment_status:"unconfirmed",source_url:"",fitment_unresolved:["equipment_code"]}]},
  {now,fitmentContext:{vehicle:{make:"Volkswagen",model:"Golf",series:"Golf VII",year:2018,engine:"2.0 TDI"},term:"Bremsbeläge vorne"}});
 const card=container.querySelector(".comparison-card");
 const guide=card.querySelector(".fitment-guide");
 assert.equal(guide.querySelector("summary").textContent,"Passform prüfen");
 assert.match(guide.textContent,/Volkswagen Golf VII · 2018 · 2.0 TDI/);
 assert.match(guide.textContent,/Vorderachse/);
 assert.match(guide.textContent,/Ausstattungscode/);
 assert.match(guide.textContent,/Bremssystem/);
 assert.match(guide.textContent,/FIN/);
 assert.match(card.querySelector(".comparison-buy").textContent,/Produktseite öffnen und Passform prüfen/);
 assert.equal(card.querySelector(".fitment-status").dataset.fitmentState,"check");
 assert.match(card.querySelector(".fitment-status").textContent,/Passform nicht bestätigt/);
});

test("conflicting offers are flagged, and shoppers can filter to confirmed fitment",()=>{
 const container=setup();
 const confirmed={...product,fitment_status:"reference_match"};
 const wrong={...product,url:"https://levoil.de/other",fitment_status:"conflict",fitment_conflicts:["series","axle"]};
 const options={now,fitmentContext:{vehicle:{make:"Mercedes-Benz",model:"CLA",series:"C118",year:2021,engine:"CLA 200"}}};
 renderOfferComparison(container,{products:[confirmed,wrong]},options);
 showCards(container);
 const conflict=container.querySelector('[data-fitment-state="conflict"]');
 assert.match(conflict.textContent,/Passt nicht zu deiner Auswahl/);
 assert.match(conflict.textContent,/Baureihe, Achse/);
 assert.equal(conflict.closest("article").querySelector(".comparison-buy"),null);
 const select=container.querySelector('[aria-label="Nach Passform filtern"]');
 Object.defineProperty(select,"value",{value:"confirmed",configurable:true});
 select.onchange();
 assert.equal(container.querySelectorAll(".comparison-card").length,1);
 assert.ok(container.querySelector('[data-fitment-state="confirmed"]'));
 options.fitmentContext.vehicle.series="";
 renderOfferComparison(container,{products:[confirmed]},options);
 assert.equal(container.querySelector('[data-fitment-state="confirmed"]'),null);
 assert.match(container.querySelector(".fitment-status").textContent,/Baureihe/);
});


test("the retailer table shows more offers on demand and filters by the same manufacturer article",()=>{
 const container=setup();
 const products=Array.from({length:10},(_,i)=>({...product,merchant:"Shop "+i,
  url:"https://shop"+i+".example/part",sku:i<2?"HU 7020 z":"OTHER"+i}));
 renderOfferComparison(container,{products},{now});
 assert.equal(container.querySelectorAll(".comparison-retailers tbody tr").length,8);
 container.querySelector(".comparison-more").onclick();
 assert.equal(container.querySelectorAll(".comparison-retailers tbody tr").length,10);
 const select=container.querySelector('[data-comparison-control="article"]');
 assert.match(select.options[1].textContent,/HU 7020 z/);
 Object.defineProperty(select,"value",{value:select.options[1].value,configurable:true});
 select.onchange();
 assert.equal(container.querySelectorAll(".comparison-retailers tbody tr").length,2);
});
