import {seriesKey,words} from "./vehicle-fitment.mjs?v=73";

const sanderoII = {
  catalogue:"https://www.atp-autoteile.de/de/search/mo-7335/n-248/dacia-sandero-ii-bremsscheibe",
  title:"Dacia Sandero II",
  offers:[
    {brand:"ATE",number:"24.0112-0171.1",axle:"front",url:"https://www.atp-autoteile.de/de/product/192516-ate-bremsscheibe-voll-vorne"},
    {brand:"ATE",number:"24.0122-0289.1",axle:"front",url:"https://www.atp-autoteile.de/de/product/1137344-ate-bremsscheibe-belueftet-vorne"},
    {brand:"ATE",number:"24.0122-0289.1",axle:"front",url:"https://www.kfzparts24.de/de/i189033/ate-bremsscheibe-24-0122-0289-1/1233705"},
  ],
};

const sanderoIII = {
  catalogue:"https://www.atp-autoteile.de/de/search/mo-77729/n-248/dacia-sandero-iii-bremsscheibe",
  title:"Dacia Sandero III",
  offers:[
    {brand:"ATE",number:"24.0122-0270.1",axle:"front",url:"https://www.atp-autoteile.de/de/product/225325-ate-bremsscheibe-belueftet-vorne"},
    {brand:"ATE",number:"24.0122-0270.1",axle:"front",url:"https://www.kfzparts24.de/de/i189023/ate-bremsscheibe-24-0122-0270-1/1046436"},
  ],
};

const bmwE61 = {
  catalogue:"https://www.atp-autoteile.de/de/search/mo-4759/n-248/bmw-5-bremsscheibe",
  title:"BMW 5 Touring (E61)",
  offers:[
    {brand:"Brembo",number:"09.C894.11",axle:"front",url:"https://www.atp-autoteile.de/de/product/3830875-brembo-bremsscheibe"},
    {brand:"Brembo",number:"09.C894.11",axle:"front",url:"https://www.car-parts24.com/Brembo-Bremsscheibe-Vorderachse-310x24mm-fuer-BMW-e60-e61"},
    {brand:"Brembo",number:"09.9172.11",axle:"front",url:"https://www.car-parts24.com/Brembo-Bremsscheibe-Vorderachse-324x30mm-BMW-e60-e61-e63-e64"},
    {brand:"Brembo",number:"09.9425.11",axle:"rear",url:"https://www.kfzparts24.de/de/i60283/brembo-bremsscheibe-prime-line-uv-coated-09-9425-11/1136431"},
    {brand:"Brembo",number:"09.9425.11",axle:"rear",url:"https://www.atp-autoteile.de/de/product/4375365-brembo-2x-bremsscheibe-hinterachse-belueftet"},
  ],
};

// These catalogues identify a vehicle generation. The brake variant still needs checking.
export function vehicleBrakeSource(vehicle,term,category) {
  if (!/^bremsscheiben?(?: (?:vorn|vorne|hinten|vorderachse|hinterachse))*$/.test(words(term)) ||
      category && words(category)!=="bremsscheiben") return null;
  const make=words(vehicle.make),model=words(vehicle.model);
  if(make==="bmw"&&["5er","5 series","5 touring"].includes(model)&&seriesKey("BMW","5er",vehicle.series)==="e61")
    return bmwE61;
  if(make!=="dacia"||model!=="sandero")return null;
  switch (seriesKey(vehicle.make,vehicle.model,vehicle.series)) {
    case "sandero i": return {
      catalogue:"https://www.atp-autoteile.de/de/search/mo-7329/n-248/dacia-sandero-bremsscheibe",
      title:"Dacia Sandero I",
      offers:[],
    };
    case "sandero ii": return sanderoII;
    case "sandero iii": return sanderoIII;
    default: return null;
  }
}

export function brakeCatalogueSources(vehicle,term,category,details={}) {
  const source=!details.oe_number&&!details.transmission&&vehicleBrakeSource(vehicle,term,category);
  return source?[{url:source.catalogue,title:source.title,merchant:"ATP Autoteile",source_kind:"retailer_catalogue"}]:[];
}
