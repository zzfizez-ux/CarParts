const cars = [
  {key:"x5",name:"BMW X5",series:"G05 · SUV",author:"BMW Car IT",source:"https://github.com/bmwcarit/digital-car-3d"},
  {key:"m3",name:"BMW M3 Competition",series:"G80 · Sportlimousine",author:"Drifter Models",
    source:"https://sketchfab.com/3d-models/bmw-m3-g80-2025-bb30c32dc0624ca89bd865aed5214ca3"},
  {key:"model3",name:"Tesla Model 3",series:"Highland · Elektro-Limousine",author:"RBLXSupercars / brandonleong28",
    source:"https://sketchfab.com/3d-models/tesla-model-3-2024-36c52f3f89f6439c90310f14e8ff33f2"}
];

const assets = new URL("./data/showroom/", import.meta.url);
let viewerModule;
function prepareViewer() {
  if (!viewerModule) viewerModule = import(new URL("vendor/model-viewer.min.js",assets).href).then(({ModelViewerElement}) => {
    ModelViewerElement.meshoptDecoderLocation = new URL("vendor/meshopt_decoder.module.js",assets).href;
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
  canvas.width=416;
  canvas.height=234;
  canvas.tabIndex=0;
  canvas.setAttribute("role","img");
  canvas.setAttribute("aria-label",car.name+" in der 360°-Ansicht. Mit den Pfeiltasten drehen.");
  const context=canvas.getContext("2d");
  let frame=0, dragStart;
  function rotate(step) {
    frame=(frame+step+24)%24;
    context.drawImage(image,frame%6*416,Math.floor(frame/6)*234,416,234,0,0,416,234);
    canvas.dataset.angle=String(frame*15);
  }
  const controls=document.createElement("div");
  controls.className="showroom-turntable-tools";
  for(const [step,label,sign] of [[-1,"Nach links drehen","←"],[1,"Nach rechts drehen","→"]]) {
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
    rotate(step%24);
    dragStart-=step*12;
  };
  canvas.onlostpointercapture=()=>{dragStart=undefined;};
  rotate(0);
  return [canvas,controls];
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

  function schedule() {
    clearTimeout(timer);
    if (!automatic || !visible || document.hidden) return;
    timer = setTimeout(() => {
      if (stage.matches(":hover") || (active && viewer.contains(document.activeElement))) schedule();
      else select(index + 1);
    }, active ? 25000 : 14000);
  }

  function updatePause() {
    pause.textContent = automatic ? "Pause" : "Weiter";
    pause.setAttribute("aria-label", automatic ? "Automatischen Fahrzeugwechsel pausieren" : "Automatischen Fahrzeugwechsel starten");
    pause.setAttribute("aria-pressed", String(!automatic));
    viewer.firstElementChild?.toggleAttribute("auto-rotate",automatic);
    schedule();
  }

  async function mountViewer(car) {
    const generation=++viewerGeneration;
    let fallbackStarted=false;
    viewer.replaceChildren();
    root.dataset.ready="false";
    status.textContent="3D-Modell wird geladen …";
    const unavailable=()=>{
      if(generation!==viewerGeneration)return;
      ++viewerGeneration;
      viewer.replaceChildren();
      active=false;
      stop.hidden=true;
      start.hidden=false;
      status.textContent="3D gerade nicht verfügbar. Die Fahrzeugvorschau bleibt sichtbar.";
      schedule();
    };
    async function showTurntable() {
      if(generation!==viewerGeneration||fallbackStarted)return;
      fallbackStarted=true;
      supports3D=false;
      viewer.replaceChildren();
      status.textContent="360°-Ansicht wird geladen …";
      const image=new Image();
      image.src=new URL(car.key+"-360.webp",assets).href;
      try {
        await image.decode();
        if(generation!==viewerGeneration)return;
        viewer.replaceChildren(...turntable(image,car));
      } catch {unavailable();return;}
      root.dataset.ready="true";
      status.textContent="360°-Ansicht. Ziehen oder Pfeiltasten zum Drehen.";
      schedule();
    }
    supports3D??=webglAvailable();
    if(!supports3D){await showTurntable();return;}
    const timeout=setTimeout(showTurntable,22000);
    try { await prepareViewer(); } catch { clearTimeout(timeout);await showTurntable();return; }
    if(generation!==viewerGeneration){clearTimeout(timeout);return;}
    const model=document.createElement("model-viewer");
    for (const [attribute,value] of Object.entries({alt:car.name+" von allen Seiten", "camera-controls":"", "touch-action":"pan-y",
      "interaction-prompt":"none","rotation-per-second":"11deg","shadow-intensity":"1", "shadow-softness":"0.85",
      "environment-image":"neutral","camera-orbit":"35deg 73deg 108%","min-camera-orbit":"auto 22deg 75%","max-camera-orbit":"auto 87deg 200%"}))
      model.setAttribute(attribute,value);
    model.toggleAttribute("auto-rotate",automatic);
    model.addEventListener("load",()=>{
      clearTimeout(timeout);
      if(generation!==viewerGeneration||fallbackStarted)return;
      root.dataset.ready="true";
      status.textContent="Ziehen zum Drehen. Mit Mausrad oder zwei Fingern zoomen.";
      schedule();
    },{once:true});
    model.addEventListener("error",()=>{clearTimeout(timeout);showTurntable();},{once:true});
    model.setAttribute("src",new URL("models/"+car.key+".glb",assets).href);
    viewer.append(model);
  }

  function select(next) {
    index = (next + cars.length) % cars.length;
    const car = cars[index];
    root.dataset.car = car.key;
    title.textContent = car.name;
    subtitle.textContent = car.series;
    poster.alt = "Vorschau · " + car.name;
    poster.src = "data/showroom/" + car.key + ".jpg";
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
    status.textContent = "Fahrzeugvorschau";
    schedule();
    start.focus();
  };
  pause.onclick = () => { automatic = !automatic; updatePause(); };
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
