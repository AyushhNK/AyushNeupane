import type { Metadata } from "next";
import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/general/navbar/Navbar";
import Footer from "@/components/general/Footer";
import ScrollToTop from "@/components/general/ScrollToTop";
import CursorBubbles from "@/components/general/CursorBubbles";
import DepthGauge from "@/components/general/DepthGauge";
import OceanScene from "@/components/three/OceanScene";
import Terminal from "@/components/terminal/Terminal";

const plex = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
});

export const metadata: Metadata = {
  title: "Ayush Neupane — Backend Developer",
  description: "Ayush Neupane Khatri's Portfolio - Backend Developer specializing in Django and .NET. Explore projects, skills, and contact information showcasing expertise in building robust web applications.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${plex.className} ${bricolage.variable} antialiased bg-[#1d6b80] text-foam`}
      >
        <OceanScene />
        <CursorBubbles />
        <DepthGauge />
        <Navbar />

        {children}
        <Footer />
        <ScrollToTop/>
        <Terminal />
      </body>
    </html>
  );
}
