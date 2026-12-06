import {ui,uiText,vehicleOptionLabel} from "./ui-language.js?v=68";
import {catalogueSeriesNames, seriesKey as keyForSeries, words} from "./supabase/functions/live-web-search/vehicle-fitment.mjs?v=68";
import {claBodyLabel,claSeries,historicalClaEngines,newClaEngines,savedClaSeries} from "./cla-vehicle-data.js";

const $=id=>document.getElementById(id);
export const manualVehicleValue="__other";
export function selectedVehicleField(id) {
  const value=$(id)?.value || "";
  return value===manualVehicleValue ? ($(id+"Custom")?.value||"").normalize("NFKC").trim().replace(/\s+/g," ") : value;
}

export function years(start,end){
 const currentYear=new Date().getFullYear();
 const newest=Math.min(end||currentYear,currentYear);
 const oldest=start||1886;
 $("year").replaceChildren(vehicleOptionValue("",()=>ui("Baujahr wählen","Select year")),
  ...Array.from({length:Math.max(0,newest-oldest+1)},(_,i)=>new Option(newest-i,newest-i)));
}

// Common chassis codes are available immediately, including when the source is offline.
const localSeries = {
  "Borgward": {"Isabella": "Isabella:1954-1962"},
  "DKW": {"F12": "F12:1963-1965"},
  "Isdera": {"Imperator 108i": "Imperator 108i:1984-1995"},
  "MAN": {"TGE": "TGE Kasten:2017-"},
  "Maybach": {"57": "W240:2002-2012", "62": "V240:2002-2012"},
  "NSU": {"Ro 80": "Ro 80:1967-1977"},
  "Trabant": {"601": "601:1964-1990", "1.1": "1.1:1990-1991"},
  "Wartburg": {"1.3": "1.3:1988-1991"},
  "Wiesmann": {"Roadster": "MF3:1993-2014"},
  "Ford": {
    "Focus": "Focus I:1998-2004,Focus II:2004-2011,Focus III:2011-2018,Focus IV:2018-2025",
    "Transit Custom": "Transit Custom I:2012-2023,Transit Custom II:2023-"
  },
  "Škoda": {
    "Octavia": "Octavia I:1997-2010,Octavia II:2004-2013,Octavia III:2012-2020,Octavia III Combi (5E5/5E6):2013-2020,Octavia IV:2019-",
    "Octavia Combi": "Octavia I Combi:1998-2010,Octavia II Combi:2004-2013,Octavia III Combi (5E5/5E6):2013-2020,Octavia IV Combi:2019-"
  },
  "Mercedes-Benz": {
    ...claSeries,
    "S-Klasse": "W116:1972-1980,W126:1979-1991,W140:1991-1998,V140:1991-1998,W220:1998-2005,W221:2005-2013,V221:2005-2013,W222:2013-2020,W223:2020-",
    "E-Klasse": "W124:1993-1995,W210:1995-2002,W211:2002-2009,W212:2009-2016,W213:2016-2023,W214:2023-",
    "C-Klasse": "W202:1993-2000,W203:2000-2007,W204:2007-2014,W205:2014-2021,W206:2021-",
    "A-Klasse": "W168:1997-2004,W169:2004-2012,W176:2012-2018,W177:2018-",
    "B-Klasse": "W245:2005-2011,W246:2011-2018,W247:2018-",
    "SL": "R107:1971-1989,R129:1989-2001,R230:2001-2011,R231:2012-2020,R232:2021-",
    "SLK": "R170:1996-2004,R171:2004-2011,R172:2011-2016"
  },
  "BMW": {
    "3er": "E21:1975-1983,E30:1982-1994,E36:1990-2000,E46:1998-2006,E90:2005-2011,E91:2005-2012,E92:2006-2013,E93:2007-2013,F30:2011-2019,F31:2012-2019,G20:2018-,G21:2019-",
    "5er": "E12:1972-1981,E28:1981-1988,E34:1987-1996,E39:1995-2004,E60:2003-2010,E61:2004-2010,F10:2010-2017,F11:2010-2017,G30:2016-2023,G31:2017-2024,G60:2023-,G61:2024-",
    "7er": "E23:1977-1986,E32:1986-1994,E38:1994-2001,E65:2001-2008,F01:2008-2015,G11:2015-2022,G70:2022-"
  },
  "Volkswagen": {
    // Bauzeiten: Volkswagen Classic und VW Newsroom, europäische Modellvarianten.
    "Scirocco": "Scirocco I:1974-1980,Scirocco II:1981-1992,Scirocco (2008):2008-2014,Scirocco (2014):2014-2017",
    "Scirocco R": "Scirocco R (2009):2009-2014,Scirocco R (2014):2014-2017",
    "Bora": "Bora:1998-2005",
    "Corrado": "Corrado:1988-1995",
    "Derby": "Derby:1977-1984",
    "Santana": "Santana:1981-1984",
    "Iltis": "Typ 183:1978-1988",
    "K 70": "K 70:1970-1975",
    "411": "Typ 411:1968-1972",
    "412": "Typ 412:1972-1974",
    "Typ 3 1500/1600": "Typ 3:1961-1973",
    "Typ 147 Fridolin": "Typ 147:1964-1974",
    "Typ 181 Kurierwagen": "Typ 181:1969-1980",
    "VW-Porsche 914": "Typ 914:1969-1975",
    "Käfer": "1100:1945-1953,1200 / 1200 L:1954-1985,1300:1965-1973,1500:1966-1970,1302:1970-1972,1303:1972-1975,1600 / 1600i:1970-2003",
    "Käfer Cabriolet": "Typ 15:1949-1980",
    "Karmann Ghia": "Typ 14 Coupé:1955-1974,Typ 14 Cabriolet:1957-1974,Typ 34 Coupé:1961-1969",
    "Golf": "Golf I:1974-1983,Golf II:1983-1992,Golf III:1991-1997,Golf IV:1997-2003,Golf V:2003-2008,Golf VI:2008-2012,Golf VII:2012-2020,Golf VIII:2019-"
  }
};
const sourceIndex = window.CarPartsModelIndex || {};
const bundledGroups = new Set(['cupra', 'dacia', 'jaguar', 'jeep', 'land-rover', 'lexus', 'mini', 'saab', 'smart', 'tesla']);
const seriesCache = new Map();
const engineCache = new Map();
const sourceVersion = 'ad1d97654d7ac50b393bfeafad3b8b21f5f15657';
export function displayModel(make, name) {
  if (make === 'Škoda') return name.replace(/^(?:SKODA|ŠKODA)\s+/i,'');
  if (make === 'Mercedes-Benz') {
    const label=name.replace(/^MERCEDES[- ]BENZ\s+/i,'').replace(/ and predecessors(?= \(\d{4}\)$|$)/i,'')
      .replace(/[- ](?:Class|Klasse)\b/gi,'-Klasse').replace(/shooting brake/gi,'Shooting Brake').replace(/\bCoupe\b/g,'Coupé');
    return label.replace(/^(CLA|CLS|CLK|CLC|CL|GLA|GLB|GLC|GLE|GLS|GLK|GL|SL|SLK|SLC|SLR)-Klasse\b/i,'$1');
  }
  if (make === 'BMW') return name.replace(/^(\d) Series\b/,'$1er');
  return name;
}
function sourceModelsFor(make,model,names) {
  const requested=words(model);
  if(!requested)return [];
  const exact=names.filter(name=>words(displayModel(make,name))===requested);
  if(exact.length)return exact;
  const body=/^(?:(?:3|4|5) doors?|hatchback|sedan|saloon|coupe|cabriolet|convertible|wagon|estate|touring|kombi|combi|variant|turnier|shooting brake)$/;
  return names.filter(name=>{
    const label=words(displayModel(make,name));
    return label.startsWith(requested+" ")&&body.test(label.slice(requested.length+1));
  });
}
export function knownSeries(make, model) {
  const rows = localSeries[make]?.[model];
  return rows ? rows.split(',').map(record => {
    const [name, range] = record.split(':');
    const [start, end] = range.split('-').map(Number);
    return {name, start, end};
  }) : [];
}
// Map curated chassis codes to the source's body and facelift records.
const bmwPhases = {
  E21: ['3 Series Coupe',1975], E30: ['3 Series',1982,1986,1988], E36: ['3 Series',1991,1992,1993],
  E46: ['3 Series',1998,1999,2000,2001,2002,2003], E90: ['3 Series Sedan',2005,2008],
  E91: ['3 Series Touring',2005,2008], E92: ['3 Series Coupe',2006,2010],
  E93: ['3 Series Cabriolet',2007,2010], F30: ['3 Series Sedan',2012,2016],
  F31: ['3 Series Touring',2012,2016], G20: ['3 Series Sedan',2018,2022,2024],
  G21: ['3 Series Touring',2019,2022,2024], E12: ['5 Series Sedan',1972],
  E28: ['5 Series Sedan',1981], E34: ['5 Series',1988,1992], E39: ['5 Series',1995,1997,2000],
  E60: ['5 Series Sedan',2003,2007], E61: ['5 Series Touring',2004,2007],
  F10: ['5 Series Sedan',2009,2013], F11: ['5 Series Touring',2010,2013],
  G30: ['5 Series Sedan',2016,2020], G31: ['5 Series Touring',2017,2020],
  G60: ['5 Series Sedan',2023], G61: ['5 Series Touring',2024],
  E23: ['7 Series',1977], E32: ['7 Series',1986], E38: ['7 Series',1994,1998],
  E65: ['7 Series',2001,2005], F01: ['7 Series',2008,2012], G11: ['7 Series',2016,2019], G70: ['7 Series',2022,2026],
  E53: ['X5',2000,2003], E70: ['X5',2007,2010], F15: ['X5',2014], G05: ['X5',2018,2023]
};
const mercedesPhases = {
  C117:[2013,2016], X117:[2015], C118:[2019,2023], X118:[2019,2023],
  W116:[1972], W126:[1979], W140:[1991,1994], V140:[1991,1994], W220:[1998,2002], W221:[2005,2009], V221:[2005,2009],
  W222:[2013,2017], W223:[2020,2026], W124:[1993], W210:[1995,1999], W211:[2002,2006],
  W212:[2009,2013], W213:[2016,2020], W214:[2023], W202:[1993,1997], W203:[2000,2004],
  W204:[2007,2011], W205:[2014,2018], W206:[2021,2026], W168:[1997,2001], W169:[2004,2008],
  W176:[2012,2015], W177:[2018,2022], W245:[2005,2008], W246:[2011,2014], W247:[2018,2022],
  R107:[1971], R129:[1989,1995,1998], R230:[2001,2006,2008], R231:[2012,2016],
  R170:[1996,2000], R171:[2004,2008], R172:[2011]
};
const golfPhases = {
  'Golf I':[1974], 'Golf II':[1983], 'Golf III':[1991,1992], 'Golf IV':[1997], 'Golf V':[2003],
  'Golf VI':[2008], 'Golf VII':[2012,2017], 'Golf VIII':[2019,2024]
};

