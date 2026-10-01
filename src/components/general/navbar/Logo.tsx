import Link from "next/link";
import { GiSeaDragon } from "react-icons/gi";


export default function Logo() {
    return (
        <Link href="#home" className="flex items-center gap-2.5" aria-label="Ayush Neupane, back to top">
            <span className="w-10 h-10 rounded-full grid place-items-center border-2 border-brass/80 text-brass">
                <GiSeaDragon size={20}/>
            </span>
            <span className="font-heading text-foam font-bold text-xl hidden sm:block">Ayush Neupane</span>
        </Link>
    )
}
