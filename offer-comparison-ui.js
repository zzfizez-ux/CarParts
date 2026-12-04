import {buildComparison,comparisonRecommendations,sortComparison,cheaperIdentical,pricedOffer} from "./offer-comparison.js?v=59";
import {offerOpeningLink} from "./supabase/functions/live-web-search/product-link.mjs?v=51";

const euros=new Intl.NumberFormat("de-DE",{style:"currency",currency:"EUR"});
const dateFormat=new Intl.DateTimeFormat("de-DE",{dateStyle:"short",timeStyle:"short"});
const conditions={new:"Neuware laut Anbieter",used:"Gebraucht laut Anbieter",refurbished:"Überholt laut Anbieter",damaged:"Beschädigt laut Anbieter",unknown:"Zustand beim Händler prüfen"};
const unresolvedNames={axle:"Achse",side:"Einbauseite",source:"Herstellerquelle",equipment_code:"Ausstattungscode"};
const fitmentLabels={
 catalogue_match:"Passform laut BMW-Teilekatalog bestätigt",
 reference_match:"Teilenummer & Herstelleranwendung abgeglichen",
 cross_reference_found:"OE-Referenz dokumentiert · Ausführung abgleichen",
 application_found:"Herstelleranwendung · Ausführung abgleichen"
};
const fitment=row=>row.generalCandidate?"Allgemeiner Produkttreffer · Passform offen":
 fitmentLabels[row.fitment]||"Angebot gefunden · Passform noch prüfen";
const shipping=row=>row.shipping===null?row.deliveryNote||"Beim Händler prüfen":euros.format(row.shipping);
const total=row=>row.total===null?"Versand noch offen":euros.format(row.total);
const quantity=row=>row.quantity?row.quantity+" Stück pro Angebot":"Stück / Satz beim Händler prüfen";
const rating=row=>row.rating?`${row.rating.value.toLocaleString("de-DE")} / ${row.rating.best} · ${row.rating.count} Produktbewertungen`:"Noch keine Produktbewertungen";
const condition=row=>conditions[row.itemCondition]||conditions.unknown;
const destination=row=>row.offerLinkType==="lookup"?offerOpeningLink(row.name,row.merchant)||row.url:row.url;
const priceDate=value=>Number.isFinite(Date.parse(value))?dateFormat.format(new Date(value)):"";
const offerLink=row=>link(row.offerLinkType==="lookup"?"Händlerangebot öffnen ↗":"Beim Händler bestellen ↗",destination(row),"comparison-buy");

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
 image.src=row.image;image.alt=row.name;
 image.loading="lazy";image.decoding="async";image.referrerPolicy="no-referrer";
 image.addEventListener("error",()=>onError(row),{once:true});
 return image;
}

