import {readFileSync} from "node:fs";
import {test} from "node:test";
import assert from "node:assert/strict";
import {parseHTML} from "linkedom";
import {startShowroom} from "../showroom.js";

test("the showroom can fetch textures embedded as object URLs without allowing arbitrary remote connections",()=>{
 const {document}=parseHTML(readFileSync(new URL("../index.html",import.meta.url),"utf8"));
 const policy=document.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
 const connections=policy.split(";").find(term=>term.trimStart().startsWith("connect-src ")).trim().split(/\s+/);
 assert.ok(connections.includes("blob:"));
 assert.ok(!connections.includes("*"));
});

test("the 360-degree viewer clears each transparent frame before drawing the next one",async()=>{
 const {document,window}=parseHTML(readFileSync(new URL("../index.html",import.meta.url),"utf8"));
 const operations=[];
 const createElement=document.createElement.bind(document);
 document.createElement=tag=>{
  const element=createElement(tag);
  if(tag==="canvas")element.getContext=type=>type==="webgl2"?null:{
   clearRect:(...args)=>operations.push(["clear",...args]),
   drawImage:(_image,...args)=>operations.push(["draw",...args])
  };
  return element;
 };
 window.matchMedia=()=>({matches:true,addEventListener(){}});
 const stubImage=class{
  naturalWidth=3072;
  naturalHeight=1152;
  async decode(){}
 };
 const globals={document,window,Image:stubImage};
 const before=Object.fromEntries(Object.keys(globals).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
 for(const [key,value] of Object.entries(globals))Object.defineProperty(globalThis,key,{value,configurable:true});
 try{
  const showroom=document.querySelector("[data-showroom]");
  startShowroom(showroom);
  showroom.querySelector("[data-car-load]").onclick();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(showroom.dataset.ready,"true");
  showroom.querySelector(".showroom-turntable-tools button:last-child").onclick();
  assert.deepEqual(operations,[
   ["clear",0,0,512,288],["draw",0,0,512,288,0,0,512,288],
   ["clear",0,0,512,288],["draw",512,0,512,288,0,0,512,288]
  ]);
  showroom.querySelector('[data-car-angle="rear"]').onclick();
  assert.equal(showroom.querySelector("canvas").dataset.angle,"180");
 }finally{
  for(const [key,descriptor] of Object.entries(before)){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor);
   else delete globalThis[key];
  }
 }
});