function loadEngineRows(make, model) {
  const group = sourceIndex[make]?.group;
  if (!group) return Promise.resolve([]);
  const shard = [...group].reduce((sum, character) => sum + character.charCodeAt(0), 0) % 16;
  if (!engineCache.has(shard)) {
    const pending = fetch('data/engine-variants/'+shard+'.json?v=52', {signal:AbortSignal.timeout(6500)}).then(response => {
      if (!response.ok) throw Error('Engine data unavailable');
      return response.json();
    }).catch(error => { engineCache.delete(shard); throw error; });
    engineCache.set(shard, pending);
  }
  return engineCache.get(shard).then(index => {
    const brand = Object.keys(index).find(name => words(name) === words(make));
    const models=index[brand]||{};
    const names=sourceModelsFor(make,model,Object.keys(models));
    // The open source puts European Focus phases under the US model name.
    if(make==="Ford"&&model==="Focus"&&models["Focus US"])names.push("Focus US");
    return names.flatMap(name=>models[name]);
  });
}

function enginePhaseMatches(make, model, code, name, start) {
  if (code===name) return true;
  if (make==="Volkswagen" && model==="Scirocco" && /^Scirocco \(20/.test(code)) return false;
  if (keyForSeries(make,model,code) === keyForSeries(make,model,name)) return true;
  const label = words(name);
  if (make === 'BMW' && Object.hasOwn(bmwPhases,code)) {
    const [prefix,...years] = bmwPhases[code];
    return years.includes(start) && label.startsWith(words(prefix)+' ');
  }
  if (make === 'Mercedes-Benz' && Object.hasOwn(mercedesPhases,code)) {
    const plainName = displayModel(make,name).replace(/ \(\d{4}\)$/,'');
    return words(model) === words(plainName) && mercedesPhases[code].includes(start);
  }
  return make === 'Volkswagen' && model === 'Golf' && Object.hasOwn(golfPhases,code) &&
    /^golf [35] doors \d{4}$/.test(label) && golfPhases[code].includes(start);
}

export async function seriesEngines(make, model, code, year) {
  year=Number(year);
  if (!make || !model || !code || !Number.isInteger(year) || year<1885) return [];
  model=displayModel(make,model);
  if(make==="Mercedes-Benz"&&Object.hasOwn(claSeries,model))code=savedClaSeries(make,model,displayModel(make,code));
  const known=knownSeries(make,model).find(row=>row.name===code);
  if(known&&(year<known.start||known.end&&year>known.end))return [];
  if (make==="Mercedes-Benz" && Object.hasOwn(claSeries,model)) {
    if (!known) return [];
    const current=newClaEngines(code,year);
    if(current) return current;
    const source=await loadEngineRows(make,model).catch(()=>[]);
    const lookupYear=code==="C117"&&year===2019?2018:year;
    const variants=source.filter(([name,start,end])=>lookupYear>=start&&(!end||lookupYear<=end)&&
      enginePhaseMatches(make,model,code,name,start)).flatMap(([, , , engines])=>engines);
    return historicalClaEngines(code,year,variants);
  }
  // Capture the model-specific source before awaiting, so a later selection cannot supply its engines.
  const fallback=seriesVehicle.make===make&&seriesVehicle.model===model
    ? seriesRows.find(row=>row.name===code&&row.start&&year>=row.start&&(!row.end||year<=row.end)) : undefined;
  // Mercedes changed the W140 sales designations in 1993.
  if (make === 'Mercedes-Benz' && model === 'S-Klasse' && code === 'W140') {
    const designations = [
      ['300 SE',1991,1993],['400 SE',1991,1993],['500 SE',1991,1993],['600 SE',1991,1993],
      ['300 SE 2.8',1992,1993],['S 280',1993,1998],['S 320',1993,1998],
      ['S 420',1993,1998],['S 500',1993,1998],['S 600',1993,1998],
      ['S 350 Turbodiesel',1993,1996],['S 300 Turbodiesel',1996,1998]
    ];
    return designations.filter(([,from,to])=>year>=from && year<=to).map(([name])=>name);
  }
  if (make === 'Mercedes-Benz' && model === 'S-Klasse' && code === 'V140') {
    // Mercedes model designations for the long-wheelbase sedan.
    const designations=[
      ['300 SEL',1991,1993],['400 SEL',1991,1993],['500 SEL',1991,1993],['600 SEL',1991,1993],
      ['S 320 lang',1993,1998],['S 420 lang',1993,1998],['S 500 lang',1993,1998],['S 600 lang',1993,1998]
    ];
    return designations.filter(([,from,to])=>year>=from&&year<=to).map(([name])=>name);
  }
  if (make === 'Tesla' && model === 'Model 3' && code === 'Model 3 (2023)' && year>=2023) {
    // German-market facelift dates documented by ADAC and Tesla.
    const drives = ['Hinterradantrieb', 'Maximale Reichweite Allradantrieb'];
    if (year>=2024) drives.push('Maximale Reichweite Hinterradantrieb','Performance Allradantrieb');
    return drives.map(label=>label+' – Elektro');
  }
  if (make === "Volkswagen" && model === "Scirocco R") {
    const phase=knownSeries(make,model).find(row=>row.name===code && year>=row.start && year<=row.end);
    if (phase) return [phase.start===2009 ? "R 2.0 TSI 265 PS (195 kW)" : "R 2.0 TSI 280 PS (206 kW)"];
  }
  // Manufacturer launch documents distinguish these engine lineups from later variants.
  if(make==='Volkswagen'&&model==='Golf'&&code==='Golf VII'&&year===2012)
    return ['1.2 TSI 85 PS','1.2 TSI 105 PS','1.4 TSI 122 PS','1.4 TSI ACT 140 PS','1.6 TDI 105 PS','2.0 TDI 150 PS'];
  if(make==='Škoda'&&['Octavia','Octavia Combi'].includes(model)){
    const key=keyForSeries(make,model,code);
    const wagon=model==='Octavia Combi'||/combi|5e[56]/.test(key);
    const generation=key.match(/^octavia (iv|iii|ii|i)\b/)?.[1];
    if(generation){
      const phases={i:[1997],ii:[2004,2008],iii:[2013,2017],iv:[2019,2024]}[generation];
      const source=await loadEngineRows(make,wagon?'Octavia Combi':'Octavia').catch(()=>[]);
      const byYear=source.filter(([,start,end])=>phases.includes(start)&&year>=start&&(!end||year<=end));
      const phase=byYear.at(-1);
      if(generation==='iii'&&year===2018&&wagon)
        return ['1.0 TSI 115 PS','1.4 TSI 150 PS','1.5 TSI 150 PS','1.6 TDI 115 PS','1.8 TSI 180 PS','2.0 TDI 150 PS'];
      return [...new Set(phase?.[3]||[])];
    }
  }
  const source = await loadEngineRows(make,model).catch(()=>[]);
  const exact=source.filter(([name])=>name===code);
  const labels=(exact.length?exact:source).filter(([name,start,end])=>year>=start&&(!end||year<=end)&&
    enginePhaseMatches(make,model,code,name,start)).flatMap(([, , , engines])=>engines);
  const prefix = make === 'Mercedes-Benz' && /^(S|E|C|A|B)-Klasse$/.test(model) ? model[0]+' ' : '';
  let variants=labels.length||exact.length ? labels : fallback?.engines || [];
  if(make==='BMW'&&model==='3er'&&code==='E92'&&year===2006)
    variants=variants.filter(label=>/^(?:325i|330i|330d|335d|335i) 6(?:MT|AT) RWD \(/.test(label));
  if(make==='BMW'&&model==='3er'&&['G20','G21'].includes(code))
    variants=variants.filter(label=>!/^320d\b.*\(265 HP\)|^330e\b.*\bFWD\b/.test(label));
  if(make==='Ford'&&model==='Focus'&&/^Focus (?:III|[35] Doors \(201[14]\)|Sedan \(201[14]\)|Wagon \(201[14]\))$/.test(code)){
    variants=variants.filter(label=>!/^2\.0L Ti-VCT I-4.*160 HP/.test(label));
    if(code==='Focus III'&&year>=2012&&year<=2014)
      variants.push('1.0L EcoBoost 5MT FWD (100 HP)','1.0L EcoBoost 6MT FWD (125 HP)');
  }
  if(make==='Mercedes-Benz'&&model==='S-Klasse'&&['W221','V221'].includes(code)) {
    variants=variants.filter(label=>!/^(?:S\s*)?600\b/i.test(label)&&/\b(?:lang|long|lwb)\b/i.test(label)===(code==='V221'));
    variants=variants.filter(label=>!/^450\b.*\bCDI\b.*\(420 HP\)/i.test(label));
    if(year<2010)variants=variants.filter(label=>!/^250\b|\bBlueTEC\b|\((?:306|435) HP\)/i.test(label));
    if(year===2005)variants=variants.filter(label=>/^(?:S\s*)?(?:350|500)\b/.test(label));
    if(year===2009||year===2010)variants.push("S 450 CDI 320 PS"+(code==='V221'?" – Langversion":""));
    if(code==='V221'&&year>=2006)variants.push("S 600 5,5 V12 517 PS (M275.953) – Langversion");
  }
  const distinct=new Map();
  for(const label of variants){
    const shown=prefix&&/^\d{3}(?:[a-z]|\s|$)/i.test(label)?prefix+label:label;
    distinct.set(shown.toLowerCase(),shown);
  }
  return [...distinct.values()].sort((a,b)=>a.localeCompare(b,'de',{numeric:true}));
}

export async function modelYearEngines(make,model,year) {
  const rows=seriesVehicle.make===make&&seriesVehicle.model===model ? seriesRows : knownSeries(make,model);
  const possible=rows.filter(({start,end})=>!start||year>=start&&(!end||year<=end));
  const entries=await Promise.all(possible.map(({name})=>seriesEngines(make,model,name,year)));
  return [...new Set(entries.flat())].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
}

export function listedCatalogueEngines(make,model,code,year,rows) {
  // The first production Focus RS left the factory in January 2016.
  return rows.filter(row=>!(make==='Ford'&&model==='Focus'&&code==='Focus III'&&Number(year)<2016&&
    /\b2[.,]3\s+RS\b/i.test(row.designation)));
}
function loadBrandSeries(make) {
  const entry = sourceIndex[make];
  if (!entry) return Promise.resolve([]);
  if (!seriesCache.has(entry.group)) {
    const url = bundledGroups.has(entry.group) ? 'data/series/'+entry.group+'.json' : 'https://cdn.jsdelivr.net/gh/gor3a/vehicle-makes-models@'+sourceVersion+'/data/json/'+encodeURIComponent(entry.group)+'.json';
    const pending = fetch(url, {signal:AbortSignal.timeout(16000)}).then(async response => {
      if (!response.ok) throw Error('Generation data unavailable');
      return (await response.json()).makes;
    }).catch(error => {seriesCache.delete(entry.group); throw error});
    seriesCache.set(entry.group, pending);
  }
  return seriesCache.get(entry.group);
}

let seriesRows = [];
let seriesVehicle = {};
let seriesRequest = 0;
export function availableSeries() {
  return seriesRows.map(row=>row.name);
}
export function selectedSeries() {
  const value=$('series').value;
  return value === '__unknown' ? '' : value === '__other' ? $('customSeries').value.trim() : value;
}
export function hasSeriesSelection() {
  return $('series').value === '__unknown' || !!selectedSeries();
}
function vehicleOptionValue(value,label) {
  const option=new Option('',value);
  uiText(option,label);
  return option;
}
function paintSeries(preferred, pending) {
  const select = $('series');
  const make = selectedVehicleField('make');
  const model = selectedVehicleField('model');
  const options = [vehicleOptionValue('',()=>!model ? ui('Zuerst Modell wählen','Select model first') :
    pending ? ui('Baureihen werden geladen…','Loading generations…') : ui('Baureihe wählen','Select generation'))];
  for (const row of seriesRows) {
    const range = row.start ? ' · '+row.start+'–'+(row.end || '…') : '';
    const chassis = catalogueSeriesNames(make,model).find(name =>
      keyForSeries(make,model,name) === keyForSeries(make,model,row.name));
    const chassisLabel = make === 'Volkswagen' && model === 'Polo' ?
      ({'Polo IV':'Polo IV · 9N','Polo V':'Polo V · 6R/6C','Polo VI':'Polo VI · AW'}[chassis] || chassis) : chassis;
    const code = chassisLabel && chassisLabel !== row.name ? ' · '+chassisLabel : '';
    const claBody=claBodyLabel(make,model,row.name);
    options.push(vehicleOptionValue(row.name,()=>vehicleOptionLabel(row.name+code)+(
      claBody?' · '+ui(...claBody):
      /^(W140|W221)$/.test(row.name)?ui(" · Limousine"," · Sedan"):
      /^(V140|V221)$/.test(row.name)?ui(" · Langversion"," · Long wheelbase"):"")+range));
  }
  if (model) options.push(vehicleOptionValue('__other',()=>ui('Andere Baureihe eingeben','Enter generation manually')),
    vehicleOptionValue('__unknown',()=>ui('Baureihe unbekannt','Generation unknown')));
  select.replaceChildren(...options);
  select.disabled = !model;
  if (preferred==='__unknown') select.value=preferred;
  else if (preferred && seriesRows.some(row => row.name === preferred)) select.value = preferred;
  else if (preferred && model) {
    select.value = '__other';
    $('customSeries').value = preferred;
  }
  $('customSeries').hidden = select.value !== '__other';
}
export function updateSeriesYears(preferredYear) {
  const selected = seriesRows.find(row => row.name === $('series').value);
  years(selected?.start, selected?.end);
  $('year').value = preferredYear || '';
}
export async function loadSeries(preferred = '', preferredYear = '') {
  const make = selectedVehicleField('make'), model = selectedVehicleField('model');
  if(preferred && preferred!=='__unknown' && make==="Mercedes-Benz" && Object.hasOwn(claSeries,model))
    preferred=savedClaSeries(make,model,displayModel(make,preferred));
  const request = ++seriesRequest;
  seriesVehicle={make,model};
  const local = knownSeries(make, model);
  const supplemental = catalogueSeriesNames(make,model)
    .filter(name=>!local.some(row=>row.name===name))
    .map(name=>({name,start:null,end:null}));
  // Existing selections with curated ranges retain those ranges.
  seriesRows = local.length ? local : supplemental;
  $('customSeries').value = '';
  const lookup = !local.length && sourceModelsFor(make,model,sourceIndex[make]?.models||[]).length>0;
  paintSeries(preferred, lookup);
  updateSeriesYears(preferredYear);
  if (!lookup) return;
  try {
    const indexed = await loadEngineRows(make,model).catch(()=>[]);
    if (request !== seriesRequest) return;
    let rows = indexed.map(([name,start,end,engines]) => ({name,start,end,engines}));
    if (!rows.length) {
      const makes = await loadBrandSeries(make);
      if (request !== seriesRequest) return;
      const brand = makes.find(item => item.name.toLowerCase() === make.toLowerCase());
      const byName=new Map((brand?.models||[]).map(item=>[item.name,item]));
      const models=sourceModelsFor(make,model,[...byName.keys()]).map(name=>byName.get(name));
      rows = models.flatMap(item => item.generations || []).filter(row => row.name).map(row => ({
        name:row.name, start:row.yearStart, end:row.yearEnd,
        engines:(row.engines || []).map(engine => engine.label).filter(Boolean)
      }));
    }
    const known = new Set(rows.map(row=>keyForSeries(make,model,row.name)));
    seriesRows = [...new Map(rows.map(row=>[row.name,row])).values(),
      ...supplemental.filter(row=>!known.has(keyForSeries(make,model,row.name)))];
  } catch { /* Manual entry remains available offline. */ }
  if (request !== seriesRequest) return;
  const current = $('series').value;
  const chosen = current==='__unknown' ? current : selectedSeries(), manual = current === '__other';
  const year = $('year').value;
  paintSeries(chosen, false);
  if (manual && !chosen) { $('series').value = '__other'; $('customSeries').hidden = false; }
  updateSeriesYears(year);
  if(chosen&&!preferred) $("series").dispatchEvent(new Event("seriesloaded"));
}

