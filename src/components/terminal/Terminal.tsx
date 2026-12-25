"use client";
import { IBM_Plex_Mono } from "next/font/google";
import { Fragment, KeyboardEvent, useEffect, useRef, useState } from "react";
import { LuTerminal, LuX } from "react-icons/lu";
import { contactInfo } from "../contacts/ContactSection";
import { CV_PATH } from "../general/navbar/Navbar";
import { projects } from "../projects/ProjectSection";
import { education, experience } from "../resume/ResumeSection";
import { services } from "../services/ServiceSection";
import { skills } from "../skills/SkillSection";
import { complete, Dir, displayPath, run } from "./shell";

const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"] });

const GITHUB = "https://github.com/AyushhNK";

// Lines starting with "# " render as headings. Content comes from the page
// sections, so editing a section updates the terminal too.
const resume = (items: typeof education) =>
    items.map((r) => `# ${r.role}\n${r.description}\n${r.date}`).join("\n\n");

const slug = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const files: Dir = {
    "about.txt": [
        "# Ayush Neupane",
        "Backend developer in Kathmandu, Nepal.",
        "",
        "I build the parts of software you never see: APIs, data pipelines and",
        "real-time systems in Django, Express and Kafka. I also work in React",
        "when a project needs its interface built too.",
    ].join("\n"),
    "experience.txt": resume(experience),
    "education.txt": resume(education),
    "skills.txt": skills
        .map((s) => `${s.name.padEnd(14)}[${"=".repeat(Math.round(s.skillLevel / 10)).padEnd(10, ".")}] ${s.skillLevel}%`)
        .join("\n"),
    "services.txt": services.map((s) => `# ${s.name}\n${s.description}`).join("\n\n"),
    "contact.txt": [...contactInfo, { title: "GitHub", value: GITHUB }]
        .map((c) => `${c.title.padEnd(10)}${c.value}`)
        .join("\n"),
    "cv.pdf": "This is a PDF. Type cv to open it.",
    projects: Object.fromEntries(projects.map((p) => [`${slug(p.title)}.txt`, `# ${p.title}\n${p.description}`])),
};

const FISH = String.raw`
             .--( * )
            /
       _.--'---._
    .-'          '-.    /|
   /  (O)           \__/ |
  |          )))      _  |
   \VvVvV            / \ |
    )               /   \|
   /^.^.^        _.'
    '-._______.-'
         \_/`.slice(1);

const facts = [
    ["Role", "Backend Developer"],
    ["Base", "Kathmandu, Nepal"],
    ["Stack", skills.map((s) => s.name).join(", ")],
    ["Degree", "BSc CSIT, Tribhuvan University"],
    ["GitHub", GITHUB],
];

const LINK = /(https?:\/\/\S+|[\w.]+@[\w.]+\.\w+)/;

function Line({ text }: { text: string }) {
    if (text === "@neofetch") return <Neofetch />;
    if (text.startsWith("# ")) return <div className="font-semibold text-brass">{text.slice(2)}</div>;
    return (
        <div className="min-h-[1.6em]">
            {text.split(LINK).map((part, i) =>
                i % 2 ? (
                    <a key={i} href={part.startsWith("http") ? part : `mailto:${part}`} target="_blank" rel="noopener noreferrer"
                        className="text-teal underline underline-offset-4 decoration-teal/40 hover:decoration-teal">{part}</a>
                ) : (
                    <Fragment key={i}>{part}</Fragment>
                )
            )}
        </div>
    );
}

function Neofetch() {
    return (
        <div className="flex items-center gap-6 py-2">
            <pre aria-hidden="true" className={`${mono.className} hidden md:block leading-[1.25] text-teal`}>{FISH}</pre>
            <dl className="min-w-0">
                {facts.map(([name, value]) => (
                    <div key={name} className="flex">
                        <dt className="w-[9ch] shrink-0 text-brass">{name}</dt>
                        <dd className="min-w-0"><Line text={value} /></dd>
                    </div>
                ))}
            </dl>
        </div>
    );
}

function Prompt({ cwd }: { cwd: string[] }) {
    return (
        <span className="shrink-0">
            <span className="text-teal">guest@ayush</span>
            <span className="text-mist">:</span>
            <span className="text-brass">{displayPath(cwd)}</span>
            <span className="text-mist">$&nbsp;</span>
        </span>
    );
}

interface Entry {
    cwd: string[];
    input: string;
    lines: string[];
    error?: boolean;
}

const welcome: Entry = { cwd: [], input: "neofetch", lines: ["@neofetch", "Type help to see every command."] };

