import HeroSection from "@/components/home/hero/HeroSection";
import ServiceSection from "@/components/services/ServiceSection";
import ResumeSection from "@/components/resume/ResumeSection";
import ProjectSection from "@/components/projects/ProjectSection";
import SkillSection from "@/components/skills/SkillSection";
import ContactSection from "@/components/contacts/ContactSection";
import GameSection from "@/components/game/GameSection";

export default function Home() {
  return (
    <main>
      <HeroSection />
      <ServiceSection />
      <ResumeSection />
      <ProjectSection />
      <SkillSection />
      <GameSection />
      <ContactSection />
    </main>
  )
}
