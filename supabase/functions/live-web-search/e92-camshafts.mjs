import {camshaftPosition,hasPartNumber,partNumber,seriesKey,words} from "./vehicle-fitment.mjs?v=68";
import {understandPartQuery} from "./part-search.mjs?v=68";

const enginesByModel={
  "330i":{
    N52N:{from:2006,to:2012,label:"N52 / N52N (N52B30)",intake:"11317563663",exhaust:"11317563665"},
    N53:{from:2007,to:2013,label:"N53 (N53B30)",intake:"11317567641",exhaust:"11317567642"}
  },
  "335i":{
    N54:{from:2006,to:2010,label:"N54 (N54B30)",intake:"11317584803",exhaust:"11317584804"},
    N55:{from:2010,to:2013,label:"N55 (N55B30)",intake:"11317576160",exhaust:"11317576161"}
  }
};
const knownNumbers=Object.values(enginesByModel).flatMap(engines=>
  Object.values(engines).flatMap(({intake,exhaust})=>[intake,exhaust]));

function engineFamily(value) {
  const found=new Set([...words(value).matchAll(/\b(n5[2-5])(?:n|\s*b\s*30(?:\s*[a-z][a-z0-9]?)?)?\b(?!\s*b\s*\d{2})/g)]
    .map(([,code])=>code==="n52"?"N52N":code.toUpperCase()));
  return found.size===1?[...found][0]:"";
}

export function e92Camshaft(vehicle, term, category = "", details = {}) {
  if (words(vehicle.make)!=="bmw" || !["3er","3 series"].includes(words(vehicle.model)) ||
      seriesKey(vehicle.make,vehicle.model,vehicle.series)!=="e92") return null;
  const badge=words(vehicle.engine).match(/\b(330|335) ?x?i\b/)?.[1];
  if (!badge) return null;
  const model=badge+"i";
  const engines=enginesByModel[model];
  const part=words(category||understandPartQuery(term).category||term);
  const typedNumber=knownNumbers.find(number=>hasPartNumber(term,number));
  if (!/^nockenwelle\b/.test(part) && !typedNumber) return null;

  const options=Object.entries(engines).filter(([,row])=>vehicle.year>=row.from&&vehicle.year<=row.to)
    .map(([value,row])=>({value,label:row.label}));
  const original=engineFamily(vehicle.engine);
  const code=engineFamily(details.engine_code||vehicle.engine);
  const selected=options.some(option=>option.value===code) ? engines[code] : undefined;
  const reference=partNumber(details.oe_number)||typedNumber||"";
  const statedPosition=details.camshaft_position||camshaftPosition(term);
  const sideFromNumber=selected&&reference===selected.intake?"intake":selected&&reference===selected.exhaust?"exhaust":"";
  const position=statedPosition||sideFromNumber;
  const number=selected?.[position]||"";
  let problem="";
  if (details.engine_code && original && original!==code) problem="engine_code";
  else if (code && !selected) problem="engine_code";
  else if (selected && (reference && reference!==number || typedNumber && typedNumber!==number)) problem="oe_number";
  const designation=selected?model+" 3.0 Benzin ("+code+")":"";
  return {model,code:selected?code:"",designation,position,number,reference,options,
    problem,ready:Boolean(number&&!problem)};
}

export function catalogueVehicle(vehicle, term, category, details) {
  const match=e92Camshaft(vehicle,term,category,details);
  return match?.ready?{...vehicle,engine:match.designation}:vehicle;
}
