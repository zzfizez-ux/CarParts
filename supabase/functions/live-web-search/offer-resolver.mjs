import {merchantHost,merchantLink,offerInput} from "./product-link.mjs";
import {hasPartNumber,words} from "./vehicle-fitment.mjs";

const articleReferences=name=>[...String(name).matchAll(/\b(?=[A-Z0-9]{7,15}\b)(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d{4})[A-Z0-9]+\b/gi)].map(match=>match[0]);

export function merchantQuery(input){
 const host=merchantHost(input.merchant);
 const name=input.name.replace(/\([^)]*\)/g," ").replace(/\s+/g," ").trim();
 const references=articleReferences(name);
 const terms=references.length?[...references,...name.split(" ").slice(0,4)].join(" "):name;
 return [host?"site:"+host:input.merchant,terms].join(" ");
}
// Chassis names such as X222 and BMW X5 are not pack quantities.
const pack=name=>Number(String(name).match(/(?:^|[\s(])(\d{1,3})\s*[x×]\b|\(\s*x\s*(\d{1,3})\s*\)|(?:^|\s)x\s+(\d{1,3})\b/i)?.slice(1).find(Boolean)||1);
const ignored=new Set(["fur","for","nr","no","mit","the","und","and","von","from","bis","ab","to"]);
const tokens=name=>[...new Set(words(name).split(" ").filter(token=>token.length>1&&!ignored.has(token)))];
export function merchantResult(results,value){
 const input=offerInput(value);if(!input)return "";
 const host=merchantHost(input.merchant),brand=words(input.merchant).replace(/\s/g,""),expected=tokens(input.name),references=articleReferences(input.name);
 if(expected.length<3)return "";
 for(const row of Array.isArray(results)?results.slice(0,10):[]){
  const raw=merchantLink(row.url);if(!raw||typeof row.title!=="string")continue;
  const url=new URL(raw),actualHost=url.hostname.replace(/^www\./,"");
  if(host?actualHost!==host&&!actualHost.endsWith("."+host):!words(actualHost.split(".").slice(0,-1).join(" ")).replace(/\s/g,"").includes(brand))continue;
  if(url.pathname==="/"||/(?:^|\/)(?:search|suche|suchen|category|categories|catalog|catalogue|collections)(?:\/|$)/i.test(url.pathname))continue;
  let path;try{path=decodeURIComponent(url.pathname);}catch{continue;}
  const identity=row.title+" "+path,found=new Set(tokens(identity));
  if(pack(row.title)!==pack(input.name))continue;
  // Merchant SEO titles may omit the vehicle list while retaining the exact physical article.
  if(references.length&&references.every(reference=>hasPartNumber(identity,reference))){
   const extra=articleReferences(row.title).some(reference=>!references.some(expected=>expected.toUpperCase()===reference.toUpperCase()));
   const bundle=/\b(schrauben?|set|kit|bundle)\b/;
   if(extra||bundle.test(words(input.name))!==bundle.test(words(row.title)))continue;
   return raw;
  }
  // Article codes, engine/power figures and years must agree, even with very similar titles.
  if(expected.some(token=>/\d/.test(token)&&!found.has(token)))continue;
  if(expected.filter(token=>found.has(token)).length/expected.length<0.86)continue;
  return raw;
 }
 return "";
}
