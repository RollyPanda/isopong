import { RenderBudget } from "./render-budget.ts";
import { VIEW } from "./config";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as THREE from "three";
export function createRendering(container: HTMLElement) {
  const budget = new RenderBudget(Math.min(devicePixelRatio, 1.5));
  let lastRender = 0;
  const samples: number[] = [];
  const profiling =
    import.meta.env.DEV && new URLSearchParams(location.search).has("profile");
  const surface = document.createElement("canvas");
  let renderer: THREE.WebGLRenderer | null = null;
  if (
    surface.getContext("webgl2", {
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    })
  ) {
    renderer = new THREE.WebGLRenderer({
      canvas: surface,
      antialias: true,
      alpha: false,
    });
    renderer.setPixelRatio(budget.ratio);
    renderer.setSize(innerWidth, innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
  }
  surface.tabIndex = 0;
  surface.setAttribute(
    "aria-label",
    "Interactive table tennis. Choose Play match to start. The Settings menu lists your keybinds.",
  );
  container.append(surface);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070f20);
  scene.fog = new THREE.FogExp2(0x0b1630, 0.038);
  let environmentReady = false;
  const prepare3D = () => {
    if (!renderer || environmentReady) return;
    const room = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    scene.environment = generator.fromScene(room, 0.04).texture;
    scene.environmentIntensity = 0.3;
    room.dispose();
    generator.dispose();
    environmentReady = true;
  };
  const camera = new THREE.PerspectiveCamera(
    VIEW.defaultFov,
    innerWidth / innerHeight,
    0.035,
    70,
  );
  scene.add(camera);
  const setQuality = (quality: "high" | "balanced") => {
    budget.setCap(Math.min(devicePixelRatio, quality === "high" ? 1.5 : 1));
    renderer?.setPixelRatio(budget.ratio);
    if (renderer) renderer.shadowMap.enabled = quality === "high";
    lastRender = 0;
  };
  const renderFrame = () => {
    if (!renderer) return;
    const now = performance.now();
    const dt = lastRender ? (now - lastRender) / 1000 : 0;
    lastRender = now;
    const ratio = document.hidden ? null : budget.sample(dt);
    if (ratio !== null) renderer.setPixelRatio(ratio);
    renderer.render(scene, camera);
    if (profiling) {
      if (dt > 0 && dt < 0.15) samples.push(dt * 1000);
      if (samples.length >= 120) {
        const sorted = [...samples].sort((a, b) => a - b);
        surface.dataset.frameStats = JSON.stringify({
          calls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
          medianMs: sorted[60],
          p95Ms: sorted[114],
          pixelRatio: budget.ratio,
        });
        samples.length = 0;
      }
    }
  };
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer?.setSize(innerWidth, innerHeight);
  };
  addEventListener("resize", resize);
  return {
    renderer,
    surface,
    scene,
    camera,
    prepare3D,
    renderFrame,
    setQuality,
  };
}
