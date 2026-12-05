import {ui,partLabel} from "./ui-language.js";
import {offerInput,merchantHost,merchantLink,merchantSearchLink} from "./supabase/functions/live-web-search/product-link.mjs?v=51";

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
 if(!input){status.textContent=ui("Dieses Angebot ist unvollständig. Öffne es bitte erneut über den Vergleich auf PartKryx.","This offer is incomplete. Open it again from the PartKryx comparison.");return;}
 document.getElementById("offerTitle").textContent=partLabel(input.name);
 document.getElementById("offerMerchant").textContent=input.merchant;
 const search=document.getElementById("offerSearch");search.setAttribute("href",merchantSearchLink(input.name,input.merchant));search.hidden=false;
 search.textContent=ui("Angebot über Google suchen ↗","Find this offer on Google ↗");
 const retailer=document.getElementById("offerRetailer");
 const host=merchantHost(input.merchant);
 if(retailer&&host){
  retailer.href="https://"+host+"/";
  retailer.textContent=ui("Händler-Startseite öffnen ↗","Open retailer homepage ↗");
  retailer.hidden=false;
 }
 const url=await lookupMerchantOffer(input,config,request);
 if(url){status.textContent=ui("Produktseite gefunden. Wir öffnen den Händler …","Product page found. Opening the retailer …");location.replace(url);}
 else status.textContent=ui("Keine eindeutige Produktseite gefunden. Suche mit dem Artikelnamen weiter oder öffne die Händlerseite, falls verfügbar.","No exact product page was found. Search using the item name or open the retailer homepage if available.");
}
if(typeof document!=="undefined"&&document.querySelector("[data-offer-opening]")){
 try{
  const theme=localStorage.getItem("cp-dark"),lang=localStorage.getItem("cp-lang");
  if(theme!==null)document.documentElement.dataset.theme=theme==="true"?"dark":"light";
  if(lang==="en")document.documentElement.lang="en";
 }catch { /* The system theme remains available without browser storage. */ }
 document.title=ui("Händlerangebot öffnen · PartKryx","Find retailer offer · PartKryx");
 document.getElementById("offerTitle").textContent=ui("Händlerangebot öffnen","Find retailer offer");
 document.getElementById("offerStatus").textContent=ui("Wir suchen die passende Produktseite beim Händler …","Looking for the retailer’s product page …");
 document.querySelector(".note").textContent=ui("Preis, Lieferumfang und genaue Fahrzeugausführung vor dem Kauf auf der Händlerseite prüfen.","Check price, pack size and exact fitment on the retailer’s site.");
 document.querySelector(".back").textContent=ui("Zurück zu PartKryx","Back to PartKryx");
 openMerchantOffer(document,window.location,window.CARPARTS_SUPABASE_CONFIG);
}
