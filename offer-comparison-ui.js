import {ui,partLabel,numberLocale} from "./ui-language.js?v=68";
import {englishPartLabels,understandPartQuery} from "./supabase/functions/live-web-search/part-search.mjs?v=68";
import {buildComparison,comparisonRecommendations,sortComparison,cheaperIdentical,pricedOffer,comparisonArticle} from "./offer-comparison.js?v=73";
import {confirmedFitment,createFitmentGuide,createFitmentStatus,fitmentLabel,fitmentState,withVehicleFitment} from "./fitment-guide.js?v=73";

const formats=Object.fromEntries(["de-DE","en-GB"].map(locale=>[locale,{
 euros:new Intl.NumberFormat(locale,{style:"currency",currency:"EUR"}),
 date:new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short"})
}]));
const euros={format:value=>formats[numberLocale()].euros.format(value)};
const conditions=()=>({new:ui("Neuware laut Anbieter","New, according to seller"),used:ui("Gebraucht laut Anbieter","Used, according to seller"),refurbished:ui("Überholt laut Anbieter","Refurbished, according to seller"),damaged:ui("Beschädigt laut Anbieter","Damaged, according to seller"),unknown:ui("Zustand beim Händler prüfen","Check condition with seller")});
const shipping=row=>row.shipping===null?ui("Beim Händler prüfen","Check with retailer"):euros.format(row.shipping);
const total=row=>row.total===null?ui("Versand noch offen","Shipping unknown"):euros.format(row.total);
const quantity=row=>row.quantity?row.quantity+ui(" Stück pro Angebot",row.quantity===1?" unit per offer":" units per offer"):ui("Stück / Satz beim Händler prüfen","Check pack size with seller");
const rating=row=>row.rating?`${row.rating.value.toLocaleString(numberLocale())} / ${row.rating.best} · ${row.rating.count} ${ui(row.rating.count===1?"Produktbewertung":"Produktbewertungen",row.rating.count===1?"product review":"product reviews")}`:ui("Noch keine Produktbewertungen","No product reviews yet");
const condition=row=>conditions()[row.itemCondition]||conditions().unknown;
function availability(value){
 const key=value.toLowerCase().replace(/[^a-z]/g,"");
 return ({
  instock:ui("Auf Lager","In stock"),outofstock:ui("Nicht auf Lager","Out of stock"),
  limitedavailability:ui("Begrenzt verfügbar","Limited availability"),preorder:ui("Vorbestellbar","Available for pre-order"),
  preorderonly:ui("Vorbestellbar","Available for pre-order"),backorder:ui("Nachbestellt","On backorder"),
  soldout:ui("Ausverkauft","Sold out"),discontinued:ui("Ausgelaufen","Discontinued"),
  onlineonly:ui("Nur online verfügbar","Available online only"),instoreonly:ui("Nur im Geschäft verfügbar","Available in store only"),
  auflager:ui("Auf Lager","In stock"),nichtlieferbar:ui("Nicht lieferbar","Unavailable"),ausverkauft:ui("Ausverkauft","Sold out"),
 })[key]||ui("Beim Händler prüfen","Check with retailer");
}
function sourceLabel(value){
 return value==="Händler-Produktseite"||value==="Retailer product page"?ui("Händler-Produktseite","Retailer product page"):value;
}
const offerTitle=row=>row.kind==="product"?ui(row.name,row.englishName||row.name):partLabel(row.name);
function fitmentNote(text){
 return ({
  "Händlerangebot gefunden. Motor, Getriebe, Baujahr und genaue Ausführung mit dem Anbieter abgleichen.":
   ui(text,"Check the engine, transmission, model year and exact version with the retailer."),
  "Batterietyp, Spannung, Ah, Maße und Polanordnung mit der Fahrzeugvorgabe abgleichen.":
   ui(text,"Check the battery type, voltage, capacity, dimensions and terminal layout against the vehicle specification."),
  "Fahrzeugzuordnung beim Verkäufer prüfen; keine bestätigte Passform.":
   ui("Fahrzeugzuordnung beim Verkäufer prüfen.","Check vehicle fitment with the retailer.")
 })[text]||ui("Originalangabe der Quelle","Original source details")+" · "+text;
}
const priceDate=value=>Number.isFinite(Date.parse(value))?formats[numberLocale()].date.format(new Date(value)):"";
const offerLink=row=>fitmentState(row)==="conflict"
 ? link(ui("Händlerangaben ansehen ↗","View retailer details ↗"),row.url,"comparison-table-link")
 : link(confirmedFitment(row)?ui("Angebot beim Händler öffnen ↗","Open retailer offer ↗"):
  ui("Produktseite öffnen und Passform prüfen ↗","Open product page and check fitment ↗"),row.url,"comparison-buy");

