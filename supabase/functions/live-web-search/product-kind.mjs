import {isInternalEnginePart,words} from "./vehicle-fitment.mjs";
export function batterySearch(term, category = "") {
 return /^(?:batterie|starterbatterie|autobatterie|12\s*v batterie|car battery)\b/.test(words(category||term));
}

export function batteryCriteria(term, details = {}) {
 const query=words(term);
 return {
  technology:details.battery_technology || query.match(/\b(agm|efb)\b/)?.[1],
  capacity:details.battery_capacity || query.match(/\b([1-9]\d{0,2})\s*ah\b/)?.[1],
  voltage:query.match(/\b(12|16|24|48)\s*v\b/)?.[1]
 };
}

export function batterySpecifications(text, details = {}, term = "") {
 const title=words(text);
 const {technology,capacity,voltage}=batteryCriteria(term,details);
 return (!technology || (" "+title+" ").includes(" "+technology+" ")) &&
  (!capacity || [...title.matchAll(/\b(\d{1,3})\s*ah\b/g)].some(match=>match[1]===capacity)) &&
  (!voltage || [...title.matchAll(/\b(\d{1,2})\s*v\b/g)].some(match=>match[1]===voltage));
}

export function exhaustPart(term, category = "") {
 const type=words(category||term).split(" ")[0];
 if(["auspuff","endschalldampfer","mittelschalldampfer","abgasanlage"].includes(type))return type;
 return "";
}

// Category pages include accessories and repair tools. They are not the requested assembly.
export function requestedProduct(name,term,category=""){
 const query=words(category||term),title=words(name);
 if(isInternalEnginePart(term,category)&&/\b(?:\w*werkzeug\w*|\w*lehre|werkzeugsatz|fixierdorn|arretierdorn|tool|tools|repair service|reparaturservice)\b/.test(title))return false;
 if(/^(?:nockenwelle(?:n)?|nockenwellenmodul|camshaft)\b/.test(query)){
  if(/\b(?:\w*(?:wellensensor|wellensimmerring|deckel|wellenstopfen)|wellendichtring|ventilhaubendichtung|sensor|dichtring|versteller|lagerbock|zahnrad|schraube|sprocket|position sensor|seal|gasket)\b/.test(title))return false;
 }
 if(/^(?:kurbelwelle(?:n)?|crankshaft)\b/.test(query)&&/\b(?:\w*(?:wellensensor|wellensimmerring)|wellendichtring|riemenscheibe|schwingungsdampfer|sensor|bearings?|seal|pulley)\b/.test(title))return false;
 if(/^kolben\b/.test(query)&&/\b(?:bremssattel|kolben(?: der| fur)? bremse|piston rings?|kolbenringe?|hauptbremszylinder)\b/.test(title))return false;
 if(batterySearch(term,category)){
  if(/\b(?:knopfzelle|schlussel|key fob|fernbedienung|\w*ladegerat\w*|batterielader|booster|solar|wohnmobil|motorrad|e bike|rasenmaher|batteriesensor|batteriehalter|batterieklemme|batteriepol|attrappe|hochvoltbatterie|antriebsbatterie|traktionsbatterie|hv batterie)\b/.test(title))return false;
  if (!batteryCriteria(term).voltage && /\b(?:24|48)\s*v\b/.test(title))return false;
  if(!/\b(?:starterbatterie|autobatterie|auxiliary battery|car battery|[a-z]*zusatzbatterie|niedervoltbatterie|bordnetzbatterie)\b/.test(title) &&
     !(/\b(?:batterie|akku|battery)\b/.test(title)&&/\b(?:(?:12|16|24|48)\s*v|\d{2,3}\s*ah|agm|efb|start stopp)\b/.test(title)))return false;
 }
 if (exhaustPart(term,category) &&
     /\b(?:klappensteuerung|ersatzrohr|kat ersatz|decat|racing|race|ohne zulassung|ohne strassenzulassung|attrappe|endrohrblende)\b/.test(title)) return false;
 if (/^(?:onboard ladegerat|onboard charger)\b/.test(query) &&
     /\b(?:stecker|kabelsatz|ladekabel|ladebuchse|socket|harness|charging cable|wallbox|reparaturservice)\b/.test(title)) return false;
 if (/^ladebuchse\b/.test(query) &&
     /\b(?:abdeckung|abdeckkappe|verschlussdeckel|stellantrieb|stellelement|ladesteckerverriegelung|deckel|ladekabel|wallbox|charging cable|dust cap)\b/.test(title)) return false;
 if (/^niveausensor\b/.test(query) &&
     /\b(?:halter|halterung|montagehalter|gestange|bracket)\b/.test(title)) return false;
 const controller=/steuergerat|steuerung|mechatronik|control unit|inverter/.test(query);
 if (/getriebesteuergerat|transmission control/.test(query) && !/verteiler|transfer/.test(query) && /\b(verteilergetriebe|transfer case|gws|gangwahlhebel|schaltkulisse)\b/.test(title)) return false;
 if(controller && !/steck|dicht|reparatur|werkzeug|socket|connector|seal|repair|tool/.test(query)){
  if(/\b(steckgehause|steckergehause|stecker|steckhulse|anschlussstecker|kabelsatz|leitungssatz|dichtung|dichtungen|dichthulse|dichthulsen|olwanne|olfilter|reparatursatz|reparaturset|werkzeug|werkzeugsatz|steckschlussel|schlussel|demontage|ausbauwerkzeug|t griff|socket|connector|wiring|gasket|seal|repair kit|tool)\b/.test(title))return false;
  if(/\b(reparatur|instandsetzung|reparaturservice|repair service|prufung|diagnose|mieten|verleih)\b/.test(title))return false;
 }
 return true;
}
