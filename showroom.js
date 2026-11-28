import {buildShowroomMesh} from "./showroom-meshes.js?v=51.2";
import {createShowroomRenderer} from "./showroom-renderer.js?v=51.1";

const models = [
  {id: "x5", name: "BMW X5", body: "SUV · G05"},
  {id: "cls63", name: "Mercedes-AMG CLS 63 S", body: "Coupé · W218"},
  {id: "s600", name: "Mercedes-Benz S 600", body: "Limousine · W221"},
  {id: "m3", name: "BMW M3 Competition", body: "Sportlimousine · G80"}
];

export function startShowroom(root) {
  if (!root) return;
  const canvas = root.querySelector("canvas");
  const title = root.querySelector("[data-car-title]");
  const subtitle = root.querySelector("[data-car-subtitle]");
  const counter = root.querySelector("[data-car-counter]");
  const status = root.querySelector("[data-car-status]");
  const pauseButton = root.querySelector("[data-car-pause]");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let automatic = !motion.matches;
  let index = Math.floor(Math.random() * models.length);
  let angle = -0.25, elevation = 0.32, zoom = 1;
  let drag = null, nextChange = performance.now() + 22000, lastInteraction = 0;
  let visible = true, lastFrame = 0, lastDraw = 0, frame = 0;
  const meshes = new Map();

  function unavailable() {
    canvas.hidden = true;
    root.classList.add("showroom-unavailable");
    status.textContent = "Aktiviere die Grafikfunktionen deines Browsers, um die 3D-Ansicht zu verwenden.";
  }
  let renderer;
  try { renderer = createShowroomRenderer(canvas, unavailable); } catch (error) { console.warn("PartKryx 3D view", error.message); renderer = null; }
  if (!renderer) unavailable();

  function updatePause() {
    pauseButton.textContent = automatic ? "Pause" : "Weiter";
    pauseButton.setAttribute("aria-label", automatic ? "Automatischen Wechsel und Drehung pausieren" : "Automatischen Wechsel und Drehung starten");
    pauseButton.setAttribute("aria-pressed", String(!automatic));
  }

  function selectModel(next, manual = false) {
    index = (next + models.length) % models.length;
    const model = models[index];
    title.textContent = model.name;
    subtitle.textContent = model.body;
    counter.textContent = String(index + 1).padStart(2, "0") + " / 04";
    root.dataset.model = model.id;
    angle = -0.25;
    if (renderer) {
      if (!meshes.has(model.id)) meshes.set(model.id, buildShowroomMesh(model.id));
      renderer.setMesh(meshes.get(model.id));
      renderer.draw(angle, elevation, zoom);
      root.dataset.ready = "true";
    }
    root.querySelectorAll("[data-car-index]").forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.carIndex) === index)));
    nextChange = performance.now() + 22000;
    if (manual) lastInteraction = performance.now();
  }

  function draw(now) {
    frame = 0;
    if (!visible || document.hidden) { lastFrame = 0; return; }
    const elapsed = Math.min(now - (lastFrame || now), 50);
    lastFrame = now;
    if (automatic && !drag && now - lastInteraction > 6000) {
      angle += elapsed * 0.00009;
      if (now > nextChange) selectModel(index + 1);
    }
    if (now - lastDraw >= 1000 / (renderer?.maxFps || 24)) {
      renderer?.draw(angle, elevation, zoom);
      lastDraw = now;
    }
    root.dataset.angle = angle.toFixed(3);
    frame = requestAnimationFrame(draw);
  }
  function resume() { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw); }
  function interaction() { lastInteraction = performance.now(); nextChange = lastInteraction + 22000; }

  root.querySelector("[data-car-prev]").onclick = () => selectModel(index - 1, true);
  root.querySelector("[data-car-next]").onclick = () => selectModel(index + 1, true);
  pauseButton.onclick = () => { automatic = !automatic; updatePause(); interaction(); };
  root.querySelectorAll("[data-car-index]").forEach(button => button.onclick = () => selectModel(Number(button.dataset.carIndex), true));
  root.querySelector("[data-car-reset]").onclick = () => { angle = -0.25; elevation = 0.32; zoom = 1; interaction(); };
  root.querySelector("[data-car-zoom-in]").onclick = () => { zoom = Math.max(0.7, zoom - 0.12); interaction(); };
  root.querySelector("[data-car-zoom-out]").onclick = () => { zoom = Math.min(1.4, zoom + 0.12); interaction(); };
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    drag = {x: event.clientX, y: event.clientY};
    canvas.setPointerCapture(event.pointerId);
    canvas.classList.add("dragging");
    interaction();
  });
  canvas.addEventListener("pointermove", event => {
    if (!drag) return;
    angle += (event.clientX - drag.x) * 0.012;
    elevation = Math.max(0.05, Math.min(0.85, elevation + (event.clientY - drag.y) * 0.004));
    drag = {x: event.clientX, y: event.clientY};
    interaction();
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) canvas.addEventListener(event, () => { drag = null; canvas.classList.remove("dragging"); interaction(); });
  canvas.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "-", "Home"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "ArrowLeft") angle -= 0.2;
    if (event.key === "ArrowRight") angle += 0.2;
    if (event.key === "ArrowUp") elevation = Math.min(0.85, elevation + 0.08);
    if (event.key === "ArrowDown") elevation = Math.max(0.05, elevation - 0.08);
    if (event.key === "+") zoom = Math.max(0.7, zoom - 0.12);
    if (event.key === "-") zoom = Math.min(1.4, zoom + 0.12);
    if (event.key === "Home") { angle = -0.25; elevation = 0.32; zoom = 1; }
    interaction();
  });
  const observer = new IntersectionObserver(entries => { visible = entries[0].isIntersecting; resume(); }, {threshold: 0.05});
  observer.observe(root);
  document.addEventListener("visibilitychange", resume);
  motion.addEventListener("change", event => { automatic = !event.matches; updatePause(); });
  selectModel(index);
  updatePause();
  resume();
}

if (typeof document !== "undefined") startShowroom(document.querySelector("[data-showroom]"));