function el(tag,className,content){
 const node=document.createElement(tag);
 if(className)node.className=className;
 if(content!==undefined)node.textContent=content;
 return node;
}

function link(label,url,className=""){
 const node=el("a",className,label);
 node.setAttribute("href",url);node.target="_blank";node.rel="noopener noreferrer";
 return node;
}

function photo(row,onError){
 const image=el("img");
 image.src=row.image;image.alt=offerTitle(row);
 image.loading="lazy";image.decoding="async";image.referrerPolicy="no-referrer";
 image.addEventListener("error",()=>onError(row),{once:true});
 return image;
}

function card(row,offers,recommendations,onPhotoError,saveControl,compareButton,photoFailed,fitmentContext){
 const article=el("article","comparison-card");article.dataset.url=row.url;
 const visual=el("div","comparison-visual");
 if(row.image){
  const caption=row.imageSource?ui("Vorschaubild · ","Preview · ")+sourceLabel(row.imageSource):ui("Produktfoto vom Händler","Retailer product photo");
  visual.append(photo(row,onPhotoError),el("span","comparison-photo-note",caption));
 }else{
  visual.classList.add("comparison-photo-missing");
  visual.append(el("span","",photoFailed?ui("Produktfoto gerade nicht abrufbar","Product photo temporarily unavailable"):ui("Produktfoto beim Händler ansehen","See photo on retailer site")));
 }
 const body=el("div","comparison-body"),badges=el("div","comparison-badges");
 if(recommendations.featured?.url===row.url)badges.append(el("span","comparison-badge comparison-recommended-badge",ui("Empfohlen","Recommended")));
 if(recommendations.price?.url===row.url)badges.append(el("span","comparison-badge",ui("Preis-Tipp","Price pick")));
 if(badges.childElementCount)body.append(badges);
 body.append(el("p","comparison-merchant",row.merchant),el("h3","",offerTitle(row)),createFitmentStatus(row));
 if(row.manufacturer||row.sku)body.append(el("p","comparison-detail",[row.manufacturer,row.sku&&ui("Art.-Nr. ","Part no. ")+row.sku].filter(Boolean).join(" · ")));
 body.append(createFitmentGuide(row,fitmentContext));
 const price=el("div","comparison-price");
 price.append(el("strong","",euros.format(row.price)),el("span","",row.priceSource?ui("Artikelpreis · ","Item price · ")+sourceLabel(row.priceSource):ui("Artikelpreis laut Händler","Retailer item price")));
 if(row.total!==null)price.append(el("span","comparison-delivered",euros.format(row.total)+ui(" inkl. ausgewiesenem Versand (DE)"," including listed German delivery")));
 body.append(price);

 const facts=el("dl","comparison-facts");
 for(const [label,value] of [
  [ui("Versand (DE)","Shipping (DE)"),shipping(row)],[ui("Gesamt","Total"),total(row)],[ui("Lieferumfang","Pack size"),quantity(row)],
  [ui("Bewertung","Rating"),rating(row)],[ui("Zustand","Condition"),condition(row)],[ui("Verfügbarkeit","Availability"),availability(row.availability)]
 ]){
  if(value)facts.append(el("dt","",label),el("dd","",value));
 }
 const details=el("details","comparison-conditions comparison-offer-details");
 details.append(el("summary","",ui("Angebotsdetails","Offer details")),facts);
 if(row.rating)details.append(el("p","comparison-detail",ui("Produktbewertungen laut ","Product reviews from ")+(row.ratingSource||ui("Händler","Retailer"))+"."));
 if(offerTitle(row)!==row.name)details.append(el("p","comparison-detail",ui("Originalbezeichnung des Händlers · ","Original retailer title · ")+row.name));
 if(row.description&&row.description!==row.name)details.append(el("p","comparison-description",ui("Originalbeschreibung des Händlers","Original retailer description")+" · "+row.description));
 if(row.deliveryNote)details.append(el("p","comparison-detail",ui("Versandhinweis des Händlers","Original retailer shipping note")+" · "+row.deliveryNote));
 body.append(details);
 if(row.condition){
  const application=el("details","comparison-conditions");
  application.append(el("summary","",ui("Fahrzeuganwendung ansehen","View vehicle application")),el("p","",fitmentNote(row.condition)));
  body.append(application);
 }
 const when=priceDate(row.observedAt);
 if(when)body.append(el("p","comparison-detail",`${row.stalePrice?ui("Letzter Preisstand","Last price check"):ui("Preisstand","Price checked")} · ${when}`));
 if(row.factsAt)body.append(el("p","comparison-detail",ui("Weitere Angaben · ","Extra details · ")+priceDate(row.factsAt)));
 const cheaper=cheaperIdentical(row,offers);
 if(cheaper)body.append(link(ui("Gleiches Teil und gleicher Lieferumfang bei ","Same part and pack size at ")+cheaper.merchant+" · "+euros.format(cheaper.price),cheaper.url,"comparison-alternative"));

 const actions=el("div","comparison-actions");
 const save=saveControl?.(row,row.url);
 if(save)actions.append(save);
 actions.append(offerLink(row));
 if(row.sourceUrl)actions.append(link(ui("Herstellerbeleg ↗","Manufacturer source ↗"),row.sourceUrl));
 body.append(actions);
 if(compareButton)body.append(compareButton);
 article.append(visual,body);
 return article;
}

