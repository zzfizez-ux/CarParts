import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("the engine index follows model, body series, facelift and production window",async()=>{
 const realFetch=globalThis.fetch;
 globalThis.window={};
 globalThis.fetch=async path=>new Response(await readFile(new URL("../"+path,import.meta.url)));
 try {
  await import("../series-index.js");
  const {listedCatalogueEngines,seriesEngines}=await import("../vehicle-series.js");
  const early=await seriesEngines("BMW","3er","E92",2008);
  const late=await seriesEngines("BMW","3er","E92",2011);
  assert.ok(early.some(label=>label.startsWith("335i")));
  assert.ok(!early.some(label=>label.startsWith("318i")));
  assert.ok(late.some(label=>label.startsWith("318i")));
  assert.ok(!late.some(label=>/^31[68]d\b/.test(label)));
  assert.deepEqual(await seriesEngines("BMW","3er","E92",2015),[]);
  assert.deepEqual(await seriesEngines("BMW","X5","E92",2011),[]);
  const launch=await seriesEngines("BMW","3er","E92",2006);
  assert.ok(launch.some(label=>label.startsWith("335i")));
  assert.ok(launch.every(label=>!/^(?:320|328)|xDrive|7AT/.test(label)));
  const mercedes=await seriesEngines("Mercedes-Benz","S-Klasse","W221",2010);
  const long=await seriesEngines("Mercedes-Benz","S-Klasse","V221",2010);
  assert.ok(mercedes.length>0&&mercedes.every(label=>!/(?:Lang|Long|S 600)/i.test(label)));
  assert.ok(mercedes.includes("S 450 CDI 320 PS"));
  assert.ok(mercedes.every(label=>!label.includes("420 HP")));
  assert.ok(long.length>1&&long.every(label=>/(?:Lang|Long)/i.test(label)));
  assert.deepEqual(long.filter(label=>label.startsWith("S 600 ")),["S 600 5,5 V12 517 PS (M275.953) – Langversion"]);
  assert.ok((await seriesEngines("Mercedes-Benz","S-Klasse","V221",2005)).every(label=>/^S (350|500)\b/.test(label)));
  assert.deepEqual(await seriesEngines("Mercedes-Benz","S-Klasse","V140",1992),["300 SEL","400 SEL","500 SEL","600 SEL"]);
  assert.ok(!mercedes.some(label=>/^S 560\b/.test(label)));
  const golf=await seriesEngines("Volkswagen","Golf","Golf VII",2012);
  assert.ok(golf.includes("1.4 TSI ACT 140 PS"));
  assert.ok(golf.every(label=>!/\b150 PS\b/.test(label)||label.startsWith("2.0 TDI")));
  assert.deepEqual(await seriesEngines("Volkswagen","Scirocco R","Scirocco R (2009)",2009),["R 2.0 TSI 265 PS (195 kW)"]);
  assert.deepEqual(await seriesEngines("Volkswagen","Scirocco R","Scirocco R (2014)",2015),["R 2.0 TSI 280 PS (206 kW)"]);
  assert.deepEqual(await seriesEngines("Volkswagen","Scirocco R","Scirocco R (2014)",2009),[]);
  assert.deepEqual(await seriesEngines("BMW","3er","3 Series Coupe (2010)",2008),[]);
  const focus2011=await seriesEngines("Ford","Focus","Focus III",2011);
  const focus2012=await seriesEngines("Ford","Focus","Focus III",2012);
  assert.ok(focus2011.length>0&&focus2011.every(label=>!/^1\.0L|^2\.0L Ti-VCT I-4/.test(label)));
  assert.ok(focus2012.some(label=>label.startsWith("1.0L EcoBoost")));
  const rs={designation:"Focus III 2.3 RS Turbo 349 PS (YVDA)"};
  assert.deepEqual(listedCatalogueEngines("Ford","Focus","Focus III",2015,[rs]),[]);
  assert.deepEqual(listedCatalogueEngines("Ford","Focus","Focus III",2016,[rs]),[rs]);
  const first=await seriesEngines("Tesla","Model 3","Model 3 (2023)",2023);
  const next=await seriesEngines("Tesla","Model 3","Model 3 (2023)",2024);
  assert.equal(first.length,2);
  assert.ok(next.some(label=>label.startsWith("Performance")));
  assert.ok(next.every(label=>label.endsWith(" – Elektro")));
  assert.deepEqual(await seriesEngines("Tesla","Model 3","unlisted generation",2024),[]);
 }finally{
  delete globalThis.window;
  globalThis.fetch=realFetch;
 }
});
