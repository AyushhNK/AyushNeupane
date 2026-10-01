"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  createFishParts,
  FISH_BODY_BACK_X,
  paintScalesAndShade,
  paintTexture,
  REEF_SPECIES,
} from "./fishLooks";

interface FishHaloProps {
  className?: string;
}

// a little reef circling the portrait: the same painted species as the ocean
const HALO_SPECIES = ["clown", "tang", "butterfly", "clown", "tang", "butterfly", "clown", "tang"] as const;

export default function FishHalo({ className }: FishHaloProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, 9);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "low-power",
    });
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    const disposables: { dispose(): void }[] = [];
    const { bodyGeo, tailGeo, dorsalGeo } = createFishParts();
    const eyeGeo = new THREE.CircleGeometry(0.045, 12);
    const pupilGeo = new THREE.CircleGeometry(0.028, 12);
    disposables.push(bodyGeo, tailGeo, dorsalGeo, eyeGeo, pupilGeo);

    const mat = (params: THREE.MeshBasicMaterialParameters) => {
      const m = new THREE.MeshBasicMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        ...params,
      });
      disposables.push(m);
      return m;
    };
    const eyeMat = mat({ color: "#e9e2c6" });
    const pupilMat = mat({ color: "#05080a" });

    const looks = Object.fromEntries(
      (Object.keys(REEF_SPECIES) as (keyof typeof REEF_SPECIES)[]).map((key) => {
        const sp = REEF_SPECIES[key];
        const map = paintTexture(256, 128, (ctx, w, h) => {
          sp.paint(ctx, w, h);
          paintScalesAndShade(ctx, w, h);
        });
        disposables.push(map);
        return [
          key,
          {
            body: mat({ map }),
            fin: mat({ color: sp.fin, opacity: 0.85 }),
            tail: mat({ color: sp.tail, opacity: 0.9 }),
          },
        ];
      })
    ) as Record<keyof typeof REEF_SPECIES, Record<"body" | "fin" | "tail", THREE.MeshBasicMaterial>>;

    interface HaloFish {
      root: THREE.Group;
      tailPivot: THREE.Group;
      angle: number;
      speed: number;
      radiusX: number;
      radiusZ: number;
      bobAmp: number;
      phase: number;
    }
    const fishList: HaloFish[] = HALO_SPECIES.map((species, i) => {
      const look = looks[species];
      const root = new THREE.Group();
      root.add(new THREE.Mesh(bodyGeo, look.body));

      const dorsal = new THREE.Mesh(dorsalGeo, look.fin);
      dorsal.position.set(0.02, 0.24, -0.001);
      root.add(dorsal);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(0.46, 0.05, 0.002);
      root.add(eye);
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.set(0.465, 0.05, 0.003);
      root.add(pupil);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(FISH_BODY_BACK_X, 0, 0);
      tailPivot.add(new THREE.Mesh(tailGeo, look.tail));
      root.add(tailPivot);

      root.scale.setScalar((0.55 + Math.random() * 0.3) * REEF_SPECIES[species].scale);
      group.add(root);

      return {
        root,
        tailPivot,
        angle: (i / HALO_SPECIES.length) * Math.PI * 2,
        speed: 0.006 + Math.random() * 0.004,
        radiusX: 2.4 + Math.random() * 0.5,
        radiusZ: 1.0 + Math.random() * 0.4,
        bobAmp: 0.4 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      };
    });

    const mouse = { x: 0, y: 0 };
    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
    };
    window.addEventListener("mousemove", handleMouseMove);

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
    resize();

    let animationFrameId: number;
    let elapsed = 0;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      if (!prefersReducedMotion) {
        elapsed += 0.016;

        fishList.forEach((fish) => {
          fish.angle += fish.speed;
          const x = Math.cos(fish.angle) * fish.radiusX;
          const z = Math.sin(fish.angle) * fish.radiusZ;
          const y = Math.sin(fish.angle * 2 + fish.phase) * fish.bobAmp * 0.25;
          fish.root.position.set(x, y, z);

          // face the direction of travel continuously (no snap/flip): rotate
          // to the tangent of the orbit instead of toggling rotation.y by pi
          const tangentX = -Math.sin(fish.angle) * fish.radiusX;
          const tangentZ = Math.cos(fish.angle) * fish.radiusZ;
          fish.root.rotation.y = Math.atan2(-tangentZ, tangentX);

          // the tail beats while the body gives a slight counter-sway
          const beat = Math.sin(elapsed * 8 + fish.phase);
          fish.tailPivot.rotation.z = beat * 0.45;
          fish.root.rotation.z = -beat * 0.04;
        });

        group.rotation.y += (mouse.x * 0.25 - group.rotation.y) * 0.03;
        group.rotation.x += (mouse.y * -0.12 - group.rotation.x) * 0.03;
      }

      renderer.render(scene, camera);
    };
    animationFrameId = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animationFrameId);
      disposables.forEach((d) => d.dispose());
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
      className={`pointer-events-none ${className ?? ""}`}
    />
  );
}