function featuredPanel(recommendations,onPhotoError){
 const panel=el("section","comparison-featured");
 panel.setAttribute("aria-label",ui("Qualitätsempfehlung","Quality recommendation"));
 const row=recommendations.featured;
 if(!row){
  panel.classList.add("comparison-featured-empty");
  panel.append(el("p","",ui("Eine Qualitätsempfehlung setzt einen Fahrzeugbeleg und ausreichend Produktbewertungen voraus.","A recommendation requires documented fitment and enough product reviews.")));
  return panel;
 }
 const visual=el("div","comparison-featured-photo"),body=el("div","comparison-featured-body");
 visual.append(photo(row,onPhotoError));
 body.append(el("span","comparison-badge comparison-recommended-badge",ui("Empfohlen","Recommended")),el("h3","",offerTitle(row)),
  el("p","comparison-featured-price",euros.format(row.price)+" · "+row.merchant),el("p","",rating(row)));
 body.append(el("p","comparison-featured-reason",ui("Warum empfohlen · ","Why this is recommended · ")+fitmentLabel(row)+
  ui(". Der Vergleich berücksichtigt mindestens 4 von 5 Sternen und mindestens 5 Produktbewertungen.",". Requires at least 4 out of 5 stars and at least 5 product reviews.")));
 body.append(link(ui("Empfohlenes Angebot ansehen ↗","See recommended offer ↗"),row.url,"comparison-buy"));
 panel.append(visual,body);
 return panel;
}

function comparisonTable(rows){
 const viewport=el("div","comparison-table-scroll");
 viewport.tabIndex=0;
 viewport.setAttribute("role","region");
 viewport.setAttribute("aria-label",ui("Ausgewählte Angebote vergleichen","Compare selected offers"));
 const table=el("table","comparison-table"),head=el("thead"),titles=el("tr");
 titles.append(el("td"));
 for(const row of rows){
  const title=el("th");
  title.setAttribute("scope","col");
  title.append(el("span","comparison-table-merchant",row.merchant),el("strong","",[offerTitle(row),row.sku].filter(Boolean).join(" · ")));
  titles.append(title);
 }
 head.append(titles);
 const body=el("tbody");
 for(const [label,getValue] of [
  [ui("Artikelpreis","Item price"),row=>euros.format(row.price)],[ui("Versand (DE)","Shipping (DE)"),shipping],[ui("Gesamt","Total"),total],
  [ui("Passform","Fitment"),fitmentLabel],[ui("Lieferumfang","Pack size"),quantity],[ui("Zustand","Condition"),condition],[ui("Bewertung","Rating"),rating],
  [ui("Preisstand","Price checked"),row=>priceDate(row.observedAt)||ui("Abrufzeit unbekannt","Time checked unknown")]
 ]){
  const tr=el("tr"),th=el("th","",label);
  th.setAttribute("scope","row");tr.append(th);
  for(const row of rows)tr.append(el("td","",getValue(row)));
  body.append(tr);
 }
 const actions=el("tr"),label=el("th","",ui("Zum Angebot","View offer"));
 label.setAttribute("scope","row");actions.append(label);
 for(const row of rows){
  const cell=el("td");
  cell.append(offerLink(row));
  actions.append(cell);
 }
 body.append(actions);
 table.append(head,body);viewport.append(table);
 return viewport;
}

