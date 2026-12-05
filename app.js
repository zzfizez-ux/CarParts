import {ui,partLabel} from "./ui-language.js";
import {offerOpeningLink} from "./supabase/functions/live-web-search/product-link.mjs?v=51";
import {garageItem,garagePrice,garageTotals,garageVehicle,garageVehicleKey,readGarageParts} from "./garage-parts.js?v=66";
import {understandPartQuery} from "./supabase/functions/live-web-search/part-search.mjs?v=66";
import {bindPartSearchHints,renderQueryUnderstanding} from "./smart-search-ui.js?v=66";
import {effectiveVehicle, searchPlan, validateSearchDetails} from "./supabase/functions/live-web-search/search-guide.mjs?v=66";
import {renderOfferComparison} from "./offer-comparison-ui.js?v=66";
import {renderSearchGuide} from "./search-guide-ui.js?v=66";
import "./supabase-catalog.js?v=66";
import {availableSeries, displayModel, listedCatalogueEngines, loadSeries, selectedSeries, hasSeriesSelection, seriesEngines, updateSeriesYears, years} from "./vehicle-series.js?v=66";
import {electricDrive,marketVehicleTerms,seriesEvidence} from "./supabase/functions/live-web-search/vehicle-fitment.mjs?v=66";

const API="https://vpic.nhtsa.dot.gov/api/vehicles";
const CATALOG_DEMO=false;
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
function show(m){toastEl.textContent=m;toastEl.classList.add("show");clearTimeout(window.__t);window.__t=setTimeout(()=>toastEl.classList.remove("show"),3000)}
function api(path){return fetch(API+path,{signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error("API");return r.json()})}
function makeOptions(names=POPULAR_MAKES){
 return '<option value="">'+ui("Marke auswählen","Select brand")+'</option>'+names.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join("");
}
function sourceStatus(message){
 const el=$("catalogSourceStatus");
 if(el)el.textContent=message;
}
// The curated browser list appears immediately even without network access.
function loadMakes(){
 const el=$("make");
 if(!el)return;
 const previous=el.value;
 el.innerHTML=makeOptions();
 if(POPULAR_MAKES.includes(previous))el.value=previous;
 sourceStatus("Fahrzeugkatalog · "+POPULAR_MAKES.length+" Marken");
}
let modelRequest=0;
async function loadModels(){
 const make=$("make").value,modelSelect=$("model");
 const request=++modelRequest;
 if(!make){
  modelSelect.disabled=true;
  modelSelect.replaceChildren(new Option(ui("Zuerst Marke wählen","Select brand first"),""));
  return [];
 }
 const catalog=window.CARPARTS_POPULAR_MODELS||{};
 const key=Object.keys(catalog).find(k=>k.toLocaleLowerCase()===make.toLocaleLowerCase());
 const names=[...(modelIndex[make]?.models||[]).map(name=>displayModel(make,name)),...(key?catalog[key].split(","):[])];
 const fallback=[...new Map(names.map(name=>[name.toLowerCase(),name])).values()].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
 function renderOptions(options){
  const selected=modelSelect.value;
  modelSelect.replaceChildren(new Option(ui("Modell auswählen","Select model"),""),...options.map(name=>new Option(name,name)));
  if(selected)modelSelect.value=options.find(name=>name.toLowerCase()===selected.toLowerCase())||"";
  modelSelect.disabled=false;
 }
 renderOptions(fallback);
 if(!window.CarPartsDB)return fallback;
 try{
  const names=await window.CarPartsDB.getModels(make);
  if(request!==modelRequest||$("make").value!==make)return fallback;
  const combined=[...new Map([...fallback,...names].map(name=>[name.toLowerCase(),name])).values()];
  renderOptions(combined);
  sourceStatus(combined.length+" Modelle · "+make);
 }catch(e){
  if(request===modelRequest)sourceStatus("Fahrzeugkatalog: lokale Modelle (offline)");
 }
 return fallback;
}
const MANUAL_ENGINE="Andere Motorisierung (selbst eingeben)";
let engineRequest=0;
function loadEngines(preferred){
 const el=$("engine"),custom=$("engineCustom"),hint=$("engineHint");
 const make=$("make").value,model=$("model").value,year=$("year").value;
 const series=hasSeries?selectedSeries():"";
 const ready=Boolean(make&&model&&year&&series);
 const request=++engineRequest;
 const desired=typeof preferred==="string"?preferred:chosenEngine();
 const manual=el.value===MANUAL_ENGINE;
 function paint(catalogue,listed,wanted,manualChoice,pending){
  const placeholder=!ready?ui("Zuerst Baureihe und Baujahr wählen / Select series and year first","Select generation and year first"):
   pending?ui("Motorisierungen werden geladen / Loading engines…","Loading engines…"):ui("Motor auswählen / Select engine","Select engine");
  const groups=[new Option(placeholder,"")];
  for(const [label,entries] of [[ui("Fahrzeugkatalog · Baureihe und Baujahr","Vehicle catalogue · generation and year"),catalogue],
   [ui("Baureihendaten · Bauzeit und Markt prüfen","Generation data · check build year and market"),listed]]){
   if(!entries.length)continue;
   const group=document.createElement("optgroup");
   group.label=label;
   group.append(...entries.map(entry=>new Option(entry,entry)));
   groups.push(group);
  }
  if(ready||wanted||manualChoice)groups.push(new Option(ui(MANUAL_ENGINE,"Enter engine manually"),MANUAL_ENGINE));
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
  hint.textContent=!ready?ui("Wähle zuerst das Fahrzeug, die Baureihe und das Baujahr.","Choose the vehicle, generation and year first."):
   pending?ui("Motorisierungen für deine Auswahl werden geladen.","Loading engine options for your vehicle."):
   catalogue.length||listed.length?ui("Motorcode oder Leistung mit deinen Fahrzeugdaten abgleichen.","Check the engine code or power against your vehicle documents."):
   ui("Für diese Auswahl fehlen Motordaten. Gib die Motorbezeichnung oder den Motorcode ein.","Engine data is missing for this selection. Enter the engine designation or code.");
 }
 paint([],[],desired,manual,ready);
 if(!ready)return;
 Promise.allSettled([
  seriesEngines(make,model,series,year),
  window.CarPartsDB?.getEngines(make,model,year,series)
 ]).then(([source,verified])=>{
  if(request!==engineRequest||$("make").value!==make||$("model").value!==model||
    $("year").value!==year||selectedSeries()!==series)return;
  const catalogue=verified.status==="fulfilled"?
   [...new Set(listedCatalogueEngines(make,model,series,year,verified.value||[]).map(row=>row.designation))]:[];
  const listed=source.status==="fulfilled"?source.value.filter(label=>!catalogue.includes(label)):[];
  const current=chosenEngine();
  paint(catalogue,listed,current,el.value===MANUAL_ENGINE,false);
  if(current!==chosenEngine())vehicleChanged();
 });
}
function chosenEngine(){
 const engine=$("engine").value;
 return engine===MANUAL_ENGINE?$("engineCustom").value.trim():engine;
}
// NHTSA VIN parsing is handled in the separately tested vin-check.js module.
async function applyVinVehicleProfile(p,force=false){
 if(!p?.make)return false;
 const oldMake=$("make").value,oldModel=$("model").value;
 const makes=[...$("make").options];
 const match=makes.find(o=>o.value&&window.CarPartsVIN.makeKey(o.value)===window.CarPartsVIN.makeKey(p.make));
 if(!match)return false; // Never inject unsupported models or brands.
 if(force||!$("make").value){
  if($("make").value!==match.value){
   $("make").value=match.value;$("model").value="";await loadModels();
  }
 }
 if($("make").value===match.value&&p.model&&(force||!$("model").value)){
  const model=[...$("model").options].find(o=>o.value&&window.CarPartsVIN.matchesModel(o.value,p.model)===true);
  if(model)$("model").value=model.value;
  else if(force)$("model").value="";
 }
 if(hasSeries&&(oldMake!==$("make").value||oldModel!==$("model").value))await loadSeries();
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
 const make=$("make").value,model=$("model").value,year=$("year").value;
 const series=hasSeries?selectedSeries():"";
 const request=++coverageRequest;
 if(!make||!model||!year||!series){el.textContent="Katalogabdeckung nach der Fahrzeugauswahl.";return}
 el.textContent="Prüfe Herstelleranwendungen für diese Baureihe…";
 if(!window.CarPartsDB?.getCoverage){el.textContent="Teilekatalog derzeit nicht verbunden.";return}
 window.CarPartsDB.getCoverage(make,model,year,series).then(c=>{
  if(request!==coverageRequest||$("make").value!==make||$("model").value!==model||$("year").value!==year||selectedSeries()!==series)return;
  el.textContent=c.verifiedArticles
   ?c.verifiedArticles+" Artikel mit Herstelleranwendung in dieser Baureihe."
   :"Für diese Baureihe und dieses Baujahr liegen keine Kataloganwendungen vor.";
 }).catch(()=>{if(request===coverageRequest)el.textContent="Teileabdeckung gerade nicht abrufbar."});
}
let registryEvidenceRequest=0;
function updateRegistryEvidence(){
 const el=$("registryEvidence");if(!el)return;
 const make=$("make").value,model=$("model").value,year=Number($("year").value);
 const ticket=++registryEvidenceRequest;
 if(!make||!model){
  el.textContent="Offene Fahrzeugregister: nach der Modellauswahl verfügbar.";
  el.className="registry-evidence";return;
 }
 el.className="registry-evidence";
 el.textContent="Prüfe die Modellbezeichnung in offenen amtlichen Fahrzeugregistern…";
 if(!window.CarPartsDB?.getRegistryEvidence)return;
 window.CarPartsDB.getRegistryEvidence(make,model).then(entry=>{
  if(ticket!==registryEvidenceRequest||$("make").value!==make||$("model").value!==model)return;
  if(!entry){
   el.textContent="Für diese Modellschreibweise kein eindeutiger offener Registerbeleg – keine Aussage zur Passform.";
   return;
  }
  const first=Number(entry.model_first_year)||null,last=Number(entry.model_last_year)||null;
  const notYet=(first&&year&&year<first)||(last&&year&&year>last);
  if(notYet){
   el.textContent="⚠ Modelljahr prüfen: Die offene Quelle dokumentiert diese Modellreihe"+
    (first?" ab "+first:"")+(last?" bis "+last:"")+
    ". Keine automatische Passform- oder Baujahrgarantie.";
   el.className="registry-evidence registry-warning";return;
  }
  el.textContent=(entry.german_registration?"✓ Modellreihe in deutschen Registern belegt. ":"✓ Modellreihe in offenen Länderregistern belegt. ")+
   "Keine bestätigte Ersatzteilpassform. Quelle: VehiclesDB · CC BY 4.0.";
  el.className="registry-evidence registry-sourced";
 }).catch(()=>{
  if(ticket===registryEvidenceRequest)el.textContent="Offene Register gerade nicht abrufbar. Fahrzeugeingabe bleibt nutzbar.";
 });
}
let vinCheckSequence=0;
let vinResult={status:"idle",vin:"",decoded:null,local:null,reason:""};
function vinInput(){return window.CarPartsVIN.check($("vin").value)}
function vinFields(){return {make:$("make").value,model:$("model").value,year:$("year").value}}
function updateVinUI(){
 const el=$("vinStatus"),apply=$("vinApplyBtn"),v=vinResult;
 if(!el)return;
 let message=v.reason||"Fahrgestellnummer optional. VIN prüfen für den Abgleich mit Fahrzeugdaten.";
 if(v.status==="matched")message="✓ VIN-Stammdaten stimmen mit Marke, Modell und Modelljahr überein. Das bestätigt keine Teilepassform. "+(v.local?.checksumText||"");
 if(v.status==="checking")message="Prüfe die VIN mit der öffentlichen NHTSA-Fahrzeugdatenbank…";
 if(v.status==="unchecked")message="VIN noch nicht geprüft. Klicke „VIN prüfen“; 17 Zeichen allein bedeuten keine Verifizierung.";
 if(v.status==="invalid")message="✕ "+v.reason;
 if(v.status==="mismatch")message="✕ VIN widerspricht der Fahrzeugauswahl: "+v.conflicts.join(", ")+
  ". Bitte die Auswahl korrigieren oder die VIN-Daten übernehmen. Suche gesperrt.";
 if(v.status==="partial")message="⚠ VIN-Prüfung nur teilweise möglich: "+(v.reason||"Fahrzeugdaten oder Prüfziffer nicht eindeutig.")+
  " Herstellerdaten und Fahrzeugunterlagen vor Bestellung abgleichen.";
 if(v.status==="unavailable")message="⚠ Die VIN-Datenbank ist nicht erreichbar. Fahrzeugangaben sind NICHT VIN-bestätigt.";
 el.textContent=message;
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
  vinResult.reason=comparison.uncertain.length?
   "Nicht eindeutig: "+comparison.uncertain.join(", ")+".":vinResult.local?.checksumText||"Fahrzeugdaten nur teilweise bestätigt.";
 }
 updateVinUI();
}
function vehicleLabel(vehicle){
 const {make,model,series}=vehicle;
 const modelKey=model.toLowerCase(),seriesKey=series?.toLowerCase();
 const generation=seriesKey===modelKey||seriesKey?.startsWith(modelKey+" ")?series:[model,series].filter(Boolean).join(" ");
 return make+" "+generation;
}
let lastVehicleProfile="";
function vehicleChanged(){
 refreshVinComparison();
 const profile=JSON.stringify([$("make").value,$("model").value,hasSeries?selectedSeries():"",$("year").value,
  chosenEngine(),$("variant").value,vinResult.vin||"",vinResult.status,$("series").value]);
 // Repeated change events and background enrichment must preserve an active search.
 if(profile===lastVehicleProfile)return;
 lastVehicleProfile=profile;
 searchDetails={};guideIdentity="";skipPreflight=false;
 $("searchGuide").replaceChildren();$("searchGuide").hidden=true;
 updatePartsCoverage();updateRegistryEvidence();++catalogRequest;
 const make=$("make").value,model=$("model").value,year=$("year").value,
  engine=chosenEngine(),variant=$("variant").value;
 const series=hasSeries?selectedSeries():"";
 if(make&&model&&year&&(!hasSeries||hasSeriesSelection())){
  // VIN is intentionally NOT sent to Supabase or persisted to the garage.
  state.vehicle={make,model,series,year,engine,variant};
  $("confirmTitle").textContent=vehicleLabel(state.vehicle)+" · "+year;
  $("confirmText").textContent=vinResult.status==="mismatch"?
   "VIN und Fahrzeugangaben widersprechen sich – Suche gesperrt.":
   vinResult.status==="matched"?
   "VIN-Stammdaten abgeglichen. Exakte Teilepassung und Motor-/PR-Code weiter prüfen.":
   engine||ui("Motor bei Bedarf ergänzen.","Add the engine if you know it.");
  $("saveGarageBtn").disabled=vinResult.status==="mismatch";
  $("vehicleConfirm").dataset.state=vinResult.status==="mismatch"?"warning":"ready";
  renderResults();
 }else{
  $("saveGarageBtn").disabled=true;
  $("vehicleConfirm").dataset.state="idle";
  state.vehicle=null;
  $("confirmTitle").textContent=ui("Noch kein Fahrzeug ausgewählt","No vehicle selected");
  $("confirmText").textContent=ui("Wähle Marke, Modell, Baureihe und Baujahr.","Choose a brand, model, generation and year.");
  renderResults();
 }
}
function icon(s){if(s==="pad")return '<svg viewBox="0 0 120 100"><path d="M25 15h70v70H25z" fill="#252d34"/><path d="M35 25h50v50H35z" fill="#cbd2d7"/><path d="M44 34h32v32H44z" fill="#252d34"/></svg>';if(s==="light")return '<svg viewBox="0 0 120 100"><path d="M15 50c8-27 25-39 50-39h27l13 39-13 39H65c-25 0-42-12-50-39Z" fill="#dbe1e5" stroke="#68747e" stroke-width="3"/><path d="M35 28c18 3 34 10 50 22-16 12-32 19-50 22 7-15 7-29 0-44Z" fill="#fff"/></svg>';return '<svg viewBox="0 0 120 100"><rect x="27" y="17" width="66" height="66" rx="8" fill="#303a43"/><rect x="36" y="27" width="48" height="45" rx="5" fill="#dce1e5"/><path d="M43 38h34M43 47h34M43 56h34M43 65h20" stroke="#8a969f" stroke-width="4"/></svg>'}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

