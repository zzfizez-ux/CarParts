import {offerInput,merchantLink,merchantSearchLink} from "./supabase/functions/live-web-search/product-link.mjs?v=51";

export async function lookupMerchantOffer(value,config,request=fetch){
 const input=offerInput(value);if(!input||!config?.url||!config.publishableKey)return "";
 try{
  const response=await request(config.url.replace(/\/$/,"")+"/functions/v1/live-web-search",{method:"POST",headers:{"Content-Type":"application/json",apikey:config.publishableKey},body:JSON.stringify({action:"resolve_offer",...input}),signal:AbortSignal.timeout(12000),redirect:"error"});
  if(!response.ok)return "";
  const data=await response.json();
  return ["resolved","cached"].includes(data.status)?merchantLink(data.url):"";
 }catch{return "";}
}

export async function openMerchantOffer(document,location,config,request=fetch){
 const query=new URLSearchParams(location.search),input=offerInput({name:query.get("name"),merchant:query.get("merchant")});
 const status=document.getElementById("offerStatus");
 if(!input){status.textContent="Dieses Angebot ist unvollständig. Öffne es bitte erneut über den Vergleich auf PartKryx.";return;}
 document.getElementById("offerTitle").textContent=input.name;
 document.getElementById("offerMerchant").textContent=input.merchant;
 const search=document.getElementById("offerSearch");search.setAttribute("href",merchantSearchLink(input.name,input.merchant));search.hidden=false;
 const url=await lookupMerchantOffer(input,config,request);
 if(url){status.textContent="Produktseite gefunden. Wir öffnen den Händler …";location.replace(url);}
 else status.textContent="Wir konnten keine eindeutige Produktseite zuordnen. Über „Beim Händler suchen“ findest du das Produkt mit seinem genauen Namen und Händler.";
}
if(typeof document!=="undefined"&&document.querySelector("[data-offer-opening]"))openMerchantOffer(document,window.location,window.CARPARTS_SUPABASE_CONFIG);