function retailerOverview(rows,createCompareButton,fitmentContext){
 const table=el("table","comparison-table comparison-retailers");
 const headings=el("tr");
 const labels=[ui("Händler und Artikel","Retailer and part"),ui("Artikelpreis","Item price"),
  ui("Versand","Shipping"),ui("Gesamt","Total"),ui("Passform","Fitment"),ui("Angebot","Offer")];
 for(const label of labels){
  const cell=el("th","",label);
  cell.setAttribute("scope","col");
  headings.append(cell);
 }
 const head=el("thead"),body=el("tbody");
 head.append(headings);
 for(const row of rows){
  const tr=el("tr");
  const item=el("th");
  item.setAttribute("scope","row");
  item.append(el("strong","",row.merchant),el("span","comparison-table-merchant",offerTitle(row)));
  if(row.sku)item.append(el("span","comparison-table-merchant",[row.manufacturer,row.sku].filter(Boolean).join(" · ")));
  item.append(el("span","comparison-table-merchant",quantity(row)));
  const action=el("td","comparison-retailer-actions");
  action.append(offerLink(row),createCompareButton(row));
  const fitment=el("td","",fitmentLabel(row));
  if(!confirmedFitment(row))fitment.append(createFitmentGuide(row,fitmentContext));
  tr.dataset.url=row.url;
  tr.append(item,el("td","",euros.format(row.price)),el("td","",shipping(row)),el("td","",row.total===null?"—":euros.format(row.total)),fitment,action);
  [...tr.cells||tr.children].forEach((cell,index)=>{cell.dataset.label=labels[index];});
  body.append(tr);
 }
 table.append(head,body);
 const viewport=el("div","comparison-table-scroll comparison-retailers-scroll");
 viewport.tabIndex=0;
 viewport.setAttribute("role","region");
 viewport.setAttribute("aria-label",ui("Händlerübersicht","Retailer overview"));
 viewport.append(table);
 return viewport;
}

function sourceList(rows,hasOffers,saveControl,fitmentContext){
 const details=el("details","comparison-incomplete");
 details.open=!hasOffers;
 details.append(el("summary","",ui("Weitere Händler- und Recherchequellen (","More retailer and research sources (")+rows.length+")"));
 const list=el("ul");
 for(const row of rows){
  const item=el("li");
  item.dataset.url=row.url;
  item.append(link([offerTitle(row),row.sku,row.merchant].filter(Boolean).join(" · "),row.url),
   el("span","",row.sourceKind==="manufacturer_catalogue"?ui("Herstellerkatalog · Teilenummer abgleichen","Manufacturer catalogue · check the part number"):
    row.sourceKind==="retailer_catalogue"?ui("Fahrzeugkatalog · Motor und Bremssystem auswählen","Vehicle catalogue · select the engine and brake system"):
    row.kind==="source"?ui("Händler- oder Recherchequelle","Retailer or research source"):ui("Kein konkreter EUR-Preis verfügbar","No verified EUR price")));
  if(row.kind==="product")item.append(createFitmentStatus(row),createFitmentGuide(row,fitmentContext));
  const save=row.kind==="product"?saveControl?.(row,row.url):null;
  if(save)item.append(save);
  list.append(item);
 }
 details.append(list);
 return details;
}

