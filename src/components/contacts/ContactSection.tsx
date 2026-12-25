import Link from "next/link"
import { FaEnvelope, FaMapMarkerAlt, FaPhone } from "react-icons/fa"
import { LuSend } from "react-icons/lu"

export const contactInfo=[
    {
        icon:<FaEnvelope className="w-5 h-5"/>,
        title:"Email",
        value:"neupaneayush3@gmail.com",
        link:"mailto:neupaneayush3@gmail.com",
    },
    {
        icon:<FaPhone className="w-5 h-5"/>,
        title:"Phone",
        value:"(+977) 9744388789",
        link:"tel:+9779744388789",
    },
    {
        icon:<FaMapMarkerAlt className="w-5 h-5"/>,
        title:"Location",
        value:"Bafal, Kathmandu, Nepal",
        link:"https://maps.google.com/?q=Bafal, Kathmandu, Nepal"
    },
]
export default function ContactSection() {
    const inputStyles="px-4 py-3.5 bg-abyss/40 border border-foam/10 focus:border-teal/60 outline-none rounded-lg w-full text-foam placeholder:text-mist/60 transition-colors duration-300"
    return (
        <section id="contact" className="max-w-6xl mx-auto px-6 pt-36 pb-28">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
                <div>
                    <h2 className="font-heading text-4xl md:text-6xl font-bold text-foam leading-[1.02]"
                        style={{ fontVariationSettings: '"opsz" 96, "wdth" 90' }}>
                        You&apos;ve reached the bottom. Let&apos;s talk.
                    </h2>
                    <p className="mt-6 text-mist text-lg leading-relaxed max-w-md">
                        I&apos;m open to new projects, ideas and roles. Send a message, or reach me directly below.
                    </p>
                    <ul className="mt-10 space-y-2">
                        {contactInfo.map((item)=>(
                            <li key={item.title}>
                                <Link href={item.link} className="group flex items-center gap-4 py-2">
                                    <span className="h-11 w-11 rounded-full border border-teal/25 text-teal grid place-items-center
                                    transition-colors group-hover:bg-teal group-hover:text-abyss">
                                        {item.icon}
                                    </span>
                                    <span>
                                        <span className="block text-sm text-mist">{item.title}</span>
                                        <span className="block text-foam group-hover:text-teal transition-colors">{item.value}</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
                <form className="hud-frame glass-panel rounded-2xl p-6 sm:p-8 grid gap-4 self-start">
                    <label className="sr-only" htmlFor="c-name">Your name</label>
                    <input id="c-name" type="text" placeholder="Your name" className={inputStyles} required/>
                    <label className="sr-only" htmlFor="c-email">Your email</label>
                    <input id="c-email" type="email" placeholder="Your email" className={inputStyles} required/>
                    <label className="sr-only" htmlFor="c-subject">Subject</label>
                    <input id="c-subject" type="text" placeholder="Subject" className={inputStyles} required/>
                    <label className="sr-only" htmlFor="c-message">Message</label>
                    <textarea id="c-message" placeholder="Message" required className={`${inputStyles} resize-none`} rows={5}/>
                    <button className="mt-2 w-full bg-brass hover:bg-[#f0c962] text-abyss font-semibold py-4
                        rounded-full transition-colors flex items-center justify-center gap-2 cursor-pointer
                        shadow-[0_8px_30px_-12px_rgba(230,185,77,0.8)]">
                        <LuSend size={18}/>
                        Send message
                    </button>
                </form>
            </div>
        </section>
    )
}
