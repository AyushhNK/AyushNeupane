import Link from "next/link"
import { CV_PATH, navLinks } from "./Navbar"
import LinkButton from "../LinkButton";
import { LuDownload } from "react-icons/lu";
interface MobileNavProps {
    navOpen:boolean,
    onNavigate:() => void,
}

export default function MobileNav({navOpen, onNavigate}:MobileNavProps) {
    const showMobileNav = navOpen ? "translate-x-0" : "translate-x-full";
    return (
        <>
            <div onClick={onNavigate} className={`fixed inset-0 z-50 bg-black/40
                transition-opacity duration-500 lg:hidden ${navOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}></div>
            <div className={`fixed top-0 right-0 z-80 h-full w-[80%] sm:w-[60%] flex flex-col justify-center px-10
            bg-abyss/95 backdrop-blur-xl border-l border-foam/10 transition-transform duration-500 ${showMobileNav} lg:hidden`}>
                <ul className="space-y-2">
                    {navLinks.map((link) => (
                        <li key={link.url}>
                            <Link href={link.url} onClick={onNavigate} className="block py-3 font-heading text-3xl font-semibold
                            text-foam hover:text-teal transition-colors duration-300">{link.label}</Link>
                        </li>
                    ))}
                </ul>
                <div className="mt-10">
                    <LinkButton href={CV_PATH} text="Download CV" download icon={LuDownload} iconPosition="left"/>
                </div>
            </div>
        </>
    )
}
