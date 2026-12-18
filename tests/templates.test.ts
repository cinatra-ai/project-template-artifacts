// @vitest-environment node
// THE SHIPPED SKELETONS MEET THE CONTRACT.
//
// Each file under templates/ is a `cinatra.ai/project-template@1` document. The
// rules below restate, for these tests only, the structural rules cinatra main
// enforces on such a document (`validateProjectTemplate` in
// packages/agents/src/project-template-install-gate.ts, over the types of
// packages/sdk-extensions/src/project-template-contract.ts): the format tag,
// stable ids, a non-empty task list with unique ids, dependency edges to known
// tasks without a self-edge or a cycle, integer day offsets with due not before
// start, a well-formed worker reference with one binding per role, and unique
// approval and acceptance ids. The package itself ships no validator: checking
// a template at use is the host's and the agent's work.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import type { ProjectTemplate } from "../src/project-template-model";

const DIR = fileURLToPath(new URL("../templates/", import.meta.url));
const FORMAT_VERSION = "cinatra.ai/project-template@1";
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string => typeof v === "string" && ID.test(v);

function versionOk(v: unknown): boolean {
  if (!isObject(v)) return false;
  if (v.kind === "semver-range") return typeof v.range === "string";
  if (v.kind === "exact") return typeof v.version === "string";
  if (v.kind === "git-ref") return typeof v.ref === "string";
  return false;
}

/** Every violation of the structural rules, as `<path>: <rule>`. */
export function violations(input: unknown): string[] {
  const out: string[] = [];
  if (!isObject(input)) return ["(root): not an object"];
  if (input.formatVersion !== FORMAT_VERSION) out.push("formatVersion: wrong tag");
  if (!isId(input.id)) out.push("id: not a stable token");
  if (typeof input.name !== "string" || input.name.trim() === "") out.push("name: empty");
  if (!isObject(input.anchor) || !isId(input.anchor.id)) out.push("anchor.id: not a stable token");
  const tasks = input.tasks;
  if (!Array.isArray(tasks) || tasks.length === 0) return [...out, "tasks: empty"];

  const ids = new Set<string>();
  tasks.forEach((t, i) => {
    if (!isObject(t)) return void out.push(`tasks[${i}]: not an object`);
    if (!isId(t.id)) out.push(`tasks[${i}].id: not a stable token`);
    else if (ids.has(t.id)) out.push(`tasks[${i}].id: duplicate`);
    else ids.add(t.id);
    if (typeof t.title !== "string" || t.title.trim() === "") out.push(`tasks[${i}].title: empty`);
  });

  const roles = new Map<string, string>();
  const edges = new Map<string, string[]>();
  tasks.forEach((t, i) => {
    if (!isObject(t)) return;
    const at = `tasks[${i}]`;
    const deps: string[] = [];
    if (t.dependsOn !== undefined) {
      if (!Array.isArray(t.dependsOn)) out.push(`${at}.dependsOn: not an array`);
      else {
        t.dependsOn.forEach((d, j) => {
          if (typeof d !== "string" || !ids.has(d)) out.push(`${at}.dependsOn[${j}]: unknown task`);
          else if (d === t.id) out.push(`${at}.dependsOn[${j}]: self edge`);
          else if (deps.includes(d)) out.push(`${at}.dependsOn[${j}]: duplicate`);
          else deps.push(d);
        });
      }
    }
    if (typeof t.id === "string") edges.set(t.id, deps);

    if (t.schedule !== undefined && t.schedule !== null) {
      if (!isObject(t.schedule)) out.push(`${at}.schedule: not an object`);
      else {
        const { startOffsetDays: s, dueOffsetDays: d } = t.schedule;
        if (s !== undefined && s !== null && !Number.isInteger(s)) out.push(`${at}.schedule.startOffsetDays: not an integer`);
        if (d !== undefined && d !== null && !Number.isInteger(d)) out.push(`${at}.schedule.dueOffsetDays: not an integer`);
        if (typeof s === "number" && typeof d === "number" && d < s) out.push(`${at}.schedule: due before start`);
      }
    }

    if (t.worker !== undefined && t.worker !== null) {
      const w = isObject(t.worker) ? t.worker : {};
      if (!isId(w.role)) out.push(`${at}.worker.role: not a stable token`);
      if (typeof w.packageName !== "string" || w.packageName.trim() === "") out.push(`${at}.worker.packageName: empty`);
      if (!versionOk(w.versionConstraint)) out.push(`${at}.worker.versionConstraint: malformed`);
      if (isId(w.role) && typeof w.packageName === "string" && versionOk(w.versionConstraint)) {
        const binding = `${w.packageName} ${JSON.stringify(w.versionConstraint)}`;
        const prev = roles.get(w.role);
        if (prev === undefined) roles.set(w.role, binding);
        else if (prev !== binding) out.push(`${at}.worker.role: bound to more than one package or version`);
      }
    }

    if (t.approval !== undefined && t.approval !== null) {
      if (!isObject(t.approval) || !isId(t.approval.id)) out.push(`${at}.approval.id: not a stable token`);
    }

    if (t.acceptance !== undefined) {
      if (!Array.isArray(t.acceptance)) out.push(`${at}.acceptance: not an array`);
      else {
        const seen = new Set<string>();
        t.acceptance.forEach((c, j) => {
          if (!isObject(c) || !isId(c.id)) out.push(`${at}.acceptance[${j}].id: not a stable token`);
          else if (seen.has(c.id)) out.push(`${at}.acceptance[${j}].id: duplicate`);
          else seen.add(c.id);
          if (isObject(c) && (typeof c.description !== "string" || c.description.trim() === "")) {
            out.push(`${at}.acceptance[${j}].description: empty`);
          }
        });
      }
    }
  });

  // Acyclic: a depth-first walk over the known edges.
  const state = new Map<string, 1 | 2>();
  const visit = (id: string): boolean => {
    state.set(id, 1);
    for (const next of edges.get(id) ?? []) {
      if (state.get(next) === 1) return true;
      if (state.get(next) === undefined && visit(next)) return true;
    }
    state.set(id, 2);
    return false;
  };
  for (const id of edges.keys()) {
    if (state.get(id) === undefined && visit(id)) {
      out.push("tasks: dependency cycle");
      break;
    }
  }
  return out;
}

