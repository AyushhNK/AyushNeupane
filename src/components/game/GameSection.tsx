"use client";
import { useEffect, useRef, useState } from "react";
import Header from "../general/Header";

type State = "ready" | "playing" | "over";
interface Prey { x: number; y: number; vx: number; size: number; hue: number; golden: boolean; phase: number }
interface Jelly { x: number; y: number; vx: number; vy: number; r: number; hue: number; phase: number }
interface Particle { x: number; y: number; vx: number; vy: number; life: number; hue: number }
interface Popup { x: number; y: number; text: string; life: number }
interface Result { score: number; depth: number; reason: string }

const W = 900;
const H = 520;
const BEST_KEY = "lantern-best";
const COMBO_WINDOW = 2;

function drawAngler(ctx: CanvasRenderingContext2D, x: number, y: number, facing: number, t: number, blink: boolean) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    if (blink) ctx.globalAlpha = 0.35;
    // tail
    ctx.fillStyle = "#3b2a4a";
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(-34, -12 + Math.sin(t * 10) * 4);
    ctx.lineTo(-34, 12 + Math.sin(t * 10) * 4);
    ctx.fill();
    // body
    const g = ctx.createRadialGradient(4, -6, 2, 0, 0, 24);
    g.addColorStop(0, "#6b4f7a");
    g.addColorStop(1, "#24172e");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    // jaw and teeth
    ctx.fillStyle = "#0a0410";
    ctx.beginPath();
    ctx.moveTo(24, 2);
    ctx.quadraticCurveTo(12, 12, 4, 6);
    ctx.lineTo(24, 2);
    ctx.fill();
    ctx.fillStyle = "#eaf6f6";
    for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(8 + i * 4, 4);
        ctx.lineTo(10 + i * 4, 9);
        ctx.lineTo(12 + i * 4, 4);
        ctx.fill();
    }
    // eye
    ctx.fillStyle = "#e6b94d";
    ctx.beginPath();
    ctx.arc(10, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(11, -6, 2, 0, Math.PI * 2);
    ctx.fill();
    // lure stalk
    ctx.strokeStyle = "#6b4f7a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -16);
    ctx.quadraticCurveTo(20, -42, 34 + Math.sin(t * 3) * 2, -30);
    ctx.stroke();
    ctx.restore();
}

function lurePos(x: number, y: number, facing: number, t: number) {
    return { x: x + (34 + Math.sin(t * 3) * 2) * facing, y: y - 30 };
}

