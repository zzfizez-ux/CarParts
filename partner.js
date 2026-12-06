import {localizeStatic,restorePagePreferences,ui} from "./ui-language.js?v=67";

const translations={
  "de": {
    "pageTitle": "Händlerpartnerschaften und Affiliate-Links · PartKryx",
    "pageDescription": "Wie Händlerpartnerschaften und Affiliate-Provisionen bei PartKryx funktionieren sollen.",
    "heading": "Händlerpartnerschaften",
    "intro": "PartKryx hilft Autofahrern, Ersatzteile für ihr Fahrzeug zu finden und Händlerangebote zu vergleichen. Für Ersatzteilhändler planen wir eine Zusammenarbeit auf Provisionsbasis.",
    "status": "Status",
    "progress": "Das Programm befindet sich in Vorbereitung. Aktuell gibt es keine aktiven Affiliate-Links.",
    "retailer": "Für Händler",
    "buyer": "Für Käufer",
    "retailerData": "Vorgesehen sind Produktlinks und freigegebene Produktdaten. Preise, Verfügbarkeit, Teilenummern und Fahrzeugzuordnungen helfen uns, Angebote im Vergleich zuverlässig darzustellen.",
    "retailerOrders": "Bei einer über einen Partnerlink zugeordneten und bestätigten Bestellung kann PartKryx eine Provision erhalten. Bestellung, Zahlung und Kundenservice laufen beim jeweiligen Händler.",
    "closure": "Sobald es Provisionslinks gibt, erkennst du sie direkt am Link an der Kennzeichnung „Werbung · Affiliate-Link“.",
    "ranking": "Eine Provision fließt nicht in die Sortierung oder Qualitätsempfehlung ein. Im Vergleich siehst du die verfügbaren Preise und Hinweise zur Fahrzeugzuordnung.",
    "parts": "Zur Teilesuche"
  },
  "en": {
    "pageTitle": "Retailer partnerships and affiliate links · PartKryx",
    "pageDescription": "How retailer partnerships and affiliate commissions will work on PartKryx.",
    "heading": "Retailer partnerships",
    "intro": "PartKryx helps drivers find spare parts for their vehicles and compare retailer offers. We plan to work with parts retailers on a commission basis.",
    "status": "Status",
    "progress": "The programme is in development. There are currently no active affiliate links.",
    "retailer": "For retailers",
    "buyer": "For shoppers",
    "retailerData": "We plan to use product links and authorised product data. Prices, availability, part numbers and vehicle applications help us present offers accurately.",
    "retailerOrders": "PartKryx may earn a commission on confirmed orders attributed to a partner link. Retailers handle orders, payments and customer service.",
    "closure": "When commission links become available, each will be labelled “Ad · Affiliate link”.",
    "ranking": "Commissions do not influence sorting or quality recommendations. The comparison shows available prices and information about vehicle fitment.",
    "parts": "Back to parts search"
  }
};
const languageButton=document.getElementById("partnerLanguage");

function render(){
 localizeStatic(translations[document.documentElement.lang]);
 languageButton.textContent=ui("EN","DE");
 languageButton.setAttribute("aria-label",ui("Switch to English","Auf Deutsch wechseln"));
}
restorePagePreferences();
render();
languageButton.onclick=()=>{
 const lang=ui("en","de");
 document.documentElement.lang=lang;
 try{localStorage.setItem("cp-lang",lang);}catch{ /* Keep the language for the current page. */ }
 render();
};
window.addEventListener("storage",event=>{
 if(event.key!=="cp-lang"&&event.key!=="cp-dark"&&event.key!==null)return;
 restorePagePreferences();render();
});
window.addEventListener("pageshow",event=>{
 if(!event.persisted)return;
 restorePagePreferences();render();
});