export default function Terminal() {
    const [open, setOpen] = useState(false);
    const [entries, setEntries] = useState<Entry[]>([welcome]);
    const [cwd, setCwd] = useState<string[]>([]);
    const [input, setInput] = useState("");
    const [history, setHistory] = useState<string[]>([]);
    const [cursor, setCursor] = useState(0); // history position; history.length = new line
    const screenRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const screen = screenRef.current;
        if (screen) screen.scrollTop = screen.scrollHeight;
    }, [entries, open]);

    useEffect(() => {
        const toggle = (e: globalThis.KeyboardEvent) => {
            if (e.repeat) return;
            // e.code, not e.key: Option+T types a symbol on a Mac
            if (e.ctrlKey && e.altKey && e.code === "KeyT") {
                e.preventDefault();
                setOpen((o) => !o);
            } else if (e.key.toLowerCase() === "t" && !e.ctrlKey && !e.altKey && !e.metaKey
                && !(e.target as HTMLElement).matches?.("input, textarea")) {
                e.preventDefault(); // keep the "t" out of the prompt
                setOpen(true);
            }
        };
        window.addEventListener("keydown", toggle);
        return () => window.removeEventListener("keydown", toggle);
    }, []);

    useEffect(() => {
        if (!open) return;
        const previous = document.activeElement as HTMLElement | null;
        inputRef.current?.focus({ preventScroll: true });
        return () => previous?.focus({ preventScroll: true });
    }, [open]);

    const submit = (command: string) => {
        const past = command.trim() ? [...history, command.trim()] : history;
        const result = run(command, cwd, files, past);
        setEntries(result.exit ? [welcome] : result.clear ? [] : [...entries, { cwd, input: command, lines: result.lines, error: result.error }]);
        setCwd(result.cwd);
        setHistory(past);
        setCursor(past.length);
        setInput("");
        if (result.exit) setOpen(false);
        if (result.openCv) window.open(CV_PATH, "_blank", "noopener");
    };

    const recall = (position: number) => {
        const next = Math.max(0, Math.min(position, history.length));
        setCursor(next);
        setInput(history[next] ?? "");
    };

    const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") {
            e.preventDefault();
            submit(input);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            recall(cursor - 1);
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            recall(cursor + 1);
        } else if (e.key === "Tab" && !e.shiftKey && input.trim()) {
            // on an empty line Tab still moves focus, so keyboard users can leave
            const result = complete(input, cwd, files);
            if (!result.options.length) return;
            e.preventDefault();
            if (result.input === input && result.options.length > 1) {
                setEntries([...entries, { cwd, input, lines: [result.options.join("   ")] }]);
            }
            setInput(result.input);
        } else if (e.ctrlKey && e.key === "l") {
            e.preventDefault();
            setEntries([]);
        } else if (e.ctrlKey && e.key === "c" && e.currentTarget.selectionStart === e.currentTarget.selectionEnd) {
            e.preventDefault();
            setEntries([...entries, { cwd, input: `${input}^C`, lines: [] }]);
            setInput("");
            setCursor(history.length);
        }
    };

    return (
        <>
            {/* stays mounted behind the window so focus can return to it on close */}
            <button onClick={() => setOpen(true)} aria-label="Open terminal" aria-expanded={open} tabIndex={open ? -1 : 0}
                title="Open terminal (T)"
                className="fixed bottom-4 right-4 z-40 w-12 h-12 rounded-full grid place-items-center cursor-pointer
                    bg-abyss/80 backdrop-blur-md border border-brass/40 text-brass hover:border-brass transition-colors duration-300">
                <LuTerminal size={20} />
            </button>
            {open && (
            <div
                role="dialog"
                aria-label="Terminal"
                onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
                className="fixed bottom-4 right-4 z-60 w-[min(42rem,calc(100vw-2rem))] transition duration-200
                    starting:opacity-0 starting:translate-y-4 motion-reduce:transition-none"
            >
                <div className="hud-frame">
                    <div className={`${mono.className} rounded-2xl overflow-hidden border border-foam/10 bg-abyss text-base sm:text-sm leading-[1.6]
                        text-foam/90 transition-colors duration-300 focus-within:border-teal/50 shadow-[0_12px_60px_-12px_rgba(0,0,0,0.7)]`}>
                        <div className="flex items-center justify-between pl-4 pr-2 py-1.5 bg-trench text-sm text-mist">
                            guest@ayush: {displayPath(cwd)}
                            <button onClick={() => setOpen(false)} aria-label="Close terminal"
                                className="p-1.5 rounded-md hover:text-teal transition-colors cursor-pointer">
                                <LuX size={16} />
                            </button>
                        </div>
                        <div
                            ref={screenRef}
                            onClick={() => {
                                if (window.getSelection()?.isCollapsed) inputRef.current?.focus({ preventScroll: true });
                            }}
                            className="h-[min(24rem,60svh)] overflow-y-auto p-4 cursor-text [scrollbar-width:thin] [scrollbar-color:var(--color-trench)_transparent]"
                        >
                            <div role="log" aria-label="Terminal output">
                                {entries.map((entry, i) => (
                                    <div key={i} className="mb-3 whitespace-pre-wrap break-words">
                                        <div className="break-all"><Prompt cwd={entry.cwd} />{entry.input}</div>
                                        <div className={entry.error ? "text-[#ff8fa6]" : ""}>
                                            {entry.lines.map((line, j) => <Line key={j} text={line} />)}
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="flex">
                                <Prompt cwd={cwd} />
                                <input
                                    ref={inputRef}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={onKeyDown}
                                    aria-label="Terminal command"
                                    autoComplete="off"
                                    autoCapitalize="off"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    enterKeyHint="go"
                                    className="flex-1 min-w-0 bg-transparent outline-none! caret-teal [caret-shape:block]"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            )}
        </>
    );
}
