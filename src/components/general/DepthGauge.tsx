"use client";
import { useEffect, useState } from "react";

// scroll progress maps to depth on a curve, so the sunlit top of the page
// moves slowly and the abyss (contact + leviathan) is the last stretch,
// matching how OceanScene darkens with the same scroll progress
const MAX_DEPTH = 6000;
const zones = [
    { name: "Sunlit zone", from: 0 },
    { name: "Twilight zone", from: 200 },
    { name: "Midnight zone", from: 1000 },
    { name: "Abyss", from: 4000 },
];

const toProgress = (depth: number) => Math.sqrt(depth / MAX_DEPTH);

export default function DepthGauge() {
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        let frame = 0;
        const update = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const max = document.documentElement.scrollHeight - window.innerHeight;
                setProgress(max > 0 ? Math.min(window.scrollY / max, 1) : 0);
            });
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    const depth = Math.round(MAX_DEPTH * progress * progress);
    const zone = zones.findLast((z) => depth >= z.from)!;

    return (
        <div aria-hidden="true" className="hidden xl:block fixed left-6 top-1/2 -translate-y-1/2 z-40 h-[56vh] pointer-events-none">
            <div className="relative h-full w-px bg-linear-to-b from-foam/40 via-foam/20 to-foam/5">
                {zones.slice(1).map((z) => (
                    <span
                        key={z.name}
                        className="absolute left-0 w-2 h-px bg-brass/60"
                        style={{ top: `${toProgress(z.from) * 100}%` }}
                    />
                ))}
                <div
                    className="absolute left-0 -translate-y-1/2 flex items-center gap-2 transition-[top] duration-150 ease-out"
                    style={{ top: `${progress * 100}%` }}
                >
                    <span className="-ml-[5px] w-[11px] h-[11px] rounded-full border-2 border-brass bg-abyss shadow-[0_0_12px_rgba(230,185,77,0.7)]" />
                    <span className="leading-tight">
                        <span className="block font-heading text-sm font-semibold text-brass tabular-nums">
                            {depth.toLocaleString("en-US")} m
                        </span>
                        <span className="block text-[11px] text-mist whitespace-nowrap">{zone.name}</span>
                    </span>
                </div>
            </div>
        </div>
    );
}
