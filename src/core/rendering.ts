import { VIEW } from "./config";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import * as THREE from "three";
export function createRendering(container: HTMLElement) {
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
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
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
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer?.setSize(innerWidth, innerHeight);
  };
  addEventListener("resize", resize);
  return { renderer, surface, scene, camera, prepare3D };
}
