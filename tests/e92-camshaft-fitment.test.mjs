import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalogueVehicle,e92Camshaft} from "../supabase/functions/live-web-search/e92-camshafts.mjs";
import {catalogueParts} from "../supabase/functions/live-web-search/catalogue.mjs";
import {filterApplications,searchPlan,searchTerm} from "../supabase/functions/live-web-search/search-guide.mjs";
import {understandPartQuery} from "../supabase/functions/live-web-search/part-search.mjs";

const vehicle={make:"BMW",model:"3er",series:"E92",year:2011,engine:"330i 6MT RWD (272 HP)"};
const category="Nockenwelle";
const rows=["330i","335i"].flatMap(model=>JSON.parse(readFileSync(
 new URL("../catalogue/de-bmw-e92-"+model+"-camshafts.json",import.meta.url))));
const motors=[...new Map(rows.map(row=>[row.engine_code,row])).values()].map((row,i)=>({...row,id:i+1}));
const turbo={...vehicle,year:2010,engine:"335i xDrive 6AT AWD (306 HP)"};

test("a 330i label alone requires the motor and side, even with the same power",()=>{
 const search=understandPartQuery("nockenwele");
 assert.equal(search.query,"Nockenwelle");
 const plan=searchPlan(vehicle,search.query,search.category,{},[],[],{preflight:true});
 assert.equal(plan.status,"needs_details");
 assert.ok(plan.requires_catalogue_match);
 assert.deepEqual(plan.questions.filter(q=>!q.optional).map(q=>q.key),["engine_code","camshaft_position"]);
 assert.deepEqual(plan.questions[0].options.map(q=>q.value),["N52N","N53"]);
 assert.deepEqual(searchPlan({...vehicle,engine:"330i (N53)"},category,category).questions.filter(q=>!q.optional).map(q=>q.key),["camshaft_position"]);
 assert.equal(e92Camshaft({...vehicle,series:"E93"},category,category),null);
 assert.equal(e92Camshaft({...vehicle,engine:"325i (N53)"},category,category),null);
 assert.equal(e92Camshaft({...vehicle,engine:"335is (N54)"},category,category),null);
});

test("only the documented BMW part for the selected motor and position is confirmed",async()=>{
 for(const [profile,engine_code,camshaft_position,number] of [
  [vehicle,"N52N","intake","11317563663"],[vehicle,"N52N","exhaust","11317563665"],
  [vehicle,"N53","intake","11317567641"],[vehicle,"N53","exhaust","11317567642"],
  [turbo,"N54","intake","11317584803"],[turbo,"N54","exhaust","11317584804"],
  [turbo,"N55","intake","11317576160"],[turbo,"N55","exhaust","11317576161"]
 ]){
  const details={engine_code,camshaft_position};
  const term=searchTerm(category,details);
  const read=async(_table,query)=>rows.flatMap((record,i)=>{
   const engine=motors.find(row=>row.engine_code===record.engine_code);
   if(query.engine_id!==`in.(${engine.id})`)return [];
   return [{id:i+1,engine_id:engine.id,year_from:record.year_from,year_to:record.year_to,
    source_url:record.source_url,series_keys:record.series_keys,parts:{...record,id:i+1}}];
  });
  const candidates=await catalogueParts(read,motors,catalogueVehicle(profile,term,category,details),term,category,true);
  const found=filterApplications(candidates,profile,term,details);
  assert.deepEqual(found.map(row=>[row.manufacturer_part_number,row.assessment.status]),[[number,"catalogue_match"]]);
  assert.equal(searchPlan(profile,term,category,details,motors,candidates).status,"catalogue_match");
  assert.equal(searchPlan(profile,term,category,details).status,"needs_source");
 }
});

test("the 335i prompts in the changeover year and rejects cross-motor or cross-model references",()=>{
 const plan=searchPlan(turbo,category,category,{},[],[],{preflight:true});
 assert.deepEqual(plan.questions[0].options.map(q=>q.value),["N54","N55"]);
 assert.match(plan.message,/335i/);
 assert.deepEqual(e92Camshaft({...turbo,year:2009},category,category).options.map(q=>q.value),["N54"]);
 assert.deepEqual(e92Camshaft({...turbo,year:2011},category,category).options.map(q=>q.value),["N55"]);
 assert.equal(e92Camshaft({...turbo,year:2011},category,category,{engine_code:"N54",camshaft_position:"intake"}).problem,"engine_code");
 assert.equal(e92Camshaft(turbo,"11 31 7 576 161","",{engine_code:"N55 B30 A"}).number,"11317576161");
 assert.equal(e92Camshaft(turbo,"11 31 7 567 642","",{engine_code:"N55"}).problem,"oe_number");
 assert.equal(e92Camshaft(turbo,category,category,{engine_code:"N54",oe_number:"11317576160"}).ready,false);
});

test("an exact OE may establish the side but cannot override a motor, year or explicit position",()=>{
 assert.equal(e92Camshaft(vehicle,category,category,{oe_number:"11 31 7 567 642"}).ready,false);
 assert.equal(e92Camshaft(vehicle,category,category,{engine_code:"N53 B30 A",oe_number:"11 31 7 567 642"}).position,"exhaust");
 assert.equal(e92Camshaft(vehicle,category,category,{engine_code:"N53",camshaft_position:"intake",oe_number:"11317567642"}).problem,"oe_number");
 assert.equal(e92Camshaft({...vehicle,year:2006},category,category,{engine_code:"N53",camshaft_position:"exhaust"}).problem,"engine_code");
 assert.equal(e92Camshaft({...vehicle,engine:"330i (N53)"},category,category,{engine_code:"N52N",camshaft_position:"exhaust"}).problem,"engine_code");
  assert.equal(e92Camshaft(vehicle,"11 31 7 567 642 Auslass","",{engine_code:"N53"}).number,"11317567642");
  assert.equal(e92Camshaft(vehicle,"11 31 7 567 642 Einlass","",{engine_code:"N53",oe_number:"11317567641"}).problem,"oe_number");
  assert.equal(e92Camshaft(vehicle,"nockenwele","",{engine_code:"N53",camshaft_position:"exhaust"}).ready,true);
  const conflict=searchPlan(vehicle,category,category,{engine_code:"N53",camshaft_position:"exhaust",oe_number:"11317567641"});
  assert.deepEqual(conflict.questions.map(q=>q.key),["camshaft_position","oe_number"]);
});
