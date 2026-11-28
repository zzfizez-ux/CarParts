import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

test("the engine index follows model, body series, facelift and production window",async()=>{
 const realFetch=globalThis.fetch;
 globalThis.window={};
 globalThis.fetch=async path=>new Response(await readFile(new URL("../"+path,import.meta.url)));
 try {
  await import("../series-index.js");
  const {seriesEngines}=await import("../vehicle-series.js");
  const early=await seriesEngines("BMW","3er","E92",2008);
  const late=await seriesEngines("BMW","3er","E92",2011);
  assert.ok(early.some(label=>label.startsWith("335i")));
  assert.ok(!early.some(label=>label.startsWith("318i")));
  assert.ok(late.some(label=>label.startsWith("318i")));
  assert.ok(!late.some(label=>/^31[68]d\b/.test(label)));
  assert.deepEqual(await seriesEngines("BMW","3er","E92",2015),[]);
  assert.deepEqual(await seriesEngines("BMW","X5","E92",2011),[]);
  const mercedes=await seriesEngines("Mercedes-Benz","S-Klasse","W221",2010);
  assert.deepEqual(mercedes.filter(label=>label.startsWith("S 600 ")),["S 600 5,5 V12 517 PS (M275.953) – Langversion"]);
  assert.ok(!mercedes.some(label=>/^S 560\b/.test(label)));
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
