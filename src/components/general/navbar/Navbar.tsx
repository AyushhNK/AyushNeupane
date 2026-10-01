"use client";
import { LuDownload, LuMenu, LuX } from "react-icons/lu";
import LinkButton from "../LinkButton";
import Logo from "./Logo";
import Link from "next/link";
import MobileNav from "./MobileNav";
import { useEffect, useState } from "react";

export const navLinks = [
    {url:"#services", label:"Services"},
    {url:"#resume", label:"Resume"},
    {url:"#projects", label:"Projects"},
    {url:"#skills", label:"Skills"},
    {url:"#contact", label:"Contact"},
]

export const CV_PATH = "/documents/Ayush_Neupane_CV.pdf";

export default function Navbar() {
    const [navOpen, setNavOpen] = useState(false);
    const [navBackground, setNavBackground] = useState(false);

    useEffect(() => {
        const navHandle = () => setNavBackground(window.scrollY > 90);
        window.addEventListener("scroll", navHandle, { passive: true });
        return () => {
            window.removeEventListener("scroll", navHandle);
        }
    }, [])
    return (
        <nav className={`fixed top-0 z-50 w-full transition-colors duration-300 ${navBackground ? "bg-abyss/70 backdrop-blur-md border-b border-foam/5" : ""}`}>
            <div className="h-18 max-w-6xl mx-auto px-6 flex items-center justify-between">
                <Logo />

                <ul className="hidden lg:flex gap-9">
                    {navLinks.map((link) => (
                        <li key={link.url}>
                            <Link className="text-foam/80 hover:text-teal font-medium transition-colors duration-300" href={link.url}>{link.label}</Link>
                        </li>
                    ))}
                </ul>

                <div className="hidden lg:block">
                    <LinkButton href={CV_PATH} text="Download CV" download icon={LuDownload} iconPosition="left" variant="ghost"/>
                </div>
                <button
                onClick={()=>setNavOpen(!navOpen)}
                aria-label={navOpen ? "Close menu" : "Open menu"}
                aria-expanded={navOpen}
                className="w-8 h-8 cursor-pointer text-foam relative z-100 lg:hidden">
                    {navOpen ? <LuX size={30}/> : <LuMenu size={30}/>}
                </button>
                <MobileNav navOpen={navOpen} onNavigate={() => setNavOpen(false)} />
            </div>
        </nav>
    )
}
