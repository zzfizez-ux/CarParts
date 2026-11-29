import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {catalogueParts} from "../supabase/functions/live-web-search/catalogue.mjs";
import {filterApplications,searchPlan} from "../supabase/functions/live-web-search/search-guide.mjs";
import {understandPartQuery} from "../supabase/functions/live-web-search/part-search.mjs";
import {engineInSeries,seriesKey} from "../supabase/functions/live-web-search/vehicle-fitment.mjs";

const rows=JSON.parse(readFileSync(new URL("../catalogue/de-ford-filters-2026-11.json",import.meta.url)));
const focus={make:"Ford",model:"Focus",series:"Focus Wagon (2014)",year:2015,engine:"1.0L EcoBoost 6MT FWD (125 HP)"};
const oil=understandPartQuery("oelfillter");

test("old Ford series labels resolve to the documented customer selection",()=>{
  assert.equal(seriesKey("Ford","Focus","Focus 5 Doors (2014)"),"focus iii");
  assert.notEqual(seriesKey("Ford","Focus","Focus Wagon (2018)"),"focus iii");
  assert.equal(seriesKey("Ford","Fiesta","Fiesta 5 Doors (2017)"),"fiesta mk8");
  assert.equal(seriesKey("Ford","Kuga","Kuga (2024)"),"kuga iii");
});

test("Ford filter search asks about the matching engine where a generic selection is ambiguous",()=>{
  assert.equal(oil.category,"Ölfilter");
  const engines=rows.filter(row=>row.model===focus.model && row.category===oil.category &&
    engineInSeries(focus,row) && row.year_from<=focus.year && row.year_to>=focus.year);
  const plan=searchPlan(focus,oil.query,oil.category,{},engines,[],{preflight:true});
  assert.equal(plan.status,"needs_details");
  assert.deepEqual(plan.questions[0].options.map(option=>option.value),["Focus III 1.0 EcoBoost 125 PS (M1DA/M1DC/M1DD)"]);
});

test("the reviewed Focus oil filter resolves without an OE number and stays scoped to its generation",async()=>{
  const row=rows.find(row=>row.designation==="Focus III 1.0 EcoBoost 125 PS (M1DA/M1DC/M1DD)" && row.category===oil.category);
  const vehicle={...focus,engine:row.designation};
  const engine={...row,id:1};
  const read=async()=>[{
    id:1,engine_id:1,notes:row.fitment_notes,source_url:row.source_url,year_from:row.year_from,year_to:row.year_to,
    series_keys:row.series_keys,parts:{id:1,part_name:row.part_name,manufacturer:row.manufacturer,
      manufacturer_part_number:row.manufacturer_part_number,category:row.category,source_url:row.source_url}
  }];
  const applications=await catalogueParts(read,[engine],vehicle,oil.query,oil.category);
  assert.deepEqual(applications.map(part=>part.manufacturer_part_number),["W 7015"]);
  assert.equal(searchPlan(vehicle,oil.query,oil.category,{},[engine],applications).status,"application_found");
  assert.deepEqual(await catalogueParts(read,[engine],{...vehicle,series:"Focus IV"},oil.query,oil.category),[]);
});

test("a filter restricted to a manual gearbox is excluded for automatic transmission",()=>{
  const row=rows.find(row=>row.model==="Focus" && row.designation.includes("ZTDA/ZTDB") && row.category===oil.category);
  const vehicle={...focus,series:"Focus IV",year:2021,engine:row.designation};
  const part={...row,engine:row.designation,match:"exact",fitment:{notes:row.fitment_notes,source_url:row.source_url}};
  assert.equal(filterApplications([part],vehicle,oil.query,{}).length,1);
  assert.deepEqual(filterApplications([part],vehicle,oil.query,{transmission:"Automatik"}),[]);
});
