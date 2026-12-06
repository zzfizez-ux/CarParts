import {englishPartLabels} from "./supabase/functions/live-web-search/part-search.mjs?v=67";

export const isEnglish=()=>typeof document!=="undefined"&&document.documentElement?.lang==="en";
export const ui=(de,en)=>isEnglish()?en:de;
export const numberLocale=()=>ui("de-DE","en-GB");

const translations=new WeakMap();

// Bind generated text to the current language without rebuilding its controls.
export function uiText(element,translate){
 if(!element)return;
 if(typeof translate==="function"){
  translations.set(element,translate);
  element.setAttribute("data-ui-text","");
  element.textContent=translate();
 }else{
  translations.delete(element);
  element.removeAttribute("data-ui-text");
  element.textContent=translate??"";
 }
}

export function refreshUiText(root=document){
 for(const element of root.querySelectorAll("[data-ui-text]")){
  const translate=translations.get(element);
  if(translate)element.textContent=translate();
 }
}

export function localizeStatic(dictionary,root=document){
 for(const element of root.querySelectorAll("[data-i18n], [data-i18n-html], [data-i18n-placeholder], [data-i18n-aria], [data-i18n-content]")){
  if(Object.hasOwn(dictionary,element.dataset.i18n))element.textContent=dictionary[element.dataset.i18n];
  if(Object.hasOwn(dictionary,element.dataset.i18nHtml))element.innerHTML=dictionary[element.dataset.i18nHtml];
  for(const [key,attribute] of [["i18nPlaceholder","placeholder"],["i18nAria","aria-label"],["i18nContent","content"]]){
   if(Object.hasOwn(dictionary,element.dataset[key]))element.setAttribute(attribute,dictionary[element.dataset[key]]);
  }
 }
}

const presentationTerms={
 "Starterbatterie":"Starter battery","Scheibe":"Disc","Bremsbelag":"Brake pad",
 "Bremsscheibe":"Brake disc","Bremssattel":"Brake caliper",
 "Hinterachse":"rear axle","Vorderachse":"front axle","hinten":"rear","vorne":"front","links":"left","rechts":"right",
 "oben":"upper","unten":"lower","Einlass":"intake","Auslass":"exhaust","Sparpaket":"bundle","Satz":"set",
 "Stück":"unit","belüftet":"ventilated","lackiert":"coated",
};
function phraseTranslator(entries){
 const map=new Map(entries.map(([source,target])=>[source.toLowerCase(),target]));
 const escaped=phrase=>phrase.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const pattern=new RegExp("(?<![\\p{L}\\p{N}])(?:"+[...map.keys()].sort((a,b)=>b.length-a.length).map(escaped).join("|")+")(?![\\p{L}\\p{N}])","giu");
 return text=>text.replace(pattern,part=>map.get(part.toLowerCase())||part);
}
const toEnglish=phraseTranslator([...Object.entries(englishPartLabels),...Object.entries(presentationTerms),
 ["für","for"],["ab","from"],["bis","to"],["voll","solid"],["Steuergerät, Automatikgetriebe","Automatic transmission control unit"],
 ["Nockenwellen","Camshafts"],["Bremsklötze","Brake pads"],["Heckleuchte","Tail light"],["Pollenfilter","Cabin filter"],
 ["Motorölfilter","Engine oil filter"],["Ölfiltereinsatz","Oil filter element"],["Motorluftfilter","Engine air filter"],
 ["Luftfiltereinsatz","Air filter element"],["Bremsscheibensatz","Brake disc set"],["Bremsbelagsatz","Brake pad set"],
 ["Starter-Batterie","Starter battery"],["Ladesteckerverriegelung","Charge port lock"],["Wischerblätter","Wiper blades"],
 ["Motorsteuerung","Engine control unit"],["Getriebesteuerung","Transmission control unit"],["Sportauspuff","Sports exhaust"],
 ["Auspuffanlage","Exhaust system"],["Außenspiegelglas","Door mirror glass"],["Scheinwerfergehäuse","Headlight housing"],
 ["Schraubenfeder","Coil spring"],["Lenksäulensteuergerät","Steering column module"],["Wischermotor","Wiper motor"]]);
const toGerman=phraseTranslator([...Object.entries(englishPartLabels),...Object.entries(presentationTerms)].map(([de,en])=>[en,de])
 .concat([["brake rotors","Bremsscheiben"],["brake rotor","Bremsscheibe"],["automatic transmission control module","Automatikgetriebesteuergerät"],
 ["camshafts","Nockenwellen"],["HV battery","Hochvoltbatterie"],["oil filters","Ölfilter"],["air filters","Luftfilter"],
 ["charging port actuator","Ladebuchsenverriegelung"],["pollen filter","Innenraumfilter"],
 ["engine oil filter","Motorölfilter"],["oil filter element","Ölfiltereinsatz"],["engine air filter","Motorluftfilter"],
 ["air filter element","Luftfiltereinsatz"],["brake disc set","Bremsscheibensatz"],["brake pad set","Bremsbelagsatz"],
 ["sports exhaust","Sportauspuff"],["headlight housing","Scheinwerfergehäuse"]]));
export function partLabel(text){
 return typeof text==="string"?(isEnglish()?toEnglish(text):toGerman(text)):text;
}

// Keep vehicle names and codes intact. Translate only body-style terminology.
const bodyStyles=[
 ["Limousine","Sedan"],["Kombi","Estate"],["Schrägheck","Hatchback"],["Kleinbus","Minibus"],
 ["Stufenheck","Saloon"],["Lieferwagen","Panel van"],["Langversion","Long wheelbase"],["Kurzversion","Short wheelbase"],["5-Türer","5 doors"],["3-Türer","3 doors"],
 ["4-Türer","4 doors"],["2-Türer","2 doors"],["Elektro","Electric"],["Benzin","Petrol"],
];
const vehicleEn=phraseTranslator(bodyStyles);
const vehicleDe=phraseTranslator([...bodyStyles.map(([de,en])=>[en,de]),["Wagon","Kombi"],["Station wagon","Kombi"],
 ["5 door","5-Türer"],["3 door","3-Türer"],["Convertibile","Cabriolet"],["Convertible","Cabriolet"]]);
export const vehicleOptionLabel=text=>typeof text==="string"?(isEnglish()?vehicleEn(text):vehicleDe(text)):text;

export function restorePagePreferences(){
 try{
  const theme=localStorage.getItem("cp-dark");
  if(theme!==null)document.documentElement.dataset.theme=theme==="true"?"dark":"light";
  else delete document.documentElement.dataset.theme;
  document.documentElement.lang=localStorage.getItem("cp-lang")==="en"?"en":"de";
 }catch { /* The page defaults remain available without browser storage. */ }
}
