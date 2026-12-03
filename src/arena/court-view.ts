import type { PaddleTrail } from "../game/paddle-trail";
import * as THREE from "three";
import { TABLE } from "../core/config";
import type { Character } from "../characters/character";
import type { V3 } from "../game/ball-physics";

interface Point {
  x: number;
  y: number;
}
interface CourtFrame {
  player: Character;
  opponent: Character;
  ball: V3;
  ballVisible: boolean;
  aim: THREE.Mesh;
  bounce: THREE.Mesh;
  path: THREE.Line;
  paddleTrails: readonly [PaddleTrail, PaddleTrail];
  realTime: number;
  reducedMotion?: boolean;
  ballSpin?: number;
}

export class CourtView {
  readonly canvas = document.createElement("canvas");
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  private readonly ctx = this.canvas.getContext("2d")!;
  private readonly floor = document.createElement("canvas");
  private readonly scratch = new THREE.Vector3();
  private unit = 1;
  private wide = 1;
  private center = 0;
  private w = 0;
  private h = 0;
  private dpr = 1;
  private ballHistory: { x: number; y: number; z: number; at: number }[] = [];

  constructor(container: HTMLElement) {
    this.canvas.className = "court-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    container.append(this.canvas);
    this.camera.position.set(0, 6, 8);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    this.resize();
    addEventListener("resize", () => this.resize());
  }
  private resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    const top = this.w < 700 ? 107 : 72;
    const bottom = this.h < 560 ? 65 : 100;
    this.unit = Math.max(
      10,
      Math.min((this.h - top - bottom) / 4.85, this.w / 4.5),
    );
    this.wide = this.unit * (this.w < 650 ? 1.46 : 1.85);
    this.center = top + (this.h - top - bottom) / 2 + this.unit * 0.57;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = this.floor.width = Math.round(this.w * this.dpr);
    this.canvas.height = this.floor.height = Math.round(this.h * this.dpr);
    this.camera.left = -this.w / (2 * this.wide);
    this.camera.right = -this.camera.left;
    this.camera.top = this.center / this.unit;
    this.camera.bottom = (this.center - this.h) / this.unit;
    this.camera.updateProjectionMatrix();
    this.ballHistory.length = 0;
    this.paintFloor();
  }
  private point(x: number, y: number, z: number): Point {
    return {
      x: this.w / 2 + x * this.wide,
      y: this.center + (0.6 * z - 0.8 * y) * this.unit,
    };
  }
  private at(v: V3) {
    return this.point(v.x, v.y, v.z);
  }
  private joint(object: THREE.Object3D, y = 0, z = 0) {
    return this.at(object.localToWorld(this.scratch.set(0, y, z)));
  }
  private line(
    c: CanvasRenderingContext2D,
    a: Point,
    b: Point,
    color: string,
    width: number,
  ) {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x, b.y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  private oval(
    c: CanvasRenderingContext2D,
    p: Point,
    rx: number,
    ry: number,
    fill: string,
    tilt = 0,
  ) {
    c.beginPath();
    c.ellipse(p.x, p.y, rx, ry, tilt, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  private paintFloor() {
    const c = this.floor.getContext("2d")!,
      w = this.w,
      h = this.h,
      u = this.unit;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const grad = c.createRadialGradient(
      w / 2,
      h * 0.45,
      1,
      w / 2,
      h * 0.45,
      Math.max(w * 0.62, h * 0.72),
    );
    grad.addColorStop(0, "#244b6a");
    grad.addColorStop(0.62, "#19354e");
    grad.addColorStop(1, "#0b1b2d");
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    // Screen-printed court markings and wide, low-contrast strips in the sports flooring.
    for (let z = -12; z < 13; z += 0.68) {
      const y = this.point(0, 0, z).y;
      c.fillStyle = "#a9daff04";
      c.fillRect(0, y, w, 0.204 * u);
      c.fillStyle = "#041b2f24";
      c.fillRect(0, y, w, 1);
    }
    const x = Math.max(1.65, Math.min(2.45, (w * 0.43) / this.wide));
    const a = this.point(-x, 0, -4.15),
      b = this.point(x, 0, 4.15);
    c.lineWidth = Math.max(1, u * 0.012);
    c.strokeStyle = "#a1c9d044";
    c.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    for (const side of [-1, 1]) {
      const p = this.point(side * (x - 0.18), 0, 0);
      c.save();
      c.translate(p.x, p.y);
      c.rotate((side * Math.PI) / 2);
      c.font = "italic 900 " + Math.round(u * 0.29) + "px Arial";
      c.textAlign = "center";
      c.fillStyle = "#b1d1e42f";
      c.fillText("RALLY", 0, 0);
      c.restore();
    }
    const ground = this.point(0, 0, 0.35);
    c.save();
    c.translate(ground.x, ground.y);
    c.scale(this.wide * 1.08, u * 1.08);
    const shadow = c.createRadialGradient(0, 0, 0.25, 0, 0, 1);
    shadow.addColorStop(0, "#0413228c");
    shadow.addColorStop(1, "#04132200");
    c.fillStyle = shadow;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  private table() {
    const c = this.ctx,
      u = this.unit,
      half = TABLE.width / 2,
      end = TABLE.length / 2;
    const a = this.point(-half, TABLE.height, -end),
      b = this.point(half, TABLE.height, end);
    const width = b.x - a.x,
      depth = b.y - a.y;
    c.lineCap = "square";
    for (const x of [-half + 0.1, half - 0.1]) {
      for (const z of [-end + 0.24, end - 0.24]) {
        this.line(
          c,
          this.point(x, 0.7, z),
          this.point(x, 0.04, z),
          "#102436",
          u * 0.042,
        );
        this.line(
          c,
          this.point(x, 0.64, z),
          this.point(x * 0.6, 0.13, z),
          "#364e5d",
          u * 0.023,
        );
        this.oval(c, this.point(x, 0.025, z), u * 0.027, u * 0.02, "#091824");
      }
    }
    c.fillStyle = "#0c3046";
    c.fillRect(a.x, a.y + 2, width, depth + 0.073 * u);
    const face = c.createLinearGradient(0, a.y, 0, b.y);
    face.addColorStop(0, "#218fa5");
    face.addColorStop(0.5, "#11788e");
    face.addColorStop(1, "#12637b");
    c.fillStyle = face;
    c.fillRect(a.x, a.y, width, depth);
    // A thin bevel and shaded apron give the actual playing surface depth.
    const apron = c.createLinearGradient(0, b.y, 0, b.y + u * 0.075);
    apron.addColorStop(0, "#32566a");
    apron.addColorStop(1, "#102638");
    c.fillStyle = apron;
    c.fillRect(a.x, b.y, width, u * 0.075);
    c.fillStyle = "#bfe6eb3b";
    c.fillRect(a.x + 2, a.y + 2, width - 4, Math.max(1, u * 0.009));
    const tape = Math.max(1.5, u * 0.016);
    c.lineWidth = tape;
    c.strokeStyle = "#d3f2f1";
    c.strokeRect(a.x + tape / 2, a.y + tape / 2, width - tape, depth - tape);
    this.line(
      c,
      this.point(0, TABLE.height, -end),
      this.point(0, TABLE.height, end),
      "#bddfe3",
      Math.max(1, tape * 0.67),
    );
    const foot = this.point(-half - 0.065, TABLE.height, 0),
      top = this.point(half + 0.065, TABLE.height + TABLE.netHeight, 0);
    c.fillStyle = "#0b2b3cd9";
    c.fillRect(foot.x, top.y, top.x - foot.x, foot.y - top.y);
    for (let x = foot.x; x < top.x; x += Math.max(3, u * 0.025))
      this.line(c, { x, y: top.y }, { x, y: foot.y }, "#90b7be66", 0.8);
    for (let y = top.y; y < foot.y; y += Math.max(3, u * 0.025))
      this.line(c, { x: foot.x, y }, { x: top.x, y }, "#90b7be66", 0.8);
    for (const x of [foot.x, top.x])
      this.line(
        c,
        { x, y: foot.y + 3 },
        { x, y: top.y - 1 },
        "#152d3c",
        Math.max(3, tape * 2.3),
      );
    this.line(
      c,
      { x: foot.x, y: top.y },
      top,
      "#f6f3dd",
      Math.max(2, tape * 1.1),
    );
  }
  private athlete(person: Character, near: boolean) {
    const c = this.ctx,
      u = this.unit,
      root = person.root.position;
    const jersey = near ? "#30c7f4" : "#ea6b71",
      trim = near ? "#12699d" : "#a23a50";
    const skin = near ? "#be865f" : "#d9a17b",
      ink = "#102539";
    const head = this.joint(person.head),
      hip = this.joint(person.torso, 0.84);
    this.oval(
      c,
      this.point(root.x, 0, root.z),
      u * 0.32,
      u * 0.075,
      "#081a2c68",
    );
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const leg of Object.values(person.legs)) {
      const a = this.joint(leg.hip),
        b = this.joint(leg.knee),
        d = this.joint(leg.ankle);
      this.line(c, a, b, "#142b40", u * 0.137);
      this.line(c, b, d, skin, u * 0.079);
      this.line(
        c,
        { x: d.x * 0.64 + b.x * 0.36, y: d.y * 0.64 + b.y * 0.36 },
        d,
        "#dae8e9",
        u * 0.082,
      );
      this.oval(c, d, u * 0.09, u * 0.041, ink);
      this.oval(
        c,
        { x: d.x, y: d.y - 0.019 * u },
        u * 0.095,
        u * 0.036,
        "#e8eee8",
      );
    }
    const shoulders = [
      this.joint(person.arms.left.shoulder),
      this.joint(person.arms.right.shoulder),
    ].sort((a, b) => a.x - b.x);
    const [l, r] = shoulders;
    c.beginPath();
    c.moveTo(l.x, l.y - u * 0.035);
    c.quadraticCurveTo(
      (l.x + r.x) / 2,
      head.y + 0.15 * u,
      r.x,
      r.y - 0.035 * u,
    );
    c.lineTo(hip.x + 0.195 * u, hip.y);
    c.quadraticCurveTo(hip.x, hip.y + 0.055 * u, hip.x - 0.195 * u, hip.y);
    c.closePath();
    const fabric = c.createLinearGradient(l.x, l.y, r.x, hip.y);
    fabric.addColorStop(0, jersey);
    fabric.addColorStop(0.55, near ? "#21b3dc" : "#db5b69");
    fabric.addColorStop(1, trim);
    c.fillStyle = fabric;
    c.fill();
    c.strokeStyle = trim;
    c.lineWidth = u * 0.024;
    c.stroke();
    for (const arm of Object.values(person.arms)) {
      const a = this.joint(arm.shoulder),
        b = this.joint(arm.elbow),
        d = this.joint(arm.wrist);
      const cuff = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      this.line(c, a, b, skin, u * 0.092);
      this.line(c, b, d, skin, u * 0.077);
      this.line(c, a, cuff, trim, u * 0.133);
      this.line(
        c,
        a,
        { x: 0.2 * a.x + 0.8 * cuff.x, y: 0.2 * a.y + 0.8 * cuff.y },
        jersey,
        u * 0.135,
      );
    }
    const wrist = this.joint(person.arms.right.wrist),
      blade = this.joint(person.arms.right.wrist, 0.205, 0.022);
    this.line(c, wrist, blade, "#d4af7d", Math.max(2, u * 0.035));
    this.oval(c, blade, u * 0.09, u * 0.116, "#eed9bc", near ? 0.26 : -0.26);
    this.oval(
      c,
      { x: blade.x, y: blade.y - 0.012 * u },
      u * 0.084,
      u * 0.11,
      near ? "#b72f47" : "#202b3b",
      near ? 0.26 : -0.26,
    );
    this.oval(c, head, u * 0.113, u * 0.133, skin);
    c.beginPath();
    c.ellipse(
      head.x,
      head.y - 0.043 * u,
      u * 0.118,
      u * 0.102,
      0,
      Math.PI,
      Math.PI * 2,
    );
    c.lineTo(head.x + 0.106 * u, head.y + (near ? 0.056 : 0) * u);
    c.quadraticCurveTo(
      head.x,
      head.y + (near ? 0.11 : -0.07) * u,
      head.x - 0.11 * u,
      head.y + 0.006 * u,
    );
    c.fillStyle = near ? "#263143" : "#40302c";
    c.fill();
    if (!near) {
      for (const dx of [-0.044, 0.044])
        this.oval(
          c,
          { x: head.x + dx * u, y: head.y + 0.009 * u },
          u * 0.009,
          u * 0.012,
          ink,
        );
    }
    const cx = (l.x + r.x) / 2,
      cy = (l.y + r.y) / 2;
    this.line(
      c,
      { x: cx - 0.047 * u, y: cy + 0.09 * u },
      { x: cx + 0.012 * u, y: cy + 0.005 * u },
      "#e1f1ee",
      u * 0.027,
    );
    this.line(
      c,
      { x: cx + 0.012 * u, y: cy + 0.09 * u },
      { x: cx + 0.066 * u, y: cy + 0.012 * u },
      "#e1f1ee",
      u * 0.021,
    );
  }
  private paddleTrail(trail: PaddleTrail, now: number) {
    const c = this.ctx;
    c.save();
    c.fillStyle = trail.style.color;
    for (let i = 1; i < trail.samples.length; i++) {
      const a = trail.samples[i - 1],
        b = trail.samples[i];
      const points = [a.top, a.bottom, b.bottom, b.top].map((p) => this.at(p));
      c.globalAlpha =
        trail.style.opacity *
        Math.pow(Math.max(0, 1 - (now - a.at) / trail.style.lifetime), 1.5);
      c.beginPath();
      points.forEach((p, index) =>
        index ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y),
      );
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  draw(f: CourtFrame) {
    const c = this.ctx,
      u = this.unit;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.floor, 0, 0);
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.paddleTrail(f.paddleTrails[1], f.realTime);
    this.athlete(f.opponent, false);
    this.table();
    for (const [mesh, color] of [
      [f.aim, "#bff9e7"],
      [f.bounce, "#f3c573"],
    ] as const) {
      if (!mesh.visible) continue;
      const p = this.at(mesh.position);
      c.beginPath();
      c.ellipse(p.x, p.y, 0.065 * this.wide, 0.039 * u, 0, 0, Math.PI * 2);
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.stroke();
    }
    if (f.path.visible) {
      const points = f.path.geometry.getAttribute("position");
      if (points) {
        c.beginPath();
        for (let i = 0; i < points.count; i++) {
          const p = this.point(points.getX(i), points.getY(i), points.getZ(i));
          if (!i) c.moveTo(p.x, p.y);
          else c.lineTo(p.x, p.y);
        }
        c.strokeStyle = "#a6dfe4a0";
        c.lineWidth = 1.5;
        c.stroke();
      }
    }
    if (f.ballVisible) {
      const over =
        Math.abs(f.ball.x) < TABLE.width / 2 &&
        Math.abs(f.ball.z) < TABLE.length / 2;
      this.oval(
        c,
        this.point(f.ball.x, over ? TABLE.height : 0, f.ball.z),
        u * 0.054,
        u * 0.021,
        "#071b3270",
      );
    }
    this.paddleTrail(f.paddleTrails[0], f.realTime);
    this.athlete(f.player, true);
    if (f.ballVisible) {
      const p = this.at(f.ball),
        radius = Math.max(3.8, 0.037 * u);
      const previous = this.ballHistory[0];
      if (
        previous &&
        (f.realTime < previous.at ||
          Math.hypot(
            f.ball.x - previous.x,
            f.ball.y - previous.y,
            f.ball.z - previous.z,
          ) > 0.8)
      )
        this.ballHistory.length = 0;
      this.ballHistory = this.ballHistory
        .filter((sample) => f.realTime - sample.at < 0.065)
        .slice(0, 7);
      if (!f.reducedMotion) {
        c.save();
        c.lineCap = "round";
        const tint = (f.ballSpin ?? 0) < -0.14 ? "#f2c484" : "#b8e7f5";
        for (let i = this.ballHistory.length - 1; i >= 0; i--) {
          const sample = this.ballHistory[i],
            point = this.at(sample);
          c.globalAlpha =
            Math.max(0, 1 - (f.realTime - sample.at) / 0.065) * 0.3;
          this.line(c, point, p, tint, radius * (0.5 + 0.5 / (i + 1)));
        }
        c.restore();
      }
      this.ballHistory.unshift({ ...f.ball, at: f.realTime });
      const light = c.createRadialGradient(
        p.x - radius * 0.3,
        p.y - radius * 0.4,
        radius * 0.05,
        p.x,
        p.y,
        radius,
      );
      light.addColorStop(0, "#ffffff");
      light.addColorStop(0.6, "#fff5d8");
      light.addColorStop(1, "#d1bf91");
      this.oval(c, p, radius + 1.2, radius + 1.2, "#122c3e");
      c.beginPath();
      c.arc(p.x, p.y, radius, 0, Math.PI * 2);
      c.fillStyle = light;
      c.fill();
    } else {
      this.ballHistory.length = 0;
    }
  }
}
