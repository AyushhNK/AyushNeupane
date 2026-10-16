"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { fitUVs, paintTexture, paintScalesAndShade, verticalGradient, REEF_SPECIES, FISH_BODY_BACK_X, createFishParts, type ReefSpecies } from "./fishLooks";

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// how far a swimming creature travels before wrapping to the other side --
// wide enough that the wrap always happens well off-screen (even on ultrawide
// monitors) instead of visibly popping out mid-frame
const SWIM_WRAP_BOUND = 34;
const SWIM_SPAWN_RANGE = 30;

function createRayTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "rgba(255,255,255,0.35)");
  gradient.addColorStop(0.5, "rgba(255,255,255,0.12)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}


function createTurtleParts() {
  const shellShape = new THREE.Shape();
  shellShape.moveTo(0.55, 0.05);
  shellShape.quadraticCurveTo(0.5, 0.34, 0.05, 0.36);
  shellShape.quadraticCurveTo(-0.45, 0.32, -0.55, 0.06);
  shellShape.quadraticCurveTo(-0.5, -0.24, -0.1, -0.28);
  shellShape.quadraticCurveTo(0.35, -0.26, 0.55, 0.05);
  const shellGeo = fitUVs(new THREE.ShapeGeometry(shellShape, 12));

  const flipperShape = new THREE.Shape();
  flipperShape.moveTo(0, 0);
  flipperShape.quadraticCurveTo(0.22, 0.11, 0.36, 0.02);
  flipperShape.quadraticCurveTo(0.2, -0.09, 0, 0);
  const flipperGeo = fitUVs(new THREE.ShapeGeometry(flipperShape, 6));

  return { shellGeo, flipperGeo };
}

function createRayFishShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.95, 0);
  s.quadraticCurveTo(0.5, 0.6, -0.1, 0.7);
  s.quadraticCurveTo(-0.55, 0.55, -0.75, 0.16);
  s.lineTo(-1.2, 0.06);
  s.lineTo(-1.55, 0);
  s.lineTo(-1.2, -0.06);
  s.lineTo(-0.75, -0.16);
  s.quadraticCurveTo(-0.55, -0.55, -0.1, -0.7);
  s.quadraticCurveTo(0.5, -0.6, 0.95, 0);
  return s;
}

function createSeahorseParts() {
  // side profile facing +x: a long tubular snout, a crown-like coronet,
  // an arched spiny back, a rounded belly and a tail curling into a spiral
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.56, 0.44);
  bodyShape.quadraticCurveTo(0.4, 0.49, 0.24, 0.5);
  bodyShape.quadraticCurveTo(0.17, 0.6, 0.1, 0.66);
  bodyShape.quadraticCurveTo(0.03, 0.62, -0.02, 0.56);
  bodyShape.quadraticCurveTo(-0.08, 0.48, -0.04, 0.38);
  bodyShape.quadraticCurveTo(-0.22, 0.24, -0.21, 0.02);
  bodyShape.quadraticCurveTo(-0.2, -0.24, -0.06, -0.42);
  bodyShape.quadraticCurveTo(0.04, -0.58, 0.16, -0.6);
  bodyShape.quadraticCurveTo(0.27, -0.6, 0.25, -0.49);
  bodyShape.quadraticCurveTo(0.22, -0.41, 0.15, -0.44);
  bodyShape.quadraticCurveTo(0.09, -0.47, 0.05, -0.42);
  bodyShape.quadraticCurveTo(0.0, -0.37, 0.02, -0.3);
  bodyShape.quadraticCurveTo(0.12, -0.18, 0.15, -0.02);
  bodyShape.quadraticCurveTo(0.2, 0.14, 0.12, 0.28);
  bodyShape.quadraticCurveTo(0.15, 0.37, 0.26, 0.4);
  bodyShape.quadraticCurveTo(0.42, 0.39, 0.56, 0.4);
  bodyShape.lineTo(0.56, 0.44);
  const bodyGeo = fitUVs(new THREE.ShapeGeometry(bodyShape, 14));

  // a translucent fan of fin rays, used for the dorsal and pectoral fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, -0.08);
  finShape.quadraticCurveTo(-0.16, -0.06, -0.15, 0.03);
  finShape.quadraticCurveTo(-0.13, 0.11, 0, 0.08);
  finShape.closePath();
  const finGeo = fitUVs(new THREE.ShapeGeometry(finShape, 8));

  const spikeShape = new THREE.Shape();
  spikeShape.moveTo(-0.022, 0);
  spikeShape.lineTo(0, 0.055);
  spikeShape.lineTo(0.022, 0);
  const spikeGeo = new THREE.ShapeGeometry(spikeShape);

  return { bodyGeo, finGeo, spikeGeo };
}

// where the spines sit along the back, with the angle they point outward
const SEAHORSE_SPINES: [number, number, number][] = [
  [0.1, 0.66, 0.1], [0.05, 0.64, 0.5], [0.15, 0.62, -0.4],
  [-0.06, 0.45, 0.9], [-0.15, 0.3, 1.0], [-0.2, 0.14, 1.3],
  [-0.21, -0.02, 1.5], [-0.2, -0.16, 1.7], [-0.15, -0.3, 2.0],
  [-0.08, -0.42, 2.3],
];

function createOctopusParts() {
  const headGeo = new THREE.CircleGeometry(0.38, 16);
  return { headGeo };
}

function createGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "rgba(160,255,240,0.85)");
  gradient.addColorStop(0.45, "rgba(110,180,255,0.35)");
  gradient.addColorStop(1, "rgba(110,180,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const DEPTH_STOPS: [number, THREE.Color][] = [
  [0, new THREE.Color("#1d6b80")],
  [0.14, new THREE.Color("#175d76")],
  [0.35, new THREE.Color("#0f4a63")],
  [0.55, new THREE.Color("#0a2e40")],
  [0.75, new THREE.Color("#051520")],
  [1, new THREE.Color("#00030a")],
];

function getDepthColor(progress: number, target: THREE.Color) {
  for (let i = 0; i < DEPTH_STOPS.length - 1; i++) {
    const [p0, c0] = DEPTH_STOPS[i];
    const [p1, c1] = DEPTH_STOPS[i + 1];
    if (progress >= p0 && progress <= p1) {
      const t = (progress - p0) / (p1 - p0 || 1);
      target.copy(c0).lerp(c1, t);
      return;
    }
  }
  target.copy(DEPTH_STOPS[DEPTH_STOPS.length - 1][1]);
}

interface FadedMaterial {
  material: THREE.Material & { opacity: number };
  base: number;
}

