import { DiPython } from "react-icons/di";
import Header from "../general/Header";
import { SiApachekafka, SiDjango, SiExpress, SiReact } from "react-icons/si";

export const skills = [
    { name: "Django", icon: <SiDjango/>, skillLevel: 90 },
    { name: "Express.js", icon: <SiExpress/>, skillLevel: 90 },
    { name: "Python", icon: <DiPython/>, skillLevel: 85 },
    { name: "React", icon: <SiReact/>, skillLevel: 80 },
    { name: "Apache Kafka", icon: <SiApachekafka/>, skillLevel: 80 },
]

export default function SkillSection() {
    return (
        <section id="skills" className="max-w-6xl mx-auto px-6">
            <Header title="Skills" lede="The tools I reach for most, and how comfortable I am with each." />
            <ul className="grid md:grid-cols-2 gap-x-16 gap-y-8">
                {skills.map((skill) => (
                    <li key={skill.name}>
                        <div className="flex items-center gap-3">
                            <span className="text-2xl text-teal">{skill.icon}</span>
                            <span className="font-heading text-xl font-semibold text-foam">{skill.name}</span>
                            <span className="ml-auto text-brass font-semibold tabular-nums">{skill.skillLevel}%</span>
                        </div>
                        <div className="mt-3 h-1.5 rounded-full bg-foam/10" role="meter" aria-label={skill.name}
                            aria-valuenow={skill.skillLevel} aria-valuemin={0} aria-valuemax={100}>
                            <div className="h-full rounded-full bg-linear-to-r from-teal/60 to-teal"
                                style={{ width: `${skill.skillLevel}%` }} />
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    )
}
