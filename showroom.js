import {ui} from "./ui-language.js?v=68";
const cars = [
  {key:"x5",name:"BMW X5",series:"G05 · SUV",author:"BMW Car IT",source:"https://github.com/bmwcarit/digital-car-3d"},
  {key:"m3",name:"BMW M3 Competition",series:"G80 · Sportlimousine",author:"Drifter Models",
    source:"https://sketchfab.com/3d-models/bmw-m3-g80-2025-bb30c32dc0624ca89bd865aed5214ca3"},
  {key:"model3",name:"Tesla Model 3",series:"Highland · Elektro-Limousine",author:"RBLXSupercars / brandonleong28",
    source:"https://sketchfab.com/3d-models/tesla-model-3-2024-36c52f3f89f6439c90310f14e8ff33f2"}
];

const assets = new URL("./data/showroom/", import.meta.url);
const assetUrl = path => new URL(path+"?v=72", assets).href;
let viewerModule;
function prepareViewer() {
  if (!viewerModule) viewerModule = import(new URL("vendor/model-viewer.min.js",assets).href).then(({ModelViewerElement}) => {
    ModelViewerElement.meshoptDecoderLocation = assetUrl("vendor/meshopt_decoder.js");
  }).catch(error => { viewerModule=undefined; throw error; });
  return viewerModule;
}

function webglAvailable() {
  try {
    const context=document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!context;
  } catch { return false; }
}