export default function OceanScene() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color("#1d6b80");
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.018);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    camera.position.set(0, 0, 20);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "low-power",
    });
    container.appendChild(renderer.domElement);

    const world = new THREE.Group();
    scene.add(world);

    const teal = new THREE.Color("#2dd4bf");
    const gold = new THREE.Color("#e6b94d");
    const foam = new THREE.Color("#eaf6f6");
    const glowTexture = createGlowTexture();

    // ---------------- light shafts ----------------
    const rayTexture = createRayTexture();
    const rayGroup = new THREE.Group();
    const rayDefs = [
      { x: -9, z: -10, tilt: 0.12, scale: 1.4 },
      { x: -2, z: -14, tilt: -0.08, scale: 1.1 },
      { x: 5, z: -8, tilt: 0.18, scale: 1.6 },
      { x: 11, z: -16, tilt: -0.14, scale: 1.2 },
    ];
    const rays = rayDefs.map((def) => {
      const geo = new THREE.PlaneGeometry(6, 34);
      const mat = new THREE.MeshBasicMaterial({
        map: rayTexture,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(def.x, 6, def.z);
      mesh.rotation.z = def.tilt;
      mesh.scale.setScalar(def.scale);
      rayGroup.add(mesh);
      return { mesh, baseX: def.x, mat, baseOpacity: 0.16 };
    });
    world.add(rayGroup);

    // ---------------- rising bubbles ----------------
    const bubbleCount = 140;
    const bounds = { x: 16, y: 12, z: 10 };
    const bubblePositions = new Float32Array(bubbleCount * 3);
    const bubbleSpeeds = new Float32Array(bubbleCount);
    const bubbleColors = new Float32Array(bubbleCount * 3);
    for (let i = 0; i < bubbleCount; i++) {
      const x = (Math.random() * 2 - 1) * bounds.x;
      const y = (Math.random() * 2 - 1) * bounds.y;
      const z = (Math.random() * 2 - 1) * bounds.z;
      bubblePositions.set([x, y, z], i * 3);
      bubbleSpeeds[i] = 0.01 + Math.random() * 0.025;
      const mixed = foam.clone().lerp(teal, Math.random() * 0.6);
      bubbleColors.set([mixed.r, mixed.g, mixed.b], i * 3);
    }
    const bubbleGeo = new THREE.BufferGeometry();
    bubbleGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(bubblePositions, 3)
    );
    bubbleGeo.setAttribute("color", new THREE.BufferAttribute(bubbleColors, 3));
    const bubbleMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const bubbles = new THREE.Points(bubbleGeo, bubbleMat);
    world.add(bubbles);

    // ---------------- schooling reef fish ----------------
    const { bodyGeo: fishBodyGeo, tailGeo: fishTailGeo, dorsalGeo: fishDorsalGeo } =
      createFishParts();
    // everything created for the textured creatures, released on unmount
    const disposables: { dispose(): void }[] = [];

    // a pale iris ring with a dark pupil reads as a real eye
    const eyeGeo = new THREE.CircleGeometry(0.045, 12);
    const pupilGeo = new THREE.CircleGeometry(0.028, 12);
    disposables.push(pupilGeo);
    const eyeMat = new THREE.MeshBasicMaterial({
      color: "#e9e2c6",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const pupilMat = new THREE.MeshBasicMaterial({
      color: "#05080a",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    disposables.push(pupilMat);

    // one body texture + fin materials per species, shared by every fish of it
    const reefLooks = Object.fromEntries(
      Object.entries(REEF_SPECIES).map(([key, sp]) => {
        const map = paintTexture(256, 128, (ctx, w, h) => {
          sp.paint(ctx, w, h);
          paintScalesAndShade(ctx, w, h);
        });
        disposables.push(map);
        return [key, { ...sp, map }];
      })
    ) as Record<keyof typeof REEF_SPECIES, ReefSpecies & { map: THREE.CanvasTexture }>;

    // sardines move as one tight shoal; the reef species swim on their own
    const shoalDir = Math.random() > 0.5 ? 1 : -1;
    const shoalY = 1 + Math.random() * 3;
    const shoalX = (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE;
    const shoalSize = 18;
    const soloSpecies = ["clown", "tang", "butterfly"] as const;

    interface Fish {
      root: THREE.Group;
      tailPivot: THREE.Group;
      speed: number;
      baseY: number;
      amplitude: number;
      phase: number;
      tailFreq: number;
      dir: number;
      fades: FadedMaterial[];
    }
    const fishGroup = new THREE.Group();
    const fishList: Fish[] = [];
    const fishCount = 40;
    for (let i = 0; i < fishCount; i++) {
      const inShoal = i < shoalSize;
      const look = reefLooks[inShoal ? "sardine" : soloSpecies[i % soloSpecies.length]];
      const opacity = 0.95;

      const bodyMat = new THREE.MeshBasicMaterial({
        map: look.map,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const finMat = new THREE.MeshBasicMaterial({
        color: look.fin,
        transparent: true,
        opacity: opacity * 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const tailMat = new THREE.MeshBasicMaterial({
        color: look.tail,
        transparent: true,
        opacity: opacity * 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const root = new THREE.Group();

      const bodyMesh = new THREE.Mesh(fishBodyGeo, bodyMat);
      root.add(bodyMesh);

      const dorsalMesh = new THREE.Mesh(fishDorsalGeo, finMat);
      dorsalMesh.position.set(0.02, 0.24, 0);
      root.add(dorsalMesh);

      const eyeMesh = new THREE.Mesh(eyeGeo, eyeMat);
      eyeMesh.position.set(0.46, 0.05, 0.001);
      root.add(eyeMesh);
      const pupilMesh = new THREE.Mesh(pupilGeo, pupilMat);
      pupilMesh.position.set(0.465, 0.05, 0.002);
      root.add(pupilMesh);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(FISH_BODY_BACK_X, 0, 0);
      const tailMesh = new THREE.Mesh(fishTailGeo, tailMat);
      tailPivot.add(tailMesh);
      root.add(tailPivot);

      const depth = inShoal ? -5 - Math.random() * 2.5 : -4 - Math.random() * 10;
      const scale = (0.5 + (1 - Math.abs(depth) / 14) * 1.1) * look.scale;
      root.scale.setScalar(scale);
      const dir = inShoal ? shoalDir : Math.random() > 0.5 ? 1 : -1;
      const startX = inShoal
        ? shoalX + (Math.random() * 2 - 1) * 2.5
        : (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE;
      const baseY = inShoal
        ? shoalY + (Math.random() * 2 - 1) * 1.1
        : (Math.random() * 2 - 1) * 7;
      root.position.set(startX, baseY, depth);
      root.scale.x *= dir;
      fishGroup.add(root);
      fishList.push({
        root,
        tailPivot,
        speed: (inShoal ? 0.03 : 0.015 + Math.random() * 0.02) * dir,
        baseY,
        amplitude: inShoal ? 0.6 : 0.4 + Math.random() * 0.8,
        phase: inShoal ? Math.random() * 0.6 : Math.random() * Math.PI * 2,
        tailFreq: inShoal ? 10 + Math.random() : 7 + Math.random() * 2,
        dir,
        fades: [
          { material: bodyMat, base: opacity },
          { material: finMat, base: opacity * 0.8 },
          { material: tailMat, base: opacity * 0.85 },
        ],
      });
    }
    world.add(fishGroup);

    // ---------------- sea turtles, gliding with paddling flippers ----------------
    const { shellGeo: turtleShellGeo, flipperGeo: turtleFlipperGeo } =
      createTurtleParts();
    const turtleHeadGeo = new THREE.CircleGeometry(0.13, 10);
    // a green sea turtle's shell: amber scutes with radiating streaks
    const turtleShellTex = paintTexture(256, 160, (ctx, w, h) => {
      ctx.fillStyle = "#2e2a18";
      ctx.fillRect(0, 0, w, h);
      const rows = 3;
      const cols = 5;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols + 1; c++) {
          const cx = ((c + (r % 2) * 0.5) / cols) * w;
          const cy = ((r + 0.5) / rows) * h;
          const rad = w / cols / 1.85;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
            ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.9);
          }
          ctx.closePath();
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          g.addColorStop(0, "#a8803e");
          g.addColorStop(0.6, "#6e5428");
          g.addColorStop(1, "#3b3018");
          ctx.fillStyle = g;
          ctx.fill();
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = "rgba(230,190,110,0.35)";
          ctx.lineWidth = 1.5;
          for (let k = 0; k < 9; k++) {
            const a = (k / 9) * Math.PI * 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "rgba(255,240,200,0.15)"],
        [1, "rgba(0,0,0,0.35)"],
      ]);
      ctx.fillRect(0, 0, w, h);
    });
    // leathery skin made of small irregular plates
    const turtleSkinTex = paintTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#3b4428";
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 10) {
        for (let x = (y / 10) % 2 ? 5 : 0; x < w; x += 10) {
          ctx.fillStyle = `hsl(${70 + Math.random() * 15}, 22%, ${42 + Math.random() * 14}%)`;
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, 8, 8, 3);
          ctx.fill();
        }
      }
    });
    disposables.push(turtleShellTex, turtleSkinTex);
    interface Turtle {
      root: THREE.Group;
      frontFlipper: THREE.Group;
      backFlipper: THREE.Group;
      baseY: number;
      speed: number;
      dir: number;
      phase: number;
      fades: FadedMaterial[];
    }
    const turtleGroup = new THREE.Group();
    const turtleList: Turtle[] = [];
    const turtleCount = 6;
    for (let i = 0; i < turtleCount; i++) {
      const shellMat = new THREE.MeshBasicMaterial({
        map: turtleShellTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const skinMat = new THREE.MeshBasicMaterial({
        map: turtleSkinTex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const root = new THREE.Group();
      const shell = new THREE.Mesh(turtleShellGeo, shellMat);
      root.add(shell);

      const head = new THREE.Mesh(turtleHeadGeo, skinMat);
      head.scale.set(1.25, 0.9, 1);
      head.position.set(0.64, 0.02, 0.001);
      root.add(head);
      const turtleEyeMat = new THREE.MeshBasicMaterial({
        color: "#0a0c08",
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const turtleEye = new THREE.Mesh(pupilGeo, turtleEyeMat);
      turtleEye.scale.setScalar(0.8);
      turtleEye.position.set(0.7, 0.06, 0.003);
      root.add(turtleEye);

      const frontFlipper = new THREE.Group();
      frontFlipper.position.set(0.18, -0.16, 0);
      frontFlipper.add(new THREE.Mesh(turtleFlipperGeo, skinMat));
      root.add(frontFlipper);

      const backFlipper = new THREE.Group();
      backFlipper.position.set(-0.38, -0.14, 0);
      backFlipper.add(new THREE.Mesh(turtleFlipperGeo, skinMat));
      root.add(backFlipper);

      const depth = -6 - Math.random() * 7;
      const scale = 0.9 + Math.random() * 0.55;
      root.scale.setScalar(scale);
      const dir = Math.random() > 0.5 ? 1 : -1;
      const baseY = 0.5 + Math.random() * 4;
      root.position.set((Math.random() * 2 - 1) * SWIM_SPAWN_RANGE, baseY, depth);
      root.scale.x *= dir;
      turtleGroup.add(root);
      turtleList.push({
        root,
        frontFlipper,
        backFlipper,
        baseY,
        speed: (0.009 + Math.random() * 0.007) * dir,
        dir,
        phase: Math.random() * Math.PI * 2,
        fades: [
          { material: shellMat, base: 0.95 },
          { material: skinMat, base: 0.95 },
          { material: turtleEyeMat, base: 0.9 },
        ],
      });
    }
    world.add(turtleGroup);

    // ---------------- jellyfish, mid-depth drifters ----------------
    const jellyBellGeo = new THREE.SphereGeometry(
      0.5,
      40,
      18,
      0,
      Math.PI * 2,
      0,
      Math.PI / 1.85
    );
    // scalloped rim: nudge the lowest ring in and out so the bell edge ruffles
    {
      const pos = jellyBellGeo.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        const rimness = smoothstep(0.1, -0.03, y);
        if (rimness <= 0) continue;
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));
        const k = 1 + Math.sin(ang * 16) * 0.05 * rimness;
        pos.setXYZ(i, pos.getX(i) * k, y, pos.getZ(i) * k);
      }
      jellyBellGeo.computeVertexNormals();
    }
    const jellyInnerGeo = new THREE.SphereGeometry(0.28, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const jellyTentacleMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const jellyArmMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const jellyPalette = [
      new THREE.Color("#f7c6e0"),
      new THREE.Color("#9fe8f2"),
      new THREE.Color("#c9b6ff"),
      new THREE.Color("#e6b94d"),
    ];
    interface JellyStrand {
      line: THREE.Line;
      rx: number;
      rz: number;
      segs: number;
      len: number;
      amp: number;
    }
    interface Jelly {
      group: THREE.Group;
      bell: THREE.Mesh;
      inner: THREE.Mesh;
      strands: JellyStrand[];
      phase: number;
      baseX: number;
      baseY: number;
      fades: FadedMaterial[];
    }
    const jellyGroup = new THREE.Group();
    const jellyList: Jelly[] = [];
    // translucent bell: radial canals running down to a brighter frilled rim
    const jellyBellTex = paintTexture(256, 128, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "rgba(255,255,255,0.35)"],
        [0.6, "rgba(255,255,255,0.18)"],
        [0.9, "rgba(255,255,255,0.6)"],
        [1, "rgba(255,255,255,1)"],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,255,255,0.55)";
      ctx.lineWidth = 1.2;
      for (let x = 0; x < w; x += w / 24) {
        ctx.beginPath();
        ctx.moveTo(x, h * 0.15);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      // four horseshoe gonads, the moon jelly's signature
      ctx.strokeStyle = "rgba(255,200,230,0.95)";
      ctx.lineWidth = 7;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.arc((k + 0.5) * (w / 4), h * 0.28, w / 14, 0, Math.PI);
        ctx.stroke();
      }
    });
    disposables.push(jellyBellTex);

    // a strand of points fading from bright at the bell to clear at the tip
    const makeStrand = (
      color: THREE.Color,
      mat: THREE.LineBasicMaterial,
      rx: number,
      rz: number,
      segs: number,
      len: number,
      amp: number
    ): JellyStrand => {
      const positions = new Float32Array(segs * 3);
      const colors = new Float32Array(segs * 4);
      for (let s = 0; s < segs; s++) {
        positions.set([rx, -0.02 - (s / (segs - 1)) * len, rz], s * 3);
        const a = Math.pow(1 - s / segs, 1.4);
        colors.set([color.r, color.g, color.b, a], s * 4);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 4));
      return { line: new THREE.Line(geo, mat), rx, rz, segs, len, amp };
    };

    const jellyCount = 11;
    for (let i = 0; i < jellyCount; i++) {
      const color = jellyPalette[i % jellyPalette.length];
      const bellMat = new THREE.MeshBasicMaterial({
        map: jellyBellTex,
        color,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const innerMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const haloMat = new THREE.SpriteMaterial({
        map: glowTexture,
        color,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const group = new THREE.Group();
      const bell = new THREE.Mesh(jellyBellGeo, bellMat);
      bell.rotation.x = Math.PI;
      bell.position.y = 0.3;
      group.add(bell);
      const inner = new THREE.Mesh(jellyInnerGeo, innerMat);
      inner.rotation.x = Math.PI;
      inner.position.y = 0.26;
      group.add(inner);
      const halo = new THREE.Sprite(haloMat);
      halo.position.y = 0.15;
      halo.scale.setScalar(2.4);
      group.add(halo);

      const strands: JellyStrand[] = [];
      const tentacleCount = 14;
      for (let t = 0; t < tentacleCount; t++) {
        const angle = (t / tentacleCount) * Math.PI * 2;
        const s = makeStrand(
          color,
          jellyTentacleMat,
          Math.cos(angle) * 0.46,
          Math.sin(angle) * 0.46,
          18,
          1.8 + Math.random() * 1.2,
          0.18
        );
        group.add(s.line);
        strands.push(s);
      }
      // frilly oral arms hanging from the centre, shorter and wavier
      for (let t = 0; t < 4; t++) {
        const angle = (t / 4) * Math.PI * 2 + 0.4;
        const s = makeStrand(
          new THREE.Color().copy(color).lerp(foam, 0.5),
          jellyArmMat,
          Math.cos(angle) * 0.08,
          Math.sin(angle) * 0.08,
          16,
          1.1 + Math.random() * 0.4,
          0.12
        );
        group.add(s.line);
        strands.push(s);
      }

      const depth = -3 - Math.random() * 9;
      const scale = 0.55 + Math.random() * 0.7;
      group.scale.setScalar(scale);
      const baseX = (Math.random() * 2 - 1) * 13;
      const baseY = -1 - Math.random() * 6;
      group.position.set(baseX, baseY, depth);
      jellyGroup.add(group);
      jellyList.push({
        group,
        bell,
        inner,
        strands,
        phase: Math.random() * Math.PI * 2,
        baseX,
        baseY,
        fades: [
          { material: bellMat, base: 0.5 },
          { material: innerMat, base: 0.35 },
          { material: haloMat, base: 0.4 },
        ],
      });
    }
    world.add(jellyGroup);

    // ---------------- rays gliding in the deep ----------------
    const rayFishGeo = fitUVs(new THREE.ShapeGeometry(createRayFishShape(), 10));
    interface RayFish {
      root: THREE.Group;
      baseY: number;
      speed: number;
      dir: number;
      phase: number;
      fades: FadedMaterial[];
    }
    const rayFishGroup = new THREE.Group();
    const rayFishList: RayFish[] = [];
    // spotted eagle ray: dark back scattered with pale spots and rings
    const rayFishTex = paintTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w * 0.6, h / 2, 10, w * 0.6, h / 2, w * 0.6);
      g.addColorStop(0, "#2c3f4c");
      g.addColorStop(1, "#141f28");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 90; k++) {
        const x = w * (0.25 + Math.random() * 0.7);
        const y = h * (0.12 + Math.random() * 0.76);
        const r = 1.5 + Math.random() * 3;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (Math.random() < 0.25) {
          ctx.strokeStyle = "rgba(225,235,240,0.75)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else {
          ctx.fillStyle = "rgba(230,238,242,0.85)";
          ctx.fill();
        }
      }
    });
    disposables.push(rayFishTex);
    const rayFishCount = 5;
    for (let i = 0; i < rayFishCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: rayFishTex,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const root = new THREE.Group();
      const mesh = new THREE.Mesh(rayFishGeo, mat);
      root.add(mesh);

      const depth = -8 - Math.random() * 8;
      const scale = 0.8 + Math.random() * 0.7;
      root.scale.setScalar(scale);
      const dir = Math.random() > 0.5 ? 1 : -1;
      const baseY = -3 - Math.random() * 5;
      root.position.set((Math.random() * 2 - 1) * SWIM_SPAWN_RANGE, baseY, depth);
      root.scale.x *= dir;
      rayFishGroup.add(root);
      rayFishList.push({
        root,
        baseY,
        speed: (0.006 + Math.random() * 0.008) * dir,
        dir,
        phase: Math.random() * Math.PI * 2,
        fades: [{ material: mat, base: 0.8 }],
      });
    }
    world.add(rayFishGroup);

    // ---------------- seahorses, hovering and bobbing upright ----------------
    const {
      bodyGeo: seahorseBodyGeo,
      finGeo: seahorseFinGeo,
      spikeGeo: seahorseSpikeGeo,
    } = createSeahorseParts();
    disposables.push(seahorseBodyGeo, seahorseFinGeo, seahorseSpikeGeo);
    const seahorsePalette = [
      new THREE.Color("#f2a25e"),
      new THREE.Color("#ecc650"),
      new THREE.Color("#c98a68"),
    ];
    // bony armour rings, darker saddles and pale speckles, with a lighter
    // belly; tinted per seahorse
    const seahorseTex = paintTexture(128, 256, (ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(90,50,25,0.28)";
      for (let k = 0; k < 6; k++) {
        ctx.beginPath();
        ctx.ellipse(w * 0.2, h * (0.25 + k * 0.1), w * 0.2, h * 0.025, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(70,38,18,0.5)";
      ctx.lineWidth = 2;
      for (let y = 3; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w / 2, y + 5, w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,240,220,0.35)";
      ctx.lineWidth = 1;
      for (let y = 6; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w / 2, y + 5, w, y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let k = 0; k < 140; k++) {
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 0.8 + Math.random() * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(40,20,10,0.45)");
      g.addColorStop(0.5, "rgba(0,0,0,0)");
      g.addColorStop(1, "rgba(255,245,230,0.3)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    const seahorseFinTex = paintTexture(64, 64, (ctx, w, h) => {
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 9; k++) {
        ctx.beginPath();
        ctx.moveTo(w, h / 2);
        ctx.lineTo(0, (k / 8) * h);
        ctx.stroke();
      }
    });
    disposables.push(seahorseTex, seahorseFinTex);
    interface Seahorse {
      root: THREE.Group;
      dorsal: THREE.Mesh;
      pectoral: THREE.Mesh;
      baseY: number;
      driftSpeed: number;
      phase: number;
      fades: FadedMaterial[];
    }
    const seahorseGroup = new THREE.Group();
    const seahorseList: Seahorse[] = [];
    const seahorseCount = 6;
    for (let i = 0; i < seahorseCount; i++) {
      const color = seahorsePalette[i % seahorsePalette.length];
      const bodyMat = new THREE.MeshBasicMaterial({
        map: seahorseTex,
        color,
        transparent: true,
        opacity: 0.97,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const spikeMat = new THREE.MeshBasicMaterial({
        color: color.clone().multiplyScalar(0.8),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const finMat = new THREE.MeshBasicMaterial({
        map: seahorseFinTex,
        color: color.clone().lerp(new THREE.Color("#ffffff"), 0.4),
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const irisMat = new THREE.MeshBasicMaterial({
        color: "#f4d27a",
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const seahorseEyeMat = new THREE.MeshBasicMaterial({
        color: "#0b0604",
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });

      const root = new THREE.Group();
      SEAHORSE_SPINES.forEach(([x, y, angle]) => {
        const spike = new THREE.Mesh(seahorseSpikeGeo, spikeMat);
        spike.position.set(x, y, -0.001);
        spike.rotation.z = angle;
        root.add(spike);
      });
      root.add(new THREE.Mesh(seahorseBodyGeo, bodyMat));
      const dorsal = new THREE.Mesh(seahorseFinGeo, finMat);
      dorsal.position.set(-0.19, 0.02, 0.002);
      root.add(dorsal);
      const pectoral = new THREE.Mesh(seahorseFinGeo, finMat);
      pectoral.scale.setScalar(0.5);
      pectoral.position.set(0.02, 0.4, 0.002);
      root.add(pectoral);
      const iris = new THREE.Mesh(eyeGeo, irisMat);
      iris.scale.setScalar(0.85);
      iris.position.set(0.14, 0.5, 0.003);
      root.add(iris);
      const seahorseEye = new THREE.Mesh(pupilGeo, seahorseEyeMat);
      seahorseEye.scale.setScalar(0.85);
      seahorseEye.position.set(0.145, 0.5, 0.004);
      root.add(seahorseEye);

      const depth = -4 - Math.random() * 9;
      const scale = 0.7 + (1 - Math.abs(depth) / 13) * 0.8;
      root.scale.setScalar(scale);
      const baseX = (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE;
      const baseY = (Math.random() * 2 - 1) * 6;
      root.position.set(baseX, baseY, depth);
      const driftSpeed = (Math.random() - 0.5) * 0.004;
      root.scale.x *= driftSpeed >= 0 ? 1 : -1;
      seahorseGroup.add(root);
      disposables.push(bodyMat, spikeMat, finMat, irisMat, seahorseEyeMat);
      seahorseList.push({
        root,
        dorsal,
        pectoral,
        baseY,
        driftSpeed,
        phase: Math.random() * Math.PI * 2,
        fades: [
          { material: bodyMat, base: 0.97 },
          { material: spikeMat, base: 0.95 },
          { material: finMat, base: 0.6 },
          { material: irisMat, base: 0.95 },
          { material: seahorseEyeMat, base: 0.95 },
        ],
      });
    }
    world.add(seahorseGroup);

    // ---------------- octopuses, jetting along with trailing tentacles ----------------
    const { headGeo: octoHeadGeo } = createOctopusParts();
    const octoEyeGeo = new THREE.CircleGeometry(0.05, 8);
    const octoEyeMat = new THREE.MeshBasicMaterial({
      color: "#f2e8ff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const octoTentacleMat = new THREE.LineBasicMaterial({
      color: "#d9876c",
      transparent: true,
      opacity: 0.6,
    });
    const octoPalette = [
      new THREE.Color("#c4614a"),
      new THREE.Color("#a0573f"),
    ];
    // mottled chromatophore skin: dark blotches and pale raised papillae
    const octoSkinTex = paintTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 70; k++) {
        ctx.fillStyle = `rgba(70,20,15,${0.15 + Math.random() * 0.3})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 8, 2 + Math.random() * 5, Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,235,220,0.8)";
      for (let k = 0; k < 60; k++) {
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const g = ctx.createRadialGradient(w * 0.6, h * 0.4, 5, w / 2, h / 2, w * 0.6);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(0,0,0,0.45)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    disposables.push(octoSkinTex);
    interface Octopus {
      root: THREE.Group;
      mantle: THREE.Mesh;
      tentacles: { line: THREE.Line; base: Float32Array; segs: number }[];
      baseY: number;
      speed: number;
      dir: number;
      phase: number;
      fades: FadedMaterial[];
    }
    const octoGroup = new THREE.Group();
    const octoList: Octopus[] = [];
    const octoCount = 4;
    for (let i = 0; i < octoCount; i++) {
      const color = octoPalette[i % octoPalette.length];
      const headMat = new THREE.MeshBasicMaterial({
        map: octoSkinTex,
        color,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      const root = new THREE.Group();
      const mantle = new THREE.Mesh(octoHeadGeo, headMat);
      root.add(mantle);

      [0.14, -0.14].forEach((yOff) => {
        const eye = new THREE.Mesh(octoEyeGeo, octoEyeMat);
        eye.position.set(0.2, yOff, 0.01);
        root.add(eye);
      });

      const tentacles: Octopus["tentacles"] = [];
      const tentacleCount = 6;
      const segs = 5;
      for (let t = 0; t < tentacleCount; t++) {
        const spread = (t - (tentacleCount - 1) / 2) * 0.13;
        const positions = new Float32Array(segs * 3);
        for (let s = 0; s < segs; s++) {
          positions.set(
            [-0.1 - s * 0.14, spread * (1 + s * 0.35), 0],
            s * 3
          );
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const line = new THREE.Line(geo, octoTentacleMat);
        root.add(line);
        tentacles.push({ line, base: positions.slice(), segs });
      }

      const depth = -5 - Math.random() * 8;
      const scale = 0.8 + Math.random() * 0.6;
      root.scale.setScalar(scale);
      const dir = Math.random() > 0.5 ? 1 : -1;
      const baseY = -1 - Math.random() * 5;
      root.position.set((Math.random() * 2 - 1) * SWIM_SPAWN_RANGE, baseY, depth);
      root.scale.x *= dir;
      octoGroup.add(root);
      octoList.push({
        root,
        mantle,
        tentacles,
        baseY,
        speed: (0.008 + Math.random() * 0.007) * dir,
        dir,
        phase: Math.random() * Math.PI * 2,
        fades: [{ material: headMat, base: 0.92 }],
      });
    }
    world.add(octoGroup);

    // ---------------- sharks, whale, squid and anglerfish ----------------
    // these share one swim loop: cross the screen, bob, beat a tail, and
    // fade in (and optionally out) over their own band of the dive
    interface Swimmer {
      root: THREE.Group;
      tail?: THREE.Group;
      speed: number;
      dir: number;
      baseY: number;
      bob: number;
      phase: number;
      tailAmp: number;
      tailFreq: number;
      fadeIn: [number, number];
      fadeOut?: [number, number];
      fades: FadedMaterial[];
      onFrame?: (t: number, visibility: number) => void;
    }
    const swimmers: Swimmer[] = [];
    const swimmerGroup = new THREE.Group();
    world.add(swimmerGroup);

    const shapeGeo = (draw: (s: THREE.Shape) => void, segs = 12) => {
      const s = new THREE.Shape();
      draw(s);
      const geo = fitUVs(new THREE.ShapeGeometry(s, segs));
      disposables.push(geo);
      return geo;
    };
    const fadeMat = (params: THREE.MeshBasicMaterialParameters) => {
      const m = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        ...params,
      });
      disposables.push(m);
      return m;
    };
    const place = (mesh: THREE.Object3D, x: number, y: number, z = 0) => {
      mesh.position.set(x, y, z);
      return mesh;
    };
    const launch = (
      root: THREE.Group,
      opts: Omit<Swimmer, "root" | "dir" | "speed" | "phase"> & {
        speed: number;
        z: number;
        scale: number;
        dir?: number;
        x?: number;
        phase?: number;
      }
    ) => {
      const dir = opts.dir ?? (Math.random() > 0.5 ? 1 : -1);
      root.scale.setScalar(opts.scale);
      root.scale.x *= dir;
      root.position.set(opts.x ?? (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE, opts.baseY, opts.z);
      root.visible = false;
      swimmerGroup.add(root);
      swimmers.push({
        ...opts,
        root,
        dir,
        speed: opts.speed * dir,
        phase: opts.phase ?? Math.random() * Math.PI * 2,
      });
      return dir;
    };

    // grey reef shark: countershaded, gill slits, tall dorsal, uneven tail lobes
    const sharkTex = paintTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#41535f"],
        [0.5, "#748894"],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.filter = "blur(5px)";
      ctx.fillStyle = "#e6ecee";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.62);
      for (let x = 0; x <= w; x += 16) ctx.lineTo(x, h * (0.6 + Math.sin(x * 0.03) * 0.03));
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.fill();
      ctx.filter = "none";
      ctx.strokeStyle = "rgba(25,35,42,0.55)";
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const x = w * (0.7 + k * 0.016);
        ctx.beginPath();
        ctx.moveTo(x, h * 0.3);
        ctx.quadraticCurveTo(x - 6, h * 0.46, x, h * 0.62);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(w * 0.86, h * 0.72);
      ctx.quadraticCurveTo(w * 0.92, h * 0.78, w * 0.96, h * 0.66);
      ctx.stroke();
      for (let k = 0; k < 400; k++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.08})`;
        ctx.fillRect(Math.random() * w, Math.random() * h * 0.6, 2, 2);
      }
    });
    disposables.push(sharkTex);
    const sharkBodyGeo = shapeGeo((s) => {
      s.moveTo(1.55, 0.02);
      s.quadraticCurveTo(1.35, 0.22, 0.4, 0.33);
      s.quadraticCurveTo(-0.6, 0.26, -1.25, 0.06);
      s.lineTo(-1.25, -0.05);
      s.quadraticCurveTo(-0.6, -0.2, 0.3, -0.29);
      s.quadraticCurveTo(1.25, -0.24, 1.55, 0.02);
    }, 24);
    const sharkDorsalGeo = shapeGeo((s) => {
      s.moveTo(0.25, 0);
      s.quadraticCurveTo(0.05, 0.3, -0.15, 0.58);
      s.quadraticCurveTo(-0.2, 0.25, -0.38, 0);
    });
    const sharkPectoralGeo = shapeGeo((s) => {
      s.moveTo(0.2, 0);
      s.quadraticCurveTo(0, -0.3, -0.32, -0.55);
      s.quadraticCurveTo(-0.15, -0.2, -0.2, 0);
    });
    const sharkTailGeo = shapeGeo((s) => {
      s.moveTo(0.05, 0.06);
      s.quadraticCurveTo(-0.25, 0.3, -0.62, 0.72);
      s.quadraticCurveTo(-0.42, 0.25, -0.34, 0);
      s.quadraticCurveTo(-0.42, -0.18, -0.48, -0.42);
      s.quadraticCurveTo(-0.2, -0.18, 0.05, -0.06);
    });
    const sharkSkin = fadeMat({ map: sharkTex });
    const sharkFin = fadeMat({ color: "#56697a" });
    const sharkEye = fadeMat({ color: "#05080a" });
    for (let i = 0; i < 3; i++) {
      const root = new THREE.Group();
      root.add(place(new THREE.Mesh(sharkPectoralGeo, sharkFin), 0.6, -0.16, -0.01));
      root.add(new THREE.Mesh(sharkBodyGeo, sharkSkin));
      root.add(place(new THREE.Mesh(sharkDorsalGeo, sharkFin), 0.05, 0.3, -0.005));
      const secondDorsal = place(new THREE.Mesh(sharkDorsalGeo, sharkFin), -0.85, 0.12, -0.005);
      secondDorsal.scale.setScalar(0.3);
      root.add(secondDorsal);
      const eye = place(new THREE.Mesh(pupilGeo, sharkEye), 1.15, 0.08, 0.003);
      eye.scale.setScalar(0.9);
      root.add(eye);
      const tail = new THREE.Group();
      tail.position.set(-1.22, 0, 0);
      tail.add(new THREE.Mesh(sharkTailGeo, sharkFin));
      root.add(tail);
      launch(root, {
        tail,
        speed: 0.012 + Math.random() * 0.006,
        z: -3 - Math.random() * 4,
        scale: 1 + Math.random() * 0.4,
        baseY: -2 + Math.random() * 5,
        bob: 0.4,
        tailAmp: 0.22,
        tailFreq: 2.4,
        fadeIn: [0.26, 0.36],
        fadeOut: [0.8, 0.9],
        fades: [
          { material: sharkSkin, base: 0.95 },
          { material: sharkFin, base: 0.92 },
          { material: sharkEye, base: 0.9 },
        ],
        onFrame: (t) => {
          root.rotation.z = Math.sin(t * 1.2) * 0.025;
        },
      });
    }

    // humpback whale, far off in the haze: knobbly head, pleated throat,
    // barnacles, and long pale flippers; its flukes beat up and down
    const whaleTex = paintTexture(512, 160, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#1f2932"],
        [0.55, "#36434e"],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#aab5bb";
      ctx.beginPath();
      ctx.moveTo(w * 0.3, h);
      ctx.quadraticCurveTo(w * 0.6, h * 0.58, w, h * 0.55);
      ctx.lineTo(w, h);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = "rgba(30,38,45,0.55)";
      ctx.lineWidth = 2;
      for (let y = h * 0.6; y < h; y += 6) {
        ctx.beginPath();
        ctx.moveTo(w * 0.45, y);
        ctx.lineTo(w, y - 4);
        ctx.stroke();
      }
      ctx.restore();
      for (let k = 0; k < 26; k++) {
        const x = w * (0.82 + Math.random() * 0.16);
        const y = h * (0.12 + Math.random() * 0.3);
        ctx.fillStyle = "#151c22";
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + Math.random() * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(200,210,215,0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(225,228,215,0.8)";
      for (let k = 0; k < 40; k++) {
        ctx.beginPath();
        ctx.arc(w * (0.88 + Math.random() * 0.1), h * (0.5 + Math.random() * 0.25), 1 + Math.random() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(210,220,225,0.18)";
      for (let k = 0; k < 14; k++) {
        const x = Math.random() * w * 0.8;
        const y = Math.random() * h * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 20 + Math.random() * 40, y + Math.random() * 6);
        ctx.stroke();
      }
    });
    disposables.push(whaleTex);
    const whaleBodyGeo = shapeGeo((s) => {
      s.moveTo(3, 0.05);
      s.quadraticCurveTo(2.6, 0.45, 1.6, 0.6);
      s.quadraticCurveTo(0, 0.78, -1.6, 0.42);
      s.quadraticCurveTo(-2.4, 0.2, -2.85, 0.08);
      s.lineTo(-2.85, -0.06);
      s.quadraticCurveTo(-1.6, -0.35, 0.4, -0.72);
      s.quadraticCurveTo(2.2, -0.62, 3, 0.05);
    }, 32);
    const whaleFinGeo = shapeGeo((s) => {
      s.moveTo(0.2, 0);
      s.quadraticCurveTo(-0.3, -1, -1.5, -1.75);
      s.quadraticCurveTo(-0.9, -0.85, -0.25, 0);
    });
    const whaleFlukeGeo = shapeGeo((s) => {
      s.moveTo(0.1, 0.07);
      s.quadraticCurveTo(-0.6, 0.18, -1.15, 0.12);
      s.lineTo(-1.0, 0);
      s.lineTo(-1.15, -0.12);
      s.quadraticCurveTo(-0.6, -0.18, 0.1, -0.07);
    });
    const whaleSkin = fadeMat({ map: whaleTex });
    const whaleFin = fadeMat({ color: "#b9c3c8" });
    const whaleFluke = fadeMat({ color: "#28323b" });
    const whaleEye = fadeMat({ color: "#05080a" });
    // a humpback mother with her calf tucked in close beside her
    const addHumpback = (opts: { scale: number; z: number; baseY: number; dir?: number; x?: number; phase?: number }) => {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(whaleBodyGeo, whaleSkin));
      const fin = new THREE.Group();
      fin.position.set(1.4, -0.35, 0.01);
      fin.add(new THREE.Mesh(whaleFinGeo, whaleFin));
      root.add(fin);
      root.add(place(new THREE.Mesh(pupilGeo, whaleEye), 2.05, -0.12, 0.003));
      const tail = new THREE.Group();
      tail.position.set(-2.8, 0, 0);
      tail.add(new THREE.Mesh(whaleFlukeGeo, whaleFluke));
      root.add(tail);
      return launch(root, {
        ...opts,
        tail,
        speed: 0.007,
        bob: 0.7,
        tailAmp: 0.2,
        tailFreq: 0.9,
        fadeIn: [0.16, 0.28],
        fadeOut: [0.62, 0.74],
        fades: [
          { material: whaleSkin, base: 0.95 },
          { material: whaleFin, base: 0.9 },
          { material: whaleFluke, base: 0.95 },
          { material: whaleEye, base: 0.9 },
        ],
        onFrame: (t) => {
          fin.rotation.z = Math.sin(t * 0.9) * 0.12;
          root.rotation.z = Math.sin(t * 0.45) * 0.04;
        },
      });
    };
    {
      const x = (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE;
      const phase = Math.random() * 6;
      const dir = addHumpback({ scale: 1.5, z: -6, baseY: 2, x, phase });
      addHumpback({ scale: 0.6, z: -4.5, baseY: 0.6, x: x + dir * 1.5, dir, phase: phase + 0.4 });
    }

    // sperm whale, hunting in the twilight: the huge square head, a narrow
    // pale lower jaw, wrinkled skin, a low hump and knuckles down the back,
    // and round scars left by the suckers of giant squid
    const spermTex = paintTexture(512, 128, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#2a2729"],
        [0.6, "#45403f"],
        [1, "#58514e"],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(15,12,12,0.45)";
      ctx.lineWidth = 1.5;
      for (let y = 6; y < h; y += 7) {
        ctx.beginPath();
        for (let x = 0; x <= w * 0.65; x += 8) ctx.lineTo(x, y + Math.sin(x * 0.08 + y) * 2.5);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(220,215,205,0.35)";
      ctx.lineWidth = 1.2;
      for (let k = 0; k < 22; k++) {
        ctx.beginPath();
        ctx.arc(w * (0.7 + Math.random() * 0.28), h * (0.15 + Math.random() * 0.6), 2 + Math.random() * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let k = 0; k < 8; k++) {
        const x = w * (0.72 + Math.random() * 0.25);
        const y = h * (0.2 + Math.random() * 0.5);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 25 + Math.random() * 30, y + (Math.random() - 0.5) * 10);
        ctx.stroke();
      }
    });
    disposables.push(spermTex);
    const spermBodyGeo = shapeGeo((s) => {
      s.moveTo(3, 0.6);
      s.quadraticCurveTo(3.18, 0.05, 2.95, -0.45);
      s.lineTo(2.55, -0.5);
      s.quadraticCurveTo(1.2, -0.75, -0.6, -0.55);
      s.quadraticCurveTo(-2.0, -0.3, -2.9, -0.06);
      s.lineTo(-2.9, 0.06);
      s.quadraticCurveTo(-1.8, 0.3, -0.9, 0.42);
      s.quadraticCurveTo(-0.6, 0.62, -0.3, 0.5);
      s.quadraticCurveTo(1.0, 0.62, 2.0, 0.68);
      s.quadraticCurveTo(2.8, 0.7, 3, 0.6);
    }, 32);
    const spermJawGeo = shapeGeo((s) => {
      s.moveTo(2.6, -0.47);
      s.quadraticCurveTo(1.8, -0.52, 0.9, -0.6);
      s.quadraticCurveTo(1.8, -0.64, 2.55, -0.57);
    });
    const spermSkin = fadeMat({ map: spermTex });
    const spermJaw = fadeMat({ color: "#ddd6ca" });
    const spermDark = fadeMat({ color: "#262224" });
    {
      const root = new THREE.Group();
      root.add(new THREE.Mesh(spermBodyGeo, spermSkin));
      root.add(place(new THREE.Mesh(spermJawGeo, spermJaw), 0, 0, 0.002));
      const fin = place(new THREE.Mesh(sharkPectoralGeo, spermDark), 1.6, -0.45, 0.004);
      fin.scale.setScalar(0.7);
      root.add(fin);
      root.add(place(new THREE.Mesh(pupilGeo, sharkEye), 1.75, -0.32, 0.003));
      const tail = new THREE.Group();
      tail.position.set(-2.85, 0, 0);
      tail.add(new THREE.Mesh(whaleFlukeGeo, spermDark));
      root.add(tail);
      launch(root, {
        tail,
        speed: 0.009,
        z: -5,
        scale: 1.35,
        baseY: -3.5,
        bob: 0.5,
        tailAmp: 0.22,
        tailFreq: 1.0,
        fadeIn: [0.44, 0.54],
        fadeOut: [0.84, 0.92],
        fades: [
          { material: spermSkin, base: 0.96 },
          { material: spermJaw, base: 0.9 },
          { material: spermDark, base: 0.95 },
        ],
        onFrame: (t) => {
          root.rotation.z = Math.sin(t * 0.4) * 0.05;
        },
      });
    }

    // a pod of bottlenose dolphins near the sunlit surface, porpoising:
    // they rise and dive along a wave, pitching nose-up and nose-down
    const dolphinTex = paintTexture(256, 96, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#3c4c58"],
        [0.4, "#6f818c"],
        [0.62, "#aab7be"],
        [0.75, "#e3e9ec"],
        [1, "#f2f5f6"],
      ]);
      ctx.fillRect(0, 0, w, h);
      // the darker cape sweeping back over the shoulders
      ctx.fillStyle = "rgba(35,45,55,0.45)";
      ctx.beginPath();
      ctx.moveTo(w * 0.15, 0);
      ctx.quadraticCurveTo(w * 0.45, h * 0.5, w * 0.8, h * 0.18);
      ctx.lineTo(w * 0.8, 0);
      ctx.fill();
      // the mouthline "smile" and the eye stripe
      ctx.strokeStyle = "rgba(30,40,48,0.6)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w, h * 0.55);
      ctx.quadraticCurveTo(w * 0.92, h * 0.62, w * 0.86, h * 0.54);
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.8, h * 0.45);
      ctx.lineTo(w * 0.7, h * 0.5);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(0, h * 0.18, w, h * 0.06);
    });
    disposables.push(dolphinTex);
    const dolphinBodyGeo = shapeGeo((s) => {
      s.moveTo(1.0, -0.02);
      s.quadraticCurveTo(0.85, 0.02, 0.72, 0.06);
      s.quadraticCurveTo(0.66, 0.22, 0.48, 0.25);
      s.quadraticCurveTo(0.0, 0.3, -0.5, 0.14);
      s.quadraticCurveTo(-0.8, 0.06, -0.97, 0.03);
      s.lineTo(-0.97, -0.03);
      s.quadraticCurveTo(-0.6, -0.1, -0.1, -0.22);
      s.quadraticCurveTo(0.5, -0.22, 0.75, -0.07);
      s.quadraticCurveTo(0.88, -0.05, 1.0, -0.02);
    }, 24);
    const dolphinDorsalGeo = shapeGeo((s) => {
      s.moveTo(0.14, 0);
      s.quadraticCurveTo(0.02, 0.2, -0.2, 0.3);
      s.quadraticCurveTo(-0.12, 0.12, -0.22, 0);
    });
    const dolphinFinGeo = shapeGeo((s) => {
      s.moveTo(0.08, 0);
      s.quadraticCurveTo(-0.05, -0.12, -0.22, -0.2);
      s.quadraticCurveTo(-0.08, -0.06, -0.08, 0);
    });
    const dolphinSkin = fadeMat({ map: dolphinTex });
    const dolphinFin = fadeMat({ color: "#45555f" });
    const dolphinEye = fadeMat({ color: "#05080a" });
    {
      const podX = (Math.random() * 2 - 1) * SWIM_SPAWN_RANGE;
      const podDir = Math.random() > 0.5 ? 1 : -1;
      for (let i = 0; i < 5; i++) {
        const root = new THREE.Group();
        root.add(new THREE.Mesh(dolphinBodyGeo, dolphinSkin));
        root.add(place(new THREE.Mesh(dolphinDorsalGeo, dolphinFin), -0.02, 0.26, -0.003));
        root.add(place(new THREE.Mesh(dolphinFinGeo, dolphinFin), 0.42, -0.12, 0.004));
        const eye = place(new THREE.Mesh(pupilGeo, dolphinEye), 0.62, 0.05, 0.003);
        eye.scale.setScalar(0.8);
        root.add(eye);
        const tail = new THREE.Group();
        tail.position.set(-0.95, 0, 0);
        const flukes = new THREE.Mesh(whaleFlukeGeo, dolphinFin);
        flukes.scale.set(0.32, 0.5, 1);
        tail.add(flukes);
        root.add(tail);
        const baseY = 3 + Math.random() * 2.5;
        const z = -2.5 - Math.random() * 3;
        const phase = i * 0.8;
        launch(root, {
          tail,
          dir: podDir,
          x: podX - podDir * i * (1.6 + Math.random() * 0.8),
          phase,
          speed: 0.04,
          z,
          scale: 1.1 + Math.random() * 0.3,
          baseY,
          bob: 0,
          tailAmp: 0.35,
          tailFreq: 3.2,
          fadeIn: [-1, 0],
          fadeOut: [0.26, 0.38],
          fades: [
            { material: dolphinSkin, base: 0.97 },
            { material: dolphinFin, base: 0.95 },
            { material: dolphinEye, base: 0.9 },
          ],
          onFrame: (t) => {
            // ride an up-and-down arc, nose following the path
            const arc = t * 1.4;
            root.position.y = baseY + Math.sin(arc) * 0.8;
            root.rotation.z = Math.cos(arc) * 0.3 * Math.sign(root.scale.x);
          },
        });
      }
    }

    // squid swim mantle-first, pulsing to jet, arms trailing behind
    const squidTex = paintTexture(256, 64, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#b2453a"],
        [1, "#f0b8a8"],
      ]);
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 220; k++) {
        ctx.fillStyle = Math.random() < 0.6 ? "rgba(120,25,20,0.7)" : "rgba(240,150,60,0.6)";
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 0.8 + Math.random() * 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    disposables.push(squidTex);
    const squidMantleGeo = shapeGeo((s) => {
      s.moveTo(0.9, 0);
      s.quadraticCurveTo(0.6, 0.17, 0, 0.16);
      s.lineTo(-0.15, 0.12);
      s.quadraticCurveTo(-0.32, 0, -0.15, -0.12);
      s.lineTo(0, -0.16);
      s.quadraticCurveTo(0.6, -0.17, 0.9, 0);
    }, 16);
    const squidFinGeo = shapeGeo((s) => {
      s.moveTo(0.98, 0);
      s.lineTo(0.62, 0.26);
      s.lineTo(0.4, 0);
      s.lineTo(0.62, -0.26);
      s.closePath();
    });
    const squidSkin = fadeMat({ map: squidTex });
    const squidFin = fadeMat({ color: "#e09080" });
    const squidArmMat = new THREE.LineBasicMaterial({ color: "#e8a090", transparent: true, opacity: 0 });
    disposables.push(squidArmMat);
    for (let i = 0; i < 4; i++) {
      const root = new THREE.Group();
      root.add(place(new THREE.Mesh(squidFinGeo, squidFin), 0, 0, -0.005));
      const mantle = new THREE.Mesh(squidMantleGeo, squidSkin);
      root.add(mantle);
      const squidEye = place(new THREE.Mesh(eyeGeo, eyeMat), -0.14, 0.03, 0.003);
      squidEye.scale.setScalar(1.4);
      root.add(squidEye);
      root.add(place(new THREE.Mesh(pupilGeo, sharkEye), -0.14, 0.03, 0.004));
      const arms: { line: THREE.Line; base: Float32Array }[] = [];
      for (let a = 0; a < 10; a++) {
        const long = a >= 8;
        const segs = long ? 9 : 6;
        const spread = ((a % 8) - 3.5) * 0.025;
        const positions = new Float32Array(segs * 3);
        for (let sgm = 0; sgm < segs; sgm++) {
          positions.set([-0.28 - sgm * (long ? 0.1 : 0.07), spread * (1 + sgm * 0.2), 0], sgm * 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        disposables.push(geo);
        const line = new THREE.Line(geo, squidArmMat);
        root.add(line);
        arms.push({ line, base: positions.slice() });
      }
      launch(root, {
        speed: 0.014,
        z: -2 - Math.random() * 4,
        scale: 0.9 + Math.random() * 0.5,
        baseY: -3 + Math.random() * 4,
        bob: 0.5,
        tailAmp: 0,
        tailFreq: 0,
        fadeIn: [0.34, 0.44],
        fadeOut: [0.72, 0.8],
        fades: [
          { material: squidSkin, base: 0.85 },
          { material: squidFin, base: 0.7 },
          { material: squidArmMat, base: 0.75 },
        ],
        onFrame: (t) => {
          const pulse = Math.sin(t * 3);
          mantle.scale.set(1 + pulse * 0.04, 1 - pulse * 0.1, 1);
          // a burst of extra speed on every contraction
          root.position.x += Math.max(0, pulse) * 0.012 * Math.sign(root.scale.x);
          arms.forEach(({ line, base }, ai) => {
            const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
            const arr = attr.array as Float32Array;
            const n = base.length / 3;
            for (let sgm = 0; sgm < n; sgm++) {
              arr[sgm * 3 + 1] = base[sgm * 3 + 1] * (1 - pulse * 0.25) + Math.sin(t * 4 + sgm * 0.8 + ai) * 0.015 * (sgm / n);
            }
            attr.needsUpdate = true;
          });
        },
      });
    }

    // anglerfish in the abyss: lumpy dark body, needle teeth, and a glowing
    // lure dangling from its head -- unfogged so the lure reads in the dark
    const anglerTex = paintTexture(256, 192, (ctx, w, h) => {
      ctx.fillStyle = "#3a2c28";
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 80; k++) {
        ctx.fillStyle = `rgba(15,8,6,${0.2 + Math.random() * 0.4})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 12, 3 + Math.random() * 8, Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(160,130,110,0.35)";
      for (let k = 0; k < 120; k++) {
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      const g = ctx.createRadialGradient(w * 0.75, h * 0.25, 4, w * 0.6, h * 0.5, w * 0.7);
      g.addColorStop(0, "rgba(120,220,210,0.35)");
      g.addColorStop(1, "rgba(0,0,0,0.5)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    disposables.push(anglerTex);
    const anglerBodyGeo = shapeGeo((s) => {
      s.moveTo(0.62, -0.02);
      s.quadraticCurveTo(0.6, 0.38, 0.15, 0.48);
      s.quadraticCurveTo(-0.35, 0.46, -0.55, 0.12);
      s.lineTo(-0.68, 0.04);
      s.lineTo(-0.68, -0.04);
      s.lineTo(-0.55, -0.12);
      s.quadraticCurveTo(-0.3, -0.46, 0.2, -0.44);
      s.quadraticCurveTo(0.58, -0.38, 0.7, -0.14);
      s.lineTo(0.62, -0.02);
    }, 20);
    const anglerMouthGeo = shapeGeo((s) => {
      s.moveTo(0.66, -0.12);
      s.quadraticCurveTo(0.4, -0.12, 0.2, -0.06);
      s.quadraticCurveTo(0.4, 0.02, 0.62, 0);
    });
    const anglerToothGeo = shapeGeo((s) => {
      s.moveTo(-0.018, 0);
      s.lineTo(0, -0.07);
      s.lineTo(0.018, 0);
    });
    const anglerTailGeo = shapeGeo((s) => {
      s.moveTo(0, 0);
      s.quadraticCurveTo(-0.2, 0.26, -0.34, 0.24);
      s.quadraticCurveTo(-0.28, 0, -0.34, -0.24);
      s.quadraticCurveTo(-0.2, -0.26, 0, 0);
    });
    const anglerSkin = fadeMat({ map: anglerTex, fog: false });
    const anglerDark = fadeMat({ color: "#050203", fog: false });
    const anglerTooth = fadeMat({ color: "#e8e2d2", fog: false });
    const anglerFin = fadeMat({ color: "#2a201d", fog: false });
    const lureMat = fadeMat({ color: "#b8fff0", fog: false });
    const lureGlowMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#7dffe0",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    disposables.push(lureGlowMat);
    const anglerStalkMat = new THREE.LineBasicMaterial({ color: "#6a5048", transparent: true, opacity: 0, fog: false });
    disposables.push(anglerStalkMat);
    const lureGeo = new THREE.CircleGeometry(0.05, 12);
    disposables.push(lureGeo);
    for (let i = 0; i < 3; i++) {
      const root = new THREE.Group();
      const tail = new THREE.Group();
      tail.position.set(-0.66, 0, -0.005);
      tail.add(new THREE.Mesh(anglerTailGeo, anglerFin));
      root.add(tail);
      root.add(new THREE.Mesh(anglerBodyGeo, anglerSkin));
      root.add(place(new THREE.Mesh(anglerMouthGeo, anglerDark), 0, 0, 0.002));
      for (let k = 0; k < 6; k++) {
        const x = 0.62 - k * 0.075;
        root.add(place(new THREE.Mesh(anglerToothGeo, anglerTooth), x, -0.005 + k * 0.005, 0.003));
        const lower = place(new THREE.Mesh(anglerToothGeo, anglerTooth), x + 0.02, -0.115 + k * 0.01, 0.003);
        lower.rotation.z = Math.PI;
        root.add(lower);
      }
      const eye = place(new THREE.Mesh(eyeGeo, eyeMat), 0.36, 0.2, 0.003);
      eye.scale.setScalar(0.7);
      root.add(eye);
      // the illicium: a thin curved rod from the forehead to the lure
      const stalkPts = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.25, 0.45, 0.001),
        new THREE.Vector3(0.45, 1.05, 0.001),
        new THREE.Vector3(0.82, 0.78, 0.001)
      ).getPoints(12);
      const stalkGeo = new THREE.BufferGeometry().setFromPoints(stalkPts);
      disposables.push(stalkGeo);
      const stalk = new THREE.Line(stalkGeo, anglerStalkMat);
      root.add(stalk);
      const lure = place(new THREE.Mesh(lureGeo, lureMat), 0.82, 0.74, 0.004);
      root.add(lure);
      const glow = new THREE.Sprite(lureGlowMat);
      glow.scale.setScalar(1.1);
      lure.add(glow);
      launch(root, {
        tail,
        speed: 0.004 + Math.random() * 0.003,
        z: 1 + Math.random() * 3,
        scale: 0.8 + Math.random() * 0.5,
        baseY: -4 + Math.random() * 4,
        bob: 0.35,
        tailAmp: 0.35,
        tailFreq: 1.6,
        fadeIn: [0.72, 0.84],
        fades: [
          { material: anglerSkin, base: 0.97 },
          { material: anglerDark, base: 0.95 },
          { material: anglerTooth, base: 0.9 },
          { material: anglerFin, base: 0.9 },
          { material: lureMat, base: 1 },
          { material: anglerStalkMat, base: 0.9 },
        ],
        onFrame: (t, visibility) => {
          const flicker = 0.7 + Math.sin(t * 3.2 + i) * 0.2 + Math.sin(t * 11 + i * 2) * 0.1;
          lureGlowMat.opacity = 0.9 * flicker * visibility;
          lure.position.y = 0.74 + Math.sin(t * 1.3 + i) * 0.04;
        },
      });
    }

    // ---------------- the kraken: a giant squid of the abyss ----------------
    // a lit, solid mantle mottled with chromatophores and studded with light
    // organs, one huge amber eye that follows the cursor, eight writhing arms
    // and two long hunting tentacles ending in clubs. It swims by jet pulses:
    // the mantle squeezes, the arms snap shut, then flare open as it glides.
    const KRAKEN_ARM_SEGS = 60;
    const krakenSkinTex = paintTexture(512, 256, (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#5a0f2a"],
        [0.5, "#3a0a24"],
        [1, "#16041a"],
      ]);
      ctx.fillRect(0, 0, w, h);
      // chromatophores: overlapping dark and rusty speckles
      for (let i = 0; i < 900; i++) {
        const r = 1 + Math.random() * 5;
        ctx.fillStyle =
          Math.random() < 0.6
            ? `rgba(20,0,12,${0.25 + Math.random() * 0.4})`
            : `rgba(190,60,70,${0.15 + Math.random() * 0.3})`;
        ctx.beginPath();
        ctx.arc(Math.random() * w, Math.random() * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // faint ridges running down the mantle
      ctx.strokeStyle = "rgba(255,140,160,0.08)";
      ctx.lineWidth = 2;
      for (let x = 0; x < w; x += w / 20) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
    });
    disposables.push(krakenSkinTex);

    const krakenMat = new THREE.MeshStandardMaterial({
      map: krakenSkinTex,
      emissive: "#3a0820",
      emissiveIntensity: 0.6,
      roughness: 0.45,
      metalness: 0.15,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    const krakenRoot = new THREE.Group();
    const krakenBody = new THREE.Group();
    krakenRoot.add(krakenBody);

    // mantle: a torpedo of revolution, its axis laid along -x
    const mantleProfile = [
      [0.02, 0], [0.62, 0.05], [0.8, 0.7], [0.78, 2], [0.62, 3.4],
      [0.38, 4.5], [0.12, 5.3], [0.0, 5.5],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const krakenMantleGeo = new THREE.LatheGeometry(mantleProfile, 40);
    krakenMantleGeo.rotateZ(Math.PI / 2);
    const mantle = new THREE.Mesh(krakenMantleGeo, krakenMat);
    krakenBody.add(mantle);

    const krakenHeadGeo = new THREE.SphereGeometry(0.62, 32, 20);
    const head = new THREE.Mesh(krakenHeadGeo, krakenMat);
    head.scale.set(1.15, 0.85, 0.95);
    head.position.x = 0.45;
    krakenBody.add(head);

    // horizontal diamond fins at the mantle tip, flapped by vertex bending
    const finShape = new THREE.Shape();
    finShape.moveTo(-3.7, 0);
    finShape.quadraticCurveTo(-4.4, 1.5, -5.0, 1.3);
    finShape.quadraticCurveTo(-5.3, 0.6, -5.6, 0);
    finShape.quadraticCurveTo(-5.3, -0.6, -5.0, -1.3);
    finShape.quadraticCurveTo(-4.4, -1.5, -3.7, 0);
    const krakenFinGeo = fitUVs(new THREE.ShapeGeometry(finShape, 16));
    krakenFinGeo.rotateX(Math.PI / 2);
    const krakenFinBase = (krakenFinGeo.getAttribute("position") as THREE.BufferAttribute).array.slice() as Float32Array;
    const krakenFinMat = new THREE.MeshStandardMaterial({
      map: krakenSkinTex,
      emissive: "#5a1030",
      emissiveIntensity: 0.5,
      roughness: 0.6,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      fog: false,
    });
    krakenBody.add(new THREE.Mesh(krakenFinGeo, krakenFinMat));

    // photophores scattered over the mantle
    const photoCount = 70;
    const photoPositions = new Float32Array(photoCount * 3);
    for (let i = 0; i < photoCount; i++) {
      const along = 0.3 + Math.random() * 4.4;
      const prof = mantleProfile.findIndex((v) => v.y > along);
      const a = mantleProfile[prof - 1];
      const b = mantleProfile[prof];
      const r = THREE.MathUtils.lerp(a.x, b.x, (along - a.y) / (b.y - a.y)) * 1.04;
      const th = Math.random() * Math.PI * 2;
      photoPositions.set([-along, Math.cos(th) * r, Math.sin(th) * r], i * 3);
    }
    const krakenPhotoGeo = new THREE.BufferGeometry();
    krakenPhotoGeo.setAttribute("position", new THREE.BufferAttribute(photoPositions, 3));
    const krakenPhotoMat = new THREE.PointsMaterial({
      map: glowTexture,
      color: "#6fe9ff",
      size: 0.45,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    mantle.add(new THREE.Points(krakenPhotoGeo, krakenPhotoMat));

    // the eye: a glowing amber globe, a dark pupil that tracks the cursor
    const krakenEyeGeo = new THREE.SphereGeometry(0.26, 24, 16);
    const krakenEyeMat = new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0, fog: false });
    const eye = new THREE.Mesh(krakenEyeGeo, krakenEyeMat);
    eye.position.set(0.6, 0.12, 0.5);
    krakenBody.add(eye);
    const krakenPupilMat = new THREE.MeshBasicMaterial({ color: "#0a0204", transparent: true, opacity: 0, fog: false });
    const pupil = new THREE.Mesh(krakenEyeGeo, krakenPupilMat);
    pupil.scale.set(0.3, 0.55, 0.3);
    pupil.position.z = 0.22;
    eye.add(pupil);
    const krakenEyeGlowMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#ffb347",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const eyeGlow = new THREE.Sprite(krakenEyeGlowMat);
    eyeGlow.scale.setScalar(2.2);
    eyeGlow.position.z = 0.1;
    eye.add(eyeGlow);

    // a broad cold aura so the silhouette separates from the black water
    const krakenAuraMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#3a5cff",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const aura = new THREE.Sprite(krakenAuraMat);
    aura.scale.set(16, 6, 1);
    aura.position.set(0.5, 0, -1);
    krakenRoot.add(aura);

    // arms: tapered tubes along +x from the head, bent per-vertex each frame
    interface KrakenArm {
      pivot: THREE.Group;
      geo: THREE.BufferGeometry;
      base: Float32Array;
      len: number;
      angle: number;
      phase: number;
      tentacle: boolean;
    }
    const krakenArms: KrakenArm[] = [];
    const makeArm = (len: number, r0: number, angle: number, tentacle: boolean) => {
      const geo = new THREE.CylinderGeometry(0.012, r0, len, 10, KRAKEN_ARM_SEGS);
      geo.translate(0, len / 2, 0);
      geo.rotateZ(-Math.PI / 2);
      const pos = geo.getAttribute("position") as THREE.BufferAttribute;
      if (tentacle) {
        // thin stalk swelling into a club near the tip
        for (let i = 0; i < pos.count; i++) {
          const f = pos.getX(i) / len;
          const club = Math.exp(-Math.pow((f - 0.88) / 0.06, 2)) * 3.2;
          const k = (f < 0.05 ? 1 : 0.55) + club;
          pos.setY(i, pos.getY(i) * k);
          pos.setZ(i, pos.getZ(i) * k);
        }
      }
      const pivot = new THREE.Group();
      pivot.position.set(0.95, 0, 0);
      pivot.add(new THREE.Mesh(geo, krakenMat));
      krakenBody.add(pivot);
      krakenArms.push({
        pivot,
        geo,
        base: pos.array.slice() as Float32Array,
        len,
        angle,
        phase: Math.random() * Math.PI * 2,
        tentacle,
      });
    };
    for (let i = 0; i < 8; i++) {
      makeArm(3.2 + Math.random() * 0.6, 0.16, (i / 8) * Math.PI * 2, false);
    }
    makeArm(7.5, 0.1, Math.PI * 0.35, true);
    makeArm(7, 0.1, -Math.PI * 0.4, true);

    // its own lighting: a cold key, a crimson rim and a dim fill
    const krakenFill = new THREE.HemisphereLight("#3a6a8c", "#050108", 0.9);
    krakenRoot.add(krakenFill);
    const krakenLight = new THREE.PointLight("#9fdcff", 7, 30, 1);
    krakenLight.position.set(1.5, 2.5, 4);
    krakenRoot.add(krakenLight);
    const krakenRim = new THREE.PointLight("#ff6a8a", 4, 24, 1);
    krakenRim.position.set(-3, -1.5, 2);
    krakenRoot.add(krakenRim);

    krakenRoot.position.set(0, -2.6, -17);
    krakenRoot.rotation.y = -0.35;
    krakenRoot.scale.setScalar(2.2);
    world.add(krakenRoot);

    // ---------------- the abyssal seafloor ----------------
    // it lives outside the scrolling world and only rises into view over the
    // last stretch of the dive, so the kraken ends up prowling just above
    // it; scene fog is off for it and distance is darkened by hand instead
    const floorHeight = (x: number, z: number) =>
      Math.sin(x * 0.18) * Math.cos(z * 0.22) * 1.1 +
      Math.sin(x * 0.55 + z * 0.4) * 0.35 +
      Math.sin(x * 2.1 + z * 0.9) * 0.06;
    const floorGroup = new THREE.Group();
    floorGroup.visible = false;
    scene.add(floorGroup);

    const floorGeo = new THREE.PlaneGeometry(120, 64, 240, 128);
    floorGeo.rotateX(-Math.PI / 2);
    floorGeo.translate(0, 0, -20);
    const floorPos = floorGeo.getAttribute("position") as THREE.BufferAttribute;
    const floorColors = new Float32Array(floorPos.count * 3);
    for (let i = 0; i < floorPos.count; i++) {
      const x = floorPos.getX(i);
      const z = floorPos.getZ(i);
      floorPos.setY(i, floorHeight(x, z) + (Math.random() - 0.5) * 0.05);
      const far = THREE.MathUtils.clamp((-z - 6) / 44, 0, 1);
      const shade = 1 - far * 0.88;
      floorColors.set([shade, shade, shade], i * 3);
    }
    floorGeo.setAttribute("color", new THREE.BufferAttribute(floorColors, 3));
    floorGeo.computeVertexNormals();
    // grey-beige ooze: fine grains, scattered pebbles, faint current ripples
    const sandTex = paintTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = "#57534a";
      ctx.fillRect(0, 0, w, h);
      for (let k = 0; k < 9000; k++) {
        const v = 60 + Math.random() * 70;
        ctx.fillStyle = `rgba(${v},${v - 4},${v - 12},0.5)`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
      }
      ctx.strokeStyle = "rgba(25,24,20,0.25)";
      ctx.lineWidth = 3;
      for (let y = 0; y < h; y += 26) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin((x / w) * Math.PI * 4) * 6);
        ctx.stroke();
      }
      for (let k = 0; k < 140; k++) {
        const v = 40 + Math.random() * 60;
        ctx.fillStyle = `rgb(${v},${v},${v - 6})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 3, 1 + Math.random() * 2, Math.random() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
    sandTex.repeat.set(16, 9);
    const floorMat = new THREE.MeshStandardMaterial({
      map: sandTex,
      bumpMap: sandTex,
      bumpScale: 1.5,
      vertexColors: true,
      roughness: 1,
      metalness: 0,
      fog: false,
    });
    floorGroup.add(new THREE.Mesh(floorGeo, floorMat));
    disposables.push(floorGeo, sandTex, floorMat);

    // a dim cold glow from above so the floor never drops to pure black
    const floorFill = new THREE.HemisphereLight("#2c5566", "#000000", 0.7);
    floorGroup.add(floorFill);

    // boulders: a noisy icosahedron, displaced by a position hash so shared
    // vertices move together and the faces never crack apart
    const rockGeo = new THREE.IcosahedronGeometry(1, 2);
    const rockPos = rockGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < rockPos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(rockPos, i);
      const d = 1 + 0.22 * Math.sin(v.x * 3.1 + v.y * 1.7) * Math.cos(v.z * 2.3 - v.y) + 0.08 * Math.sin(v.x * 9 + v.z * 7);
      v.multiplyScalar(d);
      rockPos.setXYZ(i, v.x, v.y, v.z);
    }
    rockGeo.computeVertexNormals();
    const rockMat = new THREE.MeshStandardMaterial({
      color: "#3b3f3d",
      roughness: 0.95,
      flatShading: true,
      fog: false,
    });
    disposables.push(rockGeo, rockMat);
    const rockSpots: [number, number, number][] = [
      [-22, -14, 2.6], [-12, -24, 3.6], [-3, -12, 1.4], [6, -30, 4.2],
      [14, -15, 2.2], [24, -22, 3.2], [-30, -32, 4.5], [32, -12, 2.4],
      [-8, -36, 3], [18, -38, 3.8], [0, -20, 1.8], [-17, -9, 1.3],
    ];
    rockSpots.forEach(([x, z, size]) => {
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.scale.set(size * (1 + Math.random() * 0.5), size * (0.5 + Math.random() * 0.3), size);
      rock.rotation.y = Math.random() * Math.PI;
      rock.position.set(x, floorHeight(x, z) - size * 0.2, z);
      floorGroup.add(rock);
    });

    // glass sponges: pale, lacy vases rising out of the ooze
    const spongeGeo = new THREE.LatheGeometry(
      [[0.06, 0], [0.2, 0.25], [0.28, 0.9], [0.33, 1.5], [0.42, 1.95], [0.38, 2.0]].map(
        ([x, y]) => new THREE.Vector2(x, y)
      ),
      18
    );
    const spongeTex = paintTexture(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.2;
      for (let k = 0; k <= w; k += 8) {
        ctx.beginPath();
        ctx.moveTo(k, 0);
        ctx.lineTo(k, h);
        ctx.moveTo(0, k);
        ctx.lineTo(w, k);
        ctx.stroke();
      }
    });
    const spongeMat = new THREE.MeshStandardMaterial({
      map: spongeTex,
      color: "#dfeae6",
      emissive: "#1d3a3a",
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      depthWrite: false,
      roughness: 0.6,
      fog: false,
    });
    disposables.push(spongeGeo, spongeTex, spongeMat);
    [[-15, -18], [-14, -19.5], [9, -22], [27, -28], [-26, -26], [2, -34]].forEach(([x, z]) => {
      const sponge = new THREE.Mesh(spongeGeo, spongeMat);
      sponge.scale.setScalar(1.2 + Math.random() * 1.2);
      sponge.rotation.z = (Math.random() - 0.5) * 0.25;
      sponge.position.set(x, floorHeight(x, z) - 0.1, z);
      floorGroup.add(sponge);
    });

    // a colony of giant tube worms: white tubes with blood-red plumes
    const tubeCount = 36;
    const tubeGeo = new THREE.CylinderGeometry(0.05, 0.07, 1, 6);
    tubeGeo.translate(0, 0.5, 0);
    const plumeGeo = new THREE.SphereGeometry(0.11, 8, 6);
    const tubeMat = new THREE.MeshStandardMaterial({ color: "#e4ddcf", roughness: 0.7, fog: false });
    const plumeMat = new THREE.MeshStandardMaterial({
      color: "#d81e2e",
      emissive: "#5a0610",
      roughness: 0.5,
      fog: false,
    });
    disposables.push(tubeGeo, plumeGeo, tubeMat, plumeMat);
    const tubes = new THREE.InstancedMesh(tubeGeo, tubeMat, tubeCount);
    const plumes = new THREE.InstancedMesh(plumeGeo, plumeMat, tubeCount);
    const plumeBase: THREE.Matrix4[] = [];
    {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      for (let i = 0; i < tubeCount; i++) {
        const x = 15 + (Math.random() - 0.5) * 3.5;
        const z = -15 + (Math.random() - 0.5) * 3;
        const height = 0.8 + Math.random() * 1.8;
        const lean = new THREE.Euler((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3);
        q.setFromEuler(lean);
        const base = new THREE.Vector3(x, floorHeight(x, z) - 0.05, z);
        m.compose(base, q, new THREE.Vector3(1, height, 1));
        tubes.setMatrixAt(i, m);
        const tip = new THREE.Vector3(0, height, 0).applyQuaternion(q).add(base);
        const pm = new THREE.Matrix4().compose(tip, q, new THREE.Vector3(1, 1.4, 1));
        plumes.setMatrixAt(i, pm);
        plumeBase.push(pm);
      }
    }
    floorGroup.add(tubes, plumes);

    // tiny bioluminescent creatures dotted over the sediment
    const speckCount = 160;
    const speckPositions = new Float32Array(speckCount * 3);
    const speckColors = new Float32Array(speckCount * 3);
    const speckPalette = [teal, gold, new THREE.Color("#8b6bff")];
    for (let i = 0; i < speckCount; i++) {
      const x = (Math.random() * 2 - 1) * 45;
      const z = -6 - Math.random() * 40;
      speckPositions.set([x, floorHeight(x, z) + 0.08, z], i * 3);
      const c = speckPalette[i % speckPalette.length];
      speckColors.set([c.r, c.g, c.b], i * 3);
    }
    const speckGeo = new THREE.BufferGeometry();
    speckGeo.setAttribute("position", new THREE.BufferAttribute(speckPositions, 3));
    speckGeo.setAttribute("color", new THREE.BufferAttribute(speckColors, 3));
    const speckMat = new THREE.PointsMaterial({
      size: 0.22,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    floorGroup.add(new THREE.Points(speckGeo, speckMat));
    disposables.push(speckGeo, speckMat);

    // ---------------- bioluminescent motes, abyssal band ----------------
    const moteCount = 70;
    const motePositions = new Float32Array(moteCount * 3);
    const moteColors = new Float32Array(moteCount * 3);
    const moteBounds = { x: 16, y: 10, z: 10 };
    const moteColorPalette = [teal, new THREE.Color("#8b6bff"), gold];
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() * 2 - 1) * moteBounds.x;
      const y = -moteBounds.y - Math.random() * 4;
      const z = (Math.random() * 2 - 1) * moteBounds.z;
      motePositions.set([x, y, z], i * 3);
      const c = moteColorPalette[i % moteColorPalette.length];
      moteColors.set([c.r, c.g, c.b], i * 3);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
    moteGeo.setAttribute("color", new THREE.BufferAttribute(moteColors, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.12,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const motes = new THREE.Points(moteGeo, moteMat);
    world.add(motes);

    // ---------------- interaction state ----------------
    const mouse = { x: 0, y: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("mousemove", handleMouseMove);

    const scroll = { progress: 0, contactProgress: 0 };
    const handleScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      scroll.progress = max > 0 ? window.scrollY / max : 0;

      // the kraken belongs to the testimonials + contact stretch of the
      // page: start bringing it in as testimonials arrives so it's already
      // present by the time "Ready to Collaborate?" comes into view
      const zoneEl =
        document.getElementById("testimonials") ??
        document.getElementById("contact");
      if (zoneEl) {
        const rect = zoneEl.getBoundingClientRect();
        const raw = 1 - rect.top / window.innerHeight;
        scroll.contactProgress = THREE.MathUtils.clamp(raw, 0, 1);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
    resize();

    let animationFrameId: number;
    let elapsed = 0;
    const targetRotation = { x: 0, y: 0 };
    const currentBg = bgColor.clone();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (!prefersReducedMotion) {
        elapsed += 0.012;
        const progress = scroll.progress;

        // bubbles rise and wrap
        const posAttr = bubbleGeo.getAttribute(
          "position"
        ) as THREE.BufferAttribute;
        for (let i = 0; i < bubbleCount; i++) {
          const iy = i * 3 + 1;
          let y = posAttr.array[iy] as number;
          y += bubbleSpeeds[i];
          if (y > bounds.y) y = -bounds.y;
          (posAttr.array as Float32Array)[iy] = y;
          const ix = i * 3;
          (posAttr.array as Float32Array)[ix] +=
            Math.sin(elapsed * 2 + i) * 0.003;
        }
        posAttr.needsUpdate = true;

        // reef fish swim across and wrap around; the tail fin flicks
        // independently of the body for a proper swimming motion
        // fish are always visible, right from the top of the page, so
        // they're already swimming behind the hero section too
        const fishFactor = 1;
        fishList.forEach((fish) => {
          const p = fish.root.position;
          p.x += fish.speed;
          if (fish.dir > 0 && p.x > SWIM_WRAP_BOUND) p.x = -SWIM_WRAP_BOUND;
          if (fish.dir < 0 && p.x < -SWIM_WRAP_BOUND) p.x = SWIM_WRAP_BOUND;
          p.y = fish.baseY + Math.sin(elapsed * 1.4 + fish.phase) * fish.amplitude * 0.3;
          fish.root.rotation.z = Math.sin(elapsed * fish.tailFreq * 0.5 + fish.phase) * 0.04;
          fish.tailPivot.rotation.z =
            Math.sin(elapsed * fish.tailFreq + fish.phase) * 0.5;
          fish.fades.forEach((f) => (f.material.opacity = f.base * fishFactor));
        });
        eyeMat.opacity = 0.9 * fishFactor;
        pupilMat.opacity = 0.95 * fishFactor;

        // sea turtles glide across, paddling with front and back flippers
        const turtleFactor = smoothstep(0.12, 0.24, progress);
        turtleList.forEach((turtle) => {
          const p = turtle.root.position;
          p.x += turtle.speed;
          if (turtle.dir > 0 && p.x > SWIM_WRAP_BOUND) p.x = -SWIM_WRAP_BOUND;
          if (turtle.dir < 0 && p.x < -SWIM_WRAP_BOUND) p.x = SWIM_WRAP_BOUND;
          p.y = turtle.baseY + Math.sin(elapsed * 0.5 + turtle.phase) * 0.4;
          turtle.frontFlipper.rotation.z =
            Math.sin(elapsed * 2 + turtle.phase) * 0.45;
          turtle.backFlipper.rotation.z =
            Math.sin(elapsed * 2 + turtle.phase + Math.PI) * 0.35;
          turtle.fades.forEach((f) => (f.material.opacity = f.base * turtleFactor));
        });

        // jellyfish pulse their bell and trail wavy tentacles; each
        // contraction squeezes the bell narrow and nudges the body upward
        const jellyFactor = smoothstep(0.24, 0.36, progress);
        jellyTentacleMat.opacity = 0.6 * jellyFactor;
        jellyArmMat.opacity = 0.75 * jellyFactor;
        jellyList.forEach((jelly) => {
          const beat = elapsed * 1.4 + jelly.phase;
          // sharp contraction, slow relax
          const squeeze = Math.pow(0.5 + 0.5 * Math.sin(beat), 3);
          jelly.bell.scale.set(1 - squeeze * 0.18, 1 + squeeze * 0.22, 1 - squeeze * 0.18);
          jelly.inner.scale.copy(jelly.bell.scale);
          jelly.group.position.y =
            jelly.baseY +
            Math.sin(elapsed * 0.35 + jelly.phase) * 0.6 +
            Math.sin(beat - 0.6) * 0.08;
          jelly.group.position.x =
            jelly.baseX + Math.sin(elapsed * 0.12 + jelly.phase) * 1.4;
          jelly.group.rotation.z = Math.sin(elapsed * 0.3 + jelly.phase) * 0.12;
          const pinch = 1 - squeeze * 0.25;
          jelly.strands.forEach((strand, si) => {
            const posAttr = strand.line.geometry.getAttribute(
              "position"
            ) as THREE.BufferAttribute;
            const arr = posAttr.array as Float32Array;
            for (let s = 0; s < strand.segs; s++) {
              const f = s / (strand.segs - 1);
              const w = elapsed * 1.8 - f * 4 + si * 0.7 + jelly.phase;
              const amp = strand.amp * f;
              arr[s * 3] = strand.rx * pinch + Math.sin(w) * amp;
              arr[s * 3 + 1] = -0.02 - f * strand.len * (1 - squeeze * 0.08);
              arr[s * 3 + 2] = strand.rz * pinch + Math.cos(w * 0.8) * amp;
            }
            posAttr.needsUpdate = true;
          });
          jelly.fades.forEach((f) => (f.material.opacity = f.base * jellyFactor));
        });

        // rays glide slowly through the deep, banking gently
        const rayFactor = smoothstep(0.44, 0.58, progress);
        rayFishList.forEach((ray) => {
          const p = ray.root.position;
          p.x += ray.speed;
          if (ray.dir > 0 && p.x > SWIM_WRAP_BOUND) p.x = -SWIM_WRAP_BOUND;
          if (ray.dir < 0 && p.x < -SWIM_WRAP_BOUND) p.x = SWIM_WRAP_BOUND;
          p.y = ray.baseY + Math.sin(elapsed * 0.3 + ray.phase) * 1.2;
          ray.root.rotation.z = Math.sin(elapsed * 0.5 + ray.phase) * 0.15;
          ray.fades.forEach((f) => (f.material.opacity = f.base * rayFactor));
        });

        // seahorses hover in place, bobbing and drifting very slowly
        const seahorseFactor = smoothstep(0.16, 0.28, progress);
        seahorseList.forEach((sh) => {
          sh.root.position.x += sh.driftSpeed;
          if (sh.root.position.x > SWIM_WRAP_BOUND) {
            sh.root.position.x = -SWIM_WRAP_BOUND;
          }
          if (sh.root.position.x < -SWIM_WRAP_BOUND) {
            sh.root.position.x = SWIM_WRAP_BOUND;
          }
          sh.root.position.y = sh.baseY + Math.sin(elapsed * 0.6 + sh.phase) * 0.5;
          // the dorsal fin is a seahorse's propeller: a fast, shimmering flutter
          sh.dorsal.scale.x = 1 + Math.sin(elapsed * 16 + sh.phase) * 0.3;
          sh.pectoral.scale.x = 0.5 * (1 + Math.sin(elapsed * 14 + sh.phase + 1) * 0.35);
          sh.root.rotation.z = Math.sin(elapsed * 0.7 + sh.phase) * 0.06;
          sh.fades.forEach((f) => (f.material.opacity = f.base * seahorseFactor));
        });

        // octopuses jet across with a pulsing mantle and trailing tentacles
        const octoFactor = smoothstep(0.34, 0.46, progress);
        octoList.forEach((octo) => {
          const p = octo.root.position;
          p.x += octo.speed;
          if (octo.dir > 0 && p.x > SWIM_WRAP_BOUND) p.x = -SWIM_WRAP_BOUND;
          if (octo.dir < 0 && p.x < -SWIM_WRAP_BOUND) p.x = SWIM_WRAP_BOUND;
          p.y = octo.baseY + Math.sin(elapsed * 0.5 + octo.phase) * 0.6;
          const pulse = Math.sin(elapsed * 3 + octo.phase);
          octo.mantle.scale.set(1 + pulse * 0.08, 1 - pulse * 0.06, 1);
          octo.tentacles.forEach((tent, ti) => {
            const posAttrT = tent.line.geometry.getAttribute(
              "position"
            ) as THREE.BufferAttribute;
            for (let s = 0; s < tent.segs; s++) {
              const baseY = tent.base[s * 3 + 1];
              const wave =
                Math.sin(elapsed * 3 + s * 0.7 + ti + octo.phase) *
                0.06 *
                (s / tent.segs);
              (posAttrT.array as Float32Array)[s * 3 + 1] = baseY + wave;
            }
            posAttrT.needsUpdate = true;
          });
          octo.fades.forEach((f) => (f.material.opacity = f.base * octoFactor));
        });
        octoEyeMat.opacity = 0.9 * octoFactor;
        octoTentacleMat.opacity = 0.6 * octoFactor;

        // sharks, whale, squid and anglerfish share one swim loop
        swimmers.forEach((s) => {
          const visibility =
            smoothstep(s.fadeIn[0], s.fadeIn[1], progress) *
            (s.fadeOut ? 1 - smoothstep(s.fadeOut[0], s.fadeOut[1], progress) : 1);
          s.root.visible = visibility > 0.01;
          if (!s.root.visible) return;
          const p = s.root.position;
          p.x += s.speed;
          if (s.dir > 0 && p.x > SWIM_WRAP_BOUND) p.x = -SWIM_WRAP_BOUND;
          if (s.dir < 0 && p.x < -SWIM_WRAP_BOUND) p.x = SWIM_WRAP_BOUND;
          p.y = s.baseY + Math.sin(elapsed * 0.5 + s.phase) * s.bob;
          if (s.tail) s.tail.rotation.z = Math.sin(elapsed * s.tailFreq + s.phase) * s.tailAmp;
          s.fades.forEach((f) => (f.material.opacity = f.base * visibility));
          s.onFrame?.(elapsed + s.phase, visibility);
        });

        // the kraken surfaces specifically as the contact section arrives,
        // rather than at a fixed page-scroll percentage, so it reliably shows
        // up behind the contact heading regardless of overall page height
        const krakenFactor = smoothstep(0.15, 0.65, scroll.contactProgress);
        krakenRoot.visible = krakenFactor > 0.01;
        if (krakenRoot.visible) {
          // jet cycle: a quick squeeze, then a long relaxed glide
          const cycle = (elapsed * 0.25) % 1;
          const squeeze =
            cycle < 0.12 ? smoothstep(0, 0.12, cycle) : 1 - smoothstep(0.12, 0.55, cycle);
          mantle.scale.set(1, 1 - squeeze * 0.14, 1 - squeeze * 0.14);
          const spread = 0.12 + (1 - squeeze) * 0.3;

          krakenArms.forEach((arm) => {
            const s = arm.tentacle ? spread * 0.45 : spread;
            arm.pivot.rotation.set(0, Math.sin(arm.angle) * s, Math.cos(arm.angle) * s);
            const attr = arm.geo.getAttribute("position") as THREE.BufferAttribute;
            const arr = attr.array as Float32Array;
            const amp = arm.tentacle ? 1.1 : 0.7;
            for (let i = 0; i < arr.length; i += 3) {
              const f = Math.max(arm.base[i] / arm.len, 0);
              const reach = Math.pow(f, 1.6) * amp;
              arr[i + 1] = arm.base[i + 1] + Math.sin(elapsed * 1.4 - f * 5 + arm.phase) * reach;
              arr[i + 2] = arm.base[i + 2] + Math.cos(elapsed * 1.1 - f * 4 + arm.phase) * reach * 0.8;
            }
            attr.needsUpdate = true;
            arm.geo.computeVertexNormals();
          });

          const finAttr = krakenFinGeo.getAttribute("position") as THREE.BufferAttribute;
          const finArr = finAttr.array as Float32Array;
          for (let i = 0; i < finArr.length; i += 3) {
            finArr[i + 1] = krakenFinBase[i + 1] + Math.sin(elapsed * 2.2) * 0.35 * Math.abs(krakenFinBase[i + 2]);
          }
          finAttr.needsUpdate = true;

          // slow prowl across the abyss, with a lurch on every jet
          krakenRoot.position.x = Math.sin(elapsed * 0.1) * 5.5 - squeeze * 0.4;
          krakenRoot.position.y = -2.6 + Math.sin(elapsed * 0.2) * 0.35;
          krakenRoot.rotation.z = Math.sin(elapsed * 0.17) * 0.08;
          pupil.position.x = mouse.x * 0.06;
          pupil.position.y = -mouse.y * 0.06;

          const pulse = 0.7 + Math.sin(elapsed * 1.6) * 0.3;
          krakenMat.opacity = krakenFactor;
          krakenFinMat.opacity = 0.9 * krakenFactor;
          krakenPhotoMat.opacity = pulse * krakenFactor;
          krakenEyeMat.opacity = krakenFactor;
          krakenPupilMat.opacity = krakenFactor;
          krakenEyeGlowMat.opacity = (0.6 + squeeze * 0.4) * krakenFactor;
          krakenAuraMat.opacity = 0.18 * pulse * krakenFactor;
          krakenLight.intensity = 7 * krakenFactor;
          krakenRim.intensity = 4 * krakenFactor;
          krakenFill.intensity = 0.9 * krakenFactor;
        }

        // the seafloor rises into view over the last stretch of the dive
        // and follows the world's sway so the kraken stays above it
        const floorRise = smoothstep(0.72, 0.97, progress);
        floorGroup.visible = floorRise > 0.01;
        if (floorGroup.visible) {
          floorGroup.position.y = -7.8 + world.position.y - (1 - floorRise) * 14;
          floorGroup.rotation.copy(world.rotation);
          speckMat.opacity = 0.55 + Math.sin(elapsed * 1.7) * 0.25;
          // plumes sway in the slow current
          const sway = new THREE.Matrix4();
          plumeBase.forEach((pm, i) => {
            sway.makeTranslation(Math.sin(elapsed * 0.9 + i) * 0.03, 0, 0).multiply(pm);
            plumes.setMatrixAt(i, sway);
          });
          plumes.instanceMatrix.needsUpdate = true;
        }

        // bioluminescent motes glow awake in the abyss
        const moteFactor = smoothstep(0.68, 0.84, progress);
        moteMat.opacity = 0.8 * moteFactor;
        if (moteFactor > 0.01) {
          const moteAttr = moteGeo.getAttribute(
            "position"
          ) as THREE.BufferAttribute;
          for (let i = 0; i < moteCount; i++) {
            const ix = i * 3;
            (moteAttr.array as Float32Array)[ix] +=
              Math.sin(elapsed * 0.5 + i) * 0.002;
          }
          moteAttr.needsUpdate = true;
        }

        // light shafts drift slowly and dim as we leave the sunlit layer
        const rayShaftFactor = 1 - smoothstep(0.3, 0.6, progress);
        rays.forEach(({ mesh, baseX, mat, baseOpacity }, i) => {
          mesh.position.x = baseX + Math.sin(elapsed * 0.15 + i) * 1.2;
          mat.opacity = baseOpacity * rayShaftFactor;
        });

        targetRotation.y = mouse.x * 0.12 + progress * 0.4;
        targetRotation.x = mouse.y * -0.06;
        world.rotation.y += (targetRotation.y - world.rotation.y) * 0.02;
        world.rotation.x += (targetRotation.x - world.rotation.x) * 0.02;

        const targetWorldY = -progress * 6;
        world.position.y += (targetWorldY - world.position.y) * 0.03;

        const fog = scene.fog as THREE.FogExp2;
        const targetDensity = 0.014 + progress * 0.09;
        fog.density += (targetDensity - fog.density) * 0.05;

        const targetBg = new THREE.Color();
        getDepthColor(progress, targetBg);
        currentBg.lerp(targetBg, 0.04);
        (scene.background as THREE.Color).copy(currentBg);
        fog.color.copy(currentBg);
      }

      renderer.render(scene, camera);
    };
    animationFrameId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", handleScroll);
      cancelAnimationFrame(animationFrameId);

      rayTexture.dispose();
      rays.forEach(({ mesh, mat }) => {
        mesh.geometry.dispose();
        mat.dispose();
      });
      bubbleGeo.dispose();
      bubbleMat.dispose();
      fishBodyGeo.dispose();
      fishTailGeo.dispose();
      fishDorsalGeo.dispose();
      eyeGeo.dispose();
      eyeMat.dispose();
      fishList.forEach((fish) => {
        fish.fades.forEach((f) => f.material.dispose());
      });
      turtleShellGeo.dispose();
      turtleFlipperGeo.dispose();
      turtleHeadGeo.dispose();
      turtleList.forEach((turtle) => {
        turtle.fades.forEach((f) => f.material.dispose());
      });
      jellyBellGeo.dispose();
      jellyInnerGeo.dispose();
      jellyTentacleMat.dispose();
      jellyArmMat.dispose();
      jellyList.forEach((jelly) => {
        jelly.fades.forEach((f) => f.material.dispose());
        jelly.strands.forEach((t) => t.line.geometry.dispose());
      });
      rayFishGeo.dispose();
      rayFishList.forEach((ray) => {
        ray.fades.forEach((f) => f.material.dispose());
      });
      octoHeadGeo.dispose();
      octoEyeGeo.dispose();
      octoEyeMat.dispose();
      octoTentacleMat.dispose();
      octoList.forEach((octo) => {
        octo.fades.forEach((f) => f.material.dispose());
        octo.tentacles.forEach((t) => t.line.geometry.dispose());
      });
      disposables.forEach((d) => d.dispose());
      [krakenMat, krakenFinMat, krakenPhotoMat, krakenEyeMat, krakenPupilMat, krakenEyeGlowMat, krakenAuraMat].forEach((m) => m.dispose());
      [krakenMantleGeo, krakenHeadGeo, krakenFinGeo, krakenPhotoGeo, krakenEyeGeo].forEach((g) => g.dispose());
      krakenArms.forEach((arm) => arm.geo.dispose());
      glowTexture.dispose();
      moteGeo.dispose();
      moteMat.dispose();

      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none"
    />
  );
}
