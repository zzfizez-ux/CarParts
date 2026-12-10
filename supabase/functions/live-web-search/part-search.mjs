// Shared, local query understanding. This suggests names, never vehicle fitment.
const normal=value=>String(value??"").normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
const ascii=value=>value.replace(/ä/gi,"ae").replace(/ö/gi,"oe").replace(/ü/gi,"ue").replace(/ß/g,"ss");
const compact=value=>normal(value).replaceAll(" ","");
const definitions=`
Bremsbeläge|Brake pads|Bremsbelag;Bremsklötze;Bremsklotz;Bremssteine;brake pads;brake pad
Bremsscheiben|Brake discs|Bremsscheibe;brake discs;brake disc;brake rotors;brake rotor;brake disk;brake disks
Bremssättel|Brake calipers|Bremssattel;Bremszange;brake caliper;brake calipers;calliper;brake calliper;brake callipers
Bremsschlauch|Brake hose|Bremsschläuche;brake hose;brake hoses
Bremsleitungen|Brake lines|Bremsleitung;brake line;brake pipes;brake pipe
Bremsflüssigkeit|Brake fluid|Bremsflüssigkeiten;brake fluid
Hauptbremszylinder|Brake master cylinder|brake master cylinder
Radbremszylinder|Wheel brake cylinder|wheel brake cylinder;brake wheel cylinder
Bremstrommeln|Brake drums|Bremstrommel;brake drum;brake drums
Bremsbacken|Brake shoes|Bremsbacke;brake shoes;brake shoe
Bremsbackensatz|Brake shoe kit|Bremsbacken Satz;brake shoe kit
Bremsbelagverschleißsensor|Brake pad wear sensor|Warnkontakt;Bremsbelag Warnkontakt;brake pad wear sensor
ABS-Sensor|ABS sensor|Raddrehzahlsensor;ABS Radsensor;ABS Sensor;wheel speed sensor;wheel speed sensors
ABS-Steuergerät|ABS control unit|ABS Steuergerät;ABS control unit
ABS-Hydraulikblock|ABS hydraulic unit|ABS Hydraulikeinheit;ABS Hydraulikaggregat;ABS Pumpe;ABS-Hydroaggregat;ABS hydraulic unit;ABS pump
Ölfilter|Oil filter|Motorölfilter;oil filter;oilfilter;engine oil filter;oil filters
Kraftstofffilter|Fuel filter|Dieselfilter;Benzinfilter;Spritfilter;fuel filter
Luftfilter|Air filter|Motorluftfilter;air filter;air filters;engine air filter
Innenraumfilter|Cabin filter|Innenraumluftfilter;Filter Innenraumluft;Pollenfilter;Klimafilter;cabin filter;cabin air filter;cabin pollen filter;pollen filter
Zündkerzen|Spark plugs|Zündkerze;spark plugs;spark plug
Glühkerzen|Glow plugs|Glühkerze;glow plugs;glow plug
Zündspulen|Ignition coils|Zündspule;ignition coil;coil pack;coil packs
Zahnriemen|Timing belt|Zahnriemensatz;timing belt
Steuerkette|Timing chain|Steuerkettensatz;timing chain
Keilrippenriemen|Serpentine belt|Keilrippenriemensatz;Keilriemen;multi v belt;multi v belt kit;serpentine belt
Riemenspanner|Belt tensioner|Spannrolle;belt tensioner
Wasserpumpe|Water pump|Kühlmittelpumpe;water pump
Thermostat|Thermostat|Kühlmittelthermostat;thermostat
Kühler|Radiator|Wasserkühler;Motorkühler;radiator
Kühlmittelschlauch|Coolant hose|Kühlerschlauch;coolant hose
Lichtmaschine|Alternator|Generator;alternator
Anlasser|Starter motor|Starter;Anlassermotor;starter motor;starter motors
Batterie|Battery|Starterbatterie;Autobatterie;12V Batterie;car battery;battery;vehicle battery;12v battery;starter battery
Stoßdämpfer|Shock absorbers|Stossdaempfer;Federbeindämpfer;shock absorber;shock absorbers;damper;dampers
Fahrwerksfedern|Coil springs|Fahrwerksfeder;Schraubenfeder;Feder;coil spring
Querlenker|Control arms|Achslenker;Lenker;wishbone;control arm;wishbones;track control arm
Spurstangenkopf|Tie rod end|Spurstangenköpfe;Spurkopf;tie rod end
Radlager|Wheel bearings|Radlagersatz;wheel bearing
Koppelstange|Stabiliser link|Koppelstangen;Stabilisatorstrebe;stabilizer link;sway bar link;anti-roll bar link;drop link
Niveausensor|Ride-height sensor|Niveau Sensor;Niveauregulierungssensor;Niveauregulierung Sensor;Sensor Niveauregulierung;Niveaugeber;Höhenstandssensor;Höhenstandsensor;Fahrwerkshöhensensor;Höhenstandgeber;Airmatic Niveausensor;ride height sensor;leveling sensor;level sensor
Traggelenk|Ball joint|Traggelenke;Führungsgelenk;ball joint
Axialgelenk|Inner tie rod|Inneres Spurstangengelenk;inner tie rod
Kupplung|Clutch|Kupplungssatz;Kupplungsscheibe;clutch;clutch kit
Kupplungsgeberzylinder|Clutch master cylinder|Kupplungsgeber;Geberzylinder;clutch master cylinder
Kupplungsnehmerzylinder|Clutch slave cylinder|Kupplungsnehmer;Nehmerzylinder;clutch slave cylinder
Zentralausrücker|Concentric slave cylinder|Ausrücklager;central clutch release device
Kupplungsaktuator|Clutch actuator|Kupplungssteller;Kupplung Aktuator;Kupplung Stellmotor;Aktuator Kupplung;clutch actuator
Getriebesteuergerät|Transmission control unit|Getriebe Steuergerät;Getriebesteuerung;Automatik Steuergerät;Steuergerät Automatikgetriebe;Steuergerät Getriebe;Automatikgetriebesteuergerät;Getriebe Computer;Getriebe Steuerbox;Getriebe Elektronik;Getriebesteuermodul;Schaltcomputer;Automatik Schaltcomputer;EGS Steuergerät;EGS;transmission control unit;transmission control module;TCU;TCM;gearbox control unit;gearbox control module
Getriebemechatronik|Transmission mechatronics|DSG Mechatronik;Mechatronik Getriebe;Mechatronik;Getriebe Mechatronik;gearbox mechatronics;DSG mechatronics;mechatronic unit
Motorsteuergerät|Engine control unit|Motor Steuergerät;Motorsteuerung;engine control unit;ECU
Lenksäulenmodul|Steering column module|Lenksäulensteuergerät;CIM Modul;CIM Steuergerät;CIM unit;CIM unit module;Steuergerät Lenksäule;Column Integration Module;steering column module;steering column control module
Lenkstockschalter|Steering column switch|Lenkstock Schalter;Lenkradschalter Einheit;stalk switch;steering column switch
Schwungrad|Flywheel|Zweimassenschwungrad;ZMS;flywheel
Getriebeöl|Transmission oil|Automatikgetriebeöl;transmission oil;gearbox oil
Getriebefilter|Transmission filter|Automatikgetriebefilter;transmission filter
Getriebe|Transmission|Automatikgetriebe;Schaltgetriebe;gearbox;transmission
Antriebswelle|Drive shaft|Antriebswellen;Gelenkwelle;drive shaft;driveshaft;drive axle;half shaft;halfshaft
Kardanwelle|Propeller shaft|Kardan;propeller shaft
Differential|Differential|Differenzial;differential
Motoröl|Engine oil|motor oil;engine oil
Dichtungen|Gaskets|Dichtung;gasket;seals;seal
Ölpumpe|Oil pump|oil pump
Kraftstoffpumpe|Fuel pump|Benzinpumpe;Dieselpumpe;fuel pump
Scheibenwischer|Wiper blades|Wischerblätter;Wischerblatt;Wischergummi;windshield wipers;wiper blades;windscreen wiper;windscreen wipers;windshield wiper;wiper blade
Scheibenwischermotor|Wiper motor|Wischermotor;Motor Scheibenwischer;Scheibenwischer Motor;wiper motor
Scheibenwaschpumpe|Washer pump|Wischwasserpumpe;Waschwasserpumpe;washer pump;windscreen washer pump;windshield washer pump
Scheinwerfer|Headlights|Frontscheinwerfer;headlight;headlights
Rückleuchten|Tail lights|Rücklicht;Rückleuchte;Heckleuchte;tail light;taillight;rear lights;rear light;taillights
Außenspiegel|Side mirror|Seitenspiegel;side mirror;wing mirror
Scheinwerferhalter|Headlight bracket|Scheinwerfer Halter
Fahrzeugtür|Car door|Tür;Autotür;car door
Türaußenhaut|Outer door skin|Tür Außenhaut
Fensterheber|Window regulator|Fensterhebermechanismus;window regulator
Fensterhebermotor|Window motor|Fensterheber Motor;window motor
Türschloss|Door lock|Tür Schloss;door lock
Klimakompressor|A/C compressor|Klima Kompressor;air conditioning compressor;AC compressor;air-con compressor
Gebläsewiderstand|Blower motor resistor|Gebläse Widerstand;Vorwiderstand Innenraumgebläse;Widerstand Innenraumgebläse;Vorwiderstand Gebläse;Gebläse Vorwiderstand;Heizungswiderstand;Innenheizungswiderstand;blower resistor;blower motor resistor
Gebläseregler|Blower control module|Regler Innenraumgebläse;Gebläseendstufe;Gebläse Endstufe;blower control module
Kompressor-Ansaugfilter|Compressor intake filter|Kompressor Ansaugfilter
Lambdasonde|Oxygen sensor|Lambda Sonde;Sauerstoffsensor;oxygen sensor
Luftmassenmesser|Mass air flow sensor|LMM;Luftmengenmesser;mass air flow sensor;MAF sensor
Turbolader|Turbocharger|Turbo;Abgasturbolader;turbocharger
AGR-Ventil|EGR valve|AGR Ventil;Abgasrückführungsventil;EGR valve
Katalysator|Catalytic converter|Kat;catalytic converter
Partikelfilter|Particulate filter|Dieselpartikelfilter;DPF;Rußpartikelfilter;diesel particulate filter
Auspuff|Exhaust|Sportauspuff;Schalldämpfer;exhaust;exhausts;silencer;muffler
Endschalldämpfer|Rear silencer|Endtopf;Enddämpfer;final silencer;rear silencer;rear muffler;ESD
Mittelschalldämpfer|Centre silencer|Mitteltopf;middle silencer;centre silencer;center muffler;MSD
Abgasanlage|Exhaust system|Auspuffanlage;Sportauspuffanlage;Komplettanlage;cat back;exhaust systems;cat-back exhaust
Heizbirne|Exhaust heat exchanger|Heizbirnen;Warmlufttauscher;Abgaswärmetauscher;Heizkasten für Auspuff;exhaust heat exchanger;heater box
Einspritzdüsen|Fuel injectors|Einspritzdüse;Injektor;Injektoren;fuel injector
Drosselklappe|Throttle body|Drosselklappenstutzen;throttle body
Tankentlüftungsventil|EVAP purge valve|Tankentlüftung Ventil;Aktivkohlefilterventil;EVAP Ventil;evap purge valve;purge valve
Nockenwelle|Camshaft|Nockenwellen;Knockenwelle;Nokkenwelle;Nocken Welle;Nockenwellenmodul;Nockenwellen Satz;Nockenwellensatz;camshaft;camshafts;camshaft module;camshaft kit;cam shaft
Nockenwellenversteller|Camshaft adjuster|Nockenwellen Versteller;Nockenwellenrad;Nockenwellensteller;camshaft adjuster;cam phaser;variable valve timing actuator;vvt actuator
Nockenwellenlager|Camshaft bearing|Nockenwellen Lager;camshaft bearing
Kurbelwelle|Crankshaft|Kurbelwellen;Kurbel Welle;crankshaft;crankshafts
Kurbelwellenlager|Crankshaft bearing|Kurbelwellen Lager;Kurbelwellenhauptlager;crankshaft bearing;main bearing
Kolben|Piston|Motorkolben;Kolbensatz;engine piston;piston;engine pistons
Kolbenringe|Piston rings|Kolbenring;Kolbenringsatz;Kolben Ringe;piston rings;piston ring
Pleuel|Connecting rod|Pleuelstange;Pleuelstangen;Pleuelsatz;connecting rod;conrod
Pleuellager|Connecting rod bearing|Pleuellagersatz;Pleuel Lager;connecting rod bearing;rod bearings
Zylinderkopf|Cylinder head|Zylinderköpfe;Zylinder Kopf;cylinder head
Zylinderkopfdichtung|Cylinder head gasket|Zylinderkopf Dichtung;Kopfdichtung;cylinder head gasket;head gasket
Einlassventil|Intake valve|Einlassventile;Einlass Ventil;intake valve;inlet valve
Auslassventil|Exhaust valve|Auslassventile;Auslass Ventil;exhaust valve
Hydrostößel|Hydraulic lifter|Hydrostössel;Hydraulikstößel;Ventilstößel;hydraulic lifter;tappet
Schlepphebel|Rocker arm|Rollenschlepphebel;Kipphebel;rocker arm;finger follower
Kurbelwellensensor|Crankshaft sensor|Kurbelwellen Sensor;crankshaft sensor
Nockenwellensensor|Camshaft sensor|Nockenwellen Sensor;camshaft sensor
Exzenterwellensensor|Eccentric shaft sensor|Sensor Exzenterwelle;Valvetronic Exzenterwellensensor;eccentric shaft sensor
Motortemperatursensor|Coolant temperature sensor|Kühlmitteltemperatursensor;Temperatursensor Kühlmittel;coolant temperature sensor
Motorlager|Engine mount|Motorhalter;Motor Gummilager;engine mount
Domlager|Strut mount|Federbeinlager;strut mount
Inverter|Inverter|Wechselrichter;Antriebswechselrichter;inverter
Elektromotor|Electric motor|E Motor;E-Motor;electric motor
Hochvoltbatterie|High-voltage battery|Hochvolt Batterie;HV Batterie;Traktionsbatterie;Antriebsbatterie;traction battery;HV battery;EV battery
Batteriemodul|Battery module|Batterie Modul;battery module
Batteriemanagementsystem|Battery management system|Batterie Management System;BMS;battery management system
Onboard-Ladegerät|Onboard charger|Onboard Charger;On Board Charger;Onboard Battery Charger;Onboard Ladegerät;Bordladegerät;Bordlader;Onboard Lader;OBC
DC-DC-Wandler|DC-DC converter|DC DC Wandler;DCDC Wandler;Gleichspannungswandler
Ladebuchse|Charging port|Ladeanschluss;Ladesteckdose;Ladeport;charging port;charging inlet;charge port;charge inlet
Ladebuchsenverriegelung|Charging port lock|Ladeanschlussverriegelung;Stellelement Ladeanschluss;Actuator Charge Port;Stellelement Ladebuchse;Stellantrieb Ladebuchse;Ladesteckerverriegelung;CCS Verriegelung;charging port actuator;charging lock actuator;charging port latch;charge port latch;charge port lock;charge port actuator
Ladekabel|Charging cable|Ladeleitung;charging cable
Batteriekühlung|Battery cooling|Batterie Kühlung;battery cooling
Wärmepumpe|Heat pump|Waermepumpe;heat pump
`;

