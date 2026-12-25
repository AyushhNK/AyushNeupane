import Image from "next/image";
import Header from "../general/Header";

export const services = [
    {
        name: "Backend development",
        icon: "/images/s4.png",
        description: "Robust, scalable web applications and APIs built with modern technologies to bring your ideas to life.",
    },
    {
        name: "Real-time systems",
        icon: "/images/s3.png",
        description: "Event-driven services that keep data and people in sync the moment something changes.",
    },
    {
        name: "System design",
        icon: "/images/s5.png",
        description: "Efficient architectures that meet your business needs and stay reliable as load grows.",
    },
    {
        name: "Design and creative",
        icon: "/images/s2.png",
        description: "Clean, visually appealing interfaces that capture your brand and resonate with your audience.",
    },
]

export default function ServiceSection() {
    return (
        <section id="services" className="max-w-6xl mx-auto px-6">
            <Header title="What I offer" lede="Most of my work happens behind the interface — where requests are handled, data is kept and systems talk to each other." />
            <ul className="grid md:grid-cols-2 border-t border-foam/10">
                {services.map((service, index) => (
                    <li key={service.name} className={`flex gap-5 py-8 border-b border-foam/10 md:px-6
                        ${index % 2 === 0 ? "md:border-r md:pl-0" : "md:pr-0"}`}>
                        <Image src={service.icon} alt="" width={48} height={48} className="shrink-0 w-12 h-12 object-contain"/>
                        <div>
                            <h3 className="font-heading text-2xl font-semibold text-foam">{service.name}</h3>
                            <p className="mt-2 text-mist leading-relaxed">{service.description}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    )
}
