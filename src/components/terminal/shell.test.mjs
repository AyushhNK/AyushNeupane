// node --test src/components/terminal/shell.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { complete, run } from "./shell.ts";

const fs = { "about.txt": "hi", "education.txt": "e", "experience.txt": "x", projects: { "a.txt": "A", "b.txt": "B" } };
const sh = (input, cwd = []) => run(input, cwd, fs, []);

test("run", () => {
    assert.deepEqual(sh("about").lines, ["hi"]);
    assert.deepEqual(sh("projects").lines, ["A", "", "B"]);
    assert.deepEqual(sh("cd projects/").cwd, ["projects"]);
    assert.deepEqual(sh("cd ../..", ["projects"]).cwd, []);
    assert.deepEqual(sh("cat ../about.txt a.txt", ["projects"]).lines, ["hi", "A"]);
    assert.deepEqual(sh("cat ~/about.txt", ["projects"]).lines, ["hi"]);
    assert.deepEqual(sh("ls -la").lines, ["about.txt   education.txt   experience.txt   projects/"]);
    for (const bad of ["constructor", "cat constructor", "cat projects", "cd about.txt", "cd nope", "nope"])
        assert.equal(sh(bad).error, true, bad);
    assert.deepEqual(sh("   ").lines, []);
    assert.equal(sh("exit").exit, true);
});

test("complete", () => {
    assert.equal(complete("ab", [], fs).input, "about ");
    assert.deepEqual(complete("e", [], fs).options, ["echo", "education", "exit", "experience"]);
    assert.equal(complete("cat pro", [], fs).input, "cat projects/");
    assert.equal(complete("cat projects/a", [], fs).input, "cat projects/a.txt ");
    assert.equal(complete("cat zzz", [], fs).input, "cat zzz");
});
