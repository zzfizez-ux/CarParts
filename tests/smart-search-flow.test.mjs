import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {ui,uiText} from "../ui-language.js";
import {understandPartQuery} from "../supabase/functions/live-web-search/part-search.mjs";
import {validateSearchDetails} from "../supabase/functions/live-web-search/search-guide.mjs";
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const code=app.slice(app.indexOf("function checkedVehicleText("),app.indexOf("function sourceStatus("))+
 app.slice(app.indexOf("async function search(options={})"),app.indexOf("function clearEngine()"));
function setup(query){
 const elements=new Map([["partSearch",{value:query,dataset:{},focus(){}}],["vin",{value:""}]]);
 const $=id=>{if(!elements.has(id))elements.set(id,{hidden:false,clearCount:0,focus(){},replaceChildren(){this.clearCount++;},scrollIntoView(){},setAttribute(){},removeAttribute(){}});return elements.get(id);};
 const context={$,ui,uiText,understandPartQuery,state:{vehicle:{make:"Volkswagen",model:"Golf",series:"Golf VII"}},window:{CarPartsVIN:{check:()=>({vin:""})},CarPartsDB:{diagnosticCode:()=>false}},vinResult:{status:"idle"},catalogRequest:0,skipPreflight:false,
  choosePartSuggestion(){},vehicleLabel:()=>"Golf VII",literalSearch:false,partSearchHints:{clear(){}},clearOfferComparison(){context.clearCount++;},clearCount:0,show(){},setCatalogStatus(){},setResultsTitle(){},interpreted:null,
  renderQueryUnderstanding:(container,result)=>context.interpreted=result,calls:[]};
 context.renderLiveResults=async term=>{context.catalogRequest++;context.calls.push({term,literal:context.literalSearch,vehicle:context.state.vehicle});};
 runInNewContext(code+'\nthis.search=search;',context);return context;
}
test("the actual website search sends the corrected term while retaining visible original input and vehicle",async()=>{
 const c=setup("oelfillter");await c.search();assert.equal(c.calls.length,1);assert.equal(c.calls[0].term,"Ölfilter");assert.equal(c.$("partSearch").value,"oelfillter");assert.equal(c.calls[0].vehicle.model,"Golf");assert.equal(c.interpreted.original,"oelfillter");
});
test("the actual website asks before searching ambiguous input and clears previous offers",async()=>{
 const c=setup("kupplung steuergerät");await c.search();assert.equal(c.calls.length,0);assert.equal(c.interpreted.status,"ambiguous");assert.equal(c.clearCount,1);assert.equal(c.$("resultsGrid").clearCount,1);assert.equal(c.$("searchGuide").hidden,true);
});
test("the actual original-wording action bypasses correction without changing the selected car",async()=>{
 const c=setup("kupplung steuergerät");await c.search({literal:true});assert.equal(c.calls.length,1);assert.equal(c.calls[0].term,"kupplung steuergerät");assert.equal(c.calls[0].literal,true);
});

test("a suggested label searches the canonical term and a VIN stays out of the parts endpoint",async()=>{
 const selected=setup("Rear Brake discs");
 selected.$("partSearch").dataset.selectedPart="Bremsscheiben hinten";
 await selected.search();
 assert.equal(selected.calls[0].term,"Bremsscheiben hinten");
 assert.equal(selected.interpreted,null);
 const vin=setup("11111111111111111");
 await vin.search();
 assert.equal(vin.calls.length,0);
 assert.match(vin.$("searchFeedback").textContent,/VIN-Feld/);
 const manual=setup("Ölfilter");
 manual.state.vehicle.model="11111111111111111";
 await manual.search();
 assert.equal(manual.calls.length,0);
 assert.match(manual.$("searchFeedback").textContent,/VIN-Feld/);
});

test("a full part-number search checks the number in the catalogue without asking for it twice",async()=>{
 const appFlow=app.slice(app.indexOf("async function renderLiveResults(term)"),app.indexOf("function renderResults(){"));
 const context={
  $:()=>({value:"",replaceChildren(){}}),understandPartQuery,validateSearchDetails,
  catalogRequest:0,guideIdentity:"",literalSearch:false,searchDetails:{},skipPreflight:false,
  state:{vehicle:{make:"Mercedes-Benz",model:"CLA",series:"C117",year:2017,engine:"CLA 180 7AT FWD (122 HP)"}},
  window:{CarPartsDB:{diagnosticCode:term=>term==="P0300"}},renderSupabaseResults:()=>context.searchDetails
 };
 runInNewContext(appFlow+"\nthis.renderLiveResults=renderLiveResults;",context);
 const reference=await context.renderLiveResults("HU 711/6 z");
 assert.equal(reference.oe_number,"HU 711/6 z");
 assert.equal((await context.renderLiveResults("P0300")).oe_number,undefined);
 assert.equal((await context.renderLiveResults("Ölfilter")).oe_number,undefined);
});
