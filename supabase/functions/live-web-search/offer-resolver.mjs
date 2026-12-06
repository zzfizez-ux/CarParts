import {merchantHost,merchantProductLink,offerInput} from "./product-link.mjs";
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
const tokens=name=>[...new Set(words(name).replace(/\b(?:staubfilter|pollenfilter)\b/g,"innenraumfilter")
 .split(" ").filter(token=>token.length>1&&!ignored.has(token)))];
const bundle=/\b(schrauben?|set|kit|bundle)\b/;
const used=/\b(gebraucht|used|refurbished|uberholt)\b/;

export function sameMerchantArticle(expected,title,identity=title){
 const terms=tokens(expected),found=new Set(tokens(identity)),references=articleReferences(expected);
 if(terms.length<3||pack(title)!==pack(expected)||bundle.test(words(expected))!==bundle.test(words(title))||
    used.test(words(expected))!==used.test(words(title)))return false;
 if(references.length){
  return references.every(reference=>hasPartNumber(identity,reference))&&
   !articleReferences(title).some(reference=>!references.some(number=>number.toUpperCase()===reference.toUpperCase()));
 }
 return terms.every(token=>!(/\d/.test(token)||token==="aktivkohle")||found.has(token))&&
  terms.filter(token=>found.has(token)).length/terms.length>=0.86;
}

export function merchantResults(results,value){
 const input=offerInput(value);if(!input)return [];
 const host=merchantHost(input.merchant),brand=words(input.merchant).replace(/\s/g,""),matched=new Set();
 for(const row of Array.isArray(results)?results.slice(0,10):[]){
  const raw=merchantProductLink(row?.url);if(!raw||typeof row.title!=="string")continue;
  const url=new URL(raw),actualHost=url.hostname.replace(/^www\./,"");
  if(host?actualHost!==host&&!actualHost.endsWith("."+host):!words(actualHost.split(".").slice(0,-1).join(" ")).replace(/\s/g,"").includes(brand))continue;
  if(sameMerchantArticle(input.name,row.title,row.title+" "+decodeURIComponent(url.pathname)))matched.add(raw);
 }
 return [...matched];
}
