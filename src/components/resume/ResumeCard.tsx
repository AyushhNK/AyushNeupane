interface ResumeCardProps {
    role: string;
    date: string;
    description: string;
    current?: boolean;
}

export default function ResumeCard({role, date, description, current}: ResumeCardProps) {
    return (
        <li className="relative pl-8 pb-10 border-l border-foam/15 last:border-transparent last:pb-0">
            <span className={`absolute -left-[6px] top-1.5 w-[11px] h-[11px] rounded-full border-2
                ${current ? "border-brass bg-brass shadow-[0_0_14px_rgba(230,185,77,0.8)]" : "border-teal bg-abyss"}`} />
            <p className={`text-sm font-semibold tabular-nums ${current ? "text-brass" : "text-teal"}`}>{date}</p>
            <h3 className="font-heading mt-1 text-xl sm:text-2xl font-semibold text-foam leading-snug">{role}</h3>
            <p className="mt-1 text-mist">{description}</p>
        </li>
    )
}
