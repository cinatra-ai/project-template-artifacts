// @vitest-environment node
// THE SHIPPED SKELETONS MEET THE CONTRACT.
//
// Each file under templates/ is a `cinatra.ai/project-template@1` document. The
// package's own read (`templateContractViolations`, which `parseProjectTemplate`
// applies) holds the structural rules the application enforced on such a
// document at install (`validateProjectTemplate` in cinatra main, over the
// types of the SDK's project template contract): the format tag, stable ids, a
// non-empty task list with unique ids, dependency edges to known tasks without
// a self-edge or a cycle, integer day offsets with due not before start, a
// well-formed worker reference with one binding per role, and unique approval
// and acceptance ids. Each rule is fired at a broken copy below.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { templateContractViolations as violations, type ProjectTemplate } from "../src/project-template-model";

const DIR = fileURLToPath(new URL("../templates/", import.meta.url));

type Json = Record<string, unknown>;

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
    ["a self edge", (t) => void (t.tasks[1]!.dependsOn = ["blog"]), "tasks[1].dependsOn[0]: self edge"],
    ["a repeated dependency", (t) => void (t.tasks[2]!.dependsOn = ["blog", "blog"]), "tasks[2].dependsOn[1]: duplicate"],
    ["an empty template name", (t) => void (t.name = " "), "name: empty"],
    ["an anchor without a stable id", (t) => void (t.anchor = { id: "" }), "anchor.id: not a stable token"],
    ["an empty task title", (t) => void (t.tasks[0]!.title = ""), "tasks[0].title: empty"],
    ["an approval without a stable id", (t) => void (t.tasks[2]!.approval = { id: "a b" }), "tasks[2].approval.id: not a stable token"],
    ["one role bound to two packages", (t) => void (t.tasks[0]!.worker = { ...(t.tasks[1]!.worker as Json), packageName: "@cinatra-ai/other-agent" }), "tasks[1].worker.role: bound to more than one package or version"],
    ["one role bound to two exact versions that carry the same stray range", (t) => {
      const worker = t.tasks[1]!.worker as Json;
      t.tasks[0]!.worker = { ...worker, versionConstraint: { kind: "exact", version: "1.0.0", range: "^1.0.0" } };
      t.tasks[1]!.worker = { ...worker, versionConstraint: { kind: "exact", version: "2.0.0", range: "^1.0.0" } };
    }, "tasks[1].worker.role: bound to more than one package or version"],
    ["two tasks with one approval id", (t) => void (t.tasks[0]!.approval = { id: "legal-signoff" }), "tasks[2].approval.id: duplicate"],
    ["two acceptance entries with one id", (t) => void (t.tasks[0]!.acceptance = [{ id: "a", description: "x" }, { id: "a", description: "y" }]), "tasks[0].acceptance[1].id: duplicate"],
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
