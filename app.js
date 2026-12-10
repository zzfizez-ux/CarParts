import {ui,uiText,refreshUiText,localizeStatic,partLabel,numberLocale,vehicleOptionLabel} from "./ui-language.js?v=68";
import {merchantProductLink} from "./supabase/functions/live-web-search/product-link.mjs?v=73";
import {lookupMerchantOffer} from "./offer.js?v=71";
import {garageItem,garagePrice,garageTotals,garageVehicle,garageVehicleKey,readGarageParts} from "./garage-parts.js?v=73";
import {understandPartQuery} from "./supabase/functions/live-web-search/part-search.mjs?v=68";
import {bindPartSearchHints,renderQueryUnderstanding} from "./smart-search-ui.js?v=68";
import {effectiveVehicle, searchPlan, validateSearchDetails} from "./supabase/functions/live-web-search/search-guide.mjs?v=73";
import {renderOfferComparison} from "./offer-comparison-ui.js?v=73";
import {comparisonUrl} from "./offer-comparison.js?v=73";
import {createFitmentGuide,createFitmentStatus,fitmentState,withVehicleFitment} from "./fitment-guide.js?v=73";
import {renderSearchGuide} from "./search-guide-ui.js?v=71";
import "./supabase-catalog.js?v=73";
import {availableSeries, displayModel, listedCatalogueEngines, loadSeries, selectedSeries, hasSeriesSelection, manualVehicleValue, modelYearEngines, selectedVehicleField, seriesEngines, updateSeriesYears, years} from "./vehicle-series.js?v=73";
import {seriesEvidence,words} from "./supabase/functions/live-web-search/vehicle-fitment.mjs?v=73";
import {brakeCatalogueSources} from "./supabase/functions/live-web-search/vehicle-brake-sources.mjs?v=73";

const API="https://vpic.nhtsa.dot.gov/api/vehicles";
const hasSeries = !!document.getElementById("series");
const modelIndex = window.CarPartsModelIndex || {};
const POPULAR_MAKES = [...new Set([...Object.keys(window.CARPARTS_POPULAR_MODELS || {}), ...Object.keys(modelIndex)])]
 .filter(name => !["Mini","DS Automobiles"].includes(name)).sort((a,b)=>a.localeCompare(b,"de"));
