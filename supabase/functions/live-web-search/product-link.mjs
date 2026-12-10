export function merchantLink(raw){
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password||url.port||!url.hostname.includes(".")||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(url.hostname)||/(^|\.)(?:google|ebay)\.[a-z.]+$|(?:^|\.)(?:localhost|local|internal)$/i.test(url.hostname))return "";
  url.hash="";return url.href;
 }catch{return "";}
}
export function merchantProductLink(raw){
 const link=merchantLink(raw);
 if(!link)return "";
 const url=new URL(link);
 let path;
 try{path=decodeURIComponent(url.pathname);}catch{return "";}
 if (url.hostname==="www.kfzteile24.de" && /^\/(?:auto|ersatzteile-verschleissteile)\//i.test(path)) return "";
 if(!path.replaceAll("/","")||
    /(?:^|\/)(?:search|suche|suchen|searchresult(?:s)?|suchergebnisse|category|categories|kategorien?|catalog|catalogue|collections|cart|basket|warenkorb|checkout|account|login|redirect)(?:[\/.]|$)/i.test(path)||
    /^\/(?:de|en|de-de|en-gb|shop|index(?:\.html?|\.php)?)\/?$/i.test(path)||
    [...url.searchParams.keys()].some(key=>/^(?:q|qs|s|query|search|searchterm|keyword|redirect|redirect_url|target)$/i.test(key)))return "";
 for(const key of [...url.searchParams.keys()]){
  if(/^(?:utm_.+|gclid|gbraid|wbraid|gad_source|srsltid|fbclid)$/i.test(key))url.searchParams.delete(key);
 }
 return url.href;
}
export function productLinkKey(url){
 if(!url)return "";
 const candidate=new URL(url);
 // KfzParts24 routes the same item through multiple title slugs.
 const match=candidate.hostname==="www.kfzparts24.de"&&candidate.pathname.match(/^\/de\/(i\d+)\/[^/]+\/(\d+)\/?$/);
 return match?candidate.origin+"/"+match[1]+"/"+match[2]:url;
}
export function offerInput(value){
 if(!value||typeof value!=="object"||typeof value.name!=="string"||typeof value.merchant!=="string")return null;
 const name=value.name.normalize("NFKC").trim().replace(/\s+/g," "),merchant=value.merchant.normalize("NFKC").trim().replace(/\s+/g," ");
 if(name.length<4||name.length>200||merchant.length<2||merchant.length>120||/[<>\u0000-\u001f\u007f]/.test(value.name+value.merchant)||/\b[A-HJ-NPR-Z0-9]{17}\b/i.test(name))return null;
 return {name,merchant};
}
export function merchantHost(merchant){
 const match=String(merchant||"").toLowerCase().match(/\b(?:www\.)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+)\b/);
 return match&&merchantLink("https://"+match[1]+"/")?match[1]:"";
}
export function googleProductLink(raw){
 try{const url=new URL(raw);if(url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&["www.google.com","google.com"].includes(url.hostname)&&url.pathname==="/search"&&url.searchParams.get("q")&&!url.searchParams.has("ibp")){url.hash="";return url.href;}}catch{}
 return "";
}
