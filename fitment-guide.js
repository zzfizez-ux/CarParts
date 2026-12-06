import {ui,uiText,vehicleOptionLabel} from "./ui-language.js?v=68";
import {hasFitmentEvidence} from "./offer-comparison.js?v=71";
import {equipmentCodes,selectedDetails} from "./supabase/functions/live-web-search/search-guide.mjs?v=71";
import {batterySearch} from "./supabase/functions/live-web-search/product-kind.mjs?v=68";
import {camshaftPosition,words} from "./supabase/functions/live-web-search/vehicle-fitment.mjs?v=68";

const exact = ["reference_match","catalogue_match","manufacturer_match"];

export function confirmedFitment(row) {
 return hasFitmentEvidence(row) && !!row.sku && !row.unresolved?.length && exact.includes(row.fitment);
}

export function withVehicleFitment(row,vehicle) {
 if (!vehicle) return row;
 const missing=["series","engine"].filter(field=>!vehicle[field]);
 return missing.length ? {...row,unresolved:[...new Set([...(row.unresolved||[]),...missing])]} : row;
}

const mismatches=row=>(row.conflicts||[]).filter(key=>key!=="engine_unconfirmed");
export function fitmentState(row) {
 return mismatches(row).length ? "conflict" : confirmedFitment(row) ? "confirmed" : "check";
}

export function fitmentLabel(row) {
 if(mismatches(row).length)return ui("Passt nicht zu deiner Auswahl","Does not fit your selection");
 if(confirmedFitment(row))return row.fitment==="catalogue_match"
  ? ui("Passform laut BMW-Teilekatalog bestätigt","Fitment confirmed by the BMW parts catalogue")
  : ui("Passform laut Hersteller bestätigt","Fitment confirmed by the manufacturer source");
 if(hasFitmentEvidence(row))return row.fitment==="cross_reference_found"
  ? ui("Passform offen · OE-Referenz belegt","Fitment unconfirmed · OE reference documented")
  : ui("Passform offen · Herstellerdaten vorhanden","Fitment unconfirmed · manufacturer data available");
 return ui("Passform nicht bestätigt","Fitment unconfirmed");
}

const detailNames=()=>({
 axle:ui("Achse","Axle"), side:ui("Einbauseite","Installation side"),
 source:ui("Herstellerbeleg","Manufacturer source"), equipment_code:ui("Ausstattungscode","Equipment code"),
 engine:ui("Motorisierung","Engine variant"), engine_code:ui("Motorcode","Engine code"),
 engine_unconfirmed:ui("Motorisierung","Engine variant"), camshaft_position:ui("Einlass oder Auslass","Intake or exhaust"),
 series:ui("Baureihe","Generation"), year:ui("Baujahr","Model year"), transmission:ui("Getriebe","Transmission"),
 build_date:ui("Produktionsdatum","Build date"),
 oe_number:ui("Teilenummer","Part number")
});

function namedFields(fields) {
 const names=detailNames();
 return [...new Set(fields.map(field=>names[field]).filter(Boolean))].join(", ");
}

export function createFitmentStatus(row) {
 const status=document.createElement("div");
 status.className="fitment-status";
 status.dataset.fitmentState=fitmentState(row);
 const label=document.createElement("strong");
 uiText(label,()=>fitmentLabel(row));
 status.append(label);
 if(status.dataset.fitmentState!=="confirmed"){
  const next=document.createElement("span");
  uiText(next,()=>{
   const conflicts=namedFields(mismatches(row));
   const open=namedFields([...(row.unresolved||[]),...(row.conflicts||[])]);
   if(mismatches(row).length)return conflicts
    ? ui("Abweichung bei ","Mismatch in ")+conflicts+ui(". Prüfe die Angaben vor der Bestellung.",". Check the details before ordering.")
    : ui("Die Angaben widersprechen der Fahrzeugauswahl.","The listing conflicts with your vehicle selection.");
   return open ? ui("Vor der Bestellung abgleichen · ","Check before ordering · ")+open
    : ui("Vergleiche Fahrzeugliste und OE-Nummer vor der Bestellung.","Compare the vehicle list and OE number before ordering.");
  });
  status.append(next);
 }
 return status;
}

function vehicleText(vehicle) {
 const {make,model,series,year,engine}=vehicle;
 const generation=series && (words(series)===words(model) || words(series).startsWith(words(model)+" "))
  ? series : [model,series].filter(Boolean).join(" ");
 return [[make,vehicleOptionLabel(generation)].filter(Boolean).join(" "),year,vehicleOptionLabel(engine)].filter(Boolean).join(" · ");
}