const entries=definitions.trim().split("\n").map(line=>{
 const [name,label,aliases]=line.split("|");
 return {name,label,aliases:[...new Set([name,label,...aliases.split(";")].flatMap(value=>[normal(value),normal(ascii(value))]))]};
});
export const partNames=entries.map(({name})=>name);
export const englishPartLabels=Object.fromEntries(entries.map(({name,label})=>[name,label]));
const explanations={
 Getriebesteuergerät:["Elektronische Steuerung des Getriebes. Die Ausführung hängt vom Getriebetyp ab.",
  "Electronic transmission controller. The version depends on the transmission type."],
 Getriebemechatronik:["Steuerungs- und Betätigungseinheit des Getriebes.","Transmission unit that combines control and actuation."],
 Kupplungsaktuator:["Betätigt die Kupplung in dafür vorgesehenen automatisierten Getrieben.",
  "Operates the clutch in certain automated transmissions."],
 Kupplungsgeberzylinder:["Hydraulischer Geber am Kupplungspedal.","Hydraulic master cylinder at the clutch pedal."],
 Kupplungsnehmerzylinder:["Hydraulische Betätigung der Kupplung am Getriebe.","Hydraulic actuator for the clutch at the transmission."],
 Motorsteuergerät:["Elektronische Steuerung des Motors.","Electronic engine controller."],
 "ABS-Steuergerät":["Elektronische Steuerung des Antiblockiersystems.","Electronic controller for the anti-lock braking system."],
 Nockenwelle:["Bauteil des Ventiltriebs. Je nach Motor gibt es eine Einlass- und eine Auslassnockenwelle oder ein gemeinsames Modul.",
  "Part of the valve train. Depending on the engine, it may have separate intake and exhaust camshafts or a combined module."],
 Bremsbeläge:["Reibbeläge der Scheibenbremse.","Friction pads for disc brakes."],
 Bremsscheiben:["Bremsscheiben am Rad.","Brake discs at the wheels."],
 Bremssättel:["Drücken die Bremsbeläge gegen die Scheibe.","Press the brake pads against the disc."],
 Luftfilter:["Filter der Ansaugluft des Motors.","Filters air entering the engine."],
 Innenraumfilter:["Filter für die Innenraumluft, auch Pollenfilter genannt.","Filters cabin air. Also called a pollen filter."],
 Kraftstofffilter:["Filter für Benzin oder Diesel.","Filters petrol or diesel fuel."],
 Ölfilter:["Filter des Motorschmieröls.","Filters engine lubricating oil."],
 Batterie:["Starter- oder Niedervoltbatterie.","Starter or low-voltage battery."],
 Hochvoltbatterie:["Antriebsbatterie für Elektro- oder Hybridfahrzeuge.","Traction battery for electric or hybrid vehicles."]
};
const groups=[
 {aliases:["kupplung steuergerät","kupplungssteuergerät","steuergerät kupplung","kupplung elektronik","kupplung computer","kupplung steuerung","steuerung kupplung","kupplungssteuerung","clutch control unit"],names:["Getriebesteuergerät","Getriebemechatronik","Kupplungsaktuator"],question:"Meinst du die elektronische Getriebesteuerung, die Mechatronik oder die Betätigung der Kupplung?"},
 {aliases:["steuergerät","steuerbox","steuerteil","control unit"],names:["Motorsteuergerät","Getriebesteuergerät","ABS-Steuergerät"],question:"Welches System soll das Steuergerät steuern?"},
 {aliases:["bremsen","bremse","brakes","brake"],names:["Bremsbeläge","Bremsscheiben","Bremssättel"],question:"Welches Teil der Bremse suchst du?"},
 {aliases:["filter"],names:["Ölfilter","Luftfilter","Innenraumfilter","Kraftstofffilter"],question:"Welchen Filter meinst du?"},
 {aliases:["motorventil","motor ventile","ventiltrieb ventil","ventile","engine valves","engine valve"],names:["Einlassventil","Auslassventil"],question:"Suchst du ein Einlassventil oder ein Auslassventil?"},
 {aliases:["kupplung zylinder","kupplungszylinder","clutch cylinder"],names:["Kupplungsgeberzylinder","Kupplungsnehmerzylinder"],question:"Suchst du den Geber am Pedal oder den Nehmer am Getriebe?"}
].map(group=>({...group,aliases:[...new Set(group.aliases.flatMap(value=>[normal(value),normal(ascii(value))]))]}));
const fillers=new Set("ich was etwas suche such suchen brauche brauch benotige bitte einen eine ein der die das fur furs fuers mein meine meinen meinem am vom zum ersatzteil ersatzteile kaufen i need want looking find please get a an the my for on to at part parts replacement".split(" "));
const positions=new Map(Object.entries({vorne:"vorne",vorn:"vorne",vorderachse:"vorne",front:"vorne",hinten:"hinten",hinterachse:"hinten",rear:"hinten",links:"links",left:"links",rechts:"rechts",right:"rechts",oben:"oben",unten:"unten",einlass:"Einlass",intake:"Einlass",inlet:"Einlass",auslass:"Auslass",exhaust:"Auslass"}));
const vocabulary=[...new Set([...entries.flatMap(entry=>entry.aliases),...groups.flatMap(group=>group.aliases),...positions.keys()].flatMap(alias=>alias.split(" ")).filter(token=>/^[a-z]{4,}$/.test(token)))];
const knownWords=new Set([...vocabulary,...fillers,...positions.keys()]);
function distance(a,b,max=2){
 if(Math.abs(a.length-b.length)>max)return max+1;
 const matrix=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=0;j<=b.length;j++)matrix[0][j]=j;
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  matrix[i][j]=Math.min(matrix[i-1][j]+1,matrix[i][j-1]+1,matrix[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])matrix[i][j]=Math.min(matrix[i][j],matrix[i-2][j-2]+1);
 }
 return matrix[a.length][b.length];
}
function spelling(token){
 if(!/^[a-z]{4,}$/.test(token)||knownWords.has(token))return token;
 if(entries.some(entry=>entry.aliases.some(alias=>compact(alias).startsWith(token))))return token;
 const max=token.length>=7?2:1;let best=max+1,chosen="",tied=false;
 for(const word of vocabulary){const cost=distance(token,word,max);if(cost<best){best=cost;chosen=word;tied=false;}else if(cost===best&&word.replace(/ae/g,"a").replace(/oe/g,"o").replace(/ue/g,"u")!==chosen.replace(/ae/g,"a").replace(/oe/g,"o").replace(/ue/g,"u"))tied=true;}
 return best<=max&&!tied?chosen:token;
}
function repairCompounds(tokens){
 const result=[];
 const exactSpans=[...entries,...groups].flatMap(entry=>matching(tokens,entry.aliases));
 for(let start=0;start<tokens.length;){
  const exact=exactSpans.filter(span=>span.start===start).sort((a,b)=>b.end-a.end)[0];
  if(exact){result.push(...tokens.slice(start,exact.end));start=exact.end;continue;}
  let best=null;
  for(let end=Math.min(tokens.length,start+4);end>start;end--){
   const span=tokens.slice(start,end);
   if(span.some(token=>/\d/.test(token.raw)||positions.has(token.value)))continue;
   const phrase=span.map(token=>compact(token.value)).join("");
   if(phrase.length<9)continue;
   if([...entries,...groups].some(entry=>entry.aliases.some(alias=>compact(alias).startsWith(phrase))))continue;
   // Exact known words must keep their component boundaries and any qualifiers.
   if([...entries,...groups].some(entry=>entry.aliases.some(alias=>compact(alias)===phrase)))continue;
   const max=phrase.length>=16?4:phrase.length>=13?3:2,candidates=[];
   for(const entry of [...entries,...groups])for(const alias of entry.aliases){
    const candidate=compact(alias);
    if(candidate.length<9||Math.abs(candidate.length-phrase.length)>max)continue;
    const cost=distance(phrase,candidate,max);
    if(cost<=max)candidates.push({value:alias,cost,entry});
   }
   candidates.sort((a,b)=>a.cost-b.cost);
   const first=candidates[0];
   if(!first||candidates.some(candidate=>candidate.cost===first.cost&&candidate.entry!==first.entry))continue;
   if(!best||first.cost<best.cost)best={...first,end};
  }
  if(best){result.push({raw:tokens.slice(start,best.end).map(token=>token.raw).join(" "),value:best.value});start=best.end;}
  else result.push(tokens[start++]);
 }
 return result;
}
function tokensFor(input){
 const separated=input.replace(/\b(front|rear)\s*[- ]\s*axle\b/gi,"$1").replace(/\b(einlass|auslass)(nockenwellen?)\b/gi,"$1 $2");
 return [...separated.matchAll(/[\p{L}\p{N}]+(?:[._/\-][\p{L}\p{N}]+)*/gu)].flatMap(match=>/\d/.test(match[0])?[match[0]]:match[0].split(/[._/\-]/))
  .map(raw=>({raw,value:normal(raw)})).filter(token=>!fillers.has(token.value));
}
function matching(tokens,aliases){
 const matches=[];
 for(let start=0;start<tokens.length;start++)for(let end=start+1;end<=Math.min(tokens.length,start+5);end++){
  const phrase=tokens.slice(start,end).map(token=>token.value).join(" ");
  if(aliases.some(alias=>alias===phrase||compact(alias)===compact(phrase)))matches.push({start,end,size:compact(phrase).length});
 }
 return matches.sort((a,b)=>b.size-a.size||b.end-b.start-(a.end-a.start));
}
function qualifiers(tokens,excluded){return tokens.filter((_,index)=>!excluded.some(match=>index>=match.start&&index<match.end)).map(token=>positions.get(token.value)||token.raw);}
function choice(name,tail=[]){
 const [description,description_en]=explanations[name]||["Mit deinen Fahrzeugangaben nach diesem Bauteil suchen.","Search for this part using your vehicle details."];
 const query=[name,...tail].join(" ");
 return {label:name,query,category:name,description,description_en};
}
function ambiguous(original,tokens,span,group){return {original,query:original,category:"",status:"ambiguous",message:group.question,suggestions:group.names.map(name=>choice(name,qualifiers(tokens,[span]))).filter(item=>item.query.length<=80)};}

