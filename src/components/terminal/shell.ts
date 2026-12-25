// Pure shell logic: no React, no imports, so `node --test` can run it directly.
export type Dir = { [name: string]: string | Dir };

export interface Result {
    lines: string[];
    cwd: string[];
    error?: boolean;
    clear?: boolean;
    openCv?: boolean;
    exit?: boolean;
}

const HELP: [string, string][] = [
    ["about", "who I am"],
    ["experience", "where I work"],
    ["education", "where I studied"],
    ["skills", "tools I use most"],
    ["projects", "things I've built"],
    ["services", "what I can do for you"],
    ["contact", "how to reach me"],
    ["cv", "open my CV"],
    ["neofetch", "the short version"],
    ["ls, cd, cat, pwd", "look around the files"],
    ["history, clear", "manage this session"],
    ["exit", "close the terminal"],
];

const COMMANDS = ["help", "cv", "neofetch", "ls", "cd", "cat", "pwd", "whoami", "history", "date", "echo", "clear", "exit", "sudo"];

const get = (dir: Dir, name: string) => (Object.hasOwn(dir, name) ? dir[name] : undefined);

export const displayPath = (cwd: string[]) => ["~", ...cwd].join("/");

function resolve(path: string, cwd: string[]): string[] {
    const out = /^[~/]/.test(path) ? [] : [...cwd];
    for (const part of path.replace(/^~/, "").split("/")) {
        if (part === "..") out.pop();
        else if (part && part !== ".") out.push(part);
    }
    return out;
}

function lookup(fs: Dir, path: string[]): string | Dir | undefined {
    let node: string | Dir | undefined = fs;
    for (const part of path) {
        if (node === undefined || typeof node === "string") return undefined;
        node = get(node, part);
    }
    return node;
}

const list = (dir: Dir) =>
    Object.keys(dir).map((name) => (typeof dir[name] === "string" ? name : `${name}/`));

export function run(input: string, cwd: string[], fs: Dir, history: string[]): Result {
    const [cmd = "", ...args] = input.trim().split(/\s+/);
    const ok = (...lines: string[]): Result => ({ lines, cwd });
    const fail = (line: string): Result => ({ lines: [line], cwd, error: true });

    switch (cmd) {
        case "":
            return ok();
        case "help":
            return ok(...HELP.map(([name, what]) => `${name.padEnd(18)}${what}`), "", "Tab completes, Up and Down recall commands, Ctrl+L clears, Esc closes.");
        case "neofetch":
            return ok("@neofetch");
        case "whoami":
            return ok("guest. To find out who I am, type about.");
        case "pwd":
            return ok(["/home/ayush", ...cwd].join("/"));
        case "date":
            return ok(new Date().toString());
        case "echo":
            return ok(args.join(" "));
        case "history":
            return ok(...history.map((h, i) => `${String(i + 1).padStart(4)}  ${h}`));
        case "clear":
            return { lines: [], cwd, clear: true };
        case "exit":
            return { lines: [], cwd: [], exit: true };
        case "cv":
            return { lines: ["Opening my CV in a new tab."], cwd, openCv: true };
        case "sudo":
            return fail("guest is not in the sudoers file. This incident will be reported to the anglerfish.");
        case "ls": {
            const path = args.find((a) => !a.startsWith("-")) ?? ".";
            const node = lookup(fs, resolve(path, cwd));
            if (node === undefined) return fail(`ls: ${path}: No such file or directory`);
            return ok(typeof node === "string" ? path : list(node).join("   "));
        }
        case "cd": {
            const path = args[0] ?? "~";
            const target = resolve(path, cwd);
            const node = lookup(fs, target);
            if (node === undefined) return fail(`cd: ${path}: No such file or directory`);
            if (typeof node === "string") return fail(`cd: ${path}: Not a directory`);
            return { lines: [], cwd: target };
        }
        case "cat": {
            if (!args.length) return fail("cat: name a file to read, for example: cat about.txt");
            const lines: string[] = [];
            for (const path of args) {
                const node = lookup(fs, resolve(path, cwd));
                if (node === undefined) return fail(`cat: ${path}: No such file or directory`);
                if (typeof node !== "string") return fail(`cat: ${path}: Is a directory`);
                lines.push(...node.split("\n"));
            }
            return ok(...lines);
        }
    }

    // every file and folder in ~ doubles as a command: `about`, `projects`, ...
    const node = get(fs, `${cmd}.txt`) ?? get(fs, cmd);
    if (typeof node === "string") return ok(...node.split("\n"));
    if (node) return ok(...Object.values(node).filter((f) => typeof f === "string").join("\n\n").split("\n"));
    return fail(`${cmd}: command not found. Type help to see what works.`);
}

/** Tab completion: the new input, plus the candidates when it is ambiguous. */
export function complete(input: string, cwd: string[], fs: Dir): { input: string; options: string[] } {
    const word = input.match(/\S*$/)![0];
    const head = input.slice(0, input.length - word.length);
    let prefix = word;
    let names: string[];
    if (!head.trim()) {
        names = [...COMMANDS, ...Object.keys(fs).filter((n) => n !== "cv.pdf").map((n) => n.replace(/\.txt$/, ""))];
    } else {
        prefix = word.slice(word.lastIndexOf("/") + 1);
        const dir = lookup(fs, resolve(word.slice(0, word.length - prefix.length), cwd));
        names = dir && typeof dir !== "string" ? list(dir) : [];
    }
    const options = names.filter((n) => n.startsWith(prefix)).sort();
    if (!options.length) return { input, options };
    let common = options[0];
    while (!options.every((o) => o.startsWith(common))) common = common.slice(0, -1);
    const done = options.length === 1 && !common.endsWith("/") ? " " : "";
    return { input: input.slice(0, input.length - prefix.length) + common + done, options };
}