function card(row,offers,recommendations,onPhotoError,saveControl,compareButton,photoFailed){
 const article=el("article","comparison-card");article.dataset.url=row.url;
 const visual=el("div","comparison-visual");
 if(row.image){
  const caption=row.imageSource?"Vorschaubild · "+row.imageSource:"Produktfoto vom Händler";
  visual.append(photo(row,onPhotoError),el("span","comparison-photo-note",caption));
 }else{
  visual.classList.add("comparison-photo-missing");
  visual.append(el("span","",photoFailed?"Produktfoto gerade nicht abrufbar":"Produktfoto beim Händler ansehen"));
 }
 const body=el("div","comparison-body"),badges=el("div","comparison-badges");
 if(recommendations.featured?.url===row.url)badges.append(el("span","comparison-badge comparison-recommended-badge","Empfohlen"));
 if(recommendations.price?.url===row.url)badges.append(el("span","comparison-badge","Preis-Tipp"));
 if(badges.childElementCount)body.append(badges);
 body.append(el("p","comparison-merchant",row.merchant),el("h3","",row.name),el("p","comparison-fitment",fitment(row)));
 if(row.unresolved.length)body.append(el("p","comparison-open","Offen · "+row.unresolved.map(item=>unresolvedNames[item]||item).join(", ")));
 if(row.manufacturer||row.sku)body.append(el("p","comparison-detail",[row.manufacturer,row.sku&&"Art.-Nr. "+row.sku].filter(Boolean).join(" · ")));
 const price=el("div","comparison-price");
 price.append(el("strong","",euros.format(row.price)),el("span","",row.priceSource?"Artikelpreis · "+row.priceSource:"Artikelpreis laut Händler"));
 if(row.total!==null)price.append(el("span","comparison-delivered",euros.format(row.total)+" inkl. ausgewiesenem Versand (DE)"));
 body.append(price);

 const facts=el("dl","comparison-facts");
 for(const [label,value] of [
  ["Versand (DE)",shipping(row)],["Gesamt",total(row)],["Lieferumfang",quantity(row)],
  ["Bewertung",rating(row)],["Zustand",condition(row)],["Verfügbarkeit",row.availability.replace(/([a-z])([A-Z])/g,"$1 $2")]
 ]){
  if(value)facts.append(el("dt","",label),el("dd","",value));
 }
 const details=el("details","comparison-conditions comparison-offer-details");
 details.append(el("summary","","Angebotsdetails"),facts);
 if(row.rating)details.append(el("p","comparison-detail","Produktbewertungen laut "+(row.ratingSource||"Händler")+"."));
 if(row.description&&row.description!==row.name)details.append(el("p","comparison-description",row.description));
 body.append(details);
 if(row.condition){
  const application=el("details","comparison-conditions");
  application.append(el("summary","","Fahrzeuganwendung ansehen"),el("p","",row.condition));
  body.append(application);
 }
 const when=priceDate(row.observedAt);
 if(when)body.append(el("p","comparison-detail",`${row.stalePrice?"Letzter Preisstand":"Preisstand"} · ${when}`));
 if(row.factsAt)body.append(el("p","comparison-detail","Weitere Angaben · "+priceDate(row.factsAt)));
 const cheaper=cheaperIdentical(row,offers);
 if(cheaper)body.append(link(`Gleiches Teil und gleicher Lieferumfang bei ${cheaper.merchant} · ${euros.format(cheaper.price)}`,cheaper.url,"comparison-alternative"));

 const actions=el("div","comparison-actions");
 const save=saveControl?.(row,destination(row));
 if(save)actions.append(save);
 actions.append(offerLink(row));
 if(row.sourceUrl)actions.append(link("Herstellerbeleg ↗",row.sourceUrl));
 body.append(actions);
 if(compareButton)body.append(compareButton);
 article.append(visual,body);
 return article;
}

function featuredPanel(recommendations,onPhotoError){
 const panel=el("section","comparison-featured");
 panel.setAttribute("aria-label","Qualitätsempfehlung");
 const row=recommendations.featured;
 if(!row){
  panel.classList.add("comparison-featured-empty");
  panel.append(el("p","","Eine Qualitätsempfehlung setzt einen Fahrzeugbeleg und ausreichend Produktbewertungen voraus."));
  return panel;
 }
 const visual=el("div","comparison-featured-photo"),body=el("div","comparison-featured-body");
 visual.append(photo(row,onPhotoError));
 body.append(el("span","comparison-badge comparison-recommended-badge","Empfohlen"),el("h3","",row.name),
  el("p","comparison-featured-price",euros.format(row.price)+" · "+row.merchant),el("p","",rating(row)));
 body.append(el("p","comparison-featured-reason","Warum empfohlen · "+fitment(row)+
  ". Der Vergleich berücksichtigt mindestens 4 von 5 Sternen und mindestens 5 Produktbewertungen."));
 body.append(link("Empfohlenes Angebot ansehen ↗",destination(row),"comparison-buy"));
 panel.append(visual,body);
 return panel;
}