const read = (name: string): ProjectTemplate => JSON.parse(readFileSync(`${DIR}${name}`, "utf8")) as ProjectTemplate;

describe("the rules are live", () => {
  // A rule that cannot fail proves nothing, so each is fired at a broken copy.
  const base = () => read("release-announcement.json") as unknown as Json & { tasks: Json[] };
  const cases: Array<[string, (t: Json & { tasks: Json[] }) => void, string]> = [
    ["a wrong format tag", (t) => void (t.formatVersion = "cinatra.ai/project-template@2"), "formatVersion: wrong tag"],
    ["a duplicate task id", (t) => void (t.tasks[1]!.id = "kickoff"), "tasks[1].id: duplicate"],
    ["an unknown dependency", (t) => void (t.tasks[1]!.dependsOn = ["nope"]), "tasks[1].dependsOn[0]: unknown task"],
    ["a cycle", (t) => void (t.tasks[0]!.dependsOn = ["announce"]), "tasks: dependency cycle"],
    ["a fractional offset", (t) => void (t.tasks[0]!.schedule = { dueOffsetDays: 1.5 }), "tasks[0].schedule.dueOffsetDays: not an integer"],
    ["due before start", (t) => void (t.tasks[0]!.schedule = { startOffsetDays: 2, dueOffsetDays: 1 }), "tasks[0].schedule: due before start"],
    ["a malformed worker version", (t) => void ((t.tasks[1]!.worker as Json).versionConstraint = { kind: "x" }), "tasks[1].worker.versionConstraint: malformed"],
    ["a task id with a path separator", (t) => void (t.tasks[0]!.id = "a/b"), "tasks[0].id: not a stable token"],
  ];
  for (const [what, breakIt, expected] of cases) {
    it(`refuses ${what}`, () => {
      const t = base();
      breakIt(t);
      expect(violations(t)).toContain(expected);
    });
  }
});

describe("every shipped skeleton", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".json")).sort();

  it("is one of the two first-party templates", () => {
    expect(files).toEqual(["blog-content.json", "release-announcement.json"]);
  });

  for (const file of files) {
    it(`${file} meets the cinatra.ai/project-template@1 contract`, () => {
      const template = read(file);
      expect(violations(template)).toEqual([]);
      expect(`${template.id}.json`).toBe(file);
    });
  }
});

describe("the release announcement skeleton", () => {
  const t = read("release-announcement.json");
  const byId = new Map(t.tasks.map((x) => [x.id, x]));

  it("is four tasks in one chain with their due days before the target date", () => {
    expect(t.anchor.id).toBe("target");
    expect(t.tasks.map((x) => x.id)).toEqual(["kickoff", "blog", "legal", "announce"]);
    expect(byId.get("kickoff")?.dependsOn ?? []).toEqual([]);
    expect(byId.get("blog")?.dependsOn).toEqual(["kickoff"]);
    expect(byId.get("legal")?.dependsOn).toEqual(["blog"]);
    expect(byId.get("announce")?.dependsOn).toEqual(["legal"]);
    expect(t.tasks.map((x) => x.schedule?.dueOffsetDays)).toEqual([-14, -7, -3, 0]);
  });

  it("has one agent task (the launch blog) and one approval gate (legal)", () => {
    expect(t.tasks.filter((x) => x.worker).map((x) => [x.id, x.worker?.packageName])).toEqual([
      ["blog", "@cinatra-ai/blog-pipeline-agent"],
    ]);
    expect(t.tasks.filter((x) => x.approval).map((x) => [x.id, x.approval?.id])).toEqual([["legal", "legal-signoff"]]);
  });
});

describe("the blog content skeleton", () => {
  const t = read("blog-content.json");
  const byId = new Map(t.tasks.map((x) => [x.id, x]));

  it("is four tasks in one chain, without calendar days", () => {
    expect(t.tasks.map((x) => x.id)).toEqual(["review", "draft", "publish", "notify"]);
    expect(byId.get("review")?.dependsOn ?? []).toEqual([]);
    expect(byId.get("draft")?.dependsOn).toEqual(["review"]);
    expect(byId.get("publish")?.dependsOn).toEqual(["draft"]);
    expect(byId.get("notify")?.dependsOn).toEqual(["publish"]);
    for (const task of t.tasks) expect(task.schedule, task.id).toBeUndefined();
  });

  it("has one approval gate first (review) and one agent task behind it (the WordPress draft)", () => {
    expect(t.tasks.filter((x) => x.approval).map((x) => [x.id, x.approval?.id])).toEqual([["review", "publish-review"]]);
    expect(t.tasks.filter((x) => x.worker).map((x) => [x.id, x.worker?.packageName])).toEqual([
      ["draft", "@cinatra-ai/blog-wordpress-publish-agent"],
    ]);
  });
});
