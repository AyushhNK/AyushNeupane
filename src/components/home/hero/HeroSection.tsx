import Image from "next/image";
import LinkButton from "@/components/general/LinkButton";
import { LuArrowDown, LuDownload } from "react-icons/lu";
import FishHalo from "@/components/three/FishHalo";


export default function HeroSection() {
    return (
        <section id="home" className="min-h-svh relative flex items-center overflow-hidden pt-24 pb-16">
            <div className="w-full max-w-6xl mx-auto px-6 grid lg:grid-cols-[1.25fr_1fr] items-center gap-16">
                <div className="order-2 lg:order-1">
                    <p className="surface-in text-mist text-lg" style={{ animationDelay: "100ms" }}>
                        Hi, I’m Ayush Neupane — a backend developer in Kathmandu.
                    </p>
                    <h1 className="surface-in font-heading font-bold text-foam text-5xl sm:text-6xl lg:text-7xl leading-[0.98] mt-5"
                        style={{ animationDelay: "250ms", fontVariationSettings: '"opsz" 96, "wdth" 90' }}>
                        I build the parts of software you never see.
                    </h1>
                    <p className="surface-in mt-7 max-w-xl text-lg leading-relaxed text-foam/80" style={{ animationDelay: "450ms" }}>
                        APIs, data pipelines and real-time systems in Django, Express and Kafka —
                        built to keep working under pressure, far below the interface.
                    </p>
                    <div className="surface-in mt-10 flex flex-wrap gap-4" style={{ animationDelay: "600ms" }}>
                        <LinkButton href="#projects" text="See my work" icon={LuArrowDown} />
                        <LinkButton href="/documents/Ayush_Neupane_CV.pdf" text="Download CV" icon={LuDownload} iconPosition="left" download variant="ghost" />
                    </div>
                </div>

                <div className="order-1 lg:order-2 flex justify-center surface-in">
                    <div className="w-40 h-40 sm:w-56 sm:h-56 relative">
                        <FishHalo className="absolute -inset-[7rem] sm:-inset-[9rem]" />
                        <div className="absolute -inset-2 rounded-full border-2 border-brass/70 shadow-[0_0_40px_-6px_rgba(230,185,77,0.6)]"></div>
                        <Image src="/images/hero-bg.jpg" alt="Ayush Neupane" className="relative rounded-full object-cover" fill sizes="224px" priority/>
                    </div>
                </div>
            </div>

            <a href="#services" className="hidden sm:flex absolute bottom-8 left-1/2 -translate-x-1/2 flex-col items-center gap-2 text-sm text-mist hover:text-teal transition-colors">
                Scroll to dive
                <LuArrowDown className="motion-safe:animate-bounce" />
            </a>
        </section>
    )
}