function comparisonTable(rows){
 const viewport=el("div","comparison-table-scroll");
 viewport.tabIndex=0;
 viewport.setAttribute("role","region");
 viewport.setAttribute("aria-label","Ausgewählte Angebote vergleichen");
 const table=el("table","comparison-table"),head=el("thead"),titles=el("tr");
 titles.append(el("td"));
 for(const row of rows){
  const title=el("th");
  title.setAttribute("scope","col");
  title.append(el("span","comparison-table-merchant",row.merchant),el("strong","",row.name));
  titles.append(title);
 }
 head.append(titles);
 const body=el("tbody");
 for(const [label,getValue] of [
  ["Artikelpreis",row=>euros.format(row.price)],["Versand (DE)",shipping],["Gesamt",total],
  ["Passform",fitment],["Lieferumfang",quantity],["Zustand",condition],["Bewertung",rating],
  ["Preisstand",row=>priceDate(row.observedAt)||"Abrufzeit unbekannt"]
 ]){
  const tr=el("tr"),th=el("th","",label);
  th.setAttribute("scope","row");tr.append(th);
  for(const row of rows)tr.append(el("td","",getValue(row)));
  body.append(tr);
 }
 const actions=el("tr"),label=el("th","","Zum Angebot");
 label.setAttribute("scope","row");actions.append(label);
 for(const row of rows){
  const cell=el("td");
  cell.append(link("Händler ↗",destination(row),"comparison-table-link"));
  actions.append(cell);
 }
 body.append(actions);
 table.append(head,body);viewport.append(table);
 return viewport;
}

function sourceList(rows,hasOffers,saveControl){
 const details=el("details","comparison-incomplete");
 details.open=!hasOffers;
 details.append(el("summary","","Weitere Händler- und Recherchequellen ("+rows.length+")"));
 const list=el("ul");
 for(const row of rows){
  const item=el("li");
  item.append(link(row.name+" · "+row.merchant,destination(row)),
   el("span","",row.kind==="source"?"Händler- oder Recherchequelle":"Kein konkreter EUR-Preis verfügbar"));
  const save=row.kind==="product"?saveControl?.(row,destination(row)):null;
  if(save)item.append(save);
  list.append(item);
 }
 details.append(list);
 return details;
}

