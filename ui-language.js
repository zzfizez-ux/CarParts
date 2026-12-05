export const isEnglish=()=>typeof document!=="undefined"&&document.documentElement?.lang==="en";
export const ui=(de,en)=>isEnglish()?en:de;
export const numberLocale=()=>ui("de-DE","en-GB");
const partTerms={
 "Bremsbeläge":"Brake pads","Bremsscheiben":"Brake discs","Bremssättel":"Brake calipers",
 "Bremsleitungen":"Brake lines","Bremsflüssigkeit":"Brake fluid","Ölfilter":"Oil filter",
 "Kraftstofffilter":"Fuel filter","Luftfilter":"Air filter","Innenraumfilter":"Cabin filter",
 "Zündkerzen":"Spark plugs","Glühkerzen":"Glow plugs","Zündspulen":"Ignition coils",
 "Zahnriemen":"Timing belt","Keilrippenriemen":"Serpentine belt","Riemenspanner":"Belt tensioner",
 "Wasserpumpe":"Water pump","Thermostat":"Thermostat","Kühler":"Radiator","Kühlmittelschlauch":"Coolant hose",
 "Lichtmaschine":"Alternator","Anlasser":"Starter motor","Batterie":"Battery",
 "Stoßdämpfer":"Shock absorbers","Fahrwerksfedern":"Coil springs","Querlenker":"Control arms",
 "Spurstangenkopf":"Tie rod end","Radlager":"Wheel bearings","Kupplung":"Clutch",
 "Schwungrad":"Flywheel","Getriebeöl":"Transmission oil","Motoröl":"Engine oil","Dichtungen":"Gaskets",
 "Scheibenwischer":"Wiper blades","Scheinwerfer":"Headlights","Rückleuchten":"Tail lights",
 "Außenspiegel":"Side mirror","Klimakompressor":"A/C compressor","Lambdasonde":"Oxygen sensor",
 "Luftmassenmesser":"Mass air flow sensor","Turbolader":"Turbocharger","AGR-Ventil":"EGR valve",
 "Katalysator":"Catalytic converter","Partikelfilter":"Particulate filter","Auspuff":"Exhaust",
 "Einspritzdüsen":"Fuel injectors","Nockenwelle":"Camshaft","Getriebesteuergerät":"Transmission control unit",
 "Getriebemechatronik":"Transmission mechatronics","Kupplungsaktuator":"Clutch actuator",
 "Motorsteuergerät":"Engine control unit","ABS-Steuergerät":"ABS control unit","Lenksäulenmodul":"Steering column module",
 "Einlassventil":"Intake valve","Auslassventil":"Exhaust valve","Kupplungsgeberzylinder":"Clutch master cylinder",
 "Kupplungsnehmerzylinder":"Clutch slave cylinder","Gebläsewiderstand":"Blower motor resistor",
 "Ladebuchse":"Charging port","Ladebuchsenverriegelung":"Charging port lock","Endschalldämpfer":"Rear silencer",
 "Mittelschalldämpfer":"Centre silencer","Abgasanlage":"Exhaust system","Niveausensor":"Ride-height sensor",
 "Hochvoltbatterie":"High-voltage battery","Starterbatterie":"Starter battery",
 "Scheibe":"Disc","Bremsbelag":"Brake pad","Bremsscheibe":"Brake disc","Bremssattel":"Brake caliper",
 "Hinterachse":"rear axle","Vorderachse":"front axle","hinten":"rear","vorne":"front","links":"left","rechts":"right",
 "Einlass":"intake","Auslass":"exhaust","Sparpaket":"bundle","Satz":"set","Stück":"unit",
 "belüftet":"ventilated","voll":"solid","lackiert":"coated","Kit":"kit","für":"for",
};
const glossary=new Map(Object.entries(partTerms).map(([de,en])=>[de.toLocaleLowerCase("de"),en]));
const pattern=new RegExp("(?<![\\p{L}\\p{N}])(?:"+Object.keys(partTerms).sort((a,b)=>b.length-a.length).join("|")+")(?![\\p{L}\\p{N}])","giu");
export function partLabel(text){
 if(!isEnglish()||typeof text!=="string")return text;
 return text.replace(pattern,part=>glossary.get(part.toLocaleLowerCase("de"))||part);
}
