import {ui,uiText,partLabel,restorePagePreferences,refreshUiText} from "./ui-language.js?v=67";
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
 if(!input){uiText(status,()=>ui("Dieses Angebot ist unvollständig. Öffne es bitte erneut über den Vergleich auf PartKryx.","This offer is incomplete. Open it again from the PartKryx comparison."));return;}
 uiText(document.getElementById("offerTitle"),()=>partLabel(input.name));
 const original=document.getElementById("offerOriginalName");
 if(original)uiText(original,()=>partLabel(input.name)===input.name?"":
  ui("Originalbezeichnung des Händlers","Original retailer title")+" · "+input.name);
 document.getElementById("offerMerchant").textContent=input.merchant;
 const search=document.getElementById("offerSearch");search.setAttribute("href",merchantSearchLink(input.name,input.merchant));search.hidden=false;
 uiText(search,()=>ui("Angebot über Google suchen ↗","Find this offer on Google ↗"));
 const retailer=document.getElementById("offerRetailer");
 const host=merchantHost(input.merchant);
 if(retailer&&host){
  retailer.href="https://"+host+"/";
  uiText(retailer,()=>ui("Händler-Startseite öffnen ↗","Open retailer homepage ↗"));
  retailer.hidden=false;
 }
 const url=await lookupMerchantOffer(input,config,request);
 if(url){uiText(status,()=>ui("Produktseite gefunden. Wir öffnen den Händler …","Product page found. Opening the retailer …"));location.replace(url);}
 else uiText(status,()=>ui("Keine eindeutige Produktseite gefunden. Suche mit dem Artikelnamen weiter oder öffne die Händlerseite, falls verfügbar.","No exact product page was found. Search using the item name or open the retailer homepage if available."));
}
if(typeof document!=="undefined"&&document.querySelector("[data-offer-opening]")){
 restorePagePreferences();
 uiText(document.querySelector("title"),()=>ui("Händlerangebot öffnen · PartKryx","Find retailer offer · PartKryx"));
 uiText(document.getElementById("offerTitle"),()=>ui("Händlerangebot öffnen","Find retailer offer"));
 uiText(document.getElementById("offerStatus"),()=>ui("Wir suchen die passende Produktseite beim Händler …","Looking for the retailer’s product page …"));
 uiText(document.querySelector(".note"),()=>ui("Preis, Lieferumfang und genaue Fahrzeugausführung vor dem Kauf auf der Händlerseite prüfen.","Check price, pack size and exact fitment on the retailer’s site."));
 uiText(document.querySelector(".back"),()=>ui("Zurück zu PartKryx","Back to PartKryx"));
 window.addEventListener("storage",event=>{
  if(event.key!=="cp-lang"&&event.key!=="cp-dark"&&event.key!==null)return;
  restorePagePreferences();refreshUiText();
 });
 window.addEventListener("pageshow",event=>{
  if(!event.persisted)return;
  restorePagePreferences();refreshUiText();
 });
 openMerchantOffer(document,window.location,window.CARPARTS_SUPABASE_CONFIG);
}
