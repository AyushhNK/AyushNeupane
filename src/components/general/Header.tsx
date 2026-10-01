
interface HeaderProps {
    title:string,
    lede?:string,
    as?:"h1" | "h2",
}

export default function Header({title, lede, as:Tag = "h2"}:HeaderProps) {
    return (
        <div className="pt-28 pb-12 md:pt-36 md:pb-14 max-w-2xl">
            <Tag className="font-heading font-bold text-foam text-4xl md:text-5xl leading-[1.05]">
                {title}
            </Tag>
            {lede && <p className="mt-4 text-mist text-lg leading-relaxed">{lede}</p>}
        </div>
    )
}
