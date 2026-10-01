import * as THREE from "three";

// ShapeGeometry's UVs are raw shape coordinates; remap them to the shape's
// bounding box so a painted texture covers the whole silhouette, with the
// canvas top = the creature's back and the canvas right = its head
export function fitUVs(geo: THREE.BufferGeometry) {
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      (pos.getX(i) - b.min.x) / (b.max.x - b.min.x),
      (pos.getY(i) - b.min.y) / (b.max.y - b.min.y)
    );
  }
  uv.needsUpdate = true;
  return geo;
}

export type Painter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function paintTexture(w: number, h: number, paint: Painter): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function verticalGradient(ctx: CanvasRenderingContext2D, h: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

// overlapping scale arcs plus a darker back and lighter belly, shared by
// every bony fish so they read as rounded bodies rather than cutouts
export const paintScalesAndShade: Painter = (ctx, w, h) => {
  ctx.strokeStyle = "rgba(255,255,255,0.13)";
  ctx.lineWidth = 1;
  for (let y = 0, row = 0; y < h + 6; y += 6, row++) {
    for (let x = (row % 2) * 4; x < w * 0.8; x += 8) {
      ctx.beginPath();
      ctx.arc(x, y, 4.5, -Math.PI * 0.35, Math.PI * 0.35);
      ctx.stroke();
    }
  }
  ctx.fillStyle = verticalGradient(ctx, h, [
    [0, "rgba(0,0,0,0.42)"],
    [0.45, "rgba(0,0,0,0)"],
    [1, "rgba(255,255,255,0.18)"],
  ]);
  ctx.fillRect(0, 0, w, h);
  // gill cover
  ctx.strokeStyle = "rgba(0,0,0,0.3)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w * 0.68, h * 0.5, h * 0.36, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.stroke();
};

export interface ReefSpecies {
  fin: string;
  tail: string;
  scale: number;
  paint: Painter;
}

export const REEF_SPECIES: Record<"clown" | "tang" | "butterfly" | "sardine", ReefSpecies> = {
  clown: {
    fin: "#e2581b",
    tail: "#e2581b",
    scale: 0.85,
    paint: (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#d9530f"],
        [1, "#ff9a4d"],
      ]);
      ctx.fillRect(0, 0, w, h);
      [0.76, 0.47, 0.1].forEach((u, i) => {
        const bw = w * (i === 2 ? 0.05 : 0.08);
        ctx.fillStyle = "#fbfbf6";
        ctx.strokeStyle = "#141010";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(w * u, h / 2, bw / 2, h * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    },
  },
  tang: {
    fin: "#163a8a",
    tail: "#f2c12e",
    scale: 1,
    paint: (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#1d4fb8"],
        [1, "#3f86ec"],
      ]);
      ctx.fillRect(0, 0, w, h);
      // the black "palette" marking with its blue window
      ctx.fillStyle = "#0b0f1c";
      ctx.beginPath();
      ctx.moveTo(w * 0.86, h * 0.32);
      ctx.quadraticCurveTo(w * 0.5, h * 0.02, w * 0.04, h * 0.4);
      ctx.quadraticCurveTo(w * 0.35, h * 0.62, w * 0.62, h * 0.52);
      ctx.quadraticCurveTo(w * 0.78, h * 0.46, w * 0.86, h * 0.32);
      ctx.fill();
      ctx.fillStyle = "#3478e6";
      ctx.beginPath();
      ctx.ellipse(w * 0.42, h * 0.36, w * 0.1, h * 0.07, -0.15, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  butterfly: {
    fin: "#f0b81c",
    tail: "#f0b81c",
    scale: 0.9,
    paint: (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "#f2c230");
      g.addColorStop(0.45, "#f6efcf");
      g.addColorStop(1, "#f8f3dc");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(70,55,35,0.35)";
      ctx.lineWidth = 1.5;
      for (let x = -h; x < w; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + h, 0);
        ctx.stroke();
      }
      // dark band hiding the eye from predators
      ctx.fillStyle = "#14110d";
      ctx.fillRect(w * 0.84, 0, w * 0.07, h);
      // false eye spot near the tail
      ctx.beginPath();
      ctx.arc(w * 0.16, h * 0.35, h * 0.08, 0, Math.PI * 2);
      ctx.fill();
    },
  },
  sardine: {
    fin: "#a9bcc6",
    tail: "#8fa5b2",
    scale: 0.6,
    paint: (ctx, w, h) => {
      ctx.fillStyle = verticalGradient(ctx, h, [
        [0, "#244e66"],
        [0.4, "#6f98ad"],
        [0.55, "#d6e2e8"],
        [1, "#f2f6f8"],
      ]);
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(20,40,55,0.7)";
      for (let x = w * 0.15; x < w * 0.75; x += 14) {
        ctx.beginPath();
        ctx.arc(x, h * 0.42, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
};

export const FISH_BODY_BACK_X = -0.5;

export function createFishParts() {
  // fusiform body tapering to a narrow tail peduncle
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(0.62, 0);
  bodyShape.quadraticCurveTo(0.55, 0.24, 0.1, 0.26);
  bodyShape.quadraticCurveTo(-0.28, 0.24, FISH_BODY_BACK_X, 0.07);
  bodyShape.quadraticCurveTo(FISH_BODY_BACK_X - 0.06, 0, FISH_BODY_BACK_X, -0.07);
  bodyShape.quadraticCurveTo(-0.28, -0.24, 0.1, -0.26);
  bodyShape.quadraticCurveTo(0.55, -0.24, 0.62, 0);
  const bodyGeo = fitUVs(new THREE.ShapeGeometry(bodyShape, 16));

  // forked tail fin: drawn trailing away from the body (negative x) so it
  // reads as a real fork behind the fish instead of hiding under the body
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0.06, 0);
  tailShape.quadraticCurveTo(-0.14, 0.06, -0.42, 0.32);
  tailShape.lineTo(-0.16, 0);
  tailShape.lineTo(-0.42, -0.32);
  tailShape.quadraticCurveTo(-0.14, -0.06, 0.06, 0);
  const tailGeo = new THREE.ShapeGeometry(tailShape, 8);

  // small dorsal fin sitting on the back
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(-0.16, 0);
  dorsalShape.lineTo(-0.02, 0.2);
  dorsalShape.lineTo(0.18, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape);

  return { bodyGeo, tailGeo, dorsalGeo };
}
