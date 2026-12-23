// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  offsetText,
  parseProjectTemplate,
  taskFields,
  templateFacts,
  templateSummary,
  versionText,
} from "../src/project-template-model";
import { shippedText } from "./props-fixture";

function release() {
  const parsed = parseProjectTemplate(shippedText("release-announcement"));
  if (!parsed.ok) throw new Error(`expected a template, got ${parsed.reason}`);
  return parsed.template;
}

describe("the template read", () => {
  it("reads a shipped skeleton: its name, its anchor and each task", () => {
    const t = release();
    expect(t.name).toBe("Release announcement");
    expect(t.anchorLabel).toBe("Target release date");
    expect(t.tasks.map((x) => x.title)).toEqual([
      "Release kickoff",
      "Draft the launch blog post",
      "Legal sign-off",
      "Announce the release is live",
    ]);
  });

  it("names a dependency by the title of the task it waits for", () => {
    expect(release().tasks[1]?.dependsOn).toEqual(["Release kickoff"]);
  });

  it("names every case it cannot read", () => {
    expect(parseProjectTemplate("{")).toEqual({ ok: false, reason: "not-json" });
    expect(parseProjectTemplate("[]")).toEqual({ ok: false, reason: "not-an-object" });
    expect(parseProjectTemplate(JSON.stringify({ formatVersion: "x", tasks: [] }))).toEqual({
      ok: false,
      reason: "format-version",
    });
    expect(parseProjectTemplate(JSON.stringify({ formatVersion: "cinatra.ai/project-template@1", tasks: [] }))).toEqual({
      ok: false,
      reason: "no-tasks",
    });
  });

  it("reads a very long chain of tasks without running out of stack, and still finds its cycle", () => {
    const count = 50_000;
    const tasks = Array.from({ length: count }, (_, i) => ({
      id: `t${i}`,
      title: `Task ${i}`,
      ...(i > 0 ? { dependsOn: [`t${i - 1}`] } : {}),
    }));
    const chain = { formatVersion: "cinatra.ai/project-template@1", id: "chain", name: "Chain", anchor: { id: "start" }, tasks };
    const read = parseProjectTemplate(JSON.stringify(chain));
    expect(read.ok).toBe(true);
    tasks[0] = { ...tasks[0]!, dependsOn: [`t${count - 1}`] };
    expect(parseProjectTemplate(JSON.stringify(chain))).toEqual({ ok: false, reason: "contract", violations: ["tasks: dependency cycle"] });
  });

  it("refuses a template that breaks the contract, with the rules it breaks", () => {
    const broken = JSON.parse(shippedText("release-announcement")) as { tasks: Array<Record<string, unknown>> };
    broken.tasks[0]!.dependsOn = ["announce"];
    broken.tasks[3]!.schedule = { startOffsetDays: 2, dueOffsetDays: 1 };
    expect(parseProjectTemplate(JSON.stringify(broken))).toEqual({
      ok: false,
      reason: "contract",
      violations: ["tasks[3].schedule: due before start", "tasks: dependency cycle"],
    });
  });
});

describe("the lines a person reads", () => {
  it("states a due day relative to the anchor", () => {
    expect(offsetText(-14, "Target release date")).toBe("14 days before the target release date");
    expect(offsetText(-1, "Target release date")).toBe("1 day before the target release date");
    expect(offsetText(0, "Target release date")).toBe("On the target release date");
    expect(offsetText(2, "Target release date")).toBe("2 days after the target release date");
  });

  it("states each task's due day, dependencies, approval gate and assigned agent", () => {
    const t = release();
    const fields = (i: number) => Object.fromEntries(taskFields(t.tasks[i]!, t.anchorLabel).map((f) => [f.key, f.value]));
    expect(fields(1)).toMatchObject({
      due: "7 days before the target release date",
      dependsOn: "Release kickoff",
      approval: "None",
      worker: "@cinatra-ai/blog-pipeline-agent ^0.1.0, as launch-blog-writer",
    });
    expect(fields(2)).toMatchObject({
      approval: "legal-signoff, approved at the organization level",
      worker: "None: a person does this task",
    });
    expect(fields(0)).toMatchObject({ dependsOn: "No other task" });
  });

  it("draws no line for what a task does not carry", () => {
    const parsed = parseProjectTemplate(shippedText("blog-content"));
    if (!parsed.ok) throw new Error("expected a template");
    const keys = taskFields(parsed.template.tasks[2]!, parsed.template.anchorLabel).map((f) => f.key);
    expect(keys).not.toContain("start");
    expect(keys).not.toContain("acceptance");
    expect(Object.fromEntries(taskFields(parsed.template.tasks[2]!, "x").map((f) => [f.key, f.value])).due).toBe("No due date");
  });

  it("summarizes a template in one line", () => {
    const t = release();
    expect(templateFacts(t)).toBe("Project template · 4 tasks · Dates count from the target release date");
    expect(templateSummary(t)).toBe("Project template · Release announcement · 4 tasks");
  });

  it("reads each version form a worker may name", () => {
    expect(versionText({ kind: "semver-range", range: "^1.0.0" })).toBe("^1.0.0");
    expect(versionText({ kind: "exact", version: "1.2.3" })).toBe("1.2.3");
    expect(versionText({ kind: "git-ref", ref: "main" })).toBe("main");
    expect(versionText({ kind: "other" })).toBeNull();
  });
});
