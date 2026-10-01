import Image from "next/image";
import TiltCard from "@/components/general/TiltCard";

interface ProjectCardProps {
    title:string;
    description:string;
    imagePath:string;
}

export default function ProjectCard({ title, description, imagePath }: ProjectCardProps){
        return (
            <TiltCard maxTilt={4} className="group hud-frame glass-panel hover:border-teal/30 rounded-2xl p-3 h-full">
                <div className="overflow-hidden rounded-xl aspect-[4/3]">
                    <Image
                    src={imagePath}
                    alt={title}
                    width={800}
                    height={600}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                </div>
                <div className="px-3 pt-5 pb-4">
                    <h3 className="font-heading text-2xl font-semibold text-foam">{title}</h3>
                    <p className="mt-2 text-mist leading-relaxed">{description}</p>
                </div>
            </TiltCard>
        )
}
