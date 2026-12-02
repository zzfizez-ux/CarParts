import {money} from "./offer-facts.mjs";
import {camshaftPosition,hasPartNumber,partNumber,words} from "./vehicle-fitment.mjs";

function property(root, name) {
  const node = root?.querySelector('[itemprop="'+name+'"]');
  return (node?.getAttribute("content") || node?.getAttribute("href") ||
    node?.getAttribute("src") || node?.textContent || "").trim();
}

function offerPrice(offer) {
  const raw=property(offer,"price");
  if (!/^\d+\.\d{3,6}$/.test(raw) || property(offer,"priceCurrency")!=="EUR") return raw;
  const visible=offer.querySelector('[itemprop="price"]')?.textContent.trim().match(/^([\d.,\s]+)\s*(?:€|EUR)$/);
  const amount=money(visible?.[1]);
  return amount!==null&&Number(Number(raw).toFixed(2))===amount ? amount : raw;
}

// Some shops publish Product and Offer microdata instead of JSON-LD.
export function microdataProduct(doc, selector = '[itemprop="mainEntity"][itemtype$="/Product"]') {
  const products=doc.querySelectorAll(selector);
  if (products.length!==1) return undefined;
  const product=products[0];
  const name=product.querySelector('h1[itemprop="name"]')?.textContent.trim() || property(product,"name");
  if (!name) return undefined;
  const legacy=product.getAttribute("itemtype")==="http://data-vocabulary.org/Product";
  const offerProperty=legacy?"offerDetails":"offers";
  const offerNodes=[...product.querySelectorAll('[itemprop="'+offerProperty+'"][itemtype$="/Offer"]')]
    .filter(offer=>offer.parentElement?.closest('[itemtype$="/Product"]')===product);
  const offers=offerNodes.map(offer=>({
    price:offerPrice(offer),priceCurrency:property(offer,legacy?"currency":"priceCurrency"),
    url:property(offer,"url"),availability:legacy&&property(offer,"availability")==="in_stock"?"InStock":property(offer,"availability"),
    itemCondition:legacy&&property(offer,"condition")==="new"?"NewCondition":property(offer,"itemCondition")
  }));
  return {
    "@type":"Product",name,offers,image:property(product,"image"),itemCondition:property(product,"itemCondition"),
    sku:property(product,"sku"),mpn:property(product,"mpn"),
    description:property(product,"description"),
    brand:property(product.querySelector('[itemprop="brand"]'),"name")
  };
}

export function matchesCamshaftProduct(item,article) {
  if (!item || camshaftPosition(item.name)!==article.camshaft_position) return false;
  const title=words(item.name);
  if (!/\b(?:[a-z]*nockenwelle|camshaft)\b/.test(title) ||
      /\b(passend (?:fur|zu)|geeignet fur|ersatz fur|compatible with|exzenterwelle|eccentric shaft)\b/.test(title)) return false;
  const manufacturer=words(article.manufacturer);
  const brand=words(typeof item.brand==="string"?item.brand:item.brand?.name);
  if (brand ? brand!==manufacturer : !(" "+title+" ").startsWith(" "+manufacturer+" ") &&
      !(" "+title+" ").startsWith(" original "+manufacturer+" ")) return false;
  const number=article.manufacturer_part_number;
  return item.mpn ? partNumber(item.mpn)===partNumber(number) :
    partNumber(item.sku)===partNumber(number)||hasPartNumber(item.name,number);
}

export function estoreProduct(doc) {
  const details=doc.querySelector(".part-details");
  const name=details?.querySelector(".part-name")?.textContent.trim();
  const number=details?.querySelector(".code-title .code")?.textContent.trim();
  const brand=details?.querySelector(".code-title")?.textContent.trim();
  const price=details?.querySelector(".part-price .eur")?.textContent.trim().replace(/\s/g,"");
  if (!name || !/^\d{11}$/.test(number||"") || !brand?.startsWith("BMW Part Number:") ||
      !/^\d{1,3}(?:,\d{3})*\.\d{2}€$/.test(price||"")) return undefined;
  return {name:"BMW "+name,mpn:number,brand:"BMW",offers:{price:price.replace(/[,€]/g,""),priceCurrency:"EUR"}};
}