function setCatalogStatus(status){
 const el=$("catalogStatus");if(!el)return;
 el.dataset.state=status;
 const searchButton=$("searchBtn");
 searchButton.disabled=status==="loading";
 searchButton.setAttribute("aria-busy",String(searchButton.disabled));
 searchButton.textContent=searchButton.disabled?(state.lang==="de"?"Suche …":"Searching …"):T[state.lang].search;
 el.classList.toggle("live",status==="ready");
 const label=el.querySelector("span:last-child");if(!label)return;
 label.textContent=status==="ready"?ui("Artikel mit Quellenbeleg · Ausstattung prüfen","Sourced parts · check equipment"):
 status==="loading"?ui("Durchsuche den PartKryx-Katalog…","Searching the PartKryx catalogue…"):
 status==="error"?ui("Teilekatalog nicht erreichbar","Parts catalogue unavailable"):
 status==="empty"?ui("Noch keine belegten Angebote für diese Auswahl","No documented offers for this selection yet"):
 status==="research"?ui("Recherchierte Quellen · Ausführung am Fahrzeug prüfen","Research sources · check exact fitment"):
 status==="merchant"?ui("Händlerangebote · Ausführung am Fahrzeug prüfen","Retailer offers · check exact fitment"):
 status==="diagnostic"?"Offene Diagnose-Bauteilhinweise · keine Teilepassform bestätigt":
 status==="community"?"Open-Data-Recherche · Teilenummern NICHT fitmentgeprüft":ui("PartKryx Teilekatalog · Suchergebnisse direkt auf dieser Seite","PartKryx parts catalogue · results appear here");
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
function inlineCatalogEmpty(term,unavailable=false){
 const title=unavailable?ui("Teilekatalog aktuell nicht erreichbar","Parts catalogue currently unavailable"):
  ui("Kein Angebot für diese Suche gefunden","No offers found for this search");
 const details=unavailable?
  ui("Teile des Katalogs waren gerade nicht erreichbar. Probier es in Kürze erneut.","Some catalogue sources are temporarily unavailable. Try again shortly."):
  ui("Die verfügbaren Quellen liefern gerade keinen passenden Treffer. Ergänze bekannte Fahrzeugdaten oder probier eine andere Teilebezeichnung.","No matching result from the available sources. Add vehicle details or try another part name.");
 $("resultsTitle").textContent="Teilesuche · "+(state.vehicle?vehicleLabel(state.vehicle):"PartKryx");
 $("resultsGrid").innerHTML='<div class="catalog-empty"><div class="catalog-empty-icon" aria-hidden="true">⌕</div><h3>'+title+
  '</h3><p>'+details+'</p><div class="catalog-empty-query">Suchbegriff: <strong>'+esc(term)+
  '</strong></div><button id="emptySearchAction" type="button" class="outline-btn">'+(unavailable?"Erneut suchen":"Suchbegriff ändern")+'</button></div>';
 $("emptySearchAction").onclick=()=>unavailable?search({literal:literalSearch}):$("partSearch").focus();
 setCatalogStatus(unavailable?"error":"empty");
}
function clearOfferComparison(){const node=$("offerComparison");if(node){node.replaceChildren();node.hidden=true;node.refreshLanguage=null;}}
function renderResultsInternal(term){
 $("searchUnderstanding")?.replaceChildren();if($("searchUnderstanding"))$("searchUnderstanding").hidden=true;
 clearOfferComparison();
 $("sharedResearch")?.replaceChildren();
 $("resultsTitle").textContent=state.vehicle?ui("Suchergebnisse für ","Search results for ")+vehicleLabel(state.vehicle):ui("Suchergebnisse","Search results");
 $("resultsGrid").innerHTML='<div class="empty-results">'+(state.vehicle?
  ui("Gib oben ein Teil ein, um Händlerangebote zu vergleichen.","Enter a part above to compare retailer offers."):
  ui("Sobald du ein Fahrzeug und ein Ersatzteil ausgewählt hast, siehst du hier deine Treffer.","Choose a vehicle and enter a part to see results here."))+'</div>';
 setCatalogStatus("initial");
}
let catalogRequest=0;
let searchDetails={},guideIdentity="",skipPreflight=false,literalSearch=false;
function showSearchGuide(plan,term,preflight=false){
 const container=$("searchGuide");
 renderSearchGuide(container,plan,searchDetails,async next=>{
  searchDetails=validateSearchDetails(next);skipPreflight=false;
  await renderLiveResults(term);
 },{onSkip:preflight&&plan.status==="needs_details"&&!plan.requires_catalogue_match?async()=>{skipPreflight=true;await renderLiveResults(term);}:undefined});
}

function catalogOfferList(offers) {
 const byProduct=new Map();
 for(const offer of offers) {
  const amount=Number(offer.price_amount);
  if(!Number.isFinite(amount)||amount<=0||!/^[A-Z]{3}$/.test(offer.currency)||
     !/^https:\/\//i.test(offer.product_url))continue;
  const earlier=byProduct.get(offer.product_url);
  if(!earlier||Date.parse(offer.observed_at)>=Date.parse(earlier.observed_at))byProduct.set(offer.product_url,offer);
 }
 const sorted=[...byProduct.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||Number(a.price_amount)-Number(b.price_amount));
 if(!sorted.length)return '<div class="catalog-item-price unavailable"><strong>Preis nicht verfügbar</strong>'+
  '<span>Noch kein geprüfter Händlerpreis</span></div>';
 return '<div class="catalog-item-price"><strong>'+(sorted.length===1?'Händlerpreis':'Händlerpreise vergleichen')+'</strong>'+
  '<ul class="catalog-offer-list">'+sorted.map(offer=>{
   const price=new Intl.NumberFormat("de-DE",{style:"currency",currency:offer.currency}).format(Number(offer.price_amount));
   const when=Number.isFinite(Date.parse(offer.observed_at))?new Date(offer.observed_at).toLocaleDateString("de-DE"):"";
   return '<li><a href="'+esc(offer.product_url)+'" target="_blank" rel="noopener noreferrer">'+
    '<span>'+esc(offer.merchant_name)+'</span><b>'+esc(price)+'</b></a>'+
    (when?'<small>Stand '+esc(when)+'</small>':'')+'</li>';
  }).join('')+'</ul><span>Stückzahl und Versandkosten beim Händler prüfen.</span></div>';
}
function renderSupabaseCards(rows,liveProducts=[]){
 $("resultsTitle").textContent="Ersatzteile für "+vehicleLabel(state.vehicle);
 const intro='<div class="catalog-grid-heading"><h3>'+rows.length+' Herstellerreferenz'+(rows.length===1?"":"en")+
  ' im PartKryx-Katalog</h3><p>Der Herstellerbeleg gilt für die angegebene Motoranwendung. Baureihe, Ausstattung und Teilenummer im Beleg abgleichen.</p></div>';
 const cards=rows.map(p=>{
  const validUrl=x=>typeof x==="string"&&/^https:\/\//i.test(x);
  const products=liveProducts.filter(item=>item.part_id===p.id);
  const storedImage=p.images?.find(x=>validUrl(x.image_url));
  const merchantImage=products.find(item=>validUrl(item.image));
  const savedMerchantImage=(p.offers||[]).find(item=>validUrl(item.image_url)&&validUrl(item.product_url));
  const imageUrl=storedImage?.image_url||merchantImage?.image||savedMerchantImage?.image_url;
  const image= imageUrl?'<img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="'+
   esc(imageUrl)+'" alt="'+esc(storedImage?.alt_text||merchantImage?.name||p.part_name)+'">':placeholderPartImage(p.category||p.part_name);
  const imageBadge=storedImage?"Produktbild":merchantImage||savedMerchantImage?"Händlerfoto":"Symbolillustration · kein Produktfoto";
  const offers=[...(p.offers||[]),...products.map(item=>({
   product_url:item.url,merchant_name:item.merchant,price_amount:item.price,currency:item.currency,observed_at:item.observed_at
  }))];
  const sourceUrl=p.fitment?.source_url||p.source_url;
  const source=validUrl(sourceUrl)?'<a class="catalog-evidence" href="'+esc(sourceUrl)+
   '" target="_blank" rel="noopener noreferrer">Herstellerbeleg ↗</a>':"";
  const imageSourceUrl=storedImage?.source_url||merchantImage?.url||savedMerchantImage?.product_url;
  const imageSource=validUrl(imageSourceUrl)?'<a href="'+esc(imageSourceUrl)+
   '" target="_blank" rel="noopener noreferrer">Bildquelle ↗</a>':"";
  return '<article class="catalog-item">'+
   '<div class="catalog-item-visual">'+image+'<span>'+imageBadge+'</span></div>'+
   '<div class="catalog-item-body"><span class="catalog-item-status">'+esc(p.assessment?.label||"Herstelleranwendung · Ausführung prüfen")+'</span>'+
   '<h3>'+esc(partLabel(p.part_name))+'</h3><p class="catalog-item-maker">'+esc(p.manufacturer)+
   ' · Art.-Nr. '+esc(p.manufacturer_part_number)+'</p>'+
   '<p class="catalog-item-engine">Ausführung: '+esc(p.engine)+'</p>'+
   '<p class="catalog-item-description">'+esc(products[0]?.description||partLabel(p.part_name))+'</p>'+
   (p.oe?.length?'<p class="catalog-item-engine">OE-Referenzen: '+esc(p.oe.join(", "))+'</p>':"")+
   '<p class="catalog-item-warning">'+esc(p.fitment?.notes||"Vor Kauf am Fahrzeug überprüfen.")+'</p>'+
   catalogOfferList(offers)+'<div class="catalog-item-actions">'+source+imageSource+'</div></div></article>';
 }).join("");
 $("resultsGrid").innerHTML=intro+'<div class="catalog-item-grid">'+cards+'</div>';
 const car=effectiveVehicle(state.vehicle,searchDetails);
 $("resultsGrid").querySelectorAll(".catalog-item-actions").forEach((actions,index)=>{
  const part=rows[index],url=part.fitment?.source_url||part.source_url;
  if(!url)return;
  const item=garageItem({kind:"reference",name:part.manufacturer+" "+part.part_name,sku:part.manufacturer_part_number,url,
   image:part.images?.[0]?.image_url,fitment:part.assessment?.status},car);
  if(item)actions.prepend(garageSaveButton(item));
 });
 $("resultsGrid").querySelectorAll(".catalog-item-visual img").forEach(photo=>photo.addEventListener("error",()=>{
  const note=photo.parentElement?.querySelector("span");
  if(note)note.textContent="Produktbild derzeit nicht abrufbar";
  photo.remove();
 },{once:true}));
 setCatalogStatus("ready");
}
function renderOpenOilReferences(rows,term){
 if(!state.vehicle)return;
 const sourceUrl="https://github.com/carbonautorepair/oilspec-commons";
 const cacheInfo=window.CarPartsOpenOil?.lastInfo||{};
 const cacheLabel=cacheInfo.source==="newly-saved"
  ? "Neu recherchiert und in Supabase gespeichert ("+Number(cacheInfo.stored||0)+" Datensätze)"
  : cacheInfo.source==="database" ? "Bereits aus Supabase geladen – ohne neue externe Abfrage"
  : cacheInfo.source==="database-stale" ? "Vorhandene Referenzen aus Supabase"
  : "Lokale CC0-Quelle – Datenbankverbindung nicht verfügbar";
 const grid=$("resultsGrid");
 $("resultsTitle").textContent="Ölfilter-Recherche · "+vehicleLabel(state.vehicle);
 grid.innerHTML='<div class="open-oil-summary">'+
  '<span class="open-oil-label">Öffentliche CC0-Datenbank · Community-Daten, NICHT verifiziert</span>'+
  '<h3>Ölfilter-Referenzen aus OilSpec Commons</h3>'+
  '<p class="open-oil-cache-source">'+esc(cacheLabel)+'</p>'+
  '<p>Für das gewählte Modell und Jahr wurden '+rows.length+
  ' Datensätze gefunden. Das sind <strong>keine bestätigten passenden Ersatzteile</strong>.'+
  ' Die Daten stammen zum Teil von Fahrzeugen anderer Märkte und können Fehler enthalten.'+
  ' Wähle den <strong>genauen Motor aus dem Quelldatensatz</strong> und vergleiche dessen Angaben'+
  ' mit deinem Fahrzeug und dem Filterhersteller. Kauf nicht allein anhand dieser Liste.</p>'+
  '<label class="open-oil-picker-label" for="openOilEngine">Motor aus der Open-Data-Quelle abgleichen</label>'+
  '<select id="openOilEngine"><option value="">Bitte genaue Quellvariante wählen</option>'+
  rows.map((r,i)=>'<option value="'+i+'">'+esc(r[3])+' · '+esc(r[4])+
  (rows.some((other,j)=>j!==i&&other[3]===r[3]&&other[4]===r[4])?' · Datensatz '+(i+1):'')+
  '</option>').join("")+'</select>'+
  '<p class="open-oil-source">Quelle: <a target="_blank" rel="noopener noreferrer" href="'+sourceUrl+
  '">OilSpec Commons (CC0 1.0) ↗</a> · Nicht aus einem Herstellerkatalog überprüft.</p></div>'+
  '<div id="openOilCards" class="open-oil-products"><div class="open-oil-select-prompt">'+
  'Wähle oben zuerst die genaue Quellvariante. Ein Modellname allein reicht für eine Filterempfehlung nicht aus.'+
  '</div></div>';
 setCatalogStatus("community");
 const selector=$("openOilEngine"),cards=$("openOilCards");
 selector.onchange=()=>{
  const idx=Number(selector.value);
  if(selector.value===""||!Number.isInteger(idx)||!rows[idx]){
   cards.innerHTML='<div class="open-oil-select-prompt">Zuerst eine Quellvariante auswählen.</div>';return;
  }
  const line=rows[idx],brands=window.CarPartsOpenOil?.brands||window.CARPARTS_OPEN_OILFILTERS?.brands||[];
  const unique=new Map();
  (line[5]||[]).forEach(pair=>{
   const brand=brands[pair[0]],sku=pair[1];
   if(typeof brand==="string"&&typeof sku==="string"&&!unique.has(brand+"|"+sku))
     unique.set(brand+"|"+sku,{brand,sku});
  });
  cards.innerHTML=[...unique.values()].slice(0,10).map(p=>
   '<article class="catalog-item open-oil-card">'+
   '<div class="catalog-item-visual">'+placeholderPartImage("Ölfilter")+
   '<span>Symbolillustration · kein Produktfoto</span></div>'+
   '<div class="catalog-item-body">'+
   '<span class="open-oil-warning">⚠ Ungeprüfte Teilenummer aus Community-Daten</span>'+
   '<h3>Ölfilter · '+esc(p.brand)+'</h3>'+
   '<p class="catalog-item-maker">Referenz: <strong>'+esc(p.sku)+'</strong></p>'+
   '<p class="catalog-item-engine">Quelldatensatz: '+esc(line[3])+' · '+esc(line[4])+
   ' · Baujahr '+esc(line[2])+'</p>'+
   '<p class="catalog-item-warning">Keine bestätigte Passform. Motorcode, Markt, Filtergehäuse'+
   ' und genaue Teilenummer unbedingt beim Hersteller prüfen.</p>'+
   '<div class="catalog-item-price unavailable"><strong>Preis nicht verfügbar</strong>'+
   '<span>Keine geprüfte Händlerquelle oder Produktfotolizenz</span></div>'+
   '<div class="catalog-item-actions"><a href="'+sourceUrl+
   '" target="_blank" rel="noopener noreferrer">Offene Datenquelle ansehen ↗</a></div>'+
   '</div></article>'
  ).join("")||'<div class="open-oil-select-prompt">Keine auswertbare Filterreferenz für diese Variante.</div>';
 };
}
function renderOpenDiagnostic(rows,term){
 const title=rows[0]?.code_name||"Fehlercode aus der freien Datensammlung";
 const make=state.vehicle?.make||"das Fahrzeug";
 const unique=new Map();
 rows.forEach(r=>{
  if(r.part_name&&!unique.has(r.part_name))unique.set(r.part_name,r);
 });
 const matched=[...unique.values()].slice(0,18);
 $("resultsTitle").textContent="Diagnose-Recherche · Fehlercode "+esc(String(term).toUpperCase());
 $("resultsGrid").innerHTML=
  '<section class="diagnostic-overview">'+
  '<span class="diagnostic-label">Open-Data-Bauteilhinweise · ODbL 1.0 · KEINE Ersatzteil-Freigabe</span>'+
  '<h3>Fehlercode '+esc(String(term).toUpperCase())+' · '+esc(title)+'</h3>'+
  '<p>Die folgenden Bezeichnungen stammen aus einer frei lizenzierten Diagnose-Datensammlung.'+
  ' Sie sind <strong>mögliche, von einem Fehlercode betroffene Bauteilarten</strong>, keine spezifischen'+
  ' Produktnummern und keine Diagnose für '+esc(make)+'. Ein Fehlercode allein beweist nicht,'+
  ' dass ein Bauteil defekt ist. Vor Arbeiten die genaue Diagnose fachgerecht klären.</p>'+
  '<p>Quelle: <a href="https://github.com/MechanicDB/MechanicDB-public" target="_blank" rel="noopener noreferrer">'+
  'MechanicDB Free Developer Sample (ODbL 1.0) ↗</a> ·'+
  ' <a href="https://github.com/zzfizez-ux/CarParts/blob/main/data/open-diagnostic-part-hints.json"'+
  ' target="_blank" rel="noopener noreferrer">Abgeleitete offene Daten ansehen ↗</a></p></section>'+
  '<div class="diagnostic-hint-list">'+matched.map(p=>
   '<article class="diagnostic-hint"><span class="diagnostic-label">Recherchehinweis · nicht fitmentgeprüft</span>'+
   '<h4>'+esc(partLabel(p.part_name))+'</h4>'+
   '<p>Keine passende Teilenummer, kein Preis und keine bestätigte Fahrzeugkompatibilität vorhanden.</p>'+
   '</article>').join("")+'</div>';
 setCatalogStatus("diagnostic");
}
function seriesMatches(vehicle,text){
 return seriesEvidence(vehicle,text,availableSeries())!=="conflict";
}

function showManufacturerReferences(panel,rows){
 if(!rows.length)return;
 const container=document.createElement("section");
 container.innerHTML='<div class="catalog-grid-heading"><h3>Herstellerreferenzen</h3>'+
  '<p>Motor, Baureihe und Ausstattungsbedingungen mit der Herstelleranwendung abgleichen.</p></div>';
 for(const row of rows){
  const card=document.createElement("article");
  card.className="source-research-card catalog-item-body";
  const name=document.createElement("strong");
  name.textContent=[row.manufacturer,row.part_name,row.manufacturer_part_number].filter(Boolean).join(" · ");
  const detail=document.createElement("p");
  detail.textContent=[row.source_vehicle_variant,row.fitment_conditions].filter(Boolean).join(" · ");
  card.append(name,detail);
  if(/^https:\/\//i.test(row.source_url)){
   const link=document.createElement("a");
   link.href=row.source_url;link.target="_blank";link.rel="noopener noreferrer";
   link.textContent="Herstellerquelle öffnen";card.append(link);
  }
  container.append(card);
 }
 panel.append(container);
}

function showRapidReferences(panel,parts){
 if(!parts.length)return;
 const section=document.createElement("section");
 section.innerHTML='<div class="catalog-grid-heading"><h3>Teilehinweise von Auto Parts Finder</h3>'+
  '<p>Die Quelle sucht nach Modell, Baujahr und Motor. Baureihe, Teilenummer und Ausstattung beim Hersteller abgleichen.</p></div>';
 for(const part of parts){
  const card=document.createElement("article");
  card.className="source-research-card catalog-item-body";
  const title=document.createElement("strong");
  title.textContent=part.reference;
  const description=document.createElement("p");
  description.textContent=part.type;
  card.append(title,description);
  if(/^https:\/\//i.test(part.image)){
   const photo=document.createElement("img");
   photo.src=part.image;
   photo.alt=part.reference;
   photo.width=120;
   photo.loading="lazy";
   photo.referrerPolicy="no-referrer";
   photo.addEventListener("error",()=>photo.remove(),{once:true});
   card.append(photo);
  }
  const price=document.createElement("p");
  if(Number.isFinite(part.price)&&part.price>0){
   price.textContent="Preis laut Anbieter · "+(part.currency
    ?new Intl.NumberFormat("de-DE",{style:"currency",currency:part.currency}).format(part.price)
    :new Intl.NumberFormat("de-DE",{minimumFractionDigits:2}).format(part.price)+" (Währung offen)");
  }else price.textContent="Preis beim Händler prüfen";
  card.append(price);
  if(/^https:\/\//i.test(part.url)){
   const link=document.createElement("a");
   link.href=part.url;
   link.target="_blank";
   link.rel="noopener noreferrer";
   link.textContent="Händlerquelle öffnen ↗";
   card.append(link);
  }
  section.append(card);
 }
 panel.append(section);
}

function merchantNotice(data){
 const hasOffers=data.products?.some(offer=>Number.isFinite(offer.price)&&offer.price>0);
 if(data.products?.some(offer=>offer.stale_price))return "Einige Shopping-Preise stammen aus der letzten Abfrage. Der jeweilige Preisstand steht beim Angebot.";
 if(data.web_status==="not_configured"&&!hasOffers)return "Die ergänzende Recherche ist noch nicht verfügbar. Vorhandene Herstellerdaten bleiben durchsuchbar.";
 if(data.web_status==="access")return "Die ergänzende Websuche ist gerade nicht verfügbar.";
 if(data.status==="busy")return "Für dieses Fahrzeug und Teil läuft bereits eine Suche. Bitte versuche es in Kürze erneut.";
 if(data.merchant_status==="quota")return "Das Tageslimit für Händlerabfragen ist erreicht.";
 if(data.merchant_status==="cooldown")return "Neue Händlerabfragen für dieses Teil sind in wenigen Minuten verfügbar.";
 const providerStatuses=[data.web_status,data.shopping_status,data.relaxed_shopping_status];
 if(!hasOffers&&providerStatuses.includes("quota"))return "Das Tageslimit der Websuche ist erreicht.";
 if(!hasOffers&&providerStatuses.includes("provider_error"))return "Die ergänzende Websuche ist gerade nicht erreichbar.";
 if(data.merchant_failures?.length)return "Einige Händlerdaten waren gerade nicht abrufbar.";
 return "";
}

async function showSharedResearch(vehicle,term,requestId,catalogue){
 const panel=$("sharedResearch");
 panel.textContent=ui("Händlerangebote und Teilequellen werden gesucht…","Looking for retailer offers and manufacturer sources…");
 try{
  const data=await window.CarPartsDB.searchLiveWeb(vehicle,term,searchDetails,literalSearch);
  const rows=await catalogue;
  if(data.status==="needs_clarification"&&requestId===catalogRequest){
   renderQueryUnderstanding($("searchUnderstanding"),data.understanding,choosePartSuggestion,{onLiteral:()=>searchOriginalQuery(data.understanding.original)});
   panel.replaceChildren();return {hasReferences:true};
  }
  const catalogIds=new Set(rows.map(row=>row.id));
  if(requestId!==catalogRequest)return {};
  const products=(data.products||[]).filter(item=>/^https:\/\//i.test(item.url)&&
   (item.fitment_status==="catalogue_match"||seriesMatches(vehicle,item.name)));
  const catalogueProducts=products.filter(item=>catalogIds.has(item.part_id));
  const references=(data.references||[]).filter(row=>seriesMatches(vehicle,row.source_vehicle_variant));
  const links=(data.results||[]).filter(item=>/^https:\/\//i.test(item.url)&&seriesMatches(vehicle,[item.title,item.snippet].join(" ")));
  if(data.search_plan && (data.search_plan.status==="catalogue_match" ||
   !rows.some(row=>row.assessment?.status==="catalogue_match")))showSearchGuide(data.search_plan,term);
  panel.replaceChildren();
  const comparison=renderOfferComparison($("offerComparison"),{catalogue:rows,products,sources:links,provider:data.provider},garageOfferActions(vehicle));
  const missingPart=!comparison.offers.length&&!literalSearch?understandPartQuery(term).recognized:"";
  const alternativePart=missingPart==="Getriebesteuergerät"?"Getriebemechatronik":missingPart==="Ladebuchse"?"Ladebuchsenverriegelung":"";
  if(alternativePart){
   const alternative=document.createElement("aside");alternative.className="smart-search";
   const text=document.createElement("p");text.textContent=missingPart==="Ladebuchse"?
    "Falls du den Antrieb suchst, der den Ladestecker festhält, wähle die Ladebuchsenverriegelung.":
    "Das Steuergerät wird teilweise zusammen mit der kompletten Getriebemechatronik angeboten.";
   const button=document.createElement("button");button.type="button";button.className="smart-search-choice";button.textContent=alternativePart+" suchen";
   button.onclick=()=>choosePartSuggestion({query:alternativePart});alternative.append(text,button);panel.append(alternative);
  }
  const offered=new Set(products.map(item=>item.sku).filter(Boolean));
  showManufacturerReferences(panel,references.filter(row=>!offered.has(row.manufacturer_part_number)));
  const notice=merchantNotice(data);
  if(notice || (products.length&&data.status==="cached")){
   const message=document.createElement("p");
   message.className="web-merchant-note";
   message.textContent=notice || ui("Angebote aus der letzten Händlerabfrage.","Offers from the last retailer lookup.");
   panel.append(message);
  }
  return {catalogueProducts,hasProducts:comparison.offers.length>0,hasReferences:references.length>0||comparison.rows.length>0,busy:data.status==="busy",comparison:comparison.rows.length>0};
 }catch{
  if(requestId!==catalogRequest)return {};
  panel.textContent=ui("Händlerrecherche gerade nicht erreichbar. Vorhandene Preisstände bleiben im Vergleich sichtbar.","Retailer research is temporarily unavailable. Previously found prices remain visible.");
  const rows=await catalogue;
  if(requestId!==catalogRequest)return {};
  const comparison=renderOfferComparison($("offerComparison"),{catalogue:rows},garageOfferActions(vehicle));
  return {hasProducts:comparison.offers.length>0,hasReferences:comparison.rows.length>0,comparison:comparison.rows.length>0};
 }
}

async function renderSupabaseResults(term,requestId){
 clearOfferComparison();
 setCatalogStatus("loading");
 const grid=$("resultsGrid");
 const panel=$("sharedResearch");
 panel.replaceChildren();
 grid.innerHTML='<div class="empty-results">Prüfe Herstellerdaten…</div>';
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
  showSearchGuide(preflight,term);grid.replaceChildren();setCatalogStatus("error");return false;
 }
 if(preflight.status==="unsupported"){
  showSearchGuide(preflight,term);grid.replaceChildren();setCatalogStatus("research");return true;
 }
 if(preflight.requires_catalogue_match&&preflight.status==="needs_details"){
  grid.replaceChildren();showSearchGuide(preflight,term,true);setCatalogStatus("research");return true;
 }
 if(preflight.questions.some(question=>!question.optional)&&!skipPreflight){
  grid.innerHTML='<div class="empty-results">Ergänze die bekannten Angaben oben, damit wir die richtige Ausführung suchen können.</div>';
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
  renderSupabaseCards(rows);
  if(preflight.requires_catalogue_match)showSearchGuide(searchPlan(current,term,category,searchDetails,engines,rows),term);
 }
 const sources=await shared;
 if(requestId!==catalogRequest)return false;
 if(shown&&sources.catalogueProducts?.length)renderSupabaseCards(rows,sources.catalogueProducts);
 if(shown&&sources.comparison){
  const evidence=document.createElement("details");evidence.className="comparison-catalogue-evidence";
  const summary=document.createElement("summary");summary.textContent=ui("Herstellerdaten und Fahrzeuganwendung ansehen","View manufacturer data and vehicle application");
  evidence.append(summary,...grid.childNodes);grid.append(evidence);
 }
 if(sources.hasProducts||sources.hasReferences){
  if(!shown){
   grid.replaceChildren();
   $("resultsTitle").textContent=ui("Teile für ","Parts for ")+vehicleLabel(current)+" · "+current.year;
   setCatalogStatus(sources.hasProducts?"merchant":"research");
  }
  return true;
 }
 if(shown)return true;
 inlineCatalogEmpty(term,unavailable||sources.busy);

 return true;
}
async function renderLiveResults(term){const requestId=++catalogRequest;if(!state.vehicle)return false;
const identity=JSON.stringify([state.vehicle,term.toLowerCase()]);
if(guideIdentity!==identity){searchDetails={};skipPreflight=false;guideIdentity=identity;}

if(window.CarPartsDB && (!window.CarPartsCatalog||!window.CARPARTS_CATALOG_CONFIG?.baseUrl)){return renderSupabaseResults(term,requestId)}
if(!window.CarPartsCatalog||!window.CARPARTS_CATALOG_CONFIG?.baseUrl){inlineCatalogEmpty(term,true);return false}
setCatalogStatus("loading");
$("resultsGrid").innerHTML='<div class="empty-results">Searching verified catalog data…</div>';
try{
 const rows=await window.CarPartsCatalog.search({vehicle:state.vehicle,query:term,mode:state.mode});
 if(requestId!==catalogRequest)return false;
 if(!Array.isArray(rows))throw Error("Invalid catalog response");
 setCatalogStatus("ready");
 $("resultsTitle").textContent="Real catalog results for "+vehicleLabel(state.vehicle);
 if(!rows.length){$("resultsGrid").innerHTML='<div class="empty-results">No matching catalog records found. Try an OE number, article number or more exact vehicle details.</div>';return true}
 $("resultsGrid").innerHTML=rows.map((p,i)=>{
 const fit=p.fitment||{},confirmed=!state.vehicle.series&&(fit.status==="confirmed"||fit.status==="exact");
 const oe=Array.isArray(p.oeNumbers)?p.oeNumbers:[],refs=Array.isArray(p.crossReferences)?p.crossReferences:[];
 const price=typeof p.price==="number"&&Number.isFinite(p.price)?new Intl.NumberFormat(state.lang==="de"?"de-DE":"en-DE",{style:"currency",currency:p.currency||"EUR"}).format(p.price):"Price unavailable";
 return '<article class="part-card"><div class="match '+(confirmed?"":"warn")+'">'+(confirmed?"✓ Catalog fit verified":"⚠ Fitment not verified")+'</div><div class="part-visual">'+icon(p.type||"filter")+'</div><h3>'+esc(p.name)+'</h3><div class="meta">'+esc(p.brand)+' · '+esc(p.articleNumber)+'</div><div class="oe-line"><strong>OE:</strong> '+esc(oe.join(", ")||"Not supplied")+'</div><div class="oe-line"><strong>Cross references:</strong> '+esc(refs.join(", ")||"Not supplied")+'</div><div class="supplier">'+esc(p.seller||"Seller unavailable")+' · '+esc(p.availability||"Availability unknown")+'</div><div class="price-row"><div class="price">'+esc(price)+'</div><button class="view-btn" data-live-index="'+i+'">Details</button></div></article>';
 }).join("");
 document.querySelectorAll("[data-live-index]").forEach(btn=>btn.onclick=()=>{
 const p=rows[Number(btn.dataset.liveIndex)],fit=p.fitment||{};
 const link=typeof p.url==="string"&&/^https:\/\//i.test(p.url)?'<p><a href="'+esc(p.url)+'" target="_blank" rel="noopener noreferrer">View at seller</a></p>':"";
 openModal("<h2>"+esc(p.name)+"</h2><p>"+esc(p.brand)+" · "+esc(p.articleNumber)+"</p><p><strong>OE numbers:</strong> "+esc((p.oeNumbers||[]).join(", ")||"Not supplied")+"</p><p><strong>Cross references:</strong> "+esc((p.crossReferences||[]).join(", ")||"Not supplied")+"</p><p><strong>Fitment:</strong> "+esc(fit.status||"Unverified")+"</p><p>"+esc(fit.reason||"Check fitment with the supplier before purchase.")+"</p><p><strong>Seller:</strong> "+esc(p.seller||"Not supplied")+"</p>"+link)
 });
 return true;
}catch(e){if(requestId!==catalogRequest)return false;setCatalogStatus("error");$("resultsGrid").innerHTML='<div class="empty-results">The catalog could not be reached. No substitute or demo results are shown.</div>';return false}
}
function renderResults(){renderResultsInternal($("partSearch").value.trim())}
async function browseCatalogue(){
 const vehicle=state.vehicle;
 if(!vehicle?.engine){show("Wähle dein Fahrzeug und den genauen Motor aus den Herstellerangaben.");return;}
 const vin=window.CarPartsVIN.check($("vin").value);
 if(vin.vin&&["invalid","mismatch","checking"].includes(vinResult.status)){
  show("Bitte korrigiere zuerst die VIN oder die Fahrzeugauswahl.");
  $("vinStatus").closest("details").open=true;
  $("vinStatus").scrollIntoView({behavior:"smooth",block:"center"});
  return;
 }
 const request=++catalogRequest;
 const grid=$("resultsGrid");
 clearOfferComparison();
 $("sharedResearch").replaceChildren();
 $("searchUnderstanding").replaceChildren();$("searchUnderstanding").hidden=true;
 $("resultsTitle").textContent="Teile im PartKryx-Katalog für "+vehicleLabel(vehicle);
 grid.innerHTML='<div class="empty-results">Lade gespeicherte Teile…</div>';
 setCatalogStatus("loading");
 $("parts").scrollIntoView({behavior:"smooth"});
 try{
  const rows=await window.CarPartsDB.findVerifiedParts(vehicle,"");
  if(request!==catalogRequest||vehicle!==state.vehicle)return;
  if(!rows.length){
   grid.innerHTML='<div class="empty-results">Für diese Ausführung sind noch keine geprüften Artikel eingetragen.</div>';
   setCatalogStatus("empty");
   return;
  }
  const filter=document.createElement("label");
  filter.className="catalog-browse-filter";
  filter.append("Teilegruppe");
  const select=document.createElement("select");
  select.add(new Option("Alle gespeicherten Teile ("+rows.length+")",""));
  const categories=new Map();
  for(const row of rows)categories.set(row.category,(categories.get(row.category)||0)+1);
  for(const [category,count] of [...categories].sort(([a],[b])=>a.localeCompare(b,"de"))){
   select.add(new Option(category+" ("+count+")",category));
  }
  filter.append(select);
  const paint=()=>{
   const restoreFocus=document.activeElement===select;
   renderSupabaseCards(select.value?rows.filter(row=>row.category===select.value):rows);
   grid.prepend(filter);
   if(restoreFocus)select.focus();
  };
  select.onchange=paint;
  paint();
 }catch{
  if(request!==catalogRequest||vehicle!==state.vehicle)return;
  grid.innerHTML='<div class="empty-results">Der Teilekatalog ist gerade nicht erreichbar. Bitte versuche es erneut.</div>';
  setCatalogStatus("error");
 }
}
function searchOriginalQuery(term){$("partSearch").value=term;return search({literal:true});}
async function search(options={}){
 let q=$("partSearch").value.trim();
 const feedback=$("searchFeedback");
 feedback.hidden=true;
 const explain=(message,field)=>{feedback.textContent=message;feedback.hidden=false;field?.focus();};
 if(q.length>80){explain(ui("Bitte kürze den Suchbegriff auf höchstens 80 Zeichen.","Use up to 80 characters for your search."),$("partSearch"));return;}
 if(!state.vehicle){
  const missing=["make","model","series","customSeries","year"].map($).find(field=>!field.value&&!field.hidden&&!field.disabled);
  explain(ui("Wähle Marke, Modell und Baujahr. Wähle die Baureihe oder „Baureihe unbekannt“.","Choose a brand, model and year. Select the generation or “Generation unknown”."),missing);
  return;
 }
 if(!q){explain(ui("Gib einen Teilenamen oder eine Artikelnummer ein.","Enter a part name or part number."),$("partSearch"));return;}
 const typed=window.CarPartsVIN.check($("vin").value);
 if(typed.vin&&["invalid","mismatch","checking"].includes(vinResult.status)){
  show("VIN-Prüfung enthält einen Fehler. Bitte die VIN/Fahrzeugauswahl korrigieren.");
  $("vinStatus").closest("details").open=true;
  $("vinStatus").scrollIntoView({behavior:"smooth",block:"center"});return;
 }
 literalSearch=options.literal===true;
 const understanding=understandPartQuery(q,{literal:literalSearch});
 partSearchHints.clear();
 renderQueryUnderstanding($("searchUnderstanding"),understanding,choosePartSuggestion,{onLiteral:literalSearch?undefined:()=>searchOriginalQuery(understanding.original)});
 if(understanding.status==="ambiguous"){
  ++catalogRequest;clearOfferComparison();$("sharedResearch").replaceChildren();$("resultsGrid").replaceChildren();
  $("searchGuide").replaceChildren();$("searchGuide").hidden=true;
  $("resultsTitle").textContent=ui("Suchbegriff für ","Clarify search term for ")+vehicleLabel(state.vehicle)+ui(" präzisieren","");
  setCatalogStatus("research");$("resultsTitle").focus?.({preventScroll:true});$("parts").scrollIntoView();return;
 }
 q=understanding.query;
 $("resultsTitle").textContent=ui("Suche für ","Searching for ")+vehicleLabel(state.vehicle)+" · "+state.vehicle.year;
 $("resultsTitle").focus?.({preventScroll:true});
 $("parts").scrollIntoView();
 const searchedVehicle=state.vehicle;
 const searchId=catalogRequest+1;
 await renderLiveResults(q);
 if(searchId!==catalogRequest||searchedVehicle!==state.vehicle)return;
 const partType=understanding.category||q;
 const battery=partType==="Batterie";
 const strict=$("searchGuide").textContent?.includes("BMW-Teilenummer") ||
   (partType==="Nockenwelle" && searchedVehicle.make==="BMW" && searchedVehicle.series==="E92");
 if(searchedVehicle?.series&&!strict&&!window.CarPartsDB?.diagnosticCode(q)&&
   ($("offerComparison").hidden||battery)){
  const v=effectiveVehicle(searchedVehicle,searchDetails);
  const lowVoltage=electricDrive(v);
  const part=battery?(lowVoltage?"Niedervolt Zusatzbatterie":"Starterbatterie"):q;
  const query=[part,...marketVehicleTerms(v),v.year,v.engine,searchDetails.battery_technology?.toUpperCase(),
   searchDetails.battery_capacity&&searchDetails.battery_capacity+" Ah",searchDetails.oe_number].filter(Boolean).join(" ");
  const url=new URL("https://www.google.com/search");
  url.search=new URLSearchParams({q:query,tbm:"shop",hl:"de",gl:"de"}).toString();
  const box=document.createElement("aside");box.className="web-merchant-note";
  const link=document.createElement("a");link.href=url.href;link.target="_blank";link.rel="noopener noreferrer";
  link.textContent=ui("Weitere Angebote in Google Shopping suchen ↗","Find more offers in Google Shopping ↗");
  box.append(link);
  if(battery){
   const source=document.createElement("a");
   source.href="https://www.varta-automotive.com/de-de/batteriesuche";
   source.target="_blank";source.rel="noopener noreferrer";source.textContent=ui("Batterie am Fahrzeug abgleichen ↗","Check battery fitment ↗");
   box.append(" · ",source);
  }
  $("resultsGrid").prepend(box);
 }
 if(typed.vin&&state.vehicle){
  const panel=$("resultsGrid");
  const confirmed=vinResult.status==="matched";
  const message=confirmed?
   "VIN-Stammdaten abgeglichen – die angezeigten Teile sind NICHT individuell per VIN auf Passform bestätigt. Motorcode, Bauzeit und Ausstattung prüfen.":
   "Teilesuche anhand der Fahrzeugauswahl. Für einen VIN-Abgleich klicke bei den Fahrzeugangaben auf „VIN jetzt prüfen“.";
  panel.insertAdjacentHTML("afterbegin",'<div class="vin-results-disclaimer">'+esc(message)+'</div>');
 }
}
function clearEngine(){ $("engine").value=""; $("engineCustom").value=""; }
function modelChanged(){
 clearEngine(); $("variant").value="";
 if(hasSeries)loadSeries();
 loadEngines();vehicleChanged();
}
$("make").onchange=()=>{ $("model").value="";loadModels();modelChanged(); };
$("model").onchange=modelChanged;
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
function choosePartSuggestion(suggestion){
 $("partSearch").value=partLabel(suggestion.query);partSearchHints.clear();
 if(state.vehicle)search();else $("partSearch").focus();
}
const partSearchHints=bindPartSearchHints($("partSearch"),$("partSearchHints"),choosePartSuggestion);
$("partSearchForm").onsubmit=event=>{event.preventDefault();search();};
$("partSearch").addEventListener("input",()=>{$("searchFeedback").hidden=true;});
$("finder").addEventListener("change",()=>{$("searchFeedback").hidden=true;});
document.querySelectorAll(".quick-tags button").forEach(b=>b.onclick=()=>{$("partSearch").value=partLabel(b.dataset.part);search()});
$("browseCatalogueBtn").onclick=browseCatalogue;
document.querySelectorAll(".quality-toggle button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".quality-toggle button").forEach(x=>x.classList.remove("active"));b.classList.add("active");state.mode=b.dataset.mode;const q=$("partSearch").value.trim();if(q&&state.vehicle)renderLiveResults(q);else renderResults()});
const T={
 en:{
  accountEmail:"Email address",accountPassword:"Password",accountCode:"Verification code",accountCreate:"Create account",accountRecover:"Forgot password?",accountVerify:"I have a one-time code",accountBack:"Back to sign-in",
  vehicleExtras:"VIN, photo and extra details",vinCheck:"Check VIN",vinApply:"Use VIN vehicle details",partner:"Retailers & affiliates",
  browse:"Find parts",how:"How it works",garage:"Garage",saveGarage:"Save vehicle",
  heroTitle:"Find car parts.<br><em>Compare prices.</em>",
  heroText:"Choose your car, compare retailer offers and save your selection in the garage.",
  findPart:'Find a part <span aria-hidden="true">→</span>',seeHow:"How it works",
  startKnow:"Parts search",finderText:"Select your vehicle and enter the part you need.",
  vehicleHeading:"Select your vehicle",partHeading:"Search for a part",
  make:"Brand",model:"Model",series:"Generation / chassis code",year:"Year",engine:"Engine",body:"Body / variant",
  uploadTitle:"Upload a vehicle photo",uploadText:"Choose a photo with a readable VIN, such as a vehicle registration document.",
  choose:"Choose file",need:"What do you need?",search:"Search",partPlaceholder:"e.g. front brake pads, oil filter …",
  quickParts:"Popular searches",moreParts:"More part categories",catalogueParts:"Browse manufacturer catalogue",
  step1:"Select your vehicle",step1p:"The brand, generation and year identify your vehicle. The engine helps narrow down parts that vary by model.",
  step2:"Compare offers",step2p:"Compare retailers and check whether the manufacturer lists your vehicle for the part.",
  step3:"Save for later",step3p:"Save offers to your garage and open the retailer’s site to order.",
  fitmentQuestion:"What details help check fitment?",
  fitmentAnswer:"Depending on the part, look for the engine code, equipment code, installation side or the number on the old part. The search asks for specific details when needed."
 },
 de:{
  accountEmail:"E-Mail-Adresse",accountPassword:"Passwort",accountCode:"Verifizierungscode",accountCreate:"Konto erstellen",accountRecover:"Passwort vergessen?",accountVerify:"Ich habe einen Einmalcode",accountBack:"Zur Anmeldung",
  vehicleExtras:"Fahrgestellnummer, Foto und weitere Daten",vinCheck:"VIN jetzt prüfen",vinApply:"VIN-Fahrzeugdaten übernehmen",partner:"Händler & Affiliate",
  browse:"Teile finden",how:"So funktioniert’s",garage:"Garage",saveGarage:"Fahrzeug speichern",
  heroTitle:"Ersatzteile finden.<br><em>Preise vergleichen.</em>",
  heroText:"Wähle dein Auto, vergleiche Händlerangebote und speichere deine Auswahl in der Garage.",
  findPart:'Teil finden <span aria-hidden="true">→</span>',seeHow:"So funktioniert’s",
  startKnow:"Teilesuche",finderText:"Wähle dein Fahrzeug und gib ein, welches Teil du suchst.",
  vehicleHeading:"Fahrzeug auswählen",partHeading:"Ersatzteil suchen",
  make:"Marke",model:"Modell",series:"Baureihe / Typcode",year:"Baujahr",engine:"Motor",body:"Karosserie / Variante",
  uploadTitle:"Fahrzeugfoto hochladen",uploadText:"Wähle ein Foto mit lesbarer VIN, etwa ein Bild vom Fahrzeugschein.",
  choose:"Datei wählen",need:"Was brauchst du?",search:"Suchen",partPlaceholder:"z. B. Bremsbeläge vorne, Ölfilter …",
  quickParts:"Häufig gesucht",moreParts:"Weitere Teilekategorien",catalogueParts:"Herstellerkatalog ansehen",
  step1:"Fahrzeug auswählen",step1p:"Marke, Baureihe und Baujahr führen zur passenden Fahrzeugauswahl. Der genaue Motor hilft bei Teilen, die sich je nach Ausführung unterscheiden.",
  step2:"Angebote vergleichen",step2p:"Vergleiche Preise mehrerer Händler und prüfe, ob die Herstelleranwendung für dein Fahrzeug belegt ist.",
  step3:"Für später speichern",step3p:"Sammle Angebote in deiner Garage. Von dort gelangst du zum Händler, bei dem du bestellen kannst.",
  fitmentQuestion:"Welche Daten helfen beim Abgleich?",
  fitmentAnswer:"Je nach Teil sind Motorkennbuchstabe, Ausstattungscode, Einbauseite oder die Nummer auf dem Altteil hilfreich. Wenn Angaben fehlen, fragt die Suche gezielt danach."
 }
};
function updateThemeControl(){
 const button=$("themeBtn"),dark=document.body.classList.contains("dark"),de=state.lang==="de";
 button.firstElementChild.textContent=dark?"☀":"☾";
 button.querySelector("[data-theme-label]").textContent=dark?(de?"Hell":"Light"):(de?"Dunkel":"Dark");
 button.setAttribute("aria-label",de?"Dunkelmodus":"Dark mode");
 button.setAttribute("aria-pressed",String(dark));
}
$("themeBtn").onclick=()=>{
 const dark=document.body.classList.toggle("dark");
 storePreference("cp-dark",String(dark));updateThemeControl();
};
document.body.classList.toggle("dark",preference("cp-dark")==="true");
function refreshVehicleLanguage(){
 const english=state.lang==="en";
 for(const option of document.querySelectorAll("select option")){
  if(option.value==="__other")option.textContent=ui("Andere Baureihe eingeben","Enter generation manually");
  if(option.value==="__unknown")option.textContent=ui("Baureihe unbekannt","Generation unknown");
  if(option.value===MANUAL_ENGINE)option.textContent=ui(MANUAL_ENGINE,"Enter engine manually");
 }
 const title=$("confirmTitle");
 $("make").options[0].textContent=ui("Marke auswählen","Select brand");
 $("model").options[0].textContent=$("model").disabled?ui("Zuerst Marke wählen","Select brand first"):ui("Modell auswählen","Select model");
 $("series").options[0].textContent=$("series").disabled?ui("Zuerst Modell wählen","Select model first"):ui("Baureihe wählen","Select generation");
 $("year").options[0].textContent=ui("Baujahr wählen","Select year");
 $("engine").options[0].textContent=$("engine").disabled?ui("Zuerst Baureihe und Baujahr wählen","Select generation and year first"):ui("Motor auswählen","Select engine");
 if(!state.vehicle){
  title.textContent=ui("Noch kein Fahrzeug ausgewählt","No vehicle selected");
  $("confirmText").textContent=ui("Wähle Marke, Modell, Baureihe und Baujahr.","Choose a brand, model, generation and year.");
 }
 $("partSearchForm").setAttribute("aria-label",english?"Search for parts":"Ersatzteile suchen");
}
function applyLang(){
 const dictionary=T[state.lang],de=state.lang==="de";
 document.documentElement.lang=state.lang;
 document.querySelectorAll("[data-i18n]").forEach(el=>{el.innerHTML=dictionary[el.dataset.i18n];});
 document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>{el.placeholder=dictionary[el.dataset.i18nPlaceholder];});
 const button=$("langBtn");
 button.textContent=de?"EN":"DE";
 button.setAttribute("aria-label",de?"Switch to English":"Auf Deutsch wechseln");
 document.querySelectorAll("[data-part]").forEach(el=>{el.textContent=partLabel(el.dataset.part);});
 if($("searchBtn").disabled)$("searchBtn").textContent=de?"Suche …":"Searching …";
 for(const id of ["offerComparison","searchGuide","searchUnderstanding","partSearchHints"]){
  const panel=$(id);if(!panel?.hidden&&panel?.childElementCount)panel.refreshLanguage?.();
 }
 refreshVehicleLanguage();
 const status=$("catalogStatus").dataset.state;
 if(status)setCatalogStatus(status);
 if(state.vehicle&&["merchant","research","ready","loading"].includes(status)){
  const heading=$("resultsTitle"),vehicle=vehicleLabel(state.vehicle)+" · "+state.vehicle.year;
  heading.textContent=status==="loading"?ui("Suche für ","Searching for ")+vehicle:
   status==="research"&&$("searchUnderstanding").querySelector(".smart-search-choice")?
    ui("Suchbegriff für ","Clarify search term for ")+vehicle+ui(" präzisieren",""):
    ui("Teile für ","Parts for ")+vehicle;
 }
 if(!$("resultsGrid").querySelector("article")&&status==="initial")renderResults();
 document.dispatchEvent(new Event("partkryx:language"));
 updateThemeControl();
 storePreference("cp-lang",state.lang);
}
$("langBtn").onclick=()=>{state.lang=state.lang==="en"?"de":"en";applyLang();};
applyLang();

$("uploadBtn").onclick=()=>$("photoInput").click();document.querySelector(".upload-card").onclick=e=>{if(e.target.closest("button"))return;$("photoInput").click()};
let scanSequence=0;
let photoUrl="";
$("photoInput").onchange=async()=>{
 const file=$("photoInput").files[0];
 if(!file)return;
 const scan=++scanSequence;
 if(!file.type.startsWith("image/")||file.type==="image/svg+xml"){
  $("scanProgress").textContent="Wähle ein Bild mit lesbarer VIN.";
  return;
 }
 if(file.size>12*1024*1024){
  $("scanProgress").textContent="Wähle ein Foto mit höchstens 12 MB.";
  return;
 }
 if(photoUrl)URL.revokeObjectURL(photoUrl);
 photoUrl=URL.createObjectURL(file);
 const photo=document.createElement("img");
 photo.src=photoUrl;photo.alt="Fahrzeugfoto";
 $("preview").replaceChildren(photo);
 $("preview").style.display="block";
 $("scanProgress").textContent="Suche nach einer lesbaren VIN…";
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
   $("scanProgress").textContent="Keine lesbare VIN gefunden. Gib sie ein oder wähle das Fahrzeug manuell.";
   return;
  }
  $("vin").value=vin;
  markVinUnchecked();
  $("scanProgress").textContent="VIN aus dem Foto übernommen. Klicke auf „VIN jetzt prüfen“, wenn du die Fahrzeugdaten abgleichen möchtest.";
 }catch{
  if(scan===scanSequence)$("scanProgress").textContent="Das Bild konnte nicht gelesen werden. Wähle das Fahrzeug manuell.";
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
  if(p.make&&p.model&&p.year&&(!$("make").value||!$("model").value||!$("year").value)){
   await applyVinVehicleProfile(p,false);
  }
  if(token!==vinCheckSequence)return false;
  refreshVinComparison();
  $("scanProgress").textContent=vinResult.status==="matched"?
   "VIN-Stammdaten abgeglichen. Ersatzteile zusätzlich anhand Motor-/PR-Code prüfen.":
   "VIN nicht vollständig bestätigt. Marke, Modell, Baureihe und Baujahr mit Fahrzeugunterlagen abgleichen.";
  return vinResult.status==="matched";
 }catch(e){
  if(token!==vinCheckSequence)return false;
  vinResult={status:"unavailable",vin:local.vin,decoded:null,local,reason:""};
  $("scanProgress").textContent="VIN-Abfrage nicht möglich. Die Fahrzeugauswahl bleibt manuell nutzbar.";
  updateVinUI();
  return false;
 }
}
$("vinCheckBtn").onclick=()=>decodeVin($("vin").value);
$("vinApplyBtn").onclick=async()=>{
 if(!vinResult.decoded)return;
 await applyVinVehicleProfile(vinResult.decoded,true);
 refreshVinComparison();
 if(vinResult.status==="mismatch")show("Nicht alle VIN-Fahrzeugdaten sind in unserer Modellauswahl verfügbar.");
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
  garageMessage("Die Teileliste konnte im Browser nicht gespeichert werden.");
  return false;
 }
 savedParts=next;
 updateGarageCount();
 refreshSaveButtons();
 return true;
}
function garageMessage(message){
 const status=partsDialog.open&&$("modalContent").querySelector(".garage-status");
 if(status)status.textContent=message;
 else show(message);
}
function paintSaveButton(button,active){
 button.textContent=active?ui("✓ In der Garage","✓ In garage"):ui("+ In die Garage","+ Save to garage");
 button.classList.toggle("is-saved",active);
 button.setAttribute("aria-label",(active?"Garage öffnen · ":"In die Garage legen · ")+button.dataset.partName);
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
  if(savedParts.length>=200){show("Deine Garage ist voll. Entferne ein Teil, um ein neues zu speichern.");return;}
  if(saveGarageParts([...savedParts,item]))show(ui("Teil in deiner Garage gespeichert.","Part saved to your garage."));
 };
 return button;
}
function garageOfferActions(vehicle){
 return {saveControl:(row,url)=>{
  const lookup=row.offerLinkType==="lookup";
  const item=garageItem({...row,url:lookup?row.url:url,lookup,quantity:1},vehicle);
  return item?garageSaveButton(item):null;
 }};
}
function saveGarageVehicles(next){
 if(!storePreference(vehicleStorageKey,JSON.stringify(next))){
  garageMessage("Die Fahrzeuge konnten im Browser nicht gespeichert werden.");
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
  show(state.lang==="de"?"Fahrzeug bereits gespeichert.":"Vehicle already saved.");
  return;
 }
 if(saveGarageVehicles([...state.garage,vehicle]))show(state.lang==="de"?"Fahrzeug zur Garage hinzugefügt.":"Vehicle added to your garage.");
}

