// A Shopping product ID does not guarantee that a public Google product page exists.
export function merchantLink(raw){
 try{
  const url=new URL(raw);
  if(url.protocol!=="https:"||url.username||url.password||url.port||!url.hostname.includes(".")||/^(?:\d{1,3}\.){3}\d{1,3}$/.test(url.hostname)||/(^|\.)(?:google|ebay)\.[a-z.]+$|(?:^|\.)(?:localhost|local|internal)$/i.test(url.hostname))return "";
  url.hash="";return url.href;
 }catch{return "";}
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
export function merchantSearchLink(name,merchant){
 const input=offerInput({name,merchant});if(!input)return "";
 const host=merchantHost(merchant),url=new URL("https://www.google.com/search");
 url.search=new URLSearchParams({q:[host?"site:"+host:merchant,input.name].join(" "),hl:"de"}).toString();
 return url.href;
}
export function googleProductLink(raw){
 try{const url=new URL(raw);if(url.protocol==="https:"&&!url.username&&!url.password&&!url.port&&["www.google.com","google.com"].includes(url.hostname)&&url.pathname==="/search"&&url.searchParams.get("q")&&!url.searchParams.has("ibp")){url.hash="";return url.href;}}catch{}
 return "";
}
export function offerOpeningLink(name,merchant){
 const input=offerInput({name,merchant});return input?"offer.html?"+new URLSearchParams(input).toString():"";
}