function drawPrey(ctx: CanvasRenderingContext2D, p: Prey, t: number) {
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(t * 3 + p.phase) * 3);
    ctx.scale(Math.sign(p.vx), 1);
    ctx.fillStyle = p.golden ? "#ffd56b" : `hsl(${p.hue}, 80%, 65%)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-p.size * 0.8, 0);
    ctx.lineTo(-p.size * 1.5, -p.size * 0.5 + Math.sin(t * 14 + p.phase) * 2);
    ctx.lineTo(-p.size * 1.5, p.size * 0.5 + Math.sin(t * 14 + p.phase) * 2);
    ctx.fill();
    ctx.restore();
}

function drawJelly(ctx: CanvasRenderingContext2D, j: Jelly, t: number, alpha: number) {
    const squeeze = Math.pow(0.5 + 0.5 * Math.sin(t * 3 + j.phase), 3);
    const rx = j.r * (1 - squeeze * 0.15);
    const ry = j.r * (0.8 + squeeze * 0.2);
    ctx.save();
    ctx.translate(j.x, j.y);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
        const ox = (i / 6 - 0.5) * rx * 1.6;
        ctx.strokeStyle = `hsla(${j.hue}, 90%, 75%, 0.6)`;
        ctx.beginPath();
        ctx.moveTo(ox, 0);
        for (let s = 1; s <= 9; s++) {
            ctx.lineTo(ox + Math.sin(t * 3 - s * 0.6 + i + j.phase) * s * 0.9, s * j.r * 0.3);
        }
        ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, -ry * 0.4, 1, 0, 0, rx);
    g.addColorStop(0, `hsla(${j.hue}, 90%, 85%, 0.95)`);
    g.addColorStop(1, `hsla(${j.hue}, 90%, 60%, 0.3)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, 0);
    ctx.quadraticCurveTo(0, ry * 0.35, -rx, 0);
    ctx.fill();
    ctx.restore();
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color.replace("A", String(a)));
    g.addColorStop(1, color.replace("A", "0"));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export default function GameSection() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [state, setState] = useState<State>("ready");
    const [result, setResult] = useState<Result | null>(null);
    const [best, setBest] = useState(0);

    useEffect(() => {
        try { setBest(Number(localStorage.getItem(BEST_KEY)) || 0); } catch { }
    }, []);

    useEffect(() => {
        if (state !== "playing") return;
        const canvas = canvasRef.current!;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const ctx = canvas.getContext("2d")!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const player = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, facing: 1 };
        const prey: Prey[] = [];
        const jellies: Jelly[] = [];
        const particles: Particle[] = [];
        const popups: Popup[] = [];
        const snow = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() * 1.5 + 0.5 }));
        const keys = new Set<string>();
        let light = 1;
        let lives = 3;
        let score = 0;
        let combo = 1;
        let lastEat = -10;
        let invuln = 0;
        let shake = 0;
        let preyTimer = 0;
        let jellyTimer = 2;
        let last = performance.now();
        const start = last;
        let raf = 0;

        const toCanvas = (e: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            player.tx = ((e.clientX - rect.left) / rect.width) * W;
            player.ty = ((e.clientY - rect.top) / rect.height) * H;
        };
        const keyMap: Record<string, string> = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "d", s: "d" };
        const onKey = (e: KeyboardEvent) => {
            const k = keyMap[e.key];
            if (!k || (e.type === "keydown" && (e.target as HTMLElement).matches?.("input, textarea"))) return;
            e.preventDefault();
            if (e.type === "keydown") keys.add(k); else keys.delete(k);
        };
        canvas.addEventListener("pointermove", toCanvas);
        canvas.addEventListener("pointerdown", toCanvas);
        window.addEventListener("keydown", onKey);
        window.addEventListener("keyup", onKey);

        const burst = (x: number, y: number, hue: number, n: number) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * Math.PI * 2;
                const sp = 40 + Math.random() * 140;
                particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, hue });
            }
        };

        const end = (reason: string, t: number) => {
            setResult({ score, depth: Math.floor(200 + t * 12), reason });
            setBest((b) => {
                const nb = Math.max(b, score);
                try { localStorage.setItem(BEST_KEY, String(nb)); } catch { }
                return nb;
            });
            setState("over");
        };

        const frame = (now: number) => {
            const dt = Math.min((now - last) / 1000, 0.05);
            last = now;
            const t = (now - start) / 1000;
            const difficulty = 1 + t / 30;

            // --- movement ---
            const kx = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0);
            const ky = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0);
            if (kx || ky) { player.tx = player.x + kx * 80; player.ty = player.y + ky * 80; }
            player.tx = Math.max(30, Math.min(W - 30, player.tx));
            player.ty = Math.max(40, Math.min(H - 25, player.ty));
            const dx = player.tx - player.x;
            if (Math.abs(dx) > 3) player.facing = Math.sign(dx);
            player.x += dx * Math.min(1, dt * 5);
            player.y += (player.ty - player.y) * Math.min(1, dt * 5);
            const lure = lurePos(player.x, player.y, player.facing, t);

            // --- light drains; food refuels it ---
            light -= dt * 0.055 * difficulty;
            if (light <= 0) return end("Your light went out", t);
            const radius = 70 + Math.min(light, 1.6) * 150;

            // --- spawning ---
            preyTimer -= dt;
            if (preyTimer <= 0) {
                preyTimer = 0.5 + Math.random() * 0.6;
                const dir = Math.random() < 0.5 ? 1 : -1;
                const golden = Math.random() < 0.08;
                prey.push({ x: dir > 0 ? -30 : W + 30, y: 40 + Math.random() * (H - 80), vx: dir * (60 + Math.random() * 70) * (golden ? 1.8 : 1), size: golden ? 9 : 7 + Math.random() * 5, hue: 160 + Math.random() * 60, golden, phase: Math.random() * 6 });
            }
            jellyTimer -= dt;
            if (jellyTimer <= 0) {
                jellyTimer = 2.4 / difficulty;
                const fromBottom = Math.random() < 0.6;
                jellies.push({
                    x: fromBottom ? 40 + Math.random() * (W - 80) : (Math.random() < 0.5 ? -40 : W + 40),
                    y: fromBottom ? H + 40 : 60 + Math.random() * (H - 120),
                    vx: fromBottom ? 0 : (Math.random() < 0.5 ? 1 : -1) * 30,
                    vy: fromBottom ? -(30 + Math.random() * 30) * difficulty : 0,
                    r: 16 + Math.random() * 14, hue: [300, 270, 190][Math.floor(Math.random() * 3)], phase: Math.random() * 6,
                });
            }

            // --- update prey & eating ---
            const mouth = { x: player.x + 18 * player.facing, y: player.y + 2 };
            for (let i = prey.length - 1; i >= 0; i--) {
                const p = prey[i];
                // prey near the light try to flee
                const fd = Math.hypot(p.x - player.x, p.y - player.y);
                if (fd < 120) p.y += Math.sign(p.y - player.y) * dt * 40;
                p.x += p.vx * dt;
                if (p.x < -60 || p.x > W + 60) { prey.splice(i, 1); continue; }
                if (Math.hypot(p.x - mouth.x, p.y - mouth.y) < p.size + 16) {
                    combo = t - lastEat < COMBO_WINDOW ? Math.min(combo + 1, 10) : 1;
                    lastEat = t;
                    const pts = (p.golden ? 50 : 10) * combo;
                    score += pts;
                    light = Math.min(1.6, light + (p.golden ? 0.5 : 0.14));
                    burst(p.x, p.y, p.golden ? 45 : p.hue, p.golden ? 26 : 12);
                    popups.push({ x: p.x, y: p.y - 10, text: combo > 1 ? `+${pts} x${combo}` : `+${pts}`, life: 1 });
                    prey.splice(i, 1);
                }
            }
            if (t - lastEat > COMBO_WINDOW) combo = 1;

            // --- jellies & stings ---
            invuln -= dt;
            for (let i = jellies.length - 1; i >= 0; i--) {
                const j = jellies[i];
                j.x += j.vx * dt + Math.sin(t + j.phase) * 10 * dt;
                j.y += j.vy * dt * (0.6 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(t * 3 + j.phase), 3));
                if (j.y < -100 || j.x < -80 || j.x > W + 80) { jellies.splice(i, 1); continue; }
                const hit = Math.hypot(j.x - player.x, j.y + j.r * 0.6 - player.y) < j.r + 14;
                if (hit && invuln <= 0) {
                    lives -= 1;
                    invuln = 1.6;
                    shake = 12;
                    combo = 1;
                    burst(player.x, player.y, 330, 20);
                    if (lives <= 0) return end("Stung by a jellyfish", t);
                }
            }

            // --- effects ---
            for (let i = particles.length - 1; i >= 0; i--) {
                const p = particles[i];
                p.x += p.vx * dt; p.y += p.vy * dt;
                p.vx *= 0.94; p.vy *= 0.94;
                p.life -= dt * 1.4;
                if (p.life <= 0) particles.splice(i, 1);
            }
            for (let i = popups.length - 1; i >= 0; i--) {
                popups[i].y -= dt * 40;
                popups[i].life -= dt;
                if (popups[i].life <= 0) popups.splice(i, 1);
            }
            shake = Math.max(0, shake - dt * 40);

            // ===== draw =====
            ctx.save();
            ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
            const bg = ctx.createLinearGradient(0, 0, 0, H);
            bg.addColorStop(0, "#0a2e40");
            bg.addColorStop(1, "#020c16");
            ctx.fillStyle = bg;
            ctx.fillRect(-20, -20, W + 40, H + 40);
            ctx.fillStyle = "rgba(234,246,246,0.5)";
            for (const s of snow) {
                s.y += s.s * 12 * dt;
                s.x += Math.sin(t + s.y * 0.02) * 4 * dt;
                if (s.y > H) { s.y = -2; s.x = Math.random() * W; }
                ctx.fillRect(s.x, s.y, s.s, s.s);
            }
            prey.forEach((p) => drawPrey(ctx, p, t));
            jellies.forEach((j) => drawJelly(ctx, j, t, 1));
            drawAngler(ctx, player.x, player.y, player.facing, t, invuln > 0 && Math.floor(t * 12) % 2 === 0);

            // darkness everywhere except the lure's pool of light
            const dark = ctx.createRadialGradient(lure.x, lure.y, radius * 0.25, lure.x, lure.y, radius);
            dark.addColorStop(0, "rgba(1,6,12,0)");
            dark.addColorStop(1, "rgba(1,6,12,0.97)");
            ctx.fillStyle = dark;
            ctx.fillRect(-20, -20, W + 40, H + 40);

            // bioluminescence shows through the dark
            ctx.globalCompositeOperation = "lighter";
            for (const p of prey) glow(ctx, p.x, p.y, p.golden ? 26 : 12, p.golden ? "rgba(255,213,107,A)" : "rgba(120,255,230,A)", p.golden ? 0.6 : 0.25);
            for (const j of jellies) {
                const pulse = 0.5 + 0.5 * Math.sin(t * 1.8 + j.phase);
                glow(ctx, j.x, j.y, j.r * 2.6, `hsla(${j.hue},90%,70%,A)`, 0.15 + pulse * 0.35);
                if (pulse > 0.6) drawJelly(ctx, j, t, (pulse - 0.6) * 1.5);
            }
            glow(ctx, lure.x, lure.y, 40, "rgba(255,230,160,A)", 0.9);
            for (const p of particles) glow(ctx, p.x, p.y, 8, `hsla(${p.hue},90%,70%,A)`, p.life);
            ctx.globalCompositeOperation = "source-over";
            ctx.fillStyle = "#fff8dc";
            ctx.beginPath();
            ctx.arc(lure.x, lure.y, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = "bold 18px sans-serif";
            ctx.textAlign = "center";
            for (const p of popups) {
                ctx.fillStyle = `rgba(230,185,77,${p.life})`;
                ctx.fillText(p.text, p.x, p.y);
            }
            ctx.restore();

            // ===== HUD =====
            ctx.textAlign = "left";
            ctx.font = "bold 20px sans-serif";
            ctx.fillStyle = "#eaf6f6";
            ctx.fillText(String(score), 20, 34);
            if (combo > 1) {
                ctx.fillStyle = "#e6b94d";
                ctx.fillText(`x${combo}`, 24 + ctx.measureText(String(score)).width, 34);
            }
            ctx.font = "14px sans-serif";
            ctx.fillStyle = "#a9c6cc";
            ctx.fillText(`${Math.floor(200 + t * 12)} m`, 20, 56);
            ctx.textAlign = "right";
            ctx.font = "20px sans-serif";
            ctx.fillStyle = "#ff6a8a";
            ctx.fillText("♥".repeat(lives) + "♡".repeat(3 - lives), W - 20, 34);
            // light meter
            const barW = 160;
            ctx.fillStyle = "rgba(234,246,246,0.12)";
            ctx.fillRect(W - 20 - barW, 46, barW, 6);
            ctx.fillStyle = light < 0.3 ? "#ff6a8a" : "#ffe0a0";
            ctx.fillRect(W - 20 - barW, 46, barW * Math.min(light / 1.6, 1), 6);

            raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);

        return () => {
            cancelAnimationFrame(raf);
            canvas.removeEventListener("pointermove", toCanvas);
            canvas.removeEventListener("pointerdown", toCanvas);
            window.removeEventListener("keydown", onKey);
            window.removeEventListener("keyup", onKey);
        };
    }, [state]);

    return (
        <section id="play" className="max-w-6xl mx-auto px-6">
            <Header title="Lantern" lede="You're an anglerfish in the abyss. Eat glowing fish to keep your light alive, chain them for combos, and steer clear of the jellyfish." />
            <div className="relative rounded-2xl overflow-hidden border border-foam/10 bg-abyss shadow-[0_0_60px_-20px_rgba(45,212,191,0.4)]">
                <canvas ref={canvasRef} width={W} height={H} className="block w-full h-auto touch-none cursor-none" aria-label="Lantern game" />
                {state !== "playing" && (
                    <div className="absolute inset-0 grid place-items-center bg-abyss/75 backdrop-blur-sm p-6">
                        <div className="text-center max-w-md">
                            {state === "over" && result ? (
                                <>
                                    <p className="text-mist">{result.reason} at {result.depth} m</p>
                                    <p className="font-heading text-5xl font-bold text-foam mt-2 tabular-nums">{result.score}</p>
                                    {result.score > 0 && result.score >= best && <p className="text-brass font-semibold mt-1">New best!</p>}
                                </>
                            ) : (
                                <ul className="text-mist text-sm space-y-1.5 text-left inline-block">
                                    <li><span className="text-foam font-semibold">Move</span>: mouse, touch, arrows or WASD</li>
                                    <li><span className="text-foam font-semibold">Eat</span> fish to refill your light; your light fades over time</li>
                                    <li><span className="text-brass font-semibold">Golden fish</span> are worth 5x and flare your light</li>
                                    <li><span className="text-foam font-semibold">Chain</span> eats within 2s for up to x10 combos</li>
                                    <li><span className="text-[#ff6a8a] font-semibold">Jellyfish</span> sting. You have 3 lives</li>
                                </ul>
                            )}
                            <p className="text-mist text-sm mt-3">Best: <span className="text-teal font-semibold">{best}</span></p>
                            <button onClick={() => setState("playing")} className="mt-5 px-7 py-3 rounded-full bg-teal text-abyss font-semibold hover:bg-foam transition-colors cursor-pointer">
                                {state === "over" ? "Dive again" : "Light the lantern"}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
