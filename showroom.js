const cars = [
  {key:"x5",name:"BMW X5 M",series:"G05 · SUV",author:"Mona x Supercars",
    slug:"bmw-x5-m-g05",uid:"4abeaa4dfee24ae5a49e12b624882e1b"},
  {key:"cls",name:"Mercedes-AMG CLS 63 S",series:"C218 · Viertüriges Coupé",author:"DR1KING100K",
    slug:"mercedes-benz-cls-63s-amg",uid:"99257cb901674b98998038d7922cbb03"},
  {key:"w221",name:"Mercedes-Benz S-Klasse",series:"W221 · Limousine",author:"Jean Wally’s™",
    slug:"mersedes-benz-s-class-w2211",uid:"bc5089ba566642f5b0cf6c793470bb37"},
  {key:"m3",name:"BMW M3 Competition",series:"G80 · Sportlimousine",author:"Cherk",
    slug:"bmw-m3-g80",uid:"e7d8be35e2f34b7f84e0543fff7fda27"}
];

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
  let visible = !window.IntersectionObserver;
  let timer;

  function schedule() {
    clearTimeout(timer);
    if (!automatic || !visible || document.hidden) return;
    timer = setTimeout(() => {
      if (stage.matches(":hover") || (active && viewer.contains(document.activeElement))) schedule();
      else select(index + 1);
    }, active ? 35000 : 14000);
  }

  function updatePause() {
    pause.textContent = automatic ? "Pause" : "Weiter";
    pause.setAttribute("aria-label", automatic ? "Automatischen Fahrzeugwechsel pausieren" : "Automatischen Fahrzeugwechsel starten");
    pause.setAttribute("aria-pressed", String(!automatic));
    schedule();
  }

  function mountViewer(car) {
    const frame = document.createElement("iframe");
    const url = new URL("https://sketchfab.com/models/" + car.uid + "/embed");
    url.search = new URLSearchParams({autostart:"1", scrollwheel:"0"}).toString();
    frame.title = "Interaktive 3D-Ansicht · " + car.name;
    frame.referrerPolicy = "no-referrer";
    frame.allow = "autoplay; fullscreen";
    frame.allowFullscreen = true;
    frame.src = url.href;
    viewer.replaceChildren(frame);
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
    source.href = "https://sketchfab.com/3d-models/" + car.slug + "-" + car.uid;
    tabs.forEach((button, i) => button.setAttribute("aria-pressed", String(index === i)));
    if (active) mountViewer(car);
    schedule();
  }

  start.onclick = () => {
    active = true;
    start.hidden = true;
    stop.hidden = false;
    status.textContent = "Im 3D-Fenster ziehen zum Drehen, mit zwei Fingern zoomen.";
    mountViewer(cars[index]);
    schedule();
    stop.focus();
  };
  stop.onclick = () => {
    active = false;
    viewer.replaceChildren();
    stop.hidden = true;
    start.hidden = false;
    status.textContent = "Die interaktive Ansicht wird von Sketchfab geladen.";
    schedule();
    start.focus();
  };
  pause.onclick = () => { automatic = !automatic; updatePause(); };
  root.querySelector("[data-car-prev]").onclick = () => select(index - 1);
  root.querySelector("[data-car-next]").onclick = () => select(index + 1);
  tabs.forEach((button, i) => button.onclick = () => { if (index !== i) select(i); });
  motion.addEventListener("change", event => { automatic = !event.matches; updatePause(); });
  document.addEventListener("visibilitychange", schedule);
  if (window.IntersectionObserver) {
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }, {threshold:0.15});
    observer.observe(root);
  }
  select(index);
  updatePause();
}

if (typeof document !== "undefined") startShowroom(document.querySelector("[data-showroom]"));