export function createFitmentGuide(row={}, {vehicle={},term="",details={}}={}) {
 const panel=document.createElement("details");
 panel.className="fitment-guide";
 const add=(parent,tag,copy)=>{
  const node=document.createElement(tag);
  uiText(node,copy);
  parent.append(node);
 };
 add(panel,"summary",()=>ui("Passform prüfen","Check fitment"));
 if(vehicle.make && vehicle.model) add(panel,"p",()=>ui("Dein Fahrzeug · ","Your vehicle · ")+vehicleText(vehicle));
 const selected=selectedDetails(term,details);
 const shaft=selected.camshaft_position||camshaftPosition(term);
 const position=[
  selected.axle==="front"?["Vorderachse","Front axle"]:selected.axle==="rear"?["Hinterachse","Rear axle"]:null,
  selected.side==="left"?["Links in Fahrtrichtung","Left in direction of travel"]:selected.side==="right"?["Rechts in Fahrtrichtung","Right in direction of travel"]:null,
  shaft==="intake"?["Einlass","Intake"]:shaft==="exhaust"?["Auslass","Exhaust"]:null
 ].filter(Boolean);
 if(position.length) add(panel,"p",()=>ui("Gesuchte Einbauposition · ","Requested position · ")+position.map(pair=>ui(...pair)).join(" · "));
 const extraFields=["engine_code","transmission","equipment_code","oe_number"].filter(field=>selected[field]);
 if(extraFields.length) add(panel,"p",()=>{
  const labels=detailNames();
  return extraFields.map(field=>labels[field]+" · "+selected[field]).join(" / ");
 });
 const openFields=[...new Set([...(row.unresolved||[]),...(row.conflicts||[])])];
 if(namedFields(openFields)) add(panel,"p",()=>ui("Gezielt abgleichen · ","Check these details · ")+namedFields(openFields));
 if(row.oeNumbers?.length) add(panel,"p",()=>ui("OE-Referenzen aus dem Katalog · ","OE references from the catalogue · ")+row.oeNumbers.join(", "));
 const codes=equipmentCodes(row.condition);
 if(codes.length) add(panel,"p",()=>ui("Im Herstellerbeleg genannte PR-Codes · ","PR codes listed in the manufacturer source · ")+codes.join(", "));
 const steps=document.createElement("ol");
 panel.append(steps);
 add(steps,"li",()=>confirmedFitment(row)
  ? ui("Öffne den Herstellerbeleg und prüfe, ob das Händlerangebot exakt die zugeordnete Teilenummer führt.",
       "Open the manufacturer source and check that the retailer lists the exact matched part number.")
  : ui("Öffne beim Händler die Fahrzeugliste und gleiche Baureihe, Baujahr und genaue Motorisierung ab. Wenn ein Bauzeitraum angegeben ist, prüfe das Produktionsdatum.",
       "Open the retailer’s vehicle list and check the generation, model year and exact engine. Check the build date if a production range is listed."));
 add(steps,"li",()=>ui(
  "Vergleiche die OE-Nummer des Originalteils mit den OE-Referenzen im Angebot. Frage bei einer abweichenden Nummer nach einer dokumentierten Ersatznummer.",
  "Compare the original part’s OE number with the offer’s OE references. Ask for a documented superseding number if they differ."
 ));
 const part=words([term,row.name].filter(Boolean).join(" "));
 add(steps,"li",()=>batterySearch(part)
  ? ui("Gleiche Batterietyp, Spannung, Kapazität, Maße und Polanordnung mit der Fahrzeugvorgabe ab.",
       "Check battery type, voltage, capacity, dimensions and terminal layout against the vehicle specification.")
  : /brems|brake/.test(part)
  ? ui("Prüfe Vorder- oder Hinterachse sowie Bremssystem und Maße. Gleiche einen angegebenen PR-Code mit deiner Ausstattung ab.",
       "Check the front or rear axle, brake system and dimensions. Match any listed PR code to your equipment.")
  : ui("Vergleiche die angegebenen Einschränkungen, etwa Einbauseite, Getriebecode oder Ausstattung.",
       "Check any listed restrictions, such as installation side, transmission code or equipment."));
 add(panel,"p",()=>ui(
  "Fehlt ein eindeutiger Beleg, lass dir die Passform für dieses Angebot anhand der FIN (Feld E im Fahrzeugschein) vom Händler oder einer Werkstatt bestätigen.",
  "If the information is inconclusive, ask the retailer or a workshop to check this exact offer using the VIN (field E on a German registration certificate)."
 ));
 return panel;
}