function turntable(image,car) {
  const canvas=document.createElement("canvas");
  const columns=6, rows=4, frameCount=columns*rows;
  canvas.width=image.naturalWidth/columns;
  canvas.height=image.naturalHeight/rows;
  canvas.tabIndex=0;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label",car.name+ui(" in der 360°-Ansicht. Mit den Pfeiltasten drehen."," in 360° view. Use arrow keys to rotate."));
  const context=canvas.getContext("2d");
  let frame=0, dragStart;
  function draw(angle) {
    frame=(angle+frameCount)%frameCount;
    const {width,height}=canvas;
    context.clearRect(0,0,width,height);
    context.drawImage(image,frame%columns*width,Math.floor(frame/columns)*height,width,height,0,0,width,height);
    canvas.dataset.angle=String(frame*360/frameCount);
  }
  const rotate=step=>draw(frame+step);
  const controls=document.createElement("div");
  controls.className="showroom-turntable-tools";
  for(const [step,label,sign] of [[-1,ui("Nach links drehen","Rotate left"),"←"],[1,ui("Nach rechts drehen","Rotate right"),"→"]]) {
    const button=document.createElement("button");
    button.type="button";
    button.textContent=sign;
    button.setAttribute("aria-label",label);
    button.onclick=()=>rotate(step);
    controls.append(button);
  }
  canvas.onkeydown=event=>{
    if(event.key!=="ArrowLeft"&&event.key!=="ArrowRight")return;
    event.preventDefault();
    rotate(event.key==="ArrowLeft"?-1:1);
  };
  canvas.onpointerdown=event=>{
    if(event.button!==0)return;
    dragStart=event.clientX;
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove=event=>{
    if(dragStart===undefined)return;
    const step=Math.trunc((dragStart-event.clientX)/12);
    if(!step)return;
    rotate(step%frameCount);
    dragStart-=step*12;
  };
  canvas.onlostpointercapture=()=>{dragStart=undefined;};
  rotate(0);
  return {elements:[canvas,controls],setAngle:draw};
}

export function startShowroom(root) {
  if (!root) return;
  const stage = root.querySelector(".showroom-stage");
  const poster = root.querySelector("[data-car-poster]");
  const viewer = root.querySelector("[data-car-viewer]");
  const start = root.querySelector("[data-car-load]");
  const stop = root.querySelector("[data-car-stop]");
  const pause = root.querySelector("[data-car-pause]");
  const title = root.querySelector("[data-car-title]");
  const subtitle = root.querySelector("[data-car-subtitle]");
  const status = root.querySelector("[data-car-status]");
  const angles = [...root.querySelectorAll("[data-car-angle]")];
  const source = root.querySelector("[data-car-source]");
  const tabs = [...root.querySelectorAll("[data-car-index]")];
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let automatic = !motion.matches;
  let index = Math.floor(Math.random() * cars.length);
  let active = false;
  let autoStarted = false;
  let supports3D;
  let visible = !window.IntersectionObserver;
  let timer;
  let viewerGeneration=0;
  let viewerStatus="poster";
  let setAngle;
  const updateText=()=>{
    const car=cars[index];
    root.setAttribute("aria-label",ui("Drehbare Fahrzeugansicht","Interactive vehicle view"));
    start.textContent=ui("3D-Ansicht starten","Open 3D view");
    stop.textContent=ui("Ansicht beenden","Close view");
    pause.textContent=automatic?ui("Pause","Pause"):ui("Weiter","Resume");
    pause.setAttribute("aria-label",automatic?ui("Automatik pausieren","Pause automatic rotation"):ui("Automatik starten","Resume automatic rotation"));
    root.querySelector("[data-car-prev]").setAttribute("aria-label",ui("Vorheriges Auto","Previous car"));
    root.querySelector("[data-car-next]").setAttribute("aria-label",ui("Nächstes Auto","Next car"));
    subtitle.textContent=ui(car.series,car.series.replace("Sportlimousine","Sports saloon").replace("Elektro-Limousine","Electric saloon"));
    angles.forEach((button,index)=>{button.textContent=index?ui("Heck","Rear"):ui("Front","Front");});
    poster.alt=ui("Vorschau · ","Preview · ")+car.name;
    document.querySelectorAll("[data-showroom-translate]").forEach(node=>{
      node.textContent=ui(node.dataset.de,node.dataset.en);
    });
    const copy={
      poster:ui("Fahrzeugvorschau","Vehicle preview"),
      loading:ui("3D-Modell wird geladen …","Loading 3D model …"),
      fallback:ui("360°-Ansicht wird geladen …","Loading 360° view …"),
      unavailable:ui("3D gerade nicht verfügbar. Die Fahrzeugvorschau bleibt sichtbar.","3D is temporarily unavailable. The vehicle preview is still available."),
      turntable:ui("360°-Ansicht. Ziehen oder Pfeiltasten zum Drehen.","360° view. Drag or use arrow keys to rotate."),
      active:ui("Ziehen zum Drehen. Mit Mausrad oder zwei Fingern zoomen.","Drag to rotate. Scroll or pinch to zoom.")
    };
    status.textContent=copy[viewerStatus];
    const canvas=viewer.querySelector("canvas");
    if(canvas)canvas.setAttribute("aria-label",car.name+ui(" in der 360°-Ansicht. Mit den Pfeiltasten drehen."," in 360° view. Use arrow keys to rotate."));
    viewer.querySelector("model-viewer")?.setAttribute("alt",car.name+ui(" von allen Seiten"," from all angles"));
    for(const [button,label] of [...viewer.querySelectorAll(".showroom-turntable-tools button")].map((btn,i)=>[btn,i?ui("Nach rechts drehen","Rotate right"):ui("Nach links drehen","Rotate left")]))button.setAttribute("aria-label",label);
  };
  const setStatus=value=>{viewerStatus=value;updateText();};
  document.addEventListener("partkryx:language",updateText);

  function schedule() {
    clearTimeout(timer);
    if (!automatic || !visible || document.hidden || active) return;
    timer = setTimeout(() => {
      if (stage.matches(":hover") || (active && viewer.contains(document.activeElement))) schedule();
      else select(index + 1);
    }, 14000);
  }

  function updatePause() {
    updateText();
    pause.setAttribute("aria-pressed", String(!automatic));
    viewer.firstElementChild?.toggleAttribute("auto-rotate",automatic);
    schedule();
  }

  async function mountViewer(car) {
    const generation=++viewerGeneration;
    let fallbackStarted=false;
    viewer.replaceChildren();
    setAngle=undefined;
    root.dataset.ready="false";
    setStatus("loading");
    const unavailable=()=>{
      if(generation!==viewerGeneration)return;
      ++viewerGeneration;
      viewer.replaceChildren();
      active=false;
      stop.hidden=true;
      start.hidden=false;
      setStatus("unavailable");
      schedule();
    };
    async function showTurntable() {
      if(generation!==viewerGeneration||fallbackStarted)return;
      fallbackStarted=true;
      viewer.replaceChildren();
      setStatus("fallback");
      const image=new Image();
      image.src=assetUrl(car.key+"-studio-360.webp");
      try {
        await image.decode();
        if(generation!==viewerGeneration)return;
        const view=turntable(image,car);
        viewer.replaceChildren(...view.elements);
        setAngle=angle=>view.setAngle(angle==="rear"?12:0);
      } catch {unavailable();return;}
      root.dataset.ready="true";
      setStatus("turntable");
      schedule();
    }
    supports3D??=webglAvailable();
    if(!supports3D){await showTurntable();return;}
    const timeout=setTimeout(showTurntable,22000);
    try { await prepareViewer(); } catch { clearTimeout(timeout);await showTurntable();return; }
    if(generation!==viewerGeneration||fallbackStarted){clearTimeout(timeout);return;}
    const model=document.createElement("model-viewer");
    for (const [attribute,value] of Object.entries({alt:car.name+ui(" von allen Seiten"," from all angles"), "camera-controls":"", "touch-action":"pan-y",
      "interaction-prompt":"none","rotation-per-second":"11deg","shadow-intensity":"0.85", "shadow-softness":"0.85",
      "environment-image":"neutral","exposure":"0.92","camera-orbit":"35deg 75deg 91%","min-camera-orbit":"auto 40deg 75%","max-camera-orbit":"auto 88deg 180%"}))
      model.setAttribute(attribute,value);
    model.toggleAttribute("auto-rotate",automatic);
    model.addEventListener("load",()=>{
      clearTimeout(timeout);
      if(generation!==viewerGeneration||fallbackStarted)return;
      setAngle=angle=>{model.cameraOrbit=(angle==="rear"?145:35)+"deg 75deg 91%";};
      root.dataset.ready="true";
      setStatus("active");
      schedule();
    },{once:true});
    model.addEventListener("error",()=>{clearTimeout(timeout);showTurntable();},{once:true});
    model.setAttribute("src",assetUrl("models/"+car.key+".glb"));
    viewer.append(model);
  }

  function select(next) {
    index = (next + cars.length) % cars.length;
    const car = cars[index];
    root.dataset.car = car.key;
    title.textContent = car.name;
    updateText();
    poster.src = assetUrl(car.key+"-studio.webp");
    source.textContent = car.author;
    source.href = car.source;
    tabs.forEach((button, i) => button.setAttribute("aria-pressed", String(index === i)));
    if (active) mountViewer(car);
    schedule();
  }

  function beginViewing() {
    autoStarted=true;
    active = true;
    start.hidden = true;
    stop.hidden = false;
    mountViewer(cars[index]);
    schedule();
  }
  start.onclick = () => {beginViewing(); stop.focus();};
  stop.onclick = () => {
    active = false;
    ++viewerGeneration;
    viewer.replaceChildren();
    root.dataset.ready="false";
    stop.hidden = true;
    start.hidden = false;
    setStatus("poster");
    schedule();
    start.focus();
  };
  pause.onclick = () => { automatic = !automatic; updatePause(); };
  for(const button of angles)button.onclick=()=>{
    if(!setAngle)return;
    automatic=false;
    updatePause();
    setAngle(button.dataset.carAngle);
  };
  root.querySelector("[data-car-prev]").onclick = () => select(index - 1);
  root.querySelector("[data-car-next]").onclick = () => select(index + 1);
  tabs.forEach((button, i) => button.onclick = () => { if (index !== i) select(i); });
  motion.addEventListener("change", event => { automatic = !event.matches; updatePause(); });
  document.addEventListener("visibilitychange", schedule);
  function autoLoad() {
    if(visible && !autoStarted && !motion.matches && !navigator.connection?.saveData) beginViewing();
    else schedule();
  }
  if (window.IntersectionObserver) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; autoLoad(); }, {threshold:0.15});
    observer.observe(root);
  }
  select(index);
  updatePause();
  if(visible)autoLoad();
}

if (typeof document !== "undefined") startShowroom(document.querySelector("[data-showroom]"));
