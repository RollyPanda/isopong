import * as THREE from "three";
import { TABLE } from "../core/config";
export function createBallEffects(scene: THREE.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!,
    gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, "rgba(0,5,18,.65)");
  gradient.addColorStop(1, "rgba(0,5,18,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.14),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  scene.add(shadow);
  const count = 16,
    data = new Float32Array(count * 3),
    strength = new Float32Array(count),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(data, 3));
  geometry.setAttribute("strength", new THREE.BufferAttribute(strength, 1));
  const tint = new THREE.Color(0xcce4ff);
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: tint } },
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float strength;varying float vStrength;void main(){vStrength=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:
      `uniform vec3 tint;varying float vStrength;void main(){gl_FragColor=vec4(tint,vStrength*.38);#include <colorspace_fragment>
}`.replace(";#include", ";\n#include"),
  });
  const trail = new THREE.Line(geometry, material);
  trail.frustumCulled = false;
  scene.add(trail);
  const history: { x: number; y: number; z: number; t: number }[] = [];
  let lastTime = -1,
    impactAt = -10;
  const impact = new THREE.Mesh(
    new THREE.RingGeometry(0.025, 0.038, 32),
    new THREE.MeshBasicMaterial({
      color: 0xc1f3dc,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  impact.visible = false;
  scene.add(impact);
  return {
    impact(
      position: { x: number; y: number; z: number },
      time: number,
      perfect: boolean,
    ) {
      impact.position.set(position.x, position.y, position.z);
      impact.material.color.setHex(perfect ? 0xc1f3dc : 0xd6e6ff);
      impactAt = time;
    },
    update(position: THREE.Vector3, live: boolean, spin = 0, time = 0) {
      const age = time - impactAt;
      impact.visible =
        live &&
        age >= 0 &&
        age < 0.2 &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches;
      impact.scale.setScalar(1 + age * 8);
      impact.material.opacity = Math.max(0, 1 - age / 0.2) * 0.75;
      shadow.visible = live;
      trail.visible = live;
      const overTable =
        Math.abs(position.x) < TABLE.width / 2 &&
        Math.abs(position.z) < TABLE.length / 2;
      shadow.position.set(
        position.x,
        overTable ? TABLE.height + 0.004 : 0.005,
        position.z,
      );
      const height = Math.max(0, position.y - shadow.position.y);
      shadow.scale.setScalar(1 + height * 0.5);
      shadow.material.opacity = Math.max(0.15, 0.8 - height * 0.35);
      if (!live) {
        history.length = 0;
        lastTime = -1;
        geometry.setDrawRange(0, 0);
        return;
      }
      if (time !== lastTime) {
        history.unshift({
          x: position.x,
          y: position.y,
          z: position.z,
          t: time,
        });
        lastTime = time;
      }
      while (
        history.length > 1 &&
        (history.length > count || time - history[history.length - 1].t > 0.085)
      )
        history.pop();
      tint.setHex(spin > 0.14 ? 0x74d7ef : spin < -0.14 ? 0xf2c484 : 0xd6e6ff);
      for (let i = 0; i < history.length; i++) {
        const p = history[i];
        data[i * 3] = p.x;
        data[i * 3 + 1] = p.y;
        data[i * 3 + 2] = p.z;
        strength[i] = Math.pow(Math.max(0, 1 - (time - p.t) / 0.085), 1.4);
      }
      geometry.setDrawRange(0, history.length);
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.strength.needsUpdate = true;
    },
  };
}
