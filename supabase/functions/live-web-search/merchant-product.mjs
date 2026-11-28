function property(root, name) {
  const node = root?.querySelector('[itemprop="'+name+'"]');
  return (node?.getAttribute("content") || node?.getAttribute("href") ||
    node?.getAttribute("src") || node?.textContent || "").trim();
}

// Some shops publish Product and Offer microdata instead of JSON-LD.
export function microdataProduct(doc) {
  const products=doc.querySelectorAll('[itemprop="mainEntity"][itemtype$="/Product"]');
  if (products.length!==1) return undefined;
  const product=products[0];
  const name=product.querySelector('h1[itemprop="name"]')?.textContent.trim() || property(product,"name");
  if (!name) return undefined;
  const offerNodes=[...product.querySelectorAll('[itemprop="offers"][itemtype$="/Offer"]')]
    .filter(offer=>offer.parentElement?.closest('[itemtype$="/Product"]')===product);
  const offers=offerNodes.map(offer=>({
    price:property(offer,"price"),priceCurrency:property(offer,"priceCurrency"),
    url:property(offer,"url"),availability:property(offer,"availability"),itemCondition:property(offer,"itemCondition")
  }));
  return {
    "@type":"Product",name,offers,image:property(product,"image"),
    sku:property(product,"sku"),mpn:property(product,"mpn"),
    description:property(product,"description"),
    brand:property(product.querySelector('[itemprop="brand"]'),"name")
  };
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