export function understandPartQuery(input,{literal=false}={}){
 const original=String(input??"").normalize("NFKC").trim().replace(/\s+/g," ");
 const base={original,query:original,category:"",status:literal?"literal":"unknown",message:"",suggestions:[]};
 if(literal||!original||original.length>80)return base;
 // Pure article/reference numbers and diagnostic codes must remain byte-for-byte intact.
 if(/\d/.test(original)&&!entries.some(entry=>entry.aliases.some(alias=>normal(original).includes(alias)&&alias.length>=4))&&
  original.split(" ").every(token=>/\d/.test(token)||/^[A-Z]{1,4}$/i.test(token)))return {...base,status:"identifier"};
 let tokens=repairCompounds(tokensFor(original));const changes=[];
 const protectedSpans=[...entries,...groups].flatMap(entry=>matching(tokens,entry.aliases));
 tokens=tokens.map((token,index)=>{const value=protectedSpans.some(span=>index>=span.start&&index<span.end)?token.value:spelling(token.value);if(value!==token.value)changes.push([token.raw,value]);return {...token,value};});
 const found=entries.map(entry=>({entry,...matching(tokens,entry.aliases)[0]})).filter(match=>Number.isInteger(match.start)).sort((a,b)=>b.size-a.size);
 const bundle=/\b(mit|with)\b/.test(normal(original));
 const longest=bundle?[...found].sort((a,b)=>a.start-b.start||b.size-a.size)[0]:found[0];
 for(const group of groups){const span=matching(tokens,group.aliases)[0];if(span&&(!longest||span.size>=longest.size))return ambiguous(original,tokens,span,group);}
 if(!longest)return base;
 const alternatives=found.filter(match=>match.entry.name!==longest.entry.name&&(match.end<=longest.start||match.start>=longest.end));
 if(alternatives.length&&!bundle){const choices=[longest,...alternatives].slice(0,4);const tail=tokens.filter(token=>positions.has(token.value)).map(token=>positions.get(token.value));return {...base,status:"ambiguous",message:"Du nennst mehrere Bauteile. Wonach möchtest du zuerst suchen?",suggestions:choices.map(match=>choice(match.entry.name,tail))};}
 const tail=qualifiers(tokens,[longest]);
 const query=[longest.entry.name,...tail].join(" ");
 if(query.length>80)return base;
 const units=new Set(["typ","type","mm","cm","kw","ps","ah","kwh","volt","v","a","zoll"]);
 const category=tail.every(value=>positions.has(normal(value))||/\d/.test(value)||/^[A-Z]{1,4}$/.test(value)||tail.some(token=>/\d/.test(token))&&units.has(normal(value)))?longest.entry.name:"";
 const changed=normal(query)!==normal(original);
 return {...base,query,category,recognized:longest.entry.name,status:changed?"corrected":"exact",message:changed?`Wir suchen nach „${query}“.`:"",corrections:changes};
}

