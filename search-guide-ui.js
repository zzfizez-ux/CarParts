import {ui,isEnglish,partLabel} from "./ui-language.js";
const labels = {
  "Passende Suchbegriffe": "Suggested search terms",
  "Vorne": "Front",
  "Hinten": "Rear",
  "Links": "Left",
  "Rechts": "Right",
  "Einlass": "Intake",
  "Auslass": "Exhaust",
  "Welcher Motor ist verbaut?": "Which engine is fitted?",
  "Einlass- oder Auslassnockenwelle?": "Intake or exhaust camshaft?",
  "Teilenummer vom vorhandenen Teil, falls bekannt": "Existing part number, if known",
  "Genaue Motorisierung / Elektro-Variante": "Exact engine or electric drivetrain",
  "Ford-Motorisierung bestätigen": "Confirm Ford engine",
  "Motorcode, falls bekannt": "Engine code, if known",
  "Einlass oder Auslass?": "Intake or exhaust?",
  "Vorder- oder Hinterachse?": "Front or rear axle?",
  "Wo sitzt der Niveausensor?": "Where is the ride-height sensor?",
  "Linke oder rechte Fahrzeugseite?": "Left or right side?",
  "Getriebeart oder Getriebecode, falls bekannt": "Transmission type or code, if known",
  "Batterietyp, falls bekannt": "Battery type, if known",
  "Kapazität in Ah, falls bekannt": "Capacity in Ah, if known",
  "Ausstattungscode (PR-Code), falls bekannt": "Equipment code (PR code), if known",
  "Teilenummer, falls bereits vorhanden": "Part number, if you have it"
};
const englishHelp = {
 engine:"Use the engine code and power from your vehicle documents.",
 engine_code:"Check the engine code in your vehicle documents or ask a workshop.",
 camshaft_position:"The part number can differ by installation position.",
 oe_number:"If available, enter the number from the original part or manufacturer.",
 equipment_code:"Provide an equipment code if you already know it.",
 axle:"The axle determines which version is needed.",
 side:"Left and right are given in the direction of travel.",
 transmission:"Enter the type or code from your documents, for example DSG or DQ250.",
 battery_technology:"Check the current battery label or the vehicle specification.",
 battery_capacity:"Enter the capacity in amp-hours, for example 70."
};
const englishMessage = {
 catalogue_match:"The BMW parts catalogue lists the application for your vehicle and engine. Check the linked part number.",
 reference_match:"The part number matches the documented engine application. Check the manufacturer for any remaining conditions.",
 application_found:"Manufacturer applications were found. Check the offers for any remaining equipment requirements.",
 needs_details:"Add the vehicle details you know for more precise results. A part number is optional unless needed to distinguish the exact variant.",
 needs_source:"We’ll search using your vehicle details. A part number is optional. Fitment remains unconfirmed until supported by manufacturer evidence.",
 unsupported:"This part belongs to a combustion engine. Choose a part for your electric drivetrain.",
 conflict:"The installation positions conflict. Check the search term and extra details."
};
// The form changes search criteria, never the evidence status of a part by itself.
export function renderSearchGuide(container,plan,details,onApply,{onSkip}={}) {
  container.refreshLanguage=()=>{
    const draft={...details};
    for(const field of container.querySelectorAll("input[name],select[name]"))draft[field.name]=field.value;
    const expanded=container.querySelector("details")?.open;
    renderSearchGuide(container,plan,details,onApply,{onSkip});
    for(const field of container.querySelectorAll("input[name],select[name]"))field.value=draft[field.name]||"";
    if(expanded&&container.querySelector("details"))container.querySelector("details").open=true;
  };
  container.replaceChildren();
  container.hidden=!plan;
  if (!plan) return;
  const heading=document.createElement("h3");
  heading.textContent=plan.status==="catalogue_match" ? ui("Passform laut BMW-Teilekatalog bestätigt","Fitment confirmed by the BMW parts catalogue") : plan.status==="reference_match" ? ui("Abgleich mit Herstellerdaten","Manufacturer cross-check") : plan.status==="application_found" ? ui("Gefundene Herstelleranwendungen","Manufacturer applications") : plan.status==="needs_source" ? ui("Recherche zu deinem Fahrzeug","Research for your vehicle") : plan.status==="unsupported" ? ui("Bauteil für Verbrennungsmotor","Combustion engine part") : ui("Welche Ausführung brauchst du?","Which version do you need?");
  const intro=document.createElement("p");
  intro.textContent=(isEnglish()?englishMessage[plan.status]:plan.message)||ui("Ergänze bekannte Angaben für genauere Treffer. Unbekannte Angaben bitte frei lassen.","Add the details you know for more precise results. Leave unknown fields blank.");
  container.append(heading,intro);
  if (Object.keys(details).length) {
    const reset=document.createElement("button");reset.type="button";reset.className="search-guide-skip search-guide-reset";
    reset.textContent=ui("Zusatzangaben zurücksetzen","Reset extra details");reset.onclick=()=>onApply({});container.append(reset);
  }
  if (!plan.questions?.length) return;
  const form=document.createElement("form");
  form.className="search-guide-form";
  const advanced=document.createElement("details");advanced.className="search-guide-advanced";
  const summary=document.createElement("summary");summary.textContent=ui("Weitere Angaben ergänzen (optional)","Add extra details (optional)");advanced.append(summary);
  const visible=question=>question.prominent||!question.optional&&!["oe_number","equipment_code"].includes(question.key);
  for (const question of plan.questions) {
    const label=document.createElement("label"),title=document.createElement("span"),help=document.createElement("small");
    title.textContent=isEnglish()?labels[question.label]||question.label:question.label;
    help.textContent=isEnglish()?englishHelp[question.key]||"":question.help;
    let field;
    if (question.options?.length) {
      field=document.createElement("select");
      field.add(new Option(ui("Unbekannt / bitte auswählen","Unknown / select an option"),""));
      for (const option of question.options) field.add(new Option(isEnglish()?labels[option.label]||partLabel(option.label):option.label,option.value));
    } else {
      field=document.createElement("input");field.type="text";field.maxLength=question.max_length||40;
      field.autocomplete="off";
    }
    field.name=question.key;field.value=details[question.key]||"";
    const id="search-guide-"+question.key;
    field.id=id;label.htmlFor=id;help.id=id+"-help";field.setAttribute("aria-describedby",help.id);
    label.append(title,field,help);
    if(visible(question))form.append(label);else advanced.append(label);
  }
  if(advanced.children.length>1)form.append(advanced);
  const notice=document.createElement("p");notice.setAttribute("role","status");
  const submit=document.createElement("button");submit.type="submit";submit.className="primary-btn";submit.textContent=ui("Angaben prüfen und erneut suchen","Check details and search again");
  if(!plan.questions.some(visible)){
    submit.textContent=ui("Zusatzangaben anwenden","Apply extra details");advanced.append(notice,submit);
  }else form.append(notice,submit);
  form.onsubmit=async event=>{
    event.preventDefault();
    const next={...details};
    for (const question of plan.questions) {
      const value=form.elements.namedItem(question.key).value.trim();
      if(value)next[question.key]=value;else delete next[question.key];
    }
    if(JSON.stringify(next)===JSON.stringify(details)){notice.textContent=ui("Ergänze bitte eine bekannte Angabe oder recherchiere mit den vorhandenen Daten weiter.","Add a detail you know or continue with the current details.");return;}
    submit.disabled=true;notice.textContent=ui("Angaben werden geprüft…","Checking details…");
    try {await onApply(next);}catch(error){notice.textContent=(!isEnglish()&&error.message)||ui("Angaben konnten nicht übernommen werden.","Could not apply the details.");submit.disabled=false;}
  };
  container.append(form);
  if(onSkip && plan.status==="needs_details"){
    const skip=document.createElement("button");skip.type="button";skip.className="search-guide-skip";skip.textContent=ui("Mit vorhandenen Angaben recherchieren","Search with current details");
    skip.onclick=()=>onSkip();container.append(skip);
  }
}
