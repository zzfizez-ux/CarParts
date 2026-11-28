import {isInternalEnginePart,words} from "./vehicle-fitment.mjs";
// Category pages include accessories and repair tools. They are not the requested assembly.
export function requestedProduct(name,term,category=""){
 const query=words(category||term),title=words(name);
 if(isInternalEnginePart(term,category)&&/\b(?:\w*werkzeug\w*|\w*lehre|werkzeugsatz|fixierdorn|arretierdorn|tool|tools|repair service|reparaturservice)\b/.test(title))return false;
 if(/^(?:nockenwelle(?:n)?|nockenwellenmodul|camshaft)\b/.test(query)){
  if(/\b(?:\w*(?:wellensensor|wellensimmerring|deckel|wellenstopfen)|wellendichtring|ventilhaubendichtung|sensor|dichtring|versteller|lagerbock|zahnrad|schraube|sprocket|position sensor|seal|gasket)\b/.test(title))return false;
 }
 if(/^(?:kurbelwelle(?:n)?|crankshaft)\b/.test(query)&&/\b(?:\w*(?:wellensensor|wellensimmerring)|wellendichtring|riemenscheibe|schwingungsdampfer|sensor|bearings?|seal|pulley)\b/.test(title))return false;
 if(/^kolben\b/.test(query)&&/\b(?:bremssattel|kolben(?: der| fur)? bremse|piston rings?|kolbenringe?|hauptbremszylinder)\b/.test(title))return false;
 const controller=/steuergerat|steuerung|mechatronik|control unit|inverter/.test(query);
 if (/getriebesteuergerat|transmission control/.test(query) && !/verteiler|transfer/.test(query) && /\b(verteilergetriebe|transfer case|gws|gangwahlhebel|schaltkulisse)\b/.test(title)) return false;
 if(controller && !/steck|dicht|reparatur|werkzeug|socket|connector|seal|repair|tool/.test(query)){
  if(/\b(steckgehause|steckergehause|stecker|steckhulse|anschlussstecker|kabelsatz|leitungssatz|dichtung|dichtungen|dichthulse|dichthulsen|olwanne|olfilter|reparatursatz|reparaturset|werkzeug|werkzeugsatz|steckschlussel|schlussel|demontage|ausbauwerkzeug|t griff|socket|connector|wiring|gasket|seal|repair kit|tool)\b/.test(title))return false;
  if(/\b(reparatur|instandsetzung|reparaturservice|repair service|prufung|diagnose|mieten|verleih)\b/.test(title))return false;
 }
 return true;
}
