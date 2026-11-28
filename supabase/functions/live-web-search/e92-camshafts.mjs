import {camshaftPosition,hasPartNumber,partNumber,seriesKey,words} from "./vehicle-fitment.mjs?v=53";
import {understandPartQuery} from "./part-search.mjs?v=52";

const engines={
  N52N:{from:2006,to:2012,designation:"330i 3.0 Benzin (N52N)",intake:"11317563663",exhaust:"11317563665"},
  N53:{from:2007,to:2013,designation:"330i 3.0 Benzin (N53)",intake:"11317567641",exhaust:"11317567642"}
};

function engineFamily(value) {
  const found=new Set([...words(value).matchAll(/\bn5([23])(?:n|\s*b\s*30(?:\s*[ab]f?)?)?\b(?!\s*b\s*\d{2})/g)]
    .map(match=>match[1]==="2"?"N52N":"N53"));
  return found.size===1?[...found][0]:"";
}

export function e92Camshaft(vehicle, term, category = "", details = {}) {
  if (words(vehicle.make)!=="bmw" || !["3er","3 series"].includes(words(vehicle.model)) ||
      seriesKey(vehicle.make,vehicle.model,vehicle.series)!=="e92" ||
      !/\b330(?:i|xi)\b/.test(words(vehicle.engine))) return null;
  const part=words(category||understandPartQuery(term).category||term);
  const typedNumber=Object.values(engines).flatMap(row=>[row.intake,row.exhaust]).find(number=>hasPartNumber(term,number));
  if (!/^nockenwelle\b/.test(part) && !typedNumber) return null;

  const options=Object.entries(engines).filter(([,row])=>vehicle.year>=row.from&&vehicle.year<=row.to)
    .map(([value])=>({value,label:value==="N52N"?"N52 / N52N (N52B30)":"N53 (N53B30)"}));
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
  return {code:selected?code:"",designation:selected?.designation,position,number,reference,options,
    problem,ready:Boolean(number&&!problem)};
}

export function catalogueVehicle(vehicle, term, category, details) {
  const match=e92Camshaft(vehicle,term,category,details);
  return match?.ready?{...vehicle,engine:match.designation}:vehicle;
}