export function renderOfferComparison(container,data={},options={}){
 const {term="",vehicle}=options.fitmentContext||{};
 const englishName=englishPartLabels[understandPartQuery(term).recognized]||"";
 const rows=buildComparison(data).map(row=>withVehicleFitment({...row,englishName},vehicle));
 container.replaceChildren();container.hidden=!rows.length;
 container.refreshLanguage=null;
 if(!rows.length)return {rows,offers:[]};
 const now=options.now??Date.now(),failed=new Set(),selected=new Set();
 const state={rows,offers:rows.filter(pricedOffer)};
 let mode="recommended",merchant="",manufacturer="",article="",onlyConfirmed=false,showSelection=false;
 let display="overview",shown=8;
 const tray=el("section","comparison-selection");
 const toolbar=el("div","comparison-selection-toolbar");
 const selectionCount=el("strong","comparison-selection-count");
 selectionCount.setAttribute("role","status");
 const compare=el("button","comparison-selection-open",ui("Vergleich öffnen","Open comparison"));
 compare.type="button";compare.setAttribute("aria-controls","selectedOfferComparison");
 const clear=el("button","comparison-selection-clear",ui("Auswahl leeren","Clear selection"));clear.type="button";
 const selectionView=el("div","comparison-selection-view");
 selectionView.id="selectedOfferComparison";
 toolbar.append(selectionCount,compare,clear);
 tray.append(toolbar,selectionView);

 const renderSelection=()=>{
  tray.hidden=!selected.size;
  selectionCount.textContent=selected.size+ui(" von 3 Angeboten ausgewählt"," of 3 offers selected");
  compare.disabled=selected.size<2;
  compare.textContent=showSelection?ui("Vergleich schließen","Close comparison"):ui("Vergleich öffnen","Open comparison");
  compare.setAttribute("aria-expanded",String(showSelection));
  tray.classList.toggle("comparison-selection-expanded",showSelection);
  selectionView.hidden=!showSelection;
  selectionView.replaceChildren();
  if(showSelection)selectionView.append(comparisonTable([...selected].map(url=>state.offers.find(row=>row.url===url))));
  for(const button of container.querySelectorAll("button[data-compare-offer]")){
   const chosen=selected.has(button.dataset.compareOffer);
   button.textContent=chosen?ui("✓ Im Vergleich","✓ In comparison"):ui("+ Zum Vergleich","+ Compare");
   button.setAttribute("aria-pressed",String(chosen));
   button.disabled=!chosen&&selected.size>=3;
  }
 };
 compare.onclick=()=>{
  showSelection=!showSelection;
  renderSelection();
  if(showSelection){selectionView.querySelector("[tabindex]")?.focus({preventScroll:true});compare.scrollIntoView?.({block:"start"});}
 };
 clear.onclick=()=>{
  selected.clear();showSelection=false;renderSelection();
  container.querySelector("button[data-compare-offer]")?.focus();
 };
 const compareButton=row=>{
  const button=el("button","comparison-select");
  button.type="button";button.dataset.compareOffer=row.url;
  const title=[offerTitle(row),row.englishName&&ui("",row.sku)].filter(Boolean).join(" · ");
  button.setAttribute("aria-label",title+ui(" bei "," at ")+row.merchant+ui(" vergleichen"," – compare"));
  button.onclick=()=>{
   if(selected.has(row.url))selected.delete(row.url);
   else if(selected.size<3)selected.add(row.url);
   if(selected.size<2)showSelection=false;
   renderSelection();
  };
  return button;
 };

 const paint=()=>{
  const offers=rows.filter(pricedOffer).map(row=>failed.has(row.url)?{...row,image:""}:row);
  state.offers=offers;
  const sources=rows.filter(row=>!pricedOffer(row));
  const recommendations=comparisonRecommendations(offers,now);
  state.recommendations=recommendations;
  const focused=document.activeElement;
  const focusKey=focused?.dataset.comparisonControl||focused?.dataset.compareOffer;
  const openDetails=new Set([...container.querySelectorAll("details[open]")].map(detail=>{
   const url=detail.closest("[data-url]")?.dataset.url||"";
   return url+"|"+detail.className;
  }));
  const closedSources=container.querySelector(".comparison-incomplete")?.open===false;
  container.replaceChildren();
  const onPhotoError=row=>{if(!failed.has(row.url)&&container.contains(tray)){failed.add(row.url);paint();}};
  const heading=el("header","comparison-heading");
  const withPhotos=offers.filter(row=>row.image).length;
  const sellerCount=new Set(offers.map(row=>row.merchant.toLocaleLowerCase("de-DE"))).size;
  heading.append(el("h3","",offers.length?ui("Angebote vergleichen","Compare offers"):ui("Händler und Quellen","Retailers and sources")));
  if(offers.length)heading.append(el("p","",`${offers.length} ${offers.length===1?ui("Angebot","offer"):ui("Angebote","offers")}${ui(" mit Preis · "," with price · ")}${withPhotos}${ui(" mit Foto · "," with photo · ")}${sellerCount}${ui(" Händler",sellerCount===1?" retailer":" retailers")}`));
  container.append(heading);
  if(offers.length)container.append(featuredPanel(recommendations,onPhotoError));

  const controls=el("div","comparison-controls");
  const selectControl=(labelKey,name,labelText,choices,current,onChange)=>{
   const label=el("label","",labelText),select=el("select");
   select.setAttribute("aria-label",name);
   select.dataset.comparisonControl=labelKey;
   for(const [value,text] of choices){
    const option=el("option","",text);option.value=value;
    if(value===current)option.selected=true;
    select.append(option);
   }
   label.append(select);controls.append(label);
   select.onchange=()=>{shown=8;onChange(select.value);paint();};
  };
  const merchants=[...new Set(offers.map(row=>row.merchant))].sort();
  const manufacturers=[...new Set(offers.map(row=>row.manufacturer).filter(Boolean))].sort();
  const confirmed=offers.filter(confirmedFitment).length;
  const articleGroups=new Map();
  for(const row of offers){
   const key=comparisonArticle(row);
   if(!key)continue;
   if(!articleGroups.has(key))articleGroups.set(key,{label:row.manufacturer+" "+row.sku,sellers:new Set()});
   articleGroups.get(key).sellers.add(new URL(row.url).hostname.replace(/^www\./,""));
  }
  if(offers.length){
   selectControl("sort",ui("Angebote sortieren","Sort offers"),ui("Sortieren nach","Sort by"),[
    ["recommended",ui("Empfehlung & Fahrzeugabgleich","Recommendation and fitment")],["price",ui("Artikelpreis aufsteigend","Item price, low to high")],
    ["total",ui("Gesamtpreis bei bekanntem Versand","Total with known shipping")],["rating",ui("Produktbewertungen","Product reviews")],["value",ui("Preis & Bewertung","Price and rating")]
   ],mode,value=>mode=value);
   if(merchants.length>1)selectControl("merchant",ui("Händler filtern","Filter seller"),ui("Händler","Retailer"),[["",ui("Alle Händler","All retailers")],...merchants.map(name=>[name,name])],merchant,value=>merchant=value);
   if(manufacturers.length>1)selectControl("manufacturer",ui("Hersteller filtern","Filter manufacturer"),ui("Hersteller","Manufacturer"),[["",ui("Alle Hersteller","All manufacturers")],...manufacturers.map(name=>[name,name])],manufacturer,value=>manufacturer=value);
   if(confirmed && confirmed<offers.length)selectControl("fitment",ui("Nach Passform filtern","Filter by fitment"),ui("Passform","Fitment"),[
    ["all",ui("Alle Angebote","All offers")],["confirmed",ui("Nur bestätigte Passform","Confirmed fitment only")]
   ],onlyConfirmed?"confirmed":"all",value=>onlyConfirmed=value==="confirmed");
   const sameArticles=[...articleGroups].filter(([,group])=>group.sellers.size>1);
   if(sameArticles.length)selectControl("article",ui("Identischen Artikel wählen","Choose the same article"),ui("Gleicher Artikel","Same article"),
    [["",ui("Alle Artikel","All articles")],...sameArticles.map(([key,group])=>[key,group.label+" · "+group.sellers.size+" "+ui("Händler","retailers")])],article,value=>{article=value;merchant="";manufacturer="";});
   container.append(controls);
   const views=el("div","comparison-view-buttons");
   for(const [key,label] of [["overview",ui("Händlerübersicht","Retailer overview")],["cards",ui("Angebotsdetails","Offer details")]]){
    const button=el("button","outline-btn",label);
    button.type="button";button.setAttribute("aria-pressed",String(display===key));
    button.dataset.comparisonControl=key;
    button.onclick=()=>{display=key;paint();};
    views.append(button);
   }
   container.append(views);
  }
  const visible=sortComparison(offers,mode,now).filter(row=>(!onlyConfirmed||confirmedFitment(row))&&
   (!merchant||row.merchant===merchant)&&(!manufacturer||row.manufacturer===manufacturer)&&(!article||comparisonArticle(row)===article));
  if(offers.length){
   const count=el("p","comparison-count",visible.length+ui(" von "," of ")+offers.length+ui(" Angeboten"," offers")+
    ui(" · Passform bestätigt bei "," · Fitment confirmed for ")+visible.filter(confirmedFitment).length);
   count.setAttribute("role","status");
   container.append(count);
  }
  const makeCard=row=>card(row,offers,recommendations,onPhotoError,options.saveControl,offers.length>=2?compareButton(row):null,failed.has(row.url),options.fitmentContext);
  if(display==="overview"&&visible.length>1)container.append(retailerOverview(visible.slice(0,shown),compareButton,options.fitmentContext));
  if(display==="overview"&&visible.length>shown){
   const more=el("button","outline-btn comparison-more",ui("Weitere Angebote anzeigen","Show more offers"));
   more.type="button";
   more.onclick=()=>{shown+=8;paint();container.querySelector(".comparison-more")?.focus();};
   container.append(more);
  }
  const cards=display==="cards"||visible.length===1?visible:[];
  const specific=cards.filter(row=>!row.generalCandidate),general=cards.filter(row=>row.generalCandidate);
  if(specific.length){
   const grid=el("div","comparison-grid");
   grid.append(...specific.map(makeCard));container.append(grid);
  }
  if(general.length){
   const section=el("section","comparison-general"),grid=el("div","comparison-grid");
   section.append(el("h4","",ui("Weitere Produkttreffer","Other product results")));
   grid.append(...general.map(makeCard));
   section.append(grid);container.append(section);
  }
  if(!visible.length&&(!sources.length||offers.length)){
   const empty=el("div","comparison-empty");
   empty.append(el("p","",offers.length?ui("Für diese Filterauswahl gibt es kein Angebot.","No offers match these filters."):ui("Kein Angebot mit Artikelpreis gefunden.","No offers with an item price found.")));
   if(offers.length){
    const reset=el("button","outline-btn",ui("Filter zurücksetzen","Reset filters"));reset.type="button";
    reset.onclick=()=>{
     merchant="";manufacturer="";article="";onlyConfirmed=false;paint();
     container.querySelector(".comparison-controls select")?.focus();
    };
    empty.append(reset);
   }
   container.append(empty);
  }
  if(sources.length){
   container.append(sourceList(sources,offers.length>0,options.saveControl,options.fitmentContext));
   if(!offers.length&&sources.every(row=>row.kind==="source"))container.append(createFitmentGuide({},options.fitmentContext));
  }

  const method=el("details","comparison-method");
  method.append(el("summary","",ui("Preise und Empfehlungen","Pricing and recommendations")),
   el("p","",ui("Der Vergleich zeigt die gefundenen Angebote. Artikelpreise beziehen sich auf den angegebenen Lieferumfang. Eine Qualitätsempfehlung berücksichtigt Herstellerzuordnung, offene Passformfragen und belegte Produktbewertungen.","Item prices apply to the stated pack size. Recommendations consider manufacturer applications, unresolved fitment questions and documented product reviews.")));
  if(data.provider==="serper")method.append(el("p","",ui("Zusätzliche Angebote kommen über Serper aus Google Shopping. Den Preisstand findest du am jeweiligen Angebot.","Additional offers come from Google Shopping via Serper. Each offer shows when its price was checked.")));
  container.append(method,tray);
  renderSelection();
  for(const detail of container.querySelectorAll("details")){
   const url=detail.closest("[data-url]")?.dataset.url||"";
   if(openDetails.has(url+"|"+detail.className))detail.open=true;
   else if(closedSources&&detail.classList.contains("comparison-incomplete"))detail.open=false;
  }
  if(focusKey)[...container.querySelectorAll("[data-comparison-control], [data-compare-offer]")]
   .find(node=>(node.dataset.comparisonControl||node.dataset.compareOffer)===focusKey)?.focus({preventScroll:true});
 };
 container.refreshLanguage=()=>{clear.textContent=ui("Auswahl leeren","Clear selection");paint();};
 paint();
 return state;
}