export function suggestPartQueries(input,limit=5){
 const understanding=understandPartQuery(input);
 if(understanding.status==="ambiguous")return understanding.suggestions.slice(0,limit);
 const needle=compact(input);
 if(needle.length>=3&&!/\d/.test(needle)){
  const prefixes=entries.filter(entry=>entry.aliases.some(alias=>compact(alias).startsWith(needle)));
  if(prefixes.length)return prefixes.slice(0,limit).map(entry=>choice(entry.name));
 }
 if(understanding.status==="corrected"){
  const [description,description_en]=explanations[understanding.recognized]||["Mit diesem Begriff weitersuchen.","Continue searching with this term."];
  return [{label:understanding.query,query:understanding.query,category:understanding.category,description,description_en}];
 }
 if(needle.length<3||/\d/.test(needle))return [];
 return entries.filter(entry=>entry.aliases.some(alias=>compact(alias).startsWith(needle))).slice(0,limit).map(entry=>choice(entry.name));
}

export function partAliases(name){
 const type=normal(name);
 return entries.filter(entry=>normal(entry.name)===type ||
  type==="auspuff"&&["Endschalldämpfer","Mittelschalldämpfer","Abgasanlage"].includes(entry.name)).flatMap(entry=>entry.aliases);
}

const retailerNames={
 "abs hydraulikblock":"ABS Hydraulikaggregat",
 geblasewiderstand:"Widerstand Innenraumgebläse",
 lenksaulenmodul:"Lenksäulensteuergerät",
 niveausensor:"Höhenstandssensor",
 "onboard ladegerat":"Onboard Charger OBC",
 ladebuchse:"Ladesteckdose",
 ladebuchsenverriegelung:"Ladeanschlussverriegelung",
 tankentluftungsventil:"Aktivkohlefilterventil",
 warmepumpe:"Heat Pump"
};

export function retailerPartQuery(term,category,make){
 const name=normal(category);
 const alternate=name==="lenksaulenmodul"&&normal(make)==="saab"?"CIM Modul":retailerNames[name];
 return alternate && term.toLowerCase().startsWith(category.toLowerCase())
  ? alternate+term.slice(category.length) : term;
}
