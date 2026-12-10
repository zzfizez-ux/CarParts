import {batterySearch,batterySpecifications,exhaustPart,requestedProduct} from "./product-kind.mjs?v=60";
import {camshaftPosition,electricDrive,hasPartNumber,isInternalEnginePart,partNumber,selectedEngineCode,seriesEvidence,seriesKey,transmissionConflict,words} from "./vehicle-fitment.mjs?v=73";
import {e92Camshaft} from "./e92-camshafts.mjs?v=68";

const limits = {battery_technology:3, battery_capacity:3, engine:160, engine_code:16, transmission:80, oe_number:40, axle:10, side:10, equipment_code:3, camshaft_position:8};
const enums = {battery_technology:["agm","efb"], axle:["front","rear"], side:["left","right"], camshaft_position:["intake","exhaust"]};
function detailError(key,message="Invalid search details"){
  return Object.assign(new Error(message),{field:key});
}
export function validateSearchDetails(input = {}) {
  if (!input || typeof input!=="object" || Array.isArray(input) || Object.keys(input).some(key=>!(key in limits)))
    throw new Error("Invalid search details");
  const result = {};
  for (const [key,value] of Object.entries(input)) {
    if (typeof value!=="string" || value.length>limits[key] ||
        !/^[\p{L}\p{N}\p{M} &'’.,+()#;:/_–—-]*$/u.test(value) || /\b[A-HJ-NPR-Z0-9]{17}\b/i.test(value))
      throw detailError(key);
    const text=value.normalize("NFKC").trim().replace(/\s+/g," ");
    if (!text) continue;
    if (enums[key] && !enums[key].includes(text)) throw detailError(key);
    if (key==="battery_capacity" && !/^[1-9][0-9]{0,2}$/.test(text)) throw detailError(key,"Ungültige Batteriekapazität");
    if (key==="equipment_code" && !/^[A-Z0-9]{3}$/i.test(text)) throw detailError(key,"Invalid equipment code");
    if (key==="engine_code" && !/^[A-Z0-9][A-Z0-9 .-]{1,15}$/i.test(text)) throw detailError(key,"Ungültiger Motorcode");
    if (key==="oe_number" && (!/^[A-Z0-9 ._/-]+$/i.test(text) || partNumber(text).length<4 || !/\d/.test(text)))
      throw detailError(key,"Invalid part number");
    result[key] = key==="equipment_code" || key==="engine_code" ? text.toUpperCase() : text;
  }
  return result;
}

export const effectiveVehicle = (vehicle,details={}) => ({...vehicle,engine:details.engine||vehicle.engine||""});

function position(text) {
  const value=words(text);
  return {
    axle:/\b(vorne|vorn|vorderachse|front)\b/.test(value) ? "front"
      : /\b(hinten|hinterachse|rear)\b/.test(value) ? "rear" : "",
    side:/\b(links|left)\b/.test(value) ? "left" : /\b(rechts|right)\b/.test(value) ? "right" : ""
  };
}
export function selectedDetails(term,details={}) {
  const selected=position(term);
  return {...details,axle:details.axle||selected.axle,side:details.side||selected.side};
}
export function requestConflicts(term,details={}) {
  const text=words(term),conflicts=[];
  const axes={front:/\b(vorne|vorn|vorderachse|front)\b/.test(text),rear:/\b(hinten|hinterachse|rear)\b/.test(text)};
  const sides={left:/\b(links|left)\b/.test(text),right:/\b(rechts|right)\b/.test(text)};
  if ((axes.front&&axes.rear) || (details.axle==="front"&&axes.rear) || (details.axle==="rear"&&axes.front)) conflicts.push("axle");
  if ((sides.left&&sides.right) || (details.side==="left"&&sides.right) || (details.side==="right"&&sides.left)) conflicts.push("side");
  const shaft=camshaftPosition(text);
  if (details.camshaft_position && shaft && details.camshaft_position!==shaft) conflicts.push("camshaft_position");
  return conflicts;
}

// An explicit reference must be visible in the source, or linked through a reviewed cross-reference.
export function matchesRequestedReference(text,requested,applications=[]) {
  if (!requested) return true;
  if (hasPartNumber(text,requested)) return true;
  const key=partNumber(requested);
  return applications.some(row=>[row.manufacturer_part_number,...(row.oe||[])].some(number=>partNumber(number)===key) &&
    (hasPartNumber(text,row.manufacturer_part_number)||(row.oe||[]).some(number=>hasPartNumber(text,number))));
}

export function conflictsWithApplications(text,excluded=[]) {
  return excluded.some(row=>[row.manufacturer_part_number,...(row.oe||[])].some(number=>hasPartNumber(text,number)));
}

export function filterProducts(products,applications,term,details={},excluded=[]) {
  if(requestConflicts(term,details).length)return [];
  return products.filter(product=>{
    if(batterySearch(term)&&(!requestedProduct(product.name,term)||!batterySpecifications(product.name+" "+(product.description||""),details,term)))return false;
    if(requestConflicts(searchTerm(term,details)+" "+product.name).length)return false;
    const shaft=camshaftPosition(term),offeredShaft=camshaftPosition(product.name);
    if (shaft && offeredShaft && shaft!==offeredShaft) return false;
    const identity=[product.name,product.sku,product.description,product.url].filter(Boolean).join(" ");
    if (transmissionConflict(identity, details.transmission)) return false;
    const matched=applications.filter(row=>(row.id===product.part_id && (product.evidence==="manufacturer"||product.evidence==="shopping")) ||
      (product.evidence==="shopping"&&row.id===product.reference_part_id&&(row.oe||[]).some(number=>hasPartNumber(identity,number))));
    return !conflictsWithApplications(identity,excluded) && matchesRequestedReference(identity,details.oe_number,matched);
  });
}

export function searchTerm(term,details={}) {
  if(requestConflicts(term,details).length)throw new Error("Einbaupositionen widersprechen sich. Bitte Suchbegriff und Zusatzangaben korrigieren.");
  const inferred=position(term);
  const extras=[];
  if (details.axle && !inferred.axle) extras.push(details.axle==="front"?"vorne":"hinten");
  if (details.side && !inferred.side) extras.push(details.side==="left"?"links":"rechts");
  if (details.camshaft_position && !camshaftPosition(term)) {
    extras.push(details.camshaft_position==="intake"?"Einlass":"Auslass");
  }
  return [term,...extras].join(" ");
}

export function equipmentCodes(notes) {
  const groups=String(notes||"").matchAll(/\bPR-Codes?:\s*([A-Z0-9, ]+)\./gi);
  return [...new Set([...groups].flatMap(group=>group[1].toUpperCase().split(/[,\s]+/).filter(v=>/^[A-Z0-9]{3}$/.test(v))))];
}

function fullyDocumentedOilFilter(row,vehicle){
  const application=row.fitment||{};
  // Apply the automatic match only where the catalogue records the exact
  // generation and engine, and the full year lies within the review window.
  return words(row.category)==="olfilter" &&
    application.source_kind==="manufacturer_application" &&
    application.series_keys?.includes(seriesKey(vehicle.make,vehicle.model,vehicle.series)) &&
    application.year_from>0 && application.year_to>0 &&
    vehicle.year>application.year_from && vehicle.year<application.year_to &&
    Boolean(row.engine_code) && selectedEngineCode(vehicle)===words(row.engine_code) &&
    !/\b(nur|ausser|bis|ersetzt|wahlweise|filtergehause|pr.codes?|bauzeit.*prufen)\b/i.test(words(application.notes));
}

export function assessApplication(row,vehicle,term,details={}) {
  const selected=selectedDetails(term,details),notes=String(row.fitment?.notes||""),codes=equipmentCodes(notes);
  const actual=position(row.part_name);
  const conflicts=requestConflicts(term,details);
  if (selected.axle && actual.axle && selected.axle!==actual.axle) conflicts.push("axle");
  if (selected.side && actual.side && selected.side!==actual.side) conflicts.push("side");
  if (selected.equipment_code && codes.length && !codes.includes(selected.equipment_code)) conflicts.push("equipment_code");
  const numbers=[row.manufacturer_part_number,...(row.oe||[])].map(partNumber);
  const referenceMatch=!!selected.oe_number && numbers.includes(partNumber(selected.oe_number));
  if (selected.oe_number && !referenceMatch) conflicts.push("oe_number");
  const applicationSeries=row.fitment?.series_keys;
  if (applicationSeries?.length?
      !applicationSeries.includes(seriesKey(vehicle.make,vehicle.model,vehicle.series)):
      seriesEvidence(vehicle,row.engine)==="conflict") conflicts.push("series");
  if (row.match!=="exact") conflicts.push("engine_unconfirmed");
  if (words(vehicle.make)==="ford" && /\bschaltgetriebe\b/.test(words(row.engine)) &&
      fordGearbox(details.transmission)==="auto") conflicts.push("transmission");
  const unresolved=[];
  if (selected.axle && !actual.axle) unresolved.push("axle");
  if (selected.side && !actual.side) unresolved.push("side");
  try { if(new URL(row.fitment?.source_url||row.source_url).protocol!=="https:") unresolved.push("source"); }
  catch { unresolved.push("source"); }
  if (codes.length && !selected.equipment_code) unresolved.push("equipment_code");
  const reviewed=e92Camshaft(vehicle,term,row.category,details);
  const exactCamshaft=reviewed?.ready && words(row.manufacturer)==="bmw" &&
    row.engine_code===reviewed.code && partNumber(row.manufacturer_part_number)===reviewed.number &&
    camshaftPosition(row.part_name)===reviewed.position;
  if (reviewed && !exactCamshaft) conflicts.push("camshaft_position");
  const resolved=!conflicts.length&&!unresolved.length;
  const catalogueMatch=exactCamshaft&&resolved;
  const manufacturerMatch=resolved&&fullyDocumentedOilFilter(row,vehicle);
  return {
    status:conflicts.length?"conflict":catalogueMatch?"catalogue_match":
      manufacturerMatch?"manufacturer_match":referenceMatch&&resolved?"reference_match":"application_found",
    conflicts,unresolved,equipment_codes:codes,reference_match:referenceMatch,
    label:catalogueMatch ? "Passform laut BMW-Teilekatalog bestätigt" :
      manufacturerMatch ? "Passform laut Herstellerkatalog bestätigt" :
      referenceMatch && resolved ? "Teilenummer und Herstelleranwendung stimmen überein"
      : "Herstelleranwendung gefunden · Ausführung abgleichen"
  };
}

export function filterApplications(rows,vehicle,term,details={}) {
  return rows.map(row=>({...row,assessment:assessApplication(row,vehicle,term,details)}))
    .filter(row=>!row.assessment.conflicts.some(key=>key!=="engine_unconfirmed"));
}

const camshaftOptions=[{value:"intake",label:"Einlass"},{value:"exhaust",label:"Auslass"}];
function verifiedCamshaftPlan(match,vehicle,term,details,applications,preflight) {
  const questions=[];
  if (!match.code || match.problem==="engine_code") questions.push({
    key:"engine_code",label:"Welcher Motor ist verbaut?",help:"Vergleiche den Motorcode mit deinen Fahrzeugunterlagen oder lass ihn von einer Werkstatt prüfen.",
    options:match.options,max_length:limits.engine_code,optional:false
  });
  if (!match.position || match.problem==="oe_number" && !camshaftPosition(term)) questions.push({
    key:"camshaft_position",label:"Einlass- oder Auslassnockenwelle?",help:"Für beide Einbaupositionen gibt es unterschiedliche BMW-Teilenummern.",
    options:camshaftOptions,max_length:limits.camshaft_position,optional:false
  });
  if (!match.ready && (!match.reference || match.problem==="oe_number")) questions.push({
    key:"oe_number",label:"Teilenummer vom vorhandenen Teil, falls bekannt",
    help:"Eine passende BMW-Teilenummer kann Einlass oder Auslass zuordnen. Der Motorcode bleibt für den Fahrzeugabgleich erforderlich.",
    max_length:limits.oe_number,optional:match.problem!=="oe_number",prominent:match.problem==="oe_number"
  });
  const confirmed=match.ready ? filterApplications(applications,vehicle,term,details)
    .filter(row=>row.assessment.status==="catalogue_match") : [];
  const status=confirmed.length?"catalogue_match":!match.ready?"needs_details":preflight?"ready_to_search":"needs_source";
  const position=camshaftOptions.find(option=>option.value===match.position)?.label;
  return {status,questions,matched_parts:confirmed.map(row=>row.id),requires_catalogue_match:true,
    english_message:confirmed.length ? "BMW "+match.model+" E92 · "+match.code+" · "+(match.position==="intake"?"Intake":"Exhaust")+" · BMW part number "+match.number+". This application uses your selected vehicle details and engine."
      : match.problem==="engine_code" ? "The engine code does not match the selected engine or year. Check your vehicle and engine code."
      : match.problem==="oe_number" ? "The catalogue does not confirm this part number for the selected engine and installation position. Check the number or change the position."
      : !match.ready ? "The BMW E92 "+match.model+" uses different camshafts. Add the details for a BMW catalogue cross-check."
      : preflight ? "Checking the BMW part number for the selected engine and installation position."
      : "No confirmed catalogue result for these details. Check the engine code and installation position or try again.",
    message:confirmed.length ? "BMW "+match.model+" E92 · "+match.code+" · "+position+" · BMW-Teilenummer "+match.number+". Die Zuordnung gilt für deine gewählten Fahrzeugdaten und den angegebenen Motor."
      : match.problem==="engine_code" ? "Der Motorcode passt nicht zur ausgewählten Motorisierung oder zum Baujahr. Prüfe die Fahrzeugauswahl und den Motorcode."
      : match.problem==="oe_number" ? "Für diese Teilenummer ist die gewählte Kombination aus Motor und Einbauposition im Katalog nicht bestätigt. Prüfe die Nummer oder ändere die Einbauposition."
      : !match.ready ? "Für den BMW E92 "+match.model+" gibt es unterschiedliche Nockenwellen. Ergänze die Angaben für den BMW-Katalogabgleich."
      : preflight ? "Die BMW-Teilenummer wird für den ausgewählten Motor und die Einbauposition mit dem Katalog abgeglichen."
      : "Für diese Angaben ist gerade kein bestätigter Katalogtreffer abrufbar. Prüfe Motorcode und Einbauposition oder versuche die Suche erneut."
  };
}

function fordGearbox(value) {
  const text=words(value);
  if (/\b(automatik|automatic|[4-9]at|cvt|dct|powershift)\b/.test(text)) return "auto";
  if (/\b(schaltgetriebe|manual|[4-9]mt)\b/.test(text)) return "manual";
  return "";
}

function fordFilterChoices(engine,engines) {
  const signature = value => {
    const text=words(value);
    return {
      size:text.match(/\b([1-3] \d{1,2})l?\b/)?.[1],
      family:text.match(/\b(ecoboost|ecoblue|tdci|duratec|ti vct)\b/)?.[1],
      power:Number(text.match(/\b(\d{2,3}) (?:ps|hp)\b/)?.[1]),
      hybrid:text.match(/\b(phev|fhev|mhev|48v)\b/)?.[1]?.replace("48v","mhev"),
      gearbox:fordGearbox(value)
    };
  };
  const selected=signature(engine);
  const code=words(engine);
  return engines.filter(({designation,engine_code})=>{
    const candidate=signature(designation);
    if (selected.gearbox==="auto" && candidate.gearbox==="manual") return false;
    if (/^[a-z0-9]{4,8}$/.test(code) && /\d/.test(code))
      return words(engine_code).split(" ").includes(code);
    return selected.size && selected.size===candidate.size &&
      (!selected.family || selected.family===candidate.family) &&
      (!selected.power || Math.abs(selected.power-candidate.power)<=1) &&
      (!selected.hybrid || selected.hybrid===candidate.hybrid);
  }).map(({designation})=>({value:designation,label:designation}));
}

export function searchPlan(vehicle,term,category,details={},engines=[],applications=[],{preflight=false}={}) {
  if(requestConflicts(term,details).length)return {status:"conflict",questions:[],matched_parts:[],message:"Einbaupositionen widersprechen sich. Bitte Suchbegriff und Zusatzangaben korrigieren."};
  const reviewed=e92Camshaft(vehicle,term,category,details);
  if (reviewed) return verifiedCamshaftPlan(reviewed,vehicle,term,details,applications,preflight);
  const selected=selectedDetails(term,details),type=words(category||term),questions=[];
  const mechanical=isInternalEnginePart(term,category), battery=batterySearch(term,category);
  const engine=String(details.engine||vehicle.engine||"");
  if ((mechanical||type==="olfilter") && electricDrive({...vehicle,engine})) return {status:"unsupported",questions:[],matched_parts:[],
    message:"Dieses Teil gehört zu einem Verbrennungsmotor. Wähle ein Bauteil für deinen Elektroantrieb."};
  const fordFilter=words(vehicle.make)==="ford" && ["olfilter","innenraumfilter"].includes(type);
  const ask=(key,label,help,options=[],optional=["oe_number","equipment_code","transmission","camshaft_position"].includes(key),prominent=false)=>
    questions.push({key,label,help,options,max_length:limits[key],optional,prominent});
  const engineDependent=mechanical||/^(olfilter|kraftstofffilter|turbolader|einspritzdusen|motorsteuergerat|getriebesteuergerat|getriebemechatronik)\b/.test(type);
  const namedSciroccoR=words(vehicle.make)==="volkswagen" && /\bscirocco r\b/.test(words(vehicle.model+" "+vehicle.series));
  if (!engine && !battery && !(namedSciroccoR&&exhaustPart(term,category))) {
    ask("engine","Genaue Motorisierung / Elektro-Variante","Motorcode und Leistung stehen z. B. in Fahrzeugunterlagen. Wähle nur die tatsächlich vorhandene Variante.",
      [...new Set(engines.map(row=>row.designation))].map(value=>({value,label:value})),!engineDependent);
  } else if (fordFilter && !engines.some(row=>words(row.designation)===words(engine))) {
    const options=fordFilterChoices(engine,engines);
    if(options.length)ask("engine","Ford-Motorisierung bestätigen",
      "Wähle die Variante mit der passenden Leistung und, falls angegeben, dem passenden Motorcode und Getriebe. Die Teilenummer brauchst du dafür nicht.",
      options);
  } else if (mechanical && !selectedEngineCode({...vehicle,engine})) {
    ask("engine","Motorcode, falls bekannt","Ein Motorcode aus den Fahrzeugunterlagen grenzt die passenden Motorenteile ein.",[],true,true);
  }
  if (/^nockenwelle\b/.test(type) && (details.camshaft_position||!camshaftPosition(term))) {
    ask("camshaft_position","Einlass oder Auslass?","Wähle die Einbaulage, falls du sie kennst.",camshaftOptions,true,true);
  }
  if (/brems|brake|stossdampfer|querlenker|radlager|antriebswelle|achse/.test(type) && !selected.axle)
    ask("axle","Vorder- oder Hinterachse?","Die Einbauposition unterscheidet die Ausführungen.",[{value:"front",label:"Vorne"},{value:"rear",label:"Hinten"}],
      type==="bremsscheiben",type==="bremsscheiben");
  if (type==="niveausensor" && !selected.axle)
    ask("axle","Wo sitzt der Niveausensor?","Die Einbauposition grenzt die Auswahl ein.",[{value:"front",label:"Vorne"},{value:"rear",label:"Hinten"}],true);
  if (/spiegel|scheinwerfer|ruckleucht|querlenker|antriebswelle|spurstangenkopf/.test(type) && !selected.side)
    ask("side","Linke oder rechte Fahrzeugseite?","Links und rechts werden in Fahrtrichtung angegeben.",[{value:"left",label:"Links"},{value:"right",label:"Rechts"}]);
  if (/getriebe|kupplungsaktuator|transmission/.test(type))
    ask("transmission","Getriebeart oder Getriebecode, falls bekannt","Zum Beispiel Automatik, DSG, DQ250 oder ZF 6HP21. Bekannte Angaben aus deinen Unterlagen helfen, die Ausführung einzugrenzen. Du kannst das Feld frei lassen.");
  if (battery) {
    ask("battery_technology","Batterietyp, falls bekannt","Steht auf der bisherigen Batterie oder in der Fahrzeugvorgabe.",
      [{value:"agm",label:"AGM"},{value:"efb",label:"EFB"}],true,true);
    ask("battery_capacity","Kapazität in Ah, falls bekannt","Gib nur die Zahl ein, zum Beispiel 70.",[],true,true);
  }
  if (preflight) return {status:questions.some(question=>!question.optional)?"needs_details":"ready_to_search",questions};
  const eligible=filterApplications(applications,vehicle,term,details);
  const conditionalEngineOptions=eligible.filter(row=>row.match==="conditional"&&row.engine_code)
    .map(row=>({value:row.engine,label:row.engine}));
  if(engine&&!selectedEngineCode(vehicle)&&conditionalEngineOptions.length&&!questions.some(question=>question.key==="engine")&&
      !eligible.some(row=>row.match==="exact")){
    const options=[...new Map(conditionalEngineOptions.map(option=>[option.value,option])).values()];
    ask("engine","Motorcode aus dem Herstellerkatalog abgleichen",
      "Suche den Motorkennbuchstaben in den Serviceunterlagen oder lass ihn anhand der FIN beim Hersteller prüfen. Wähle die Angabe, die tatsächlich zum Fahrzeug gehört.",
      options,true,true);
  }
  const codes=[...new Set(eligible.flatMap(row=>row.assessment.equipment_codes))];
  if (codes.length && !selected.equipment_code)
    ask("equipment_code","Ausstattungscode (PR-Code), falls bekannt",
      "Schau auf den Fahrzeugdatenträger in den Serviceunterlagen. Eine Werkstatt oder der Fahrzeughersteller kann die Ausstattungsdaten zur FIN abgleichen.");
  if (!selected.oe_number && !eligible.some(row=>row.assessment.status==="reference_match"))
    ask("oe_number","Teilenummer, falls bereits vorhanden","Optional: Eine Original- oder Herstellerteilenummer kann den Abgleich ergänzen. Du musst dafür keine Nummer suchen oder ein Teil ausbauen.");
  const manufacturerMatches=eligible.filter(row=>row.assessment.status==="manufacturer_match");
  const confirmed=eligible.filter(row=>row.assessment.status==="reference_match");
  const needsAnswers=questions.some(question=>!question.optional);
  const hasApplication=eligible.some(row=>row.match==="exact");
  return {
    status:manufacturerMatches.length?"manufacturer_match":confirmed.length?"reference_match":needsAnswers?"needs_details":hasApplication?"application_found":"needs_source",
    questions,matched_parts:[...manufacturerMatches,...confirmed].map(row=>row.id),
    message:manufacturerMatches.length?"Der Hersteller führt den Artikel für die gewählte Baureihe, den Motorcode und das Baujahr auf."
      : confirmed.length?"Teilenummer und dokumentierte Motoranwendung stimmen überein. Weitere Ausstattungsbedingungen im Herstellerbeleg prüfen."
      : needsAnswers?"Ergänze die bekannten Fahrzeugangaben für genauere Treffer. Eine Teilenummer musst du nicht kennen."
      : hasApplication?"Herstelleranwendungen zu deinen Fahrzeugangaben gefunden. Offene Ausstattungsbedingungen stehen bei den Treffern. Eine Teilenummer ist für die Suche nicht nötig."
      : "Öffne „Passform prüfen“ beim Angebot. Dort steht, welche Fahrzeugdaten du abgleichen oder hier ergänzen kannst."
  };
}
