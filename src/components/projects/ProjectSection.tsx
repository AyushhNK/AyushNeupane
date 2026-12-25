import Header from "../general/Header";
import ProjectCard from "./projectCard";

export const projects = [
    {
        title: "Service Provider Platform",
        description: "Connects service providers with customers, with service listings, bookings and payments.",
        imagePath: "/images/proj1.jpg",
    },
    {
        title: "Korean Color Analysis App",
        description: "Personalized fashion recommendations based on Korean color theory, matching users' features to outfits from Amazon.",
        imagePath: "/images/proj2.jpg",
    },
    {
        title: "Sales and Finance Management System",
        description: "Manages sales, inventory and financial transactions, with real-time insight into day-to-day operations.",
        imagePath: "/images/proj5.jpg",
    },
    {
        title: "E-Commerce Platform",
        description: "Browse and buy products, manage a cart and track orders, with product search, reviews and secure payments.",
        imagePath: "/images/proj4.jpg",
    },
]

export default function ProjectSection() {
    return (
        <section id="projects" className="max-w-6xl mx-auto px-6">
            <Header title="Selected projects" lede="Platforms and systems I've designed and built end to end." />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {projects.map((project) => (
                    <ProjectCard key={project.title} {...project} />
                ))}
            </div>
        </section>
    )
}