export function renderOfferComparison(container,data={},options={}){
 const rows=buildComparison(data);
 container.replaceChildren();container.hidden=!rows.length;
 if(!rows.length)return {rows,offers:[]};
 const now=options.now??Date.now(),failed=new Set(),selected=new Set();
 const state={rows,offers:rows.filter(pricedOffer)};
 let mode="recommended",merchant="",manufacturer="",showSelection=false;
 const tray=el("section","comparison-selection");
 const toolbar=el("div","comparison-selection-toolbar");
 const selectionCount=el("strong","comparison-selection-count");
 selectionCount.setAttribute("role","status");
 const compare=el("button","comparison-selection-open","Vergleich öffnen");
 compare.type="button";compare.setAttribute("aria-controls","selectedOfferComparison");
 const clear=el("button","comparison-selection-clear","Auswahl leeren");clear.type="button";
 const selectionView=el("div","comparison-selection-view");
 selectionView.id="selectedOfferComparison";
 toolbar.append(selectionCount,compare,clear);
 tray.append(toolbar,selectionView);

 const renderSelection=()=>{
  tray.hidden=!selected.size;
  selectionCount.textContent=selected.size+" von 3 Angeboten ausgewählt";
  compare.disabled=selected.size<2;
  compare.textContent=showSelection?"Vergleich schließen":"Vergleich öffnen";
  compare.setAttribute("aria-expanded",String(showSelection));
  tray.classList.toggle("comparison-selection-expanded",showSelection);
  selectionView.hidden=!showSelection;
  selectionView.replaceChildren();
  if(showSelection)selectionView.append(comparisonTable([...selected].map(url=>state.offers.find(row=>row.url===url))));
  for(const button of container.querySelectorAll("button[data-compare-offer]")){
   const chosen=selected.has(button.dataset.compareOffer);
   button.textContent=chosen?"✓ Im Vergleich":"+ Zum Vergleich";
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
  button.setAttribute("aria-label",row.name+" bei "+row.merchant+" vergleichen");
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
  const focused=document.activeElement?.getAttribute("aria-label");
  container.replaceChildren();
  const onPhotoError=row=>{if(!failed.has(row.url)&&container.contains(tray)){failed.add(row.url);paint();}};
  const heading=el("header","comparison-heading");
  const withPhotos=offers.filter(row=>row.image).length;
  const sellerCount=new Set(offers.map(row=>row.merchant.toLocaleLowerCase("de-DE"))).size;
  heading.append(el("h3","",offers.length?"Angebote vergleichen":"Händler und Quellen"));
  if(offers.length)heading.append(el("p","",`${offers.length} ${offers.length===1?"Angebot":"Angebote"} mit Preis · ${withPhotos} mit Foto · ${sellerCount} Händler`));
  container.append(heading);
  if(offers.length)container.append(featuredPanel(recommendations,onPhotoError));

  const controls=el("div","comparison-controls");
  const selectControl=(name,labelText,choices,current,onChange)=>{
   const label=el("label","",labelText),select=el("select");
   select.setAttribute("aria-label",name);
   for(const [value,text] of choices){
    const option=el("option","",text);option.value=value;
    if(value===current)option.selected=true;
    select.append(option);
   }
   label.append(select);controls.append(label);
   select.onchange=()=>{onChange(select.value);paint();};
  };
  const merchants=[...new Set(offers.map(row=>row.merchant))].sort();
  const manufacturers=[...new Set(offers.map(row=>row.manufacturer).filter(Boolean))].sort();
  if(offers.length){
   selectControl("Angebote sortieren","Sortieren nach",[
    ["recommended","Empfehlung & Fahrzeugabgleich"],["price","Artikelpreis aufsteigend"],
    ["total","Gesamtpreis bei bekanntem Versand"],["rating","Produktbewertungen"],["value","Preis & Bewertung"]
   ],mode,value=>mode=value);
   if(merchants.length>1)selectControl("Händler filtern","Händler",[["","Alle Händler"],...merchants.map(name=>[name,name])],merchant,value=>merchant=value);
   if(manufacturers.length>1)selectControl("Hersteller filtern","Hersteller",[["","Alle Hersteller"],...manufacturers.map(name=>[name,name])],manufacturer,value=>manufacturer=value);
   container.append(controls);
  }
  const visible=sortComparison(offers,mode,now).filter(row=>(!merchant||row.merchant===merchant)&&(!manufacturer||row.manufacturer===manufacturer));
  if(offers.length){
   const count=el("p","comparison-count",visible.length+" von "+offers.length+" Angeboten");
   count.setAttribute("role","status");
   container.append(count);
  }
  const makeCard=row=>card(row,offers,recommendations,onPhotoError,options.saveControl,offers.length>=2?compareButton(row):null,failed.has(row.url));
  const specific=visible.filter(row=>!row.generalCandidate),general=visible.filter(row=>row.generalCandidate);
  if(specific.length){
   const grid=el("div","comparison-grid");
   grid.append(...specific.map(makeCard));container.append(grid);
  }
  if(general.length){
   const section=el("section","comparison-general"),grid=el("div","comparison-grid");
   section.append(el("h4","","Weitere Produkttreffer"),el("p","","Die Passform dieser Angebote ist offen."));
   grid.append(...general.map(makeCard));
   section.append(grid);container.append(section);
  }
  if(!visible.length){
   const empty=el("div","comparison-empty");
   empty.append(el("p","",offers.length?"Für diese Filterauswahl gibt es kein Angebot.":"Kein Angebot mit Artikelpreis gefunden."));
   if(offers.length){
    const reset=el("button","outline-btn","Filter zurücksetzen");reset.type="button";
    reset.onclick=()=>{
     merchant="";manufacturer="";paint();
     container.querySelector(".comparison-controls select")?.focus();
    };
    empty.append(reset);
   }
   container.append(empty);
  }
  if(sources.length)container.append(sourceList(sources,offers.length>0,options.saveControl));

  const method=el("details","comparison-method");
  method.append(el("summary","","Preise und Empfehlungen"),
   el("p","","Der Vergleich zeigt die gefundenen Angebote. Artikelpreise beziehen sich auf den angegebenen Lieferumfang. Eine Qualitätsempfehlung berücksichtigt Herstellerzuordnung, offene Passformfragen und belegte Produktbewertungen."));
  if(data.provider==="serper")method.append(el("p","","Zusätzliche Angebote kommen über Serper aus Google Shopping. Den Preisstand findest du am jeweiligen Angebot."));
  container.append(method,tray);
  renderSelection();
  if(focused)[...container.querySelectorAll("[aria-label]")].find(node=>node.getAttribute("aria-label")===focused)?.focus();
 };
 paint();
 return state;
}
