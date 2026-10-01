
import Link from "next/link";
import { IconType } from "react-icons";

interface LinkButtonProps {
    href:string,
    text:string,
    icon?:IconType,
    iconPosition?: "left" | "right",
    download?:boolean,
    variant?: "solid" | "ghost",
}


export default function LinkButton({
    href,
    text,
    icon:Icon,
    iconPosition="right",
    download=false,
    variant="solid",
}:LinkButtonProps) {
    const look = variant === "solid"
        ? "bg-brass text-abyss hover:bg-[#f0c962] shadow-[0_8px_30px_-12px_rgba(230,185,77,0.8)]"
        : "border border-foam/25 text-foam hover:border-teal hover:text-teal";
    return (
        <Link
        href={href}
        download={download}
        className={`px-6 py-3 rounded-full font-semibold transition-colors duration-300
        inline-flex items-center justify-center gap-2 ${look}`}>
            {Icon && iconPosition === "left" && <Icon className="w-5 h-5"/>}
            {text}
            {Icon && iconPosition === "right" && <Icon className="w-5 h-5"/>}
        </Link>
    )
}