function preference(key,fallback=""){
 try{return localStorage.getItem(key)??fallback}catch{return fallback}
}
function storePreference(key,value){
 try{localStorage.setItem(key,value);return true}catch{return false}
}
const vehicleStorageKey="cp-garage";
function readGarageVehicles(raw){
 try{
  const vehicles=JSON.parse(raw);
  if(!Array.isArray(vehicles))return [];
  return [...new Map(vehicles.map(garageVehicle).filter(Boolean).map(vehicle=>[garageVehicleKey(vehicle),vehicle])).values()];
 }catch{return [];}
}
const storedVehicles=preference(vehicleStorageKey,"[]");
const state={mode:"value",lang:preference("cp-lang")==="en"?"en":"de",vehicle:null,garage:readGarageVehicles(storedVehicles)};
// Never persist VINs: remove any VIN previously saved by older PartKryx versions.
const sanitizedVehicles=JSON.stringify(state.garage);
if(sanitizedVehicles!==storedVehicles)storePreference(vehicleStorageKey,sanitizedVehicles);
const $=id=>document.getElementById(id),toastEl=$("toast");
function show(m){uiText(toastEl,m);toastEl.classList.add("show");clearTimeout(window.__t);window.__t=setTimeout(()=>toastEl.classList.remove("show"),3000)}
function api(path){return fetch(API+path,{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error("API");return r.json()})}
function manualVehicleOption(id){
 const option=new Option("",manualVehicleValue);
 uiText(option,id==="make"?()=>ui("Andere Marke eingeben","Enter a different brand"):()=>ui("Anderes Modell eingeben","Enter a different model"));
 return option;
}
function setNamedVehicleField(id,value){
 const select=$(id),custom=$(id+"Custom");
 const match=[...select.options].find(option=>option.value!==manualVehicleValue&&option.value.toLowerCase()===value.toLowerCase());
 select.value=match?.value||manualVehicleValue;
 custom.hidden=select.value!==manualVehicleValue;
 custom.value=custom.hidden?"":value;
}
function checkedVehicleText(value){
 const text=String(value||"");
 return /^[\p{L}\p{N}\p{M} &'’".,+!?()#;:/_–—-]*$/u.test(text)&&!/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(text);
}
function sourceStatus(message){
 uiText($("catalogSourceStatus"),message);
}
// The curated browser list appears immediately even without network access.
function loadMakes(){
 const el=$("make");
 if(!el)return;
 const previous=el.value;
 const placeholder=new Option("","");
 uiText(placeholder,()=>ui("Marke auswählen","Select brand"));
 el.replaceChildren(placeholder,...POPULAR_MAKES.map(name=>new Option(name,name)),manualVehicleOption("make"));
 if(POPULAR_MAKES.includes(previous)||previous===manualVehicleValue)el.value=previous;
 sourceStatus(()=>ui("Fahrzeugkatalog · "+POPULAR_MAKES.length+" Marken","Vehicle catalogue · "+POPULAR_MAKES.length+" brands"));
}
let modelRequest=0;
async function loadModels(){
 const make=selectedVehicleField("make"),modelSelect=$("model"),custom=$("modelCustom");
 const request=++modelRequest;
 if(!make){
  modelSelect.disabled=true;
  const placeholder=new Option("","");
  uiText(placeholder,()=>ui("Zuerst Marke wählen","Select brand first"));
  modelSelect.replaceChildren(placeholder);
  custom.hidden=true;
  return [];
 }
 const catalog=window.CARPARTS_POPULAR_MODELS||{};
 const key=Object.keys(catalog).find(k=>k.toLocaleLowerCase()===make.toLocaleLowerCase());
 const uniqueModels=names=>[...new Map(names.map(raw=>displayModel(make,raw)).map(name=>[words(name),name])).values()]
  .sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
 const fallback=uniqueModels([...(modelIndex[make]?.models||[]),...(key?catalog[key].split(","):[])]);
 function renderOptions(options){
  const selected=modelSelect.value;
  const placeholder=new Option("","");
  uiText(placeholder,()=>ui("Modell auswählen","Select model"));
  modelSelect.replaceChildren(placeholder,...options.map(name=>{
   const option=new Option("",name);uiText(option,()=>vehicleOptionLabel(name));return option;
  }),manualVehicleOption("model"));
  modelSelect.value=selected===manualVehicleValue||!options.length?manualVehicleValue:
   options.find(name=>words(name)===words(selected))||"";
  custom.hidden=modelSelect.value!==manualVehicleValue;
  modelSelect.disabled=false;
 }
 renderOptions(fallback);
 if(!window.CarPartsDB||$("make").value===manualVehicleValue)return fallback;
 try{
  const names=await window.CarPartsDB.getModels(make);
  if(request!==modelRequest||selectedVehicleField("make")!==make)return fallback;
  const combined=uniqueModels([...fallback,...names]);
  renderOptions(combined);
  sourceStatus(()=>ui(combined.length+" Modelle · "+make,combined.length+" models · "+make));
 }catch(e){
  if(request===modelRequest)sourceStatus(()=>ui("Fahrzeugkatalog: lokale Modelle (offline)","Vehicle catalogue: local models (offline)"));
 }
 return fallback;
}
const MANUAL_ENGINE="Andere Motorisierung (selbst eingeben)";
function engineOptionLabel(value){
 const label=vehicleOptionLabel(value||"");
 if(document.documentElement.lang==="en")return label;
 return label.replace(/\b(\d{1,2})(AT|MT)\b/g,(_,gears,type)=>gears+"-Gang "+(type==="AT"?"Automatik":"Schaltung"))
  .replace(/\bMHEV\b/g,"Mildhybrid").replace(/\bPHEV\b/g,"Plug-in-Hybrid")
  .replace(/\bFWD\b/g,"Frontantrieb").replace(/\bRWD\b/g,"Hinterradantrieb").replace(/\bAWD\b/g,"Allrad");
}
let engineRequest=0;
function loadEngines(preferred){
 const el=$("engine"),custom=$("engineCustom"),hint=$("engineHint");
 const make=selectedVehicleField("make"),model=selectedVehicleField("model"),year=$("year").value;
 const series=hasSeries?selectedSeries():"";
 const ready=Boolean(make&&model&&year&&(!hasSeries||hasSeriesSelection()))&&[make,model,series].every(checkedVehicleText);
 const request=++engineRequest;
 const desired=typeof preferred==="string"?preferred:chosenEngine();
 const manual=el.value===MANUAL_ENGINE;
 function paint(catalogue,listed,wanted,manualChoice,pending){
  const placeholder=new Option("","");
  uiText(placeholder,()=>!ready?ui("Zuerst Baureihe und Baujahr wählen","Select generation and year first"):
   pending?ui("Motorisierungen werden geladen…","Loading engines…"):ui("Motor auswählen","Select engine"));
  const groups=[placeholder];
  for(const [key,entries] of [["catalogue",catalogue],["listed",listed]]){
   if(!entries.length)continue;
   const group=document.createElement("optgroup");group.dataset.engineGroup=key;
   group.append(...entries.map(entry=>{
    const option=new Option("",entry);uiText(option,()=>engineOptionLabel(entry));return option;
   }));
   groups.push(group);
  }
  if(ready||wanted||manualChoice){
   const option=new Option("",MANUAL_ENGINE);uiText(option,()=>ui(MANUAL_ENGINE,"Enter engine manually"));groups.push(option);
  }
  el.replaceChildren(...groups);
  if(wanted&&(catalogue.includes(wanted)||listed.includes(wanted))){
   el.value=wanted;
   custom.value="";
  }else if(wanted||manualChoice){
   el.value=MANUAL_ENGINE;
   custom.value=wanted;
  }else custom.value="";
  el.disabled=!ready&&!wanted&&!manualChoice;
  custom.hidden=el.value!==MANUAL_ENGINE;
  uiText(hint,()=>!ready?ui("Wähle zuerst das Fahrzeug, die Baureihe und das Baujahr.","Choose the vehicle, generation and year first."):
   pending?ui("Motorisierungen für deine Auswahl werden geladen.","Loading engine options for your vehicle."):
   catalogue.length||listed.length?ui("Wähle die Variante aus deinen Fahrzeugunterlagen. Die Leistung in kW steht im Fahrzeugschein unter P.2.","Choose the version from your vehicle documents. Field P.2 on a German registration certificate lists power in kW."):
   ui("Für diese Auswahl fehlen Motordaten. Gib die Motorbezeichnung oder den Motorcode ein.","Engine data is missing for this selection. Enter the engine designation or code."));
  refreshEngineGroupLabels();
 }
 paint([],[],desired,manual,ready);
 if(!ready)return;
 Promise.allSettled([
  series ? seriesEngines(make,model,series,year) : modelYearEngines(make,model,Number(year)),
  series ? window.CarPartsDB?.getEngines(make,model,year,series) : []
 ]).then(([source,verified])=>{
  if(request!==engineRequest||selectedVehicleField("make")!==make||selectedVehicleField("model")!==model||
    $("year").value!==year||selectedSeries()!==series)return;
  const catalogue=verified.status==="fulfilled"?
   [...new Set(listedCatalogueEngines(make,model,series,year,verified.value||[]).map(row=>row.designation))]:[];
  const listed=source.status==="fulfilled"?source.value.filter(label=>!catalogue.includes(label)):[];
  const current=chosenEngine();
  paint(catalogue,listed,current,el.value===MANUAL_ENGINE||!catalogue.length&&!listed.length&&!current,false);
  if(current!==chosenEngine())vehicleChanged();
 });
}
function refreshEngineGroupLabels(){
 for(const group of $("engine").querySelectorAll("[data-engine-group]")){
  group.label=group.dataset.engineGroup==="catalogue"?ui("Fahrzeugkatalog · Baureihe und Baujahr","Vehicle catalogue · generation and year"):
   ui("Baureihendaten · Bauzeit und Markt prüfen","Generation data · check build year and market");
 }
}
function chosenEngine(){
 const engine=$("engine").value;
 return engine===MANUAL_ENGINE?$("engineCustom").value.trim():engine;
}
// NHTSA VIN parsing is handled in the separately tested vin-check.js module.
async function applyVinVehicleProfile(p,force=false){
 if(!p?.make)return false;
 const oldMake=selectedVehicleField("make"),oldModel=selectedVehicleField("model");
 const makes=[...$("make").options];
 const match=makes.find(o=>o.value&&window.CarPartsVIN.makeKey(o.value)===window.CarPartsVIN.makeKey(p.make));
 if(!match)return false; // Never inject unsupported models or brands.
 if(force||!oldMake){
  if(oldMake!==match.value){
   setNamedVehicleField("make",match.value);$("model").value="";$("modelCustom").value="";await loadModels();
  }
 }
 if(selectedVehicleField("make")===match.value&&p.model&&(force||!selectedVehicleField("model"))){
  const decodedModel=displayModel(match.value,p.model);
  const model=[...$("model").options].find(o=>o.value&&o.value!==manualVehicleValue&&
   window.CarPartsVIN.matchesModel(o.value,decodedModel)===true);
  if(model)setNamedVehicleField("model",model.value);
  else if(force&&checkedVehicleText(decodedModel))setNamedVehicleField("model",decodedModel);
 }
 if(hasSeries&&(oldMake!==selectedVehicleField("make")||oldModel!==selectedVehicleField("model")))await loadSeries();
 if(p.year&&(force||!$("year").value)){
  if([...$("year").options].some(o=>o.value===String(p.year)))$("year").value=String(p.year);
  else if(force)$("year").value="";
 }
 if(force){$("engine").value="";$("engineCustom").value=""}
 loadEngines();
 vehicleChanged();
 return true;
}
let coverageRequest=0;
function updatePartsCoverage(){
 const el=$("partsCoverage");if(!el)return;
 const make=selectedVehicleField("make"),model=selectedVehicleField("model"),year=$("year").value;
 const series=hasSeries?selectedSeries():"";
 const request=++coverageRequest;
 if(!make||!model||!year||!series||![make,model,series].every(checkedVehicleText)){
  uiText(el,()=>ui("Katalogabdeckung nach der Fahrzeugauswahl.","Catalogue coverage is shown after vehicle selection."));return;
 }
 if(!window.CarPartsDB?.getCoverage){uiText(el,()=>ui("Teilekatalog derzeit nicht verbunden.","Parts catalogue is currently offline."));return;}
 uiText(el,()=>ui("Prüfe Herstelleranwendungen für diese Baureihe…","Checking manufacturer applications for this generation…"));
 window.CarPartsDB.getCoverage(make,model,year,series).then(c=>{
  if(request!==coverageRequest||selectedVehicleField("make")!==make||selectedVehicleField("model")!==model||$("year").value!==year||selectedSeries()!==series)return;
  uiText(el,()=>c.verifiedArticles
   ?ui(c.verifiedArticles+" Artikel mit Herstelleranwendung für diese Baureihe.",
    c.verifiedArticles+(c.verifiedArticles===1?" part with a manufacturer application for this generation.":" parts with manufacturer applications for this generation."))
   :ui("Für diese Baureihe und dieses Baujahr liegen keine Kataloganwendungen vor.","No catalogue applications for this generation and year."));
 }).catch(()=>{if(request===coverageRequest)uiText(el,()=>ui("Teileabdeckung gerade nicht abrufbar.","Parts coverage is temporarily unavailable."));});
}
let registryEvidenceRequest=0;
function updateRegistryEvidence(){
 const el=$("registryEvidence");if(!el)return;
 const make=selectedVehicleField("make"),model=selectedVehicleField("model"),year=Number($("year").value);
 const ticket=++registryEvidenceRequest;
 el.className="registry-evidence";
 if(!make||!model){
  uiText(el,()=>ui("Offene Fahrzeugregister: nach der Modellauswahl verfügbar.","Public vehicle registers: available after model selection."));
  return;
 }
 if(["make","model"].some(id=>$(id).value===manualVehicleValue)){
  uiText(el,()=>ui("Fahrzeugbezeichnung manuell eingetragen.","Vehicle name entered manually."));
  return;
 }
 const unavailable=()=>ui("Offene Fahrzeugregister gerade nicht abrufbar. Die Fahrzeugauswahl bleibt nutzbar.","Public vehicle registers are temporarily unavailable. You can still select a vehicle.");
 if(!window.CarPartsDB?.getRegistryEvidence){uiText(el,unavailable);return;}
 uiText(el,()=>ui("Prüfe die Modellbezeichnung in öffentlichen Fahrzeugregistern…","Checking the model name in public vehicle registers…"));
 window.CarPartsDB.getRegistryEvidence(make,model).then(entry=>{
  if(ticket!==registryEvidenceRequest||selectedVehicleField("make")!==make||selectedVehicleField("model")!==model)return;
  if(!entry){
   uiText(el,()=>ui("Für diese Modellbezeichnung liegt kein eindeutiger Registerbeleg vor.","No distinct register entry for this model name."));
   return;
  }
  const first=Number(entry.model_first_year)||null,last=Number(entry.model_last_year)||null;
  if((first&&year&&year<first)||(last&&year&&year>last)){
   uiText(el,()=>ui("⚠ Modelljahr prüfen. Die Quelle dokumentiert diese Modellreihe","⚠ Check the model year. The source documents this model line")+
    (first?ui(" ab "," from ")+first:"")+(last?ui(" bis "," to ")+last:"")+".");
   el.className="registry-evidence registry-warning";return;
  }
  uiText(el,()=>(entry.german_registration?ui("✓ Modellreihe in deutschen Registern belegt. ","✓ Model line listed in German registers. "):
   ui("✓ Modellreihe in öffentlichen Länderregistern belegt. ","✓ Model line listed in public national registers. "))+
   ui("Teilepassform separat prüfen. Quelle: VehiclesDB · CC BY 4.0.","Check part fitment separately. Source: VehiclesDB · CC BY 4.0."));
  el.className="registry-evidence registry-sourced";
 }).catch(()=>{
  if(ticket===registryEvidenceRequest)uiText(el,unavailable);
 });
}
let vinCheckSequence=0;
let vinResult={status:"idle",vin:"",decoded:null,local:null,reason:""};
function vinInput(){return window.CarPartsVIN.check($("vin").value)}
function vinFields(){return {make:selectedVehicleField("make"),model:selectedVehicleField("model"),year:$("year").value}}
function updateVinUI(){
 const el=$("vinStatus"),apply=$("vinApplyBtn"),v=vinResult;
 if(!el)return;
 const fields=values=>values.map(field=>({
  Marke:ui("Marke","brand"),Modell:ui("Modell","model"),Modellvariante:ui("Modellvariante","model version"),Modelljahr:ui("Modelljahr","model year")
 })[field]||field).join(", ");
 const messages={
  idle:()=>ui("Die Fahrgestellnummer ist optional. Du kannst sie zum Abgleich der Fahrzeugdaten prüfen.",
   "The VIN is optional. You can check it to cross-check the vehicle details."),
  matched:()=>ui("✓ Marke, Modell und Modelljahr stimmen mit den VIN-Daten überein. Teilepassform separat prüfen.",
   "✓ Brand, model and model year match the VIN details. Check part fitment separately."),
  checking:()=>ui("Prüfe die VIN mit der öffentlichen NHTSA-Fahrzeugdatenbank…","Checking the VIN against the public NHTSA vehicle database…"),
  unchecked:()=>ui("VIN noch nicht geprüft. Klicke auf „VIN jetzt prüfen“.","VIN not checked yet. Select “Check VIN”."),
  invalid:()=> "✕ "+ui(v.reason||"Prüfe die VIN.",v.local?.reasonEn||"Check the VIN."),
  mismatch:()=>ui("✕ VIN und Fahrzeugauswahl widersprechen sich · ","✕ VIN and vehicle selection conflict · ")+fields(v.conflicts||[])+
   ui(". Korrigiere die Auswahl oder übernimm die VIN-Daten, um zu suchen.",". Correct the selection or use the VIN vehicle details to search."),
  partial:()=>ui("⚠ VIN-Prüfung teilweise möglich.","⚠ The VIN could only be partially checked.")+
   (v.uncertain?.length?ui(" Offen · "," Unconfirmed · ")+fields(v.uncertain)+".":"")+
   ui(" Vergleiche die Angaben mit deinen Fahrzeugunterlagen."," Compare the details with your vehicle documents."),
  unavailable:()=>ui("⚠ VIN-Datenbank gerade nicht erreichbar. Fahrzeugangaben bleiben ungeprüft.",
   "⚠ The VIN database is temporarily unavailable. The vehicle details remain unverified.")
 };
 el.textContent=(messages[v.status]||messages.idle)();
 el.className="vin-status vin-"+v.status;
 if(apply)apply.hidden=!(v.decoded&&v.status==="mismatch");
}
function refreshVinComparison(){
 const raw=vinInput();
 if(!raw.vin){
  vinResult={status:"idle",vin:"",decoded:null,local:null,reason:""};updateVinUI();return;
 }
 if(raw.vin!==vinResult.vin){
  vinResult={status:"unchecked",vin:raw.vin,decoded:null,local:raw,reason:""};updateVinUI();return;
 }
 if(vinResult.status==="invalid"||vinResult.status==="checking"||
  vinResult.status==="unchecked"||vinResult.status==="unavailable"){
  updateVinUI();return;
 }
 if(!vinResult.decoded){updateVinUI();return}
 const comparison=window.CarPartsVIN.compare(vinResult.decoded,vinFields());
 vinResult.conflicts=comparison.conflicts;
 if(comparison.conflicts.length)vinResult.status="mismatch";
 else if(comparison.confirmed.length===3&&vinResult.local?.checkdigitValid&&
   (!vinResult.decoded.errorCode||/^(0|0,10)$/.test(vinResult.decoded.errorCode.trim()))){
  vinResult.status="matched";
 }else{
  vinResult.status="partial";
  vinResult.uncertain=comparison.uncertain;
 }
 updateVinUI();
}
function vehicleLabel(vehicle){
 const {make,model,series}=vehicle;
 const modelKey=model.toLowerCase(),seriesKey=series?.toLowerCase();
 const generation=seriesKey===modelKey||seriesKey?.startsWith(modelKey+" ")?series:[model,series].filter(Boolean).join(" ");
 return make+" "+vehicleOptionLabel(generation);
}
let lastVehicleProfile="";
function vehicleChanged(){
 refreshVinComparison();
 const make=selectedVehicleField("make"),model=selectedVehicleField("model");
 const profile=JSON.stringify([make,model,hasSeries?selectedSeries():"",$("year").value,
  chosenEngine(),$("variant").value,vinResult.vin||"",vinResult.status,$("series").value]);
 // Repeated change events and background enrichment must preserve an active search.
 if(profile===lastVehicleProfile)return;
 lastVehicleProfile=profile;
 searchDetails={};guideIdentity="";skipPreflight=false;
 $("searchGuide").replaceChildren();$("searchGuide").hidden=true;
 updatePartsCoverage();updateRegistryEvidence();++catalogRequest;
 const year=$("year").value,
  engine=chosenEngine(),variant=$("variant").value;
 const series=hasSeries?selectedSeries():"";
 if(make&&model&&year&&(!hasSeries||hasSeriesSelection())){
  // VIN is intentionally NOT sent to Supabase or persisted to the garage.
  state.vehicle={make,model,series,year,engine,variant};
  const vehicle=state.vehicle;
  uiText($("confirmTitle"),()=>vehicleLabel(vehicle)+" · "+year);
  uiText($("confirmText"),()=>vinResult.status==="mismatch"?
   ui("VIN und Fahrzeugauswahl widersprechen sich. Korrigiere die Angaben für die Suche.","The VIN conflicts with the vehicle selection. Correct the details to search."):
   vinResult.status==="matched"?ui("VIN-Fahrzeugdaten abgeglichen. Prüfe Motorcode und genaue Teilepassform.","VIN vehicle details checked. Confirm the engine code and exact part fitment."):
   engineOptionLabel(engine)||ui("Motor bei Bedarf ergänzen.","Add the engine if you know it."));
  $("saveGarageBtn").disabled=vinResult.status==="mismatch";
  $("vehicleConfirm").dataset.state=vinResult.status==="mismatch"?"warning":"ready";
  renderResults();
 }else{
  $("saveGarageBtn").disabled=true;
  $("vehicleConfirm").dataset.state="idle";
  state.vehicle=null;
  uiText($("confirmTitle"),()=>ui("Noch kein Fahrzeug ausgewählt","No vehicle selected"));
  uiText($("confirmText"),()=>ui("Wähle Marke, Modell, Baureihe und Baujahr.","Choose a brand, model, generation and year."));
  renderResults();
 }
}
function icon(s){if(s==="pad")return '<svg viewBox="0 0 120 100"><path d="M25 15h70v70H25z" fill="#252d34"/><path d="M35 25h50v50H35z" fill="#cbd2d7"/><path d="M44 34h32v32H44z" fill="#252d34"/></svg>';if(s==="light")return '<svg viewBox="0 0 120 100"><path d="M15 50c8-27 25-39 50-39h27l13 39-13 39H65c-25 0-42-12-50-39Z" fill="#dbe1e5" stroke="#68747e" stroke-width="3"/><path d="M35 28c18 3 34 10 50 22-16 12-32 19-50 22 7-15 7-29 0-44Z" fill="#fff"/></svg>';return '<svg viewBox="0 0 120 100"><rect x="27" y="17" width="66" height="66" rx="8" fill="#303a43"/><rect x="36" y="27" width="48" height="45" rx="5" fill="#dce1e5"/><path d="M43 38h34M43 47h34M43 56h34M43 65h20" stroke="#8a969f" stroke-width="4"/></svg>'}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

let pendingSearchInput="";
function setCatalogStatus(status){
 const el=$("catalogStatus");if(!el)return;
 if(status==="loading"&&el.dataset.state!=="loading")pendingSearchInput=$("partSearch").value.trim();
 el.dataset.state=status;
 paintSearchControl(status);
 el.classList.toggle("live",status==="ready");
 const label=el.querySelector("span:last-child");if(!label)return;
 label.textContent=status==="ready"?ui("Artikel mit Quellenbeleg · Ausstattung prüfen","Sourced parts · check equipment"):
 status==="loading"?ui("Durchsuche den PartKryx-Katalog…","Searching the PartKryx catalogue…"):
 status==="error"?ui("Einige Quellen sind nicht erreichbar","Some sources are unavailable"):
 status==="conflict"?ui("Fahrzeugangaben prüfen","Check vehicle details"):
 status==="empty"?ui("Noch keine belegten Angebote für diese Auswahl","No documented offers for this selection yet"):
 status==="research"?ui("Recherchierte Teilequellen","Part research sources"):
 status==="merchant"?ui("Händlerangebote für deine Suche","Retailer offers for your search"):
 status==="diagnostic"?ui("Diagnosehinweise · Teilepassform offen","Diagnostic hints · part fitment unconfirmed"):ui("PartKryx Teilekatalog · Suchergebnisse direkt auf dieser Seite","PartKryx parts catalogue · results appear here");
}
function paintSearchControl(status){
 const button=$("searchBtn"),waiting=status==="loading"&&$("partSearch").value.trim()===pendingSearchInput;
 button.disabled=waiting;
 button.setAttribute("aria-busy",String(waiting));
 button.textContent=waiting?ui("Suche …","Searching …"):T[state.lang].search;
}
function placeholderPartImage(kind){
 const category=String(kind||"").toLocaleLowerCase("de-DE");
 if(category.includes("brems"))return icon("pad");
 if(category.includes("scheinwerfer")||category.includes("licht"))return icon("light");
 // Self-created illustration, not a photo or representation of any particular SKU.
 return '<svg aria-hidden="true" viewBox="0 0 250 170" xmlns="http://www.w3.org/2000/svg">'+
 '<ellipse cx="125" cy="145" rx="74" ry="11" fill="#000" opacity=".09"/>'+
 '<g transform="translate(62 16)">'+
 '<rect x="18" y="24" width="106" height="94" rx="14" fill="#c9d1d9" stroke="#718494" stroke-width="3"/>'+
 '<rect x="28" y="34" width="86" height="73" rx="8" fill="#e9edf1" stroke="#8795a3" stroke-width="2"/>'+
 '<path d="M40 34v73M53 34v73M66 34v73M79 34v73M92 34v73M105 34v73" stroke="#9aabb7" stroke-width="4"/>'+
 '<ellipse cx="71" cy="25" rx="53" ry="13" fill="#edf1f5" stroke="#728391" stroke-width="3"/>'+
 '<ellipse cx="71" cy="25" rx="22" ry="7" fill="#607381"/>'+
 '<ellipse cx="71" cy="115" rx="53" ry="11" fill="#b4c0ca" stroke="#728391" stroke-width="3"/>'+
 '</g></svg>';
}
function setResultsTitle(de,en,vehicle=state.vehicle,showYear=false){
 uiText($("resultsTitle"),()=>ui(de,en)+(vehicle?vehicleLabel(vehicle)+(showYear?" · "+vehicle.year:""):""));
}
function emptyResults(message){
 const box=document.createElement("div");box.className="empty-results";uiText(box,message);
 $("resultsGrid").replaceChildren(box);
}
function inlineCatalogEmpty(term,unavailable=false){
 const box=document.createElement("div");box.className="catalog-empty";
 box.innerHTML='<div class="catalog-empty-icon" aria-hidden="true">⌕</div><h3></h3><p></p><div class="catalog-empty-query"><span></span> <strong></strong></div><button id="emptySearchAction" type="button" class="outline-btn"></button>';
 uiText(box.querySelector("h3"),()=>unavailable?ui("Angebotssuche vorübergehend nicht verfügbar","Offer search temporarily unavailable"):
  ui("Kein direktes Händlerangebot gefunden","No direct retailer offers found"));
 uiText(box.querySelector("p"),()=>unavailable?ui("Einige Quellen waren gerade nicht erreichbar. Probiere es in Kürze erneut.","Some sources are temporarily unavailable. Try again shortly."):
  ui("Ergänze Fahrzeugdaten oder suche nach der Original-Teilenummer, wenn du sie kennst.",
   "Add vehicle details or search by the original part number if you know it."));
 uiText(box.querySelector(".catalog-empty-query span"),()=>ui("Suchbegriff","Search term"));
 uiText(box.querySelector("strong"),()=>literalSearch?term:partLabel(term));
 const button=box.querySelector("button");
 uiText(button,()=>unavailable?ui("Erneut suchen","Retry search"):ui("Suchbegriff ändern","Change search term"));
 const literal=literalSearch;
 button.onclick=()=>unavailable?search({query:term,literal}):$("partSearch").focus();
 setResultsTitle("Teilesuche · ","Parts search · ",state.vehicle||null);
 if(!state.vehicle)uiText($("resultsTitle"),()=>ui("Teilesuche","Parts search"));
 $("resultsGrid").replaceChildren(box);
 setCatalogStatus(unavailable?"error":"empty");
}
function clearOfferComparison(){const node=$("offerComparison");if(node){node.replaceChildren();node.hidden=true;node.refreshLanguage=null;}}
function renderResultsInternal(){
 $("searchUnderstanding").replaceChildren();$("searchUnderstanding").hidden=true;
 clearOfferComparison();
 uiText($("sharedResearch"),null);
 if(state.vehicle)setResultsTitle("Suchergebnisse für ","Search results for ");
 else setResultsTitle("Suchergebnisse","Search results",null);
 emptyResults(()=>state.vehicle?ui("Gib oben ein Teil ein, um Händlerangebote zu vergleichen.","Enter a part above to compare retailer offers."):
  ui("Wähle ein Fahrzeug und gib ein Ersatzteil ein, um Treffer zu sehen.","Choose a vehicle and enter a part to see results here."));
 setCatalogStatus("initial");
}
let catalogRequest=0;
let searchDetails={},guideIdentity="",skipPreflight=false,literalSearch=false;
function showSearchGuide(plan,term,preflight=false){
 const container=$("searchGuide"),request=catalogRequest;
 renderSearchGuide(container,plan,searchDetails,async next=>{
  if(request!==catalogRequest)return;
  searchDetails=validateSearchDetails(next);skipPreflight=false;
  await renderLiveResults(term);
 },{onSkip:preflight&&plan.status==="needs_details"&&!plan.requires_catalogue_match?async()=>{
  if(request!==catalogRequest)return;
  skipPreflight=true;await renderLiveResults(term);
 }:undefined});
}
function localizedResultsView(paint,className="results-language-view"){
 const view=document.createElement("div");
 view.className=className;view.dataset.languageView="";
 view.refreshLanguage=()=>paint(view);
 view.refreshLanguage();
 return view;
}
function originalText(label,text){
 return text?'<p class="catalog-item-description">'+esc(label)+' · '+esc(text)+'</p>':"";
}
function catalogOfferList(offers) {
 const byProduct=new Map();
 for(const offer of offers) {
  const amount=Number(offer.price_amount),url=merchantProductLink(offer.product_url);
  if(!Number.isFinite(amount)||amount<=0||!/^[A-Z]{3}$/.test(offer.currency)||!url||offer.offer_link_type==="lookup")continue;
  const earlier=byProduct.get(url);
  if(!earlier||Date.parse(offer.observed_at)>=Date.parse(earlier.observed_at))byProduct.set(url,{...offer,product_url:url});
 }
 const sorted=[...byProduct.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||Number(a.price_amount)-Number(b.price_amount));
 if(!sorted.length)return  '<div class="catalog-item-price unavailable"><strong>'+ui("Preis nicht verfügbar","Price unavailable")+'</strong>'+
  '<span>'+ui("Noch kein geprüfter Händlerpreis","No verified retailer price yet")+'</span></div>' ;
 return '<div class="catalog-item-price"><strong>'+(sorted.length===1?ui("Händlerpreis","Retailer price"):ui("Händlerpreise vergleichen","Compare retailer prices"))+'</strong>'+
  '<ul class="catalog-offer-list">'+sorted.map(offer=>{
   const price=new Intl.NumberFormat(numberLocale(),{style:"currency",currency:offer.currency}).format(Number(offer.price_amount));
   const when=Number.isFinite(Date.parse(offer.observed_at))?new Date(offer.observed_at).toLocaleDateString(numberLocale()):"";
   return '<li><a href="'+esc(offer.product_url)+'" target="_blank" rel="noopener noreferrer">'+
    '<span>'+esc(offer.merchant_name)+'</span><b>'+esc(price)+'</b></a>'+
    (when?'<small>'+ui('Stand ','Checked ')+esc(when)+'</small>':'')+'</li>';
  }).join('')+'</ul><span>'+ui('Stückzahl und Versandkosten beim Händler prüfen.','Check pack size and shipping with the retailer.')+'</span></div>';
}
function catalogueCards(rows,liveProducts=[],term=""){
 const car=effectiveVehicle(state.vehicle,searchDetails);
 const failedImages=new Set();
 return localizedResultsView(view=>{
  const heading=rows.length+ui(rows.length===1?" Herstellerreferenz im PartKryx-Katalog":" Herstellerreferenzen im PartKryx-Katalog",
   rows.length===1?" manufacturer reference in the PartKryx catalogue":" manufacturer references in the PartKryx catalogue");
  const intro='<div class="catalog-grid-heading"><h3>'+heading+'</h3><p>'+
   ui("Baureihe, Ausstattung und Teilenummer in der Herstelleranwendung abgleichen.",
    "Check the generation, equipment and part number against the manufacturer application.")+'</p></div>';
  const cards=rows.map(p=>{
   const validUrl=x=>typeof x==="string"&&/^https:\/\//i.test(x);
   const products=liveProducts.filter(item=>item.part_id===p.id);
   const storedImage=p.images?.find(x=>validUrl(x.image_url));
   const merchantImage=products.find(item=>validUrl(item.image));
   const savedMerchantImage=(p.offers||[]).find(item=>validUrl(item.image_url)&&merchantProductLink(item.product_url)&&item.offer_link_type!=="lookup");
   const imageUrl=storedImage?.image_url||merchantImage?.image||savedMerchantImage?.image_url;
   const photo=imageUrl&&!failedImages.has(imageUrl);
   const image=photo?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+
    esc(imageUrl)+'" alt="'+esc(partLabel(p.part_name))+'">':placeholderPartImage(p.category||p.part_name);
   const imageBadge=photo?(storedImage?ui("Produktbild","Product image"):ui("Händlerfoto","Retailer photo")):
    ui("Symbolillustration","Illustration");
   const offers=[...(p.offers||[]),...products.map(item=>({
    product_url:item.url,merchant_name:item.merchant,price_amount:item.price,currency:item.currency,observed_at:item.observed_at
   }))];
   const sourceUrl=p.fitment?.source_url||p.source_url;
   const source=validUrl(sourceUrl)?'<a class="catalog-evidence" href="'+esc(sourceUrl)+
    '" target="_blank" rel="noopener noreferrer">'+ui("Herstellerbeleg ↗","Manufacturer source ↗")+'</a>':"";
   const imageSourceUrl=storedImage?.source_url||merchantImage?.url||savedMerchantImage?.product_url;
   const imageSource=validUrl(imageSourceUrl)?'<a href="'+esc(imageSourceUrl)+
    '" target="_blank" rel="noopener noreferrer">'+ui("Bildquelle ↗","Image source ↗")+'</a>':"";
   return '<article class="catalog-item">'+
    '<div class="catalog-item-visual">'+image+'<span>'+imageBadge+'</span></div>'+
    '<div class="catalog-item-body"><div class="catalog-fitment-status"></div>'+
    '<h3>'+esc(partLabel(p.part_name))+'</h3><p class="catalog-item-maker">'+esc(p.manufacturer)+
    ui(' · Art.-Nr. ',' · Part no. ')+esc(p.manufacturer_part_number)+'</p>'+
    '<p class="catalog-item-engine">'+ui("Ausführung · ","Variant · ")+esc(vehicleOptionLabel(p.engine))+'</p>'+
    (p.oe?.length?'<p class="catalog-item-engine">'+ui("OE-Referenzen · ","OE references · ")+esc(p.oe.join(", "))+'</p>':"")+
    originalText(ui("Originalhinweis des Herstellers","Original manufacturer note"),p.fitment?.notes)+
    originalText(ui("Originalbeschreibung des Händlers","Original retailer description"),products[0]?.description)+
    '<div class="catalog-fitment"></div>'+catalogOfferList(offers)+'<div class="catalog-item-actions">'+source+imageSource+'</div></div></article>';
  }).join("");
  view.innerHTML=intro+'<div class="catalog-item-grid">'+cards+'</div>';
  view.querySelectorAll(".catalog-item").forEach((card,index)=>{
   const fitment=withVehicleFitment(catalogueFitment(rows[index]),car);
   card.querySelector(".catalog-fitment-status").replaceWith(createFitmentStatus(fitment));
   card.querySelector(".catalog-fitment").replaceWith(createFitmentGuide(fitment,{vehicle:car,term,details:searchDetails}));
  });
  view.querySelectorAll(".catalog-item-actions").forEach((actions,index)=>{
   const part=rows[index],url=part.fitment?.source_url||part.source_url;
   if(!url)return;
   const item=garageItem({kind:"reference",name:part.manufacturer+" "+part.part_name,sku:part.manufacturer_part_number,url,
    image:part.images?.[0]?.image_url,fitment:part.assessment?.status},car);
   if(item)actions.prepend(garageSaveButton(item));
  });
  view.querySelectorAll(".catalog-item-visual img").forEach(photo=>photo.addEventListener("error",()=>{
   failedImages.add(photo.src);
   const visual=photo.closest(".catalog-item-visual");
   if(!visual)return;
   uiText(visual.querySelector("span"),()=>ui("Produktbild derzeit nicht abrufbar","Product image temporarily unavailable"));
   photo.remove();
  },{once:true}));
 });
}
function catalogueFitment(part){
 return {name:part.part_name,sku:part.manufacturer_part_number,oeNumbers:part.oe,condition:part.fitment?.notes,
  sourceUrl:comparisonUrl(part.fitment?.source_url||part.source_url),
  fitment:part.assessment?.status,unresolved:part.assessment?.unresolved,conflicts:part.assessment?.conflicts};
}
function renderSupabaseCards(rows,liveProducts=[],term=""){
 setResultsTitle("Ersatzteile für ","Parts for ",state.vehicle,true);
 $("resultsGrid").replaceChildren(catalogueCards(rows,liveProducts,term));
}
function renderOpenDiagnostic(rows,term){
 const code=String(term).toUpperCase();
 const unique=new Map();
 for(const row of rows)if(row.part_name&&!unique.has(row.part_name))unique.set(row.part_name,row);
 const matched=[...unique.values()].slice(0,18);
 uiText($("resultsTitle"),()=>ui("Diagnose · Fehlercode ","Diagnostics · Fault code ")+code);
 const view=localizedResultsView(container=>{
  container.innerHTML=
   '<section class="diagnostic-overview">'+
   '<span class="diagnostic-label">'+ui("Diagnose-Datensammlung · ODbL 1.0","Diagnostic data collection · ODbL 1.0")+'</span>'+
   '<h3>'+ui("Fehlercode ","Fault code ")+esc(code)+'</h3>'+
   originalText(ui("Originalbezeichnung der Quelle","Original source title"),rows[0]?.code_name)+
   '<p>'+ui("Die Datensammlung nennt Bauteilarten, die mit dem Fehlercode zusammenhängen können. Prüfe die genaue Ursache, bevor du ein Teil bestellst.",
    "The dataset lists types of parts that may be related to this fault code. Confirm the exact cause before ordering a part.")+'</p>'+
   '<p>'+ui("Quelle","Source")+' · <a href="https://github.com/MechanicDB/MechanicDB-public" target="_blank" rel="noopener noreferrer">'+
   'MechanicDB Free Developer Sample (ODbL 1.0) ↗</a> ·'+
   ' <a href="https://github.com/zzfizez-ux/CarParts/blob/main/data/open-diagnostic-part-hints.json"'+
   ' target="_blank" rel="noopener noreferrer">'+ui("Abgeleitete Daten ansehen ↗","View derived data ↗")+'</a></p></section>'+
   '<div class="diagnostic-hint-list">'+matched.map(p=>
    '<article class="diagnostic-hint"><span class="diagnostic-label">'+ui("Recherchehinweis · Passform offen","Research hint · fitment unconfirmed")+'</span>'+
    '<h4>'+esc(partLabel(p.part_name))+'</h4></article>').join("")+'</div>';
 });
 $("resultsGrid").replaceChildren(view);
 setCatalogStatus("diagnostic");
}
function seriesMatches(vehicle,text){
 return seriesEvidence(vehicle,text,availableSeries())!=="conflict";
}

function showManufacturerReferences(panel,rows,fitmentContext){
 if(!rows.length)return;
 const container=document.createElement("section");
 container.innerHTML='<div class="catalog-grid-heading"><h3></h3><p></p></div>';
 uiText(container.querySelector("h3"),()=>ui("Herstellerreferenzen","Manufacturer references"));
 uiText(container.querySelector("p"),()=>ui("Motor, Baureihe und Ausstattung mit der Herstelleranwendung abgleichen.",
  "Check the engine, generation and equipment against the manufacturer application."));
 for(const row of rows){
  const card=document.createElement("article");
  card.className="source-research-card catalog-item-body";
  const name=document.createElement("strong");
  uiText(name,()=>[row.manufacturer,partLabel(row.part_name),row.manufacturer_part_number].filter(Boolean).join(" · "));
  const detail=document.createElement("p");
  const vehicleInfo=[row.source_vehicle_variant,row.fitment_conditions].filter(Boolean).join(" · ");
  if(vehicleInfo)uiText(detail,()=>ui("Originalangabe der Quelle","Original source details")+" · "+vehicleInfo);
  card.append(name,detail);
  const link=document.createElement("a");
  link.href=comparisonUrl(row.source_url);link.target="_blank";link.rel="noopener noreferrer";
  uiText(link,()=>ui("Herstellerquelle öffnen","Open manufacturer source"));card.append(link);
  const fitment=withVehicleFitment({name:row.part_name,sku:row.manufacturer_part_number},fitmentContext?.vehicle);
  card.append(createFitmentStatus(fitment),createFitmentGuide(fitment,fitmentContext));
  container.append(card);
 }
 panel.append(container);
}

function merchantNotice(data){
 if(data.products?.some(offer=>offer.stale_price))return ui("Einige Preise stammen aus der letzten Händlerabfrage. Der Preisstand steht beim Angebot.",
  "Some prices are from the last retailer lookup. The price date is shown on each offer.");
 if(data.status==="busy")return ui("Für dieses Fahrzeug und Teil läuft bereits eine Suche. Bitte versuche es in Kürze erneut.",
  "A search for this vehicle and part is already running. Try again shortly.");
 const statuses=[data.web_status,data.shopping_status,data.relaxed_shopping_status,data.additional_retailer_status];
 if(statuses.includes("quota"))return ui("Das Tageslimit der Websuche ist erreicht.","The daily web search limit has been reached.");
 if(statuses.some(status=>["access","provider_error"].includes(status)))return ui("Die ergänzende Websuche ist gerade nicht erreichbar.",
  "The additional web search is temporarily unavailable.");
 if(data.web_status==="not_configured"&&data.shopping_status==="not_configured")return ui("Die ergänzende Websuche ist nicht verfügbar.",
  "The additional web search is unavailable.");
 if(data.merchant_status==="quota")return ui("Das Tageslimit für Händlerabfragen ist erreicht.","The daily retailer lookup limit has been reached.");
 if(data.merchant_status==="cooldown")return ui("Neue Händlerabfragen für dieses Teil sind in wenigen Minuten verfügbar.",
  "New retailer lookups for this part will be available in a few minutes.");
 if(data.merchant_failures?.length)return ui("Einige Händlerdaten waren gerade nicht abrufbar.","Some retailer data was temporarily unavailable.");
 return "";
}
async function showSharedResearch(vehicle,term,requestId,catalogue){
 const panel=$("sharedResearch");
 const fitmentContext={vehicle,term,details:searchDetails};
 const comparisonOptions={...garageOfferActions(vehicle),fitmentContext};
 const part=searchTerm(term,searchDetails);
 const catalogueFallback=brakeCatalogueSources(vehicle,part,window.CarPartsDB.researchCategory(term),searchDetails);
 uiText(panel,()=>ui("Händlerangebote und Teilequellen werden gesucht…","Looking for retailer offers and manufacturer sources…"));
 try{
  const data=await window.CarPartsDB.searchLiveWeb(vehicle,term,searchDetails,literalSearch);
  if(data.status==="error")throw Error("Offer lookup unavailable");
  const rows=await catalogue;
  if(data.status==="needs_clarification"&&requestId===catalogRequest){
   renderQueryUnderstanding($("searchUnderstanding"),data.understanding,choosePartSuggestion,{onLiteral:()=>searchOriginalQuery(data.understanding.original)});
   uiText(panel,null);return {blocked:true};
  }
  const catalogIds=new Set(rows.map(row=>row.id));
  if(requestId!==catalogRequest)return {};
  const products=(data.products||[]).filter(item=>merchantProductLink(item.url)&&item.offer_link_type!=="lookup"&&
   (item.fitment_status==="catalogue_match"||seriesMatches(vehicle,item.name)));
  const catalogueProducts=products.filter(item=>catalogIds.has(item.part_id));
  const references=(data.references||[]).filter(row=>comparisonUrl(row.source_url)&&seriesMatches(vehicle,row.source_vehicle_variant));
  const sources=[...(data.results||[]),...(!products.length?catalogueFallback:[])];
  const links=sources.filter(item=>["manufacturer_catalogue","retailer_catalogue"].includes(item.source_kind)&&comparisonUrl(item.url)&&seriesMatches(vehicle,[item.title,item.snippet].join(" ")));
  if(data.search_plan && (data.search_plan.status==="catalogue_match" ||
   !rows.some(row=>row.assessment?.status==="catalogue_match")))showSearchGuide(data.search_plan,term);
  uiText(panel,null);
  if(["unsupported","conflict"].includes(data.search_plan?.status)||data.status==="needs_fitment_details")return {blocked:true};
  const comparison=renderOfferComparison($("offerComparison"),{catalogue:rows,products,sources:links,provider:data.provider},comparisonOptions);
  const missingPart=!comparison.offers.length&&!literalSearch?understandPartQuery(term).recognized:"";
  const alternativePart=missingPart==="Getriebesteuergerät"?"Getriebemechatronik":missingPart==="Ladebuchse"?"Ladebuchsenverriegelung":"";
  if(alternativePart){
   const alternative=document.createElement("aside");alternative.className="smart-search";
   const text=document.createElement("p");uiText(text,()=>missingPart==="Ladebuchse"?
    ui("Suchst du den Antrieb, der den Ladestecker festhält? Suche nach der Ladebuchsenverriegelung.",
     "Looking for the actuator that holds the charging plug? Search for the charging port lock."):
    ui("Das Steuergerät wird teilweise zusammen mit der kompletten Getriebemechatronik angeboten.",
     "Some offers bundle the control unit with the complete transmission mechatronics."));
   const button=document.createElement("button");button.type="button";button.className="smart-search-choice";uiText(button,()=>ui(partLabel(alternativePart)+" suchen","Search for "+partLabel(alternativePart)));
   button.onclick=()=>choosePartSuggestion({query:alternativePart});alternative.append(text,button);panel.append(alternative);
  }
  const offered=new Set(products.map(item=>item.sku).filter(Boolean));
  showManufacturerReferences(panel,references.filter(row=>!offered.has(row.manufacturer_part_number)),fitmentContext);
  const notice=merchantNotice(data);
  if(notice || (products.length&&data.status==="cached")){
   const message=document.createElement("p");
   message.className="web-merchant-note";
   uiText(message,()=>merchantNotice(data)||ui("Angebote aus der letzten Händlerabfrage.","Offers from the last retailer lookup."));
   panel.append(message);
  }
  return {catalogueProducts,hasProducts:comparison.offers.length>0,hasReferences:references.length>0||comparison.rows.length>0,
   unavailable:data.status==="busy"||data.merchant_status==="quota"||!products.length&&(
    Boolean(data.merchant_failures?.length)||[data.web_status,data.shopping_status,data.relaxed_shopping_status,data.additional_retailer_status]
     .some(status=>["quota","access","busy","provider_error"].includes(status))),
   comparison:comparison.rows.length>0};
 }catch{
  if(requestId!==catalogRequest)return {};
  uiText(panel,()=>ui("Händlerrecherche gerade nicht erreichbar.","Retailer research is temporarily unavailable."));
  const rows=await catalogue;
  if(requestId!==catalogRequest)return {};
  const comparison=renderOfferComparison($("offerComparison"),{catalogue:rows,sources:catalogueFallback},comparisonOptions);
  return {hasProducts:comparison.offers.length>0,hasReferences:comparison.rows.length>0,comparison:comparison.rows.length>0,unavailable:true};
 }
}

async function renderSupabaseResults(term,requestId){
 clearOfferComparison();
 setCatalogStatus("loading");
 const grid=$("resultsGrid");
 const panel=$("sharedResearch");
 uiText(panel,null);
 setResultsTitle("Suche für ","Searching for ",state.vehicle,true);
 emptyResults(()=>ui("Prüfe Herstellerdaten…","Checking manufacturer data…"));
 const current=effectiveVehicle(state.vehicle,searchDetails);
 const db=window.CarPartsDB;
 if(db.diagnosticCode(term)){
  try {
   const hints=await db.findDiagnosticParts(term,current.make);
   if(requestId!==catalogRequest)return false;
   if(hints?.length){renderOpenDiagnostic(hints,term);return true;}
   inlineCatalogEmpty(term);
  }catch{
   if(requestId===catalogRequest)inlineCatalogEmpty(term,true);
  }
  return false;
 }
 const engines=listedCatalogueEngines(current.make,current.model,current.series,current.year,
  await db.getEngines(current.make,current.model,current.year,current.series).catch(()=>[]));
 if(requestId!==catalogRequest)return false;
 const category=literalSearch?"":db.researchCategory(term)||"";
 const preflight=searchPlan(current,term,category,searchDetails,engines,[],{preflight:true});
 if(preflight.status==="conflict"){
  showSearchGuide(preflight,term);grid.replaceChildren();setCatalogStatus("conflict");return false;
 }
 if(preflight.status==="unsupported"){
  showSearchGuide(preflight,term);grid.replaceChildren();setCatalogStatus("research");return true;
 }
 if(preflight.requires_catalogue_match&&preflight.status==="needs_details"){
  grid.replaceChildren();showSearchGuide(preflight,term,true);setCatalogStatus("research");return true;
 }
 if(preflight.questions.some(question=>!question.optional)&&!skipPreflight){
  emptyResults(()=>ui("Ergänze bekannte Angaben für die Suche nach der richtigen Ausführung.","Add any details you know to find the right version."));
  showSearchGuide(preflight,term,true);setCatalogStatus("research");return true;
 }
 showSearchGuide(preflight.requires_catalogue_match?preflight:searchPlan(current,term,category,searchDetails,engines,[]),term);
 let unavailable=false;
 const catalogue=db.findVerifiedParts(current,term,searchDetails,literalSearch).catch(()=>{unavailable=true;return [];});
 const shared=showSharedResearch(current,term,requestId,catalogue);
 const rows=await catalogue;
 if(requestId!==catalogRequest)return false;
 const shown=rows.length>0;
 if(shown){
  renderSupabaseCards(rows,[],term);
  if(preflight.requires_catalogue_match)showSearchGuide(searchPlan(current,term,category,searchDetails,engines,rows),term);
 }
 const sources=await shared;
 if(requestId!==catalogRequest)return false;
 if(sources.blocked&&!shown){
  grid.replaceChildren();
  setCatalogStatus("research");
  return false;
 }
 if(shown&&sources.catalogueProducts?.length)renderSupabaseCards(rows,sources.catalogueProducts,term);
 if(shown&&sources.comparison){
  const evidence=document.createElement("details");evidence.className="comparison-catalogue-evidence";
  const summary=document.createElement("summary");uiText(summary,()=>ui("Herstellerdaten und Fahrzeuganwendung ansehen","View manufacturer data and vehicle application"));
  evidence.append(summary,...grid.childNodes);grid.append(evidence);
 }
 if(!shown&&(sources.hasProducts||sources.hasReferences)){
  grid.replaceChildren();
  setResultsTitle("Teile für ","Parts for ",current,true);
 }
 if(!shown&&!sources.hasProducts&&!sources.hasReferences)inlineCatalogEmpty(term,unavailable||sources.unavailable);
 else setCatalogStatus(shown?"ready":sources.hasProducts?"merchant":"research");
 if(!sources.blocked)addVinSearchNotice();
 return true;
}
function addVinSearchNotice(){
 if(vinInput().vin){
  const confirmed=vinResult.status==="matched",notice=document.createElement("div");notice.className="vin-results-disclaimer";
  uiText(notice,()=>confirmed?
   ui("VIN-Fahrzeugdaten abgeglichen. Prüfe Motorcode, Bauzeit und Ausstattung für das konkrete Teil.",
    "VIN vehicle details checked. Confirm the engine code, build date and equipment for the specific part."):
   ui("Die Suche nutzt deine Fahrzeugauswahl. Für den VIN-Abgleich klicke auf „VIN jetzt prüfen“.",
    "The search uses your vehicle selection. To cross-check the VIN, select “Check VIN”."));
  $("resultsGrid").prepend(notice);
 }
}
async function renderLiveResults(term){
 const requestId=++catalogRequest;if(!state.vehicle)return false;
 pendingSearchInput=$("partSearch").value.trim();
 const identity=JSON.stringify([state.vehicle,term.toLowerCase(),literalSearch]);
 if(guideIdentity!==identity){
  searchDetails={};skipPreflight=false;guideIdentity=identity;
  if(!literalSearch&&!window.CarPartsDB?.diagnosticCode?.(term)&&understandPartQuery(term).status==="identifier"){
   try{searchDetails=validateSearchDetails({oe_number:term});}catch{/* Keep other identifiers searchable as typed. */}
  }
  $("searchGuide").replaceChildren();$("searchGuide").hidden=true;
 }
 if(window.CarPartsDB&&(!window.CarPartsCatalog||!window.CARPARTS_CATALOG_CONFIG?.baseUrl))return renderSupabaseResults(term,requestId);
 if(!window.CarPartsCatalog||!window.CARPARTS_CATALOG_CONFIG?.baseUrl){inlineCatalogEmpty(term,true);return false;}
 clearOfferComparison();uiText($("sharedResearch"),null);
 setCatalogStatus("loading");
 emptyResults(()=>ui("Suche im Teilekatalog…","Searching the parts catalogue…"));
 const vehicle=state.vehicle;
 try{
  const rows=await window.CarPartsCatalog.search({vehicle,query:term,mode:state.mode});
  if(requestId!==catalogRequest)return false;
  if(!Array.isArray(rows))throw Error("Invalid catalogue response");
  if(!rows.length){inlineCatalogEmpty(term);return false;}
  setResultsTitle("Katalogtreffer für ","Catalogue results for ",vehicle,true);
  $("resultsGrid").replaceChildren(localizedResultsView(view=>{
   const unknown=ui("Keine Angabe","Not supplied");
   const label=(title,value)=>"<strong>"+title+"</strong> "+esc(value||unknown);
   const references=part=>(part.crossReferences||[]).join(", ");
   view.innerHTML=rows.map((part,index)=>{
    const price=Number.isFinite(part.price)?new Intl.NumberFormat(numberLocale(),{style:"currency",currency:part.currency||"EUR"}).format(part.price):
     ui("Preis nicht verfügbar","Price unavailable");
    return '<article class="part-card"><div class="part-visual">'+icon(part.type||"filter")+
     '</div><h3>'+esc(partLabel(part.name))+'</h3><div class="meta">'+esc(part.brand)+' · '+esc(part.articleNumber)+
     '</div><div class="oe-line">'+label("OE",(part.oeNumbers||[]).join(", "))+'</div><div class="oe-line">'+
     label(ui("Querverweise","Cross references"),references(part))+'</div><div class="supplier">'+
     esc(part.seller||ui("Händler unbekannt","Retailer unknown"))+'</div><div class="price-row"><div class="price">'+esc(price)+
     '</div><button class="view-btn" data-live-index="'+index+'">'+ui("Details","Details")+'</button></div></article>';
   }).join("");
   view.querySelectorAll("[data-live-index]").forEach(button=>{
    const part=rows[Number(button.dataset.liveIndex)];
    const fitment=withVehicleFitment({name:part.name,oeNumbers:part.oeNumbers},vehicle);
    button.closest(".part-card").append(createFitmentStatus(fitment),createFitmentGuide(fitment,{vehicle,term}));
    button.onclick=()=>{
     const link=typeof part.url==="string"&&/^https:\/\//i.test(part.url)?'<p><a href="'+esc(part.url)+
      '" target="_blank" rel="noopener noreferrer">'+ui("Zum Händler ↗","Open retailer ↗")+'</a></p>':"";
     openModal("<h2>"+esc(partLabel(part.name))+"</h2><p>"+esc(part.brand)+" · "+esc(part.articleNumber)+"</p><p>"+
      label(ui("OE-Nummern","OE numbers"),(part.oeNumbers||[]).join(", "))+"</p><p>"+label(ui("Querverweise","Cross references"),references(part))+
      "</p>"+originalText(ui("Originalhinweis der Quelle","Original source note"),part.fitment?.reason)+
      "<p>"+label(ui("Händler","Retailer"),part.seller)+"</p>"+originalText(ui("Verfügbarkeit laut Quelle","Availability from source"),part.availability)+link);
    };
   });
  },"results-language-view legacy-catalogue"));
  setCatalogStatus("ready");
  return true;
 }catch{
  if(requestId!==catalogRequest)return false;
  inlineCatalogEmpty(term,true);
  return false;
 }
}
function renderResults(){renderResultsInternal();}
async function browseCatalogue(){
 const vehicle=state.vehicle;
 if(!vehicle?.engine){
  show(()=>ui("Wähle dein Fahrzeug und den genauen Motor für den Herstellerkatalog.",
   "Select your vehicle and exact engine to browse the manufacturer catalogue."));
  return;
 }
 const vin=vinInput();
 if(vin.vin&&["invalid","mismatch","checking"].includes(vinResult.status)){
  show(()=>ui("Bitte korrigiere zuerst die VIN oder die Fahrzeugauswahl.","Correct the VIN or vehicle selection first."));
  $("vinStatus").closest("details").open=true;
  $("vinStatus").scrollIntoView({behavior:"smooth",block:"center"});
  return;
 }
 const request=++catalogRequest,grid=$("resultsGrid");
 clearOfferComparison();
 uiText($("sharedResearch"),null);
 for(const id of ["searchUnderstanding","searchGuide"]){$(id).replaceChildren();$(id).hidden=true;}
 setResultsTitle("Teile im PartKryx-Katalog für ","Parts in the PartKryx catalogue for ",vehicle,true);
 emptyResults(()=>ui("Lade gespeicherte Teile…","Loading catalogue parts…"));
 setCatalogStatus("loading");
 $("parts").scrollIntoView({behavior:"smooth"});
 try{
  const rows=await window.CarPartsDB.findVerifiedParts(vehicle,"");
  if(request!==catalogRequest||vehicle!==state.vehicle)return;
  if(!rows.length){
   emptyResults(()=>ui("Für diese Ausführung sind noch keine geprüften Artikel eingetragen.","No verified catalogue parts for this version yet."));
   setCatalogStatus("empty");
   return;
  }
  const filter=document.createElement("label"),label=document.createElement("span"),select=document.createElement("select");
  filter.className="catalog-browse-filter";
  uiText(label,()=>ui("Teilegruppe","Part category"));
  filter.append(label,select);
  const categories=new Map();
  for(const row of rows)categories.set(row.category,(categories.get(row.category)||0)+1);
  const all=new Option("","");
  uiText(all,()=>ui("Alle gespeicherten Teile","All catalogue parts")+" ("+rows.length+")");
  select.add(all);
  for(const [category,count] of [...categories].sort(([a],[b])=>a.localeCompare(b,"de"))){
   const option=new Option("",category);
   uiText(option,()=>partLabel(category)+" ("+count+")");
   select.add(option);
  }
  const paint=()=>{
   const view=catalogueCards(select.value?rows.filter(row=>row.category===select.value):rows);
   if(filter.isConnected)filter.nextElementSibling.replaceWith(view);
   else grid.replaceChildren(filter,view);
  };
  select.onchange=paint;
  paint();setCatalogStatus("ready");
 }catch{
  if(request!==catalogRequest||vehicle!==state.vehicle)return;
  emptyResults(()=>ui("Der Teilekatalog ist gerade nicht erreichbar. Bitte versuche es erneut.","The parts catalogue is temporarily unavailable. Try again shortly."));
  setCatalogStatus("error");
 }
}
function searchOriginalQuery(term){
 const input=$("partSearch");delete input.dataset.selectedPart;input.value=term;
 return search({literal:true});
}
async function search(options={}){
 const input=$("partSearch"),chosen=options.query??input.dataset?.selectedPart;
 const q=(chosen??input.value).normalize("NFKC").replace(/[“”„]/g,'"').replace(/\s+/g," ").trim();
 const feedback=$("searchFeedback");
 feedback.hidden=true;
 const explain=(message,field)=>{uiText(feedback,message);feedback.hidden=false;field?.focus();};
 if(q.length>80){explain(()=>ui("Bitte kürze den Suchbegriff auf höchstens 80 Zeichen.","Use up to 80 characters for your search."),$("partSearch"));return;}
 if(/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(q)){
  explain(()=>ui("Nutze das VIN-Feld für die Fahrgestellnummer. Suche hier nach einem Teil oder einer Artikelnummer.",
   "Use the VIN field for your vehicle identification number. Search here by part name or part number."),input);
  return;
 }
 if(!/^[\p{L}\p{N}\p{M} &'’".,+!?()#;:/_–—-]*$/u.test(q)){
  explain(()=>ui("Suche mit einem Teilenamen, einer Artikelnummer oder einem Fehlercode.",
   "Search using a part name, part number or fault code."),input);
  return;
 }
 if(!state.vehicle){
  const missing=["make","makeCustom","model","modelCustom","series","customSeries","year"].map($).find(field=>field&&!field.value&&!field.hidden&&!field.disabled);
  explain(()=>ui("Wähle Marke, Modell und Baujahr. Wähle die Baureihe oder „Baureihe unbekannt“.","Choose a brand, model and year. Select the generation or “Generation unknown”."),missing);
  return;
 }
 if(!q){explain(()=>ui("Gib einen Teilenamen oder eine Artikelnummer ein.","Enter a part name or part number."),$("partSearch"));return;}
 const invalidVehicleField=[["makeCustom",state.vehicle.make],["modelCustom",state.vehicle.model],["customSeries",state.vehicle.series],
  ["engineCustom",state.vehicle.engine],["variant",state.vehicle.variant]].find(([,value])=>!checkedVehicleText(value));
 if(invalidVehicleField){
  explain(()=>ui("Prüfe die Fahrzeugangaben auf Sonderzeichen. Die Fahrgestellnummer gehört ins VIN-Feld.",
   "Check your vehicle details for special characters. Enter the vehicle identification number in the VIN field."),$(invalidVehicleField[0]));
  return;
 }
 const typed=window.CarPartsVIN.check($("vin").value);
 if(typed.vin&&["invalid","mismatch","checking"].includes(vinResult.status)){
  show(()=>ui("Prüfe die VIN oder korrigiere die Fahrzeugauswahl.","Check the VIN or correct the vehicle selection."));
  $("vinStatus").closest("details").open=true;
  $("vinStatus").scrollIntoView({behavior:"smooth",block:"center"});return;
 }
 literalSearch=options.literal===true;
 const understanding=understandPartQuery(q,{literal:literalSearch});
 partSearchHints.clear();
 renderQueryUnderstanding($("searchUnderstanding"),chosen&&!options.literal?null:understanding,choosePartSuggestion,{onLiteral:literalSearch?undefined:()=>searchOriginalQuery(understanding.original)});
 if(understanding.status==="ambiguous"){
  ++catalogRequest;clearOfferComparison();uiText($("sharedResearch"),null);$("resultsGrid").replaceChildren();
  $("searchGuide").replaceChildren();$("searchGuide").hidden=true;
  setResultsTitle("Suchbegriff präzisieren · ","Clarify search term · ");
  setCatalogStatus("research");$("resultsTitle").focus?.({preventScroll:true});$("parts").scrollIntoView();return;
 }
 setResultsTitle("Suche für ","Searching for ",state.vehicle,true);
 $("resultsTitle").focus?.({preventScroll:true});
 $("parts").scrollIntoView();
 await renderLiveResults(understanding.query);
}
function clearEngine(){ $("engine").value=""; $("engineCustom").value=""; }
function modelChanged(){
 clearEngine(); $("variant").value="";
 if(hasSeries)loadSeries();
 loadEngines();vehicleChanged();
}
function makeChanged(){
 $("model").value="";$("modelCustom").value="";
 loadModels();modelChanged();
}
$("make").onchange=()=>{
 const custom=$("makeCustom");
 custom.hidden=$("make").value!==manualVehicleValue;
 custom.value="";
 makeChanged();
 if(!custom.hidden)custom.focus();
};
$("makeCustom").oninput=makeChanged;
$("model").onchange=()=>{
 const custom=$("modelCustom");
 custom.hidden=$("model").value!==manualVehicleValue;
 custom.value="";
 modelChanged();
 if(!custom.hidden)custom.focus();
};
$("modelCustom").oninput=modelChanged;
$("year").onchange=()=>{clearEngine();loadEngines();vehicleChanged();};
if(hasSeries){
 $("series").addEventListener("seriesloaded",()=>{
  loadEngines();
  vehicleChanged();
 });
 $("series").onchange=()=>{
  const year=$("year").value;
  $("customSeries").hidden=$("series").value!=="__other";$("customSeries").value="";
  updateSeriesYears(year);clearEngine();loadEngines();vehicleChanged();
 };
 $("customSeries").oninput=vehicleChanged;
 $("customSeries").onchange=()=>{loadEngines();vehicleChanged();};
}
$("engine").onchange=()=>{
 const custom=$("engineCustom");
 custom.value="";
 custom.hidden=$("engine").value!==MANUAL_ENGINE;
 if(!custom.hidden)custom.focus();
 vehicleChanged();
};$("engineCustom").oninput=vehicleChanged;$("variant").oninput=vehicleChanged;
function markVinUnchecked(){
 vinCheckSequence++;vinResult={status:"unchecked",vin:window.CarPartsVIN.check($("vin").value).vin,decoded:null,local:null,reason:""};
 vehicleChanged();
}
$("vin").addEventListener("input",markVinUnchecked);
function choosePartSuggestion(suggestion,requireVehicle=false){
 const input=$("partSearch");input.dataset.selectedPart=suggestion.query;input.value=partLabel(suggestion.query);partSearchHints.clear();
 if(state.vehicle||requireVehicle)search({query:suggestion.query});else $("partSearch").focus();
}
const partSearchHints=bindPartSearchHints($("partSearch"),$("partSearchHints"),choosePartSuggestion);
$("partSearchForm").onsubmit=event=>{event.preventDefault();search();};
$("partSearch").addEventListener("input",event=>{
 delete event.target.dataset.selectedPart;
 $("searchFeedback").hidden=true;
 paintSearchControl($("catalogStatus").dataset.state);
});
$("finder").addEventListener("change",()=>{$("searchFeedback").hidden=true;});
document.querySelectorAll(".quick-tags button").forEach(button=>button.onclick=()=>choosePartSuggestion({query:button.dataset.part},true));
$("browseCatalogueBtn").onclick=browseCatalogue;
document.querySelectorAll(".quality-toggle button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".quality-toggle button").forEach(x=>x.classList.remove("active"));b.classList.add("active");state.mode=b.dataset.mode;const q=$("partSearch").value.trim();if(q&&state.vehicle)renderLiveResults(q);else renderResults()});
const T={
 en:{
  pageTitle:"PartKryx · Find car parts and compare prices",
  pageDescription:"Find parts for your car, compare retailer prices and save your selection in the PartKryx garage.",
  skip:"Skip to parts search",
  mainNav:"Main navigation",
  footerNav:"About PartKryx",
  showroomGroup:"Select a car",
  myGarage:"My garage",
  makeCustom:"Enter brand",
  modelCustom:"Enter model name",
  generationExample:"e.g. W140",
  engineCustomLabel:"Engine designation or code",
  engineExample:"e.g. 2.0 TDI or engine code",
  variantExample:"e.g. saloon, estate, all-wheel drive",
  vinLabel:"Vehicle identification number (VIN)",
  vinExample:"17 characters, e.g. from the registration document",
  vinPrivacy:"For the cross-check, PartKryx sends your VIN to the public NHTSA vehicle database (USA). Your VIN is stored in neither the garage nor Supabase. Use the engine code, equipment code and manufacturer information to check parts fitment.",
  partsSearchAria:"Search for parts",
  comparison:"Offer comparison",
  close:"Close",
  version:"Website version",
  versionLabel:"PartKryx Build 73 · 10 December 2026",
  vehicleCredit:"Vehicle data by",
  sourceCredit:"Source credits",
  diagnosticCredit:"Diagnostic hints",
  modelCredit:"Models and generations",
  modIndex:"adapted model index",
  accountLength:"At least twelve characters.",
  accountResend:"Request a new email",
  selectModelFirst:"Select model first",
  selectBrandFirst:"Select brand first",
  accountEmail:"Email address",accountPassword:"Password",accountCode:"Verification code",accountCreate:"Create account",accountRecover:"Forgot password?",accountVerify:"I have a one-time code",accountBack:"Back to sign-in",
  vehicleExtras:"VIN, photo and extra details",vinCheck:"Check VIN",vinApply:"Use VIN vehicle details",partner:"Retailers & affiliates",
  browse:"Find parts",how:"How it works",garage:"Garage",saveGarage:"Save vehicle",
  heroTitle:"Find car parts.<br><em>Compare prices.</em>",
  heroText:"Choose your car, compare retailer offers and save your selection in the garage.",
  findPart:'Find a part <span aria-hidden="true">→</span>',seeHow:"How it works",
  startKnow:"Parts search",finderText:"Select your vehicle and enter the part you need.",
  vehicleHeading:"Select your vehicle",partHeading:"Search for a part",
  make:"Brand",model:"Model",series:"Generation / chassis code",year:"Year",engine:"Engine / powertrain",body:"Body / variant",
  uploadTitle:"Upload a vehicle photo",uploadText:"Choose a photo with a readable VIN, such as a vehicle registration document.",
  choose:"Choose file",need:"What do you need?",search:"Search",partPlaceholder:"e.g. front brake pads, oil filter …",
  quickParts:"Popular searches",moreParts:"More part categories",catalogueParts:"Browse manufacturer catalogue",
  step1:"Select your vehicle",step1p:"The brand, generation and year identify your vehicle. The engine helps narrow down parts that vary by model.",
  step2:"Compare offers",step2p:"Compare retailers and check whether the manufacturer lists your vehicle for the part.",
  step3:"Save for later",step3p:"Save offers to your garage and open the retailer’s site to order.",
  fitmentQuestion:"What details help check fitment?",
  fitmentAnswer:"Open Check fitment on a result. Compare your vehicle with the retailer’s vehicle list and match the original part number and installation position. If the pairing is unclear, ask the retailer to check it using the VIN."
 },
 de:{
  pageTitle:"PartKryx · Ersatzteile finden und Preise vergleichen",
  pageDescription:"Finde Ersatzteile für dein Auto, vergleiche Händlerpreise und speichere deine Auswahl in der PartKryx Garage.",
  skip:"Zur Teilesuche springen",
  mainNav:"Hauptnavigation",
  footerNav:"Informationen zu PartKryx",
  showroomGroup:"Fahrzeug auswählen",
  myGarage:"Meine Garage",
  makeCustom:"Marke eingeben",
  modelCustom:"Modellbezeichnung eingeben",
  generationExample:"z. B. W140",
  engineCustomLabel:"Motorbezeichnung oder Motorcode",
  engineExample:"z. B. 2.0 TDI oder Motorkennbuchstabe",
  variantExample:"z. B. Limousine, Kombi, Allrad",
  vinLabel:"Fahrgestellnummer (VIN)",
  vinExample:"17 Zeichen, z. B. aus dem Fahrzeugschein",
  vinPrivacy:"Für den Abgleich übermittelt PartKryx deine VIN an die öffentliche Fahrzeugdatenbank der NHTSA (USA). Deine VIN wird weder in der Garage noch in Supabase gespeichert. Für den Teileabgleich bleiben Motorcode, Ausstattungscode und Herstellerangaben wichtig.",
  partsSearchAria:"Ersatzteile suchen",
  comparison:"Angebotsvergleich",
  close:"Schließen",
  version:"Website-Version",
  versionLabel:"PartKryx Version 73 · 10.12.2026",
  vehicleCredit:"Fahrzeugdaten von",
  sourceCredit:"Quellnachweise",
  diagnosticCredit:"Diagnosehinweise",
  modelCredit:"Modelle und Baureihen",
  modIndex:"bearbeiteter Modellindex",
  accountLength:"Mindestens zwölf Zeichen.",
  accountResend:"Neue E-Mail anfordern",
  selectModelFirst:"Zuerst Modell wählen",
  selectBrandFirst:"Zuerst Marke wählen",
  accountEmail:"E-Mail-Adresse",accountPassword:"Passwort",accountCode:"Verifizierungscode",accountCreate:"Konto erstellen",accountRecover:"Passwort vergessen?",accountVerify:"Ich habe einen Einmalcode",accountBack:"Zur Anmeldung",
  vehicleExtras:"Fahrgestellnummer, Foto und weitere Daten",vinCheck:"VIN jetzt prüfen",vinApply:"VIN-Fahrzeugdaten übernehmen",partner:"Händler & Affiliate",
  browse:"Teile finden",how:"So funktioniert’s",garage:"Garage",saveGarage:"Fahrzeug speichern",
  heroTitle:"Ersatzteile finden.<br><em>Preise vergleichen.</em>",
  heroText:"Wähle dein Auto, vergleiche Händlerangebote und speichere deine Auswahl in der Garage.",
  findPart:'Teil finden <span aria-hidden="true">→</span>',seeHow:"So funktioniert’s",
  startKnow:"Teilesuche",finderText:"Wähle dein Fahrzeug und gib ein, welches Teil du suchst.",
  vehicleHeading:"Fahrzeug auswählen",partHeading:"Ersatzteil suchen",
  make:"Marke",model:"Modell",series:"Baureihe / Typcode",year:"Baujahr",engine:"Motor / Antrieb",body:"Karosserie / Variante",
  uploadTitle:"Fahrzeugfoto hochladen",uploadText:"Wähle ein Foto mit lesbarer VIN, etwa ein Bild vom Fahrzeugschein.",
  choose:"Datei wählen",need:"Was brauchst du?",search:"Suchen",partPlaceholder:"z. B. Bremsbeläge vorne, Ölfilter …",
  quickParts:"Häufig gesucht",moreParts:"Weitere Teilekategorien",catalogueParts:"Herstellerkatalog ansehen",
  step1:"Fahrzeug auswählen",step1p:"Marke, Baureihe und Baujahr führen zur passenden Fahrzeugauswahl. Der genaue Motor hilft bei Teilen, die sich je nach Ausführung unterscheiden.",
  step2:"Angebote vergleichen",step2p:"Vergleiche Preise mehrerer Händler und prüfe, ob die Herstelleranwendung für dein Fahrzeug belegt ist.",
  step3:"Für später speichern",step3p:"Sammle Angebote in deiner Garage. Von dort gelangst du zum Händler, bei dem du bestellen kannst.",
  fitmentQuestion:"Welche Daten helfen beim Abgleich?",
  fitmentAnswer:"Öffne „Passform prüfen“ bei einem Treffer. Vergleiche dein Fahrzeug mit der Fahrzeugliste des Händlers und gleiche Originalteilenummer und Einbauposition ab. Ist die Zuordnung unklar, lass sie beim Händler anhand der FIN prüfen."
 }
};
function updateThemeControl(){
 const button=$("themeBtn"),dark=document.body.classList.contains("dark"),de=state.lang==="de";
 button.firstElementChild.textContent=dark?"☀":"☾";
 button.querySelector("[data-theme-label]").textContent=dark?(de?"Hell":"Light"):(de?"Dunkel":"Dark");
 button.setAttribute("aria-label",dark?ui("Zum hellen Design wechseln","Switch to light theme"):ui("Zum dunklen Design wechseln","Switch to dark theme"));
 button.setAttribute("aria-pressed",String(dark));
}
$("themeBtn").onclick=()=>{
 const dark=document.body.classList.toggle("dark");
 storePreference("cp-dark",String(dark));updateThemeControl();
};
document.body.classList.toggle("dark",preference("cp-dark")==="true");
function applyLang(){
 const dictionary=T[state.lang],de=state.lang==="de";
 document.documentElement.lang=state.lang;
 localizeStatic(dictionary);
 refreshUiText();
 refreshEngineGroupLabels();
 updateVinUI();
 for(const view of document.querySelectorAll("[data-language-view]"))view.refreshLanguage?.();
 const button=$("langBtn");
 button.textContent=de?"EN":"DE";
 button.setAttribute("aria-label",de?"Switch to English":"Auf Deutsch wechseln");
 document.querySelectorAll("[data-part]").forEach(el=>{el.textContent=partLabel(el.dataset.part);});
 const query=$("partSearch");
 if(query.dataset.selectedPart)query.value=partLabel(query.dataset.selectedPart);
 for(const id of ["offerComparison","searchGuide","searchUnderstanding","partSearchHints"]){
  const panel=$(id);if(!panel?.hidden&&panel?.childElementCount)panel.refreshLanguage?.();
 }
 const status=$("catalogStatus").dataset.state;
 if(status)setCatalogStatus(status);
 document.dispatchEvent(new Event("partkryx:language"));
 updateThemeControl();
 storePreference("cp-lang",state.lang);
}
$("langBtn").onclick=()=>{state.lang=state.lang==="en"?"de":"en";applyLang();};
applyLang();
window.addEventListener("pageshow",event=>{
 if(!event.persisted)return;
 state.lang=preference("cp-lang")==="en"?"en":"de";
 document.body.classList.toggle("dark",preference("cp-dark")==="true");
 applyLang();
});

$("uploadBtn").onclick=()=>$("photoInput").click();document.querySelector(".upload-card").onclick=e=>{if(e.target.closest("button"))return;$("photoInput").click()};
let scanSequence=0;
let photoUrl="";
$("photoInput").onchange=async()=>{
 const file=$("photoInput").files[0];
 if(!file)return;
 const scan=++scanSequence,vinSequence=vinCheckSequence;
 if(!file.type.startsWith("image/")||file.type==="image/svg+xml"){
  uiText($("scanProgress"),()=>ui("Wähle ein Bild mit lesbarer VIN.","Choose an image with a readable VIN."));
  return;
 }
 if(file.size>12*1024*1024){
  uiText($("scanProgress"),()=>ui("Wähle ein Foto mit höchstens 12 MB.","Choose a photo up to 12 MB."));
  return;
 }
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoUrl=URL.createObjectURL(file);
 const photo=document.createElement("img");
 photo.src=photoUrl;photo.alt="";
 $("preview").replaceChildren(photo);
 $("preview").style.display="block";
 uiText($("scanProgress"),()=>ui("Suche nach einer lesbaren VIN…","Looking for a readable VIN…"));
 try{
  if(!window.Tesseract)throw Error("OCR unavailable");
  const result=await window.Tesseract.recognize(file,"eng",{
   workerPath:"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
   corePath:"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/",
   langPath:"https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int"
  });
  if(scan!==scanSequence)return;
  const vin=(result.data.text.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/)||[])[0];
  if(!vin){
   uiText($("scanProgress"),()=>ui("Keine lesbare VIN gefunden. Gib sie ein oder wähle das Fahrzeug manuell.","No readable VIN found. Enter it or choose the vehicle manually."));
   return;
  }
  if(vinSequence!==vinCheckSequence){
   uiText($("scanProgress"),()=>ui("Die manuelle VIN-Eingabe wurde beibehalten.","Your manually entered VIN was kept."));
   return;
  }
  $("vin").value=vin;
  markVinUnchecked();
  uiText($("scanProgress"),()=>ui("VIN aus dem Foto übernommen. Klicke auf „VIN jetzt prüfen“, wenn du die Fahrzeugdaten abgleichen möchtest.","VIN copied from the photo. Select “Check VIN” to cross-check the vehicle details."));
 }catch{
  if(scan===scanSequence)uiText($("scanProgress"),()=>ui("Das Bild konnte nicht gelesen werden. Wähle das Fahrzeug manuell.","Could not read the image. Select the vehicle manually."));
 }
};
async function decodeVin(input){
 const local=window.CarPartsVIN.check(input);
 const token=++vinCheckSequence;
 $("vin").value=local.vin;
 if(!local.valid){
  vinResult={status:local.vin?"invalid":"idle",vin:local.vin,decoded:null,local,reason:local.reason};
  updateVinUI();vehicleChanged();return false;
 }
 vinResult={status:"checking",vin:local.vin,decoded:null,local,reason:""};
 updateVinUI();
 try{
  // This call sends the VIN ONLY to NHTSA's public API; it is never saved in Supabase or the garage.
  const d=await api("/DecodeVinValuesExtended/"+encodeURIComponent(local.vin)+"?format=json");
  if(token!==vinCheckSequence||window.CarPartsVIN.check($("vin").value).vin!==local.vin)return false;
  const row=Array.isArray(d.Results)?d.Results[0]:null;
  if(!row||typeof row!=="object")throw Error("No VIN decoder results");
  const p=window.CarPartsVIN.profile(row);
  vinResult={status:"partial",vin:local.vin,decoded:p,local,reason:""};
  // Never overwrite a manually selected car without explicit permission.
  if(p.make&&p.model&&p.year&&(!selectedVehicleField("make")||!selectedVehicleField("model")||!$("year").value)){
   await applyVinVehicleProfile(p,false);
  }
  if(token!==vinCheckSequence)return false;
  vehicleChanged();
  uiText($("scanProgress"),()=>vinResult.status==="matched"?
   ui("VIN-Fahrzeugdaten abgeglichen. Prüfe für das Teil auch den Motor- oder Ausstattungscode.",
    "VIN vehicle details checked. Check the engine or equipment code for the part as well."):
   ui("Vergleiche Marke, Modell, Baureihe und Baujahr mit deinen Fahrzeugunterlagen.",
    "Compare the brand, model, generation and year with your vehicle documents."));
  return vinResult.status==="matched";
 }catch(e){
  if(token!==vinCheckSequence)return false;
  vinResult={status:"unavailable",vin:local.vin,decoded:null,local,reason:""};
  uiText($("scanProgress"),()=>ui("VIN-Abfrage nicht möglich. Die Fahrzeugauswahl bleibt manuell nutzbar.","Could not check the VIN. You can still select the vehicle manually."));
  vehicleChanged();
  return false;
 }
}
$("vinCheckBtn").onclick=()=>decodeVin($("vin").value);
$("vinApplyBtn").onclick=async()=>{
 if(!vinResult.decoded)return;
 await applyVinVehicleProfile(vinResult.decoded,true);
 refreshVinComparison();
 if(vinResult.status==="mismatch")show(()=>ui("Einige VIN-Fahrzeugdaten sind in der Modellauswahl nicht verfügbar.",
  "Some VIN vehicle details are unavailable in the model selector."));
};


const partStorageKey="pk-garage-parts";
let savedParts=readGarageParts(preference(partStorageKey,"[]"));
const partsDialog=$("modalBackdrop");
function openModal(content,garage=false){
 partsDialog.classList.toggle("garage-dialog",garage);
 if(typeof content==="string")$("modalContent").innerHTML=content;
 else $("modalContent").replaceChildren(content);
 partsDialog.setAttribute("aria-label",$("modalContent").querySelector("h2")?.textContent||"PartKryx");
 if(!partsDialog.open)partsDialog.showModal();
}
function closeModal(){partsDialog.close();}
$("modalClose").onclick=closeModal;
partsDialog.onclick=event=>{
 if(event.target!==partsDialog)return;
 const rect=partsDialog.getBoundingClientRect();
 if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeModal();
};

function saveGarageParts(next){
 if(!storePreference(partStorageKey,JSON.stringify(next))){
  garageMessage(()=>ui("Die Teileliste konnte im Browser nicht gespeichert werden.","Could not save your parts list in this browser."));
  return false;
 }
 savedParts=next;
 updateGarageCount();
 refreshSaveButtons();
 return true;
}
function garageMessage(message){
 const status=partsDialog.open&&$("modalContent").querySelector(".garage-status");
 if(status)uiText(status,message);
 else show(message);
}
function paintSaveButton(button,active){
 button.textContent=active?ui("✓ In der Garage","✓ In garage"):ui("+ In die Garage","+ Save to garage");
 button.classList.toggle("is-saved",active);
 button.setAttribute("aria-label",(active?ui("Garage öffnen · ","Open garage · "):ui("In die Garage legen · ","Save to garage · "))+partLabel(button.dataset.partName));
 if(active)button.setAttribute("aria-haspopup","dialog");
 else button.removeAttribute("aria-haspopup");
}
function refreshSaveButtons(){
 const ids=new Set(savedParts.map(item=>item.id));
 document.querySelectorAll("button[data-saved-part]").forEach(button=>paintSaveButton(button,ids.has(button.dataset.savedPart)));
}
function garageSaveButton(item){
 const button=document.createElement("button");
 button.type="button";button.className="garage-save";button.dataset.savedPart=item.id;
 button.dataset.partName=item.name;
 paintSaveButton(button,savedParts.some(saved=>saved.id===item.id));
 button.onclick=()=>{
  savedParts=readGarageParts(preference(partStorageKey,"[]"));
  if(savedParts.some(saved=>saved.id===item.id)){openGarage();return;}
  if(savedParts.length>=200){show(()=>ui("Deine Garage ist voll. Entferne ein Teil, um ein neues zu speichern.","Your garage is full. Remove a part to save a new one."));return;}
  if(saveGarageParts([...savedParts,item]))show(()=>ui("Teil in deiner Garage gespeichert.","Part saved to your garage."));
 };
 return button;
}
function garageOfferActions(vehicle){
 return {saveControl:(row,url)=>{
  const status=fitmentState(row);
  const item=garageItem({...row,url,quantity:1,
   fitment:status==="confirmed"?row.fitment:status==="conflict"?"conflict":"unconfirmed"},vehicle);
  return item?garageSaveButton(item):null;
 }};
}
function saveGarageVehicles(next){
 if(!storePreference(vehicleStorageKey,JSON.stringify(next))){
  garageMessage(()=>ui("Die Fahrzeuge konnten im Browser nicht gespeichert werden.","Could not save your vehicles in this browser."));
  return false;
 }
 state.garage=next;
 return true;
}
function saveGarage(){
 const vehicle=garageVehicle(state.vehicle);
 if(!vehicle)return;
 // Only vehicle selections are stored locally. A VIN never belongs in the garage.
 state.garage=readGarageVehicles(preference(vehicleStorageKey,"[]"));
 const alreadySaved=state.garage.some(saved=>garageVehicleKey(saved)===garageVehicleKey(vehicle));
 if(alreadySaved){
  show(()=>ui("Fahrzeug bereits gespeichert.","Vehicle already saved."));
  return;
 }
 if(saveGarageVehicles([...state.garage,vehicle]))show(()=>ui("Fahrzeug zur Garage hinzugefügt.","Vehicle added to your garage."));
}

const unitCount=quantity=>quantity+(quantity===1?ui(" Einheit"," unit"):ui(" Einheiten"," units"));
function updateGarageCount(){
 const count=$("garageCount");
 const total=garageTotals(savedParts).quantity;
 count.textContent=total;
 count.hidden=!total;
 $("garageBtn").setAttribute("aria-label",total?"Garage · "+unitCount(total):"Garage");
}

async function restoreGarage(vehicle){
 $("vin").value="";
 vinCheckSequence++;
 vinResult={status:"idle",vin:"",decoded:null,local:null,reason:""};
 setNamedVehicleField("make",vehicle.make);
 await loadModels();
 if(selectedVehicleField("make")!==vehicle.make)return;
 const model=displayModel(vehicle.make,vehicle.model);
 setNamedVehicleField("model",model);
 await loadSeries(vehicle.series||"__unknown",String(vehicle.year));
 if(selectedVehicleField("make")!==vehicle.make||selectedVehicleField("model")!==model)return;
 $("variant").value=vehicle.variant||"";
 clearEngine();
 loadEngines(vehicle.engine||"");
 vehicleChanged();
 closeModal();
 $("finder").scrollIntoView();
 $("partSearch").focus({preventScroll:true});
}

function openGarage(restoreFocus){
 const node=(tag,className,text)=>{
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(text!==undefined)el.textContent=text;
  return el;
 };
 const panel=node("section","garage-panel");
 panel.append(node("h2","",ui("Meine Garage","My garage")),node("p","garage-muted",ui("In diesem Browser gespeichert. Bestellt wird beim jeweiligen Händler.","Saved in this browser. Place orders on the retailer’s site.")));
 const status=node("p","garage-status");status.setAttribute("role","status");panel.append(status);
 const totals=garageTotals(savedParts);
 const groups=new Map();
 const vehicleKeys=new Set(state.garage.map(garageVehicleKey));
 for(const vehicle of [...state.garage,...savedParts.map(item=>item.vehicle)]){
  groups.set(garageVehicleKey(vehicle),{vehicle,items:[]});
 }
 for(const item of savedParts)groups.get(garageVehicleKey(item.vehicle)).items.push(item);
 if(totals.quantity){
  const summary=node("div","garage-summary"),readout=node("div");
  readout.append(node("span","",ui("Artikel-Zwischensumme","Item subtotal")),node("strong","",totals.subtotal===null?ui("Preis offen","Price unknown"):garagePrice(totals.subtotal)));
  const note=totals.pricedQuantity?ui("Gespeicherte Preise ohne Versand","Saved prices excluding shipping"):ui("Preise beim Händler prüfen","Check prices with the retailer");
  summary.append(readout,node("span","garage-quantity-total",unitCount(totals.quantity)),
   node("small","garage-muted",note+(totals.pricedQuantity>0&&totals.pricedQuantity<totals.quantity?ui(" · Summe ohne Einheiten mit offenem Preis"," · Total excludes units with unknown prices"):"")));
  panel.append(summary);
 }
 if(!groups.size){
  const empty=node("div","garage-empty"),start=node("button","primary-btn",ui("Zur Teilesuche","Back to parts search"));
  start.type="button";
  start.onclick=()=>{closeModal();$("finder").scrollIntoView();$(state.vehicle?"partSearch":"make").focus({preventScroll:true});};
  empty.append(node("h3","",ui("Deine Garage ist leer","Your garage is empty")),node("p","garage-muted",ui("Speichere ein Fahrzeug oder füge ein Angebot aus der Teilesuche hinzu.","Save a vehicle or add an offer from your search.")),start);
  panel.append(empty);
 }
 for(const [key,{vehicle,items}] of groups){
  const group=node("section","garage-group"),heading=node("header","garage-group-head"),identity=node("div");
  const vehicleActions=node("div","garage-vehicle-actions");
  const use=node("button","outline-btn",ui("Für Suche wählen","Use for search"));
  use.type="button";use.onclick=async()=>{
   use.disabled=true;
   try{await restoreGarage(vehicle);}
   catch{garageMessage(()=>ui("Die Fahrzeugauswahl konnte gerade nicht geladen werden.","Could not load the vehicle selection."));}
   finally{use.disabled=false;}
  };
  vehicleActions.append(use);
  if(!items.length&&vehicleKeys.has(key)){
   const remove=node("button","garage-remove",ui("Fahrzeug entfernen","Remove vehicle"));
   remove.type="button";
   remove.onclick=()=>{
    const vehicles=readGarageVehicles(preference(vehicleStorageKey,"[]"));
    if(saveGarageVehicles(vehicles.filter(row=>garageVehicleKey(row)!==key)))openGarage({});
   };
   vehicleActions.append(remove);
  }
  identity.append(node("h3","",vehicleLabel(vehicle)+" · "+vehicle.year),node("p","garage-muted",vehicleOptionLabel(vehicle.engine)||ui("Motor offen","Engine unspecified")));
  heading.append(identity,vehicleActions);group.append(heading);
  if(!items.length)group.append(node("p","garage-muted",ui("Noch keine Teile gespeichert.","No saved parts yet.")));
  for(const item of items){
   const line=node("article","garage-part"),info=node("div","garage-part-info");
   const pic=node("div","garage-part-photo");
   if(item.image){
    const photo=node("img");photo.src=item.image;photo.alt="";photo.loading="lazy";photo.referrerPolicy="no-referrer";
    photo.addEventListener("error",()=>photo.remove(),{once:true});pic.append(photo);
   }
   const seen=item.observedAt?ui(" · Stand "," · Checked ")+new Date(item.observedAt).toLocaleDateString(numberLocale()):"";
   const price=item.price===null?ui("Preis beim Händler","Check retailer price"):garagePrice(item.price)+ui(" je Angebot"," per offer")+seen;
   const fitment=item.fitment==="conflict"?ui("Passt nicht zur gespeicherten Fahrzeugauswahl","Does not fit the saved vehicle"):
    ["catalogue_match","manufacturer_match","reference_match","application_found","cross_reference_found"].includes(item.fitment)
    ?ui("Herstelleranwendung dokumentiert","Manufacturer application documented"):ui("Passform prüfen","Check fitment");
   info.append(node("strong","",partLabel(item.name)),node("p","garage-muted",[item.sku,item.merchant].filter(Boolean).join(" · ")),
    node("p","garage-item-price",item.kind==="reference"?ui("Herstellerreferenz","Manufacturer reference"):
     item.lookup?ui("Händlerlink fehlt","Retailer link missing"):price),node("small","garage-muted",fitment));
   if(item.lookup){
    const retry=node("button","garage-product-link",ui("Produktseite suchen","Find product page"));
    retry.type="button";
    retry.onclick=async()=>{
     retry.disabled=true;
     uiText(retry,()=>ui("Produktseite wird gesucht …","Looking for the product page …"));
     const url=await lookupMerchantOffer(item,window.CARPARTS_SUPABASE_CONFIG);
     const current=readGarageParts(preference(partStorageKey,"[]"));
     const existing=current.find(row=>row.id===item.id);
     if(!existing)return;
     const updated=garageItem({...existing,url,lookup:false,price:null,observedAt:""},existing.vehicle,existing.savedAt);
     if(updated&&saveGarageParts([...current.filter(row=>row.id!==existing.id&&row.id!==updated.id),updated])){
      if(partsDialog.open&&partsDialog.classList.contains("garage-dialog"))openGarage();
      return;
     }
     uiText(retry,()=>ui("Keine Produktseite gefunden · erneut suchen","No product page found · try again"));
     retry.disabled=false;
    };
    info.append(retry);
   }else{
    const link=node("a","garage-product-link",item.kind==="reference"?ui("Herstellerbeleg ↗","Manufacturer source ↗"):ui("Zum Händler ↗","Open retailer ↗"));
    link.href=item.url;link.target="_blank";link.rel="noopener noreferrer";
    info.append(link);
   }
   if(!item.lookup&&item.price!==null&&item.quantity>1)info.append(node("small","garage-line-total",garagePrice(garageTotals([item]).subtotal)+ui(" für "," for ")+unitCount(item.quantity)));
   const actions=node("div","garage-part-controls");
   if(item.kind==="product"){
    const quantity=node("select");quantity.setAttribute("aria-label",ui("Menge für ","Quantity for ")+partLabel(item.name)+(item.merchant?ui(" bei "," at ")+item.merchant:""));
    for(let i=1;i<=99;i++){const option=node("option","",String(i));option.value=String(i);option.selected=i===item.quantity;quantity.append(option);}
    quantity.onchange=()=>{
     const current=readGarageParts(preference(partStorageKey,"[]"));
     if(!saveGarageParts(current.map(row=>row.id===item.id?{...row,quantity:Number(quantity.value)}:row))){
      quantity.value=String(item.quantity);return;
     }
     openGarage({id:item.id,action:"quantity"});
    };
    quantity.dataset.garageAction="quantity";quantity.dataset.itemId=item.id;actions.append(quantity);
   }
   const remove=node("button","garage-remove",ui("Entfernen","Remove"));
   remove.type="button";remove.setAttribute("aria-label",ui(partLabel(item.name)+" entfernen","Remove "+partLabel(item.name)));
   remove.onclick=()=>{
    const current=readGarageParts(preference(partStorageKey,"[]"));
    if(saveGarageParts(current.filter(row=>row.id!==item.id)))openGarage({action:"remove"});
   };
   remove.dataset.garageAction="remove";remove.dataset.itemId=item.id;
   actions.append(remove);line.append(pic,info,actions);group.append(line);
  }
  const vehicleTotal=garageTotals(items).subtotal;
  if(groups.size>1&&vehicleTotal!==null){
   group.append(node("p","garage-subtotal",ui("Zwischensumme für dieses Fahrzeug · ","Vehicle subtotal · ")+garagePrice(vehicleTotal)));
  }
  panel.append(group);
 }
 openModal(panel,true);
 if(restoreFocus){
  const control=[...panel.querySelectorAll("[data-garage-action]")].find(control=>
   (!restoreFocus.id||control.dataset.itemId===restoreFocus.id)&&control.dataset.garageAction===restoreFocus.action);
  (control||$("modalClose")).focus({preventScroll:true});
 }
}
$("garageBtn").onclick=()=>openGarage();
$("garageShortcut").onclick=()=>openGarage();
window.addEventListener("storage",event=>{
 if(event.key==="cp-lang"){
  state.lang=preference("cp-lang")==="en"?"en":"de";applyLang();return;
 }
 if(event.key==="cp-dark"){
  document.body.classList.toggle("dark",preference("cp-dark")==="true");updateThemeControl();return;
 }
 if(event.key!==partStorageKey&&event.key!==vehicleStorageKey&&event.key!==null)return;
 state.garage=readGarageVehicles(preference(vehicleStorageKey,"[]"));
 savedParts=readGarageParts(preference(partStorageKey,"[]"));
 updateGarageCount();refreshSaveButtons();
 if(partsDialog.open&&partsDialog.classList.contains("garage-dialog")){
  const {itemId:id,garageAction:action}=document.activeElement?.dataset||{};
  openGarage({id,action});
 }
});
$("saveGarageBtn").onclick=saveGarage;
document.addEventListener("partkryx:language",()=>{
 updateGarageCount();refreshSaveButtons();
 if(partsDialog.open&&partsDialog.classList.contains("garage-dialog")){
  const {itemId:id,garageAction:action}=document.activeElement?.dataset||{};
  openGarage({id,action});
 }
});
updateGarageCount();
years();loadMakes();loadEngines();updateVinUI();vehicleChanged();