function updateGarageCount(){
 const count=$("garageCount");
 const total=garageTotals(savedParts).quantity;
 count.textContent=total;
 count.hidden=!total;
 $("garageBtn").setAttribute("aria-label",total?"Garage · "+total+(total===1?" gespeicherte Einheit":" gespeicherte Einheiten"):"Garage");
}

async function restoreGarage(vehicle){
 $("vin").value="";
 vinCheckSequence++;
 vinResult={status:"idle",vin:"",decoded:null,local:null,reason:""};
 $("make").value=vehicle.make;
 await loadModels();
 if($("make").value!==vehicle.make)return;
 $("model").value=vehicle.model;
 if(!$("model").value){
  closeModal();
  show(state.lang==="de"?"Dieses gespeicherte Modell ist gerade nicht verfügbar.":"This saved model is currently unavailable.");
  return;
 }
 await loadSeries(vehicle.series||"__unknown",String(vehicle.year));
 if($("make").value!==vehicle.make||$("model").value!==vehicle.model)return;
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
  summary.append(readout,node("span","garage-quantity-total",totals.quantity+(totals.quantity===1?" Einheit":" Einheiten")),
   node("small","garage-muted",note+(totals.pricedQuantity>0&&totals.pricedQuantity<totals.quantity?" · Summe ohne Einheiten mit offenem Preis":"")));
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
   catch{garageMessage("Die Fahrzeugauswahl konnte gerade nicht geladen werden.");}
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
  identity.append(node("h3","",vehicleLabel(vehicle)+" · "+vehicle.year),node("p","garage-muted",vehicle.engine||ui("Motor offen","Engine unspecified")));
  heading.append(identity,vehicleActions);group.append(heading);
  if(!items.length)group.append(node("p","garage-muted",ui("Noch keine Teile gespeichert.","No saved parts yet.")));
  for(const item of items){
   const line=node("article","garage-part"),info=node("div","garage-part-info");
   const pic=node("div","garage-part-photo");
   if(item.image){
    const photo=node("img");photo.src=item.image;photo.alt="";photo.loading="lazy";photo.referrerPolicy="no-referrer";
    photo.addEventListener("error",()=>photo.remove(),{once:true});pic.append(photo);
   }
   const link=node("a","garage-product-link",item.kind==="reference"?ui("Herstellerbeleg ↗","Manufacturer source ↗"):item.lookup?ui("Angebot suchen ↗","Find offer ↗"):ui("Zum Händler ↗","Open retailer ↗"));
   link.href=(item.lookup&&offerOpeningLink(item.name,item.merchant))||item.url;link.target="_blank";link.rel="noopener noreferrer";
   const seen=item.observedAt?" · Stand "+new Date(item.observedAt).toLocaleDateString("de-DE"):"";
   const price=item.price===null?ui("Preis beim Händler","Check retailer price"):garagePrice(item.price)+" je Angebot"+seen;
   const fitment=["catalogue_match","reference_match","application_found","cross_reference_found"].includes(item.fitment)
    ?ui("Herstelleranwendung dokumentiert","Manufacturer application documented"):ui("Passform prüfen","Check fitment");
   info.append(node("strong","",partLabel(item.name)),node("p","garage-muted",[item.sku,item.merchant].filter(Boolean).join(" · ")),
    node("p","garage-item-price",item.kind==="reference"?ui("Herstellerreferenz","Manufacturer reference"):price),node("small","garage-muted",fitment),link);
   if(item.price!==null&&item.quantity>1)info.append(node("small","garage-line-total",garagePrice(garageTotals([item]).subtotal)+" für "+item.quantity+" Einheiten"));
   const actions=node("div","garage-part-controls");
   if(item.kind==="product"){
    const quantity=node("select");quantity.setAttribute("aria-label","Menge für "+item.name+(item.merchant?" bei "+item.merchant:""));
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
   remove.type="button";remove.setAttribute("aria-label",item.name+" entfernen");
   remove.onclick=()=>{
    const current=readGarageParts(preference(partStorageKey,"[]"));
    if(saveGarageParts(current.filter(row=>row.id!==item.id)))openGarage({action:"remove"});
   };
   remove.dataset.garageAction="remove";remove.dataset.itemId=item.id;
   actions.append(remove);line.append(pic,info,actions);group.append(line);
  }
  const vehicleTotal=garageTotals(items).subtotal;
  if(groups.size>1&&vehicleTotal!==null){
   group.append(node("p","garage-subtotal","Zwischensumme für dieses Fahrzeug · "+garagePrice(vehicleTotal)));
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
updateGarageCount();
years();loadMakes();loadEngines();updateVinUI();renderResults();
