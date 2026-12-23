// THE TEMPLATE FORM — the data shape of a Cinatra project template item, and
// the one read that turns the stored JSON into the lines a person sees.
//
// The content of an item is a `cinatra.ai/project-template@1` document, the
// typed project template of the extension SDK
// (`@cinatra-ai/sdk-extensions/project-template-contract`): a named date anchor
// and the tasks, each with its title, its description, the tasks it waits for,
// its due day counted from the anchor, an optional approval gate and the agent
// that does its work. The types below are a LOCAL STRUCTURAL COPY of that
// contract, declared here and not imported, because the SDK does not resolve
// from a standalone extension repository.
//
// THIS MODULE HOLDS DATA SHAPE AND NOTHING ELSE. It does not set a project up,
// compute a date, order or start a task, or decide anything about one: that is
// the project manager agent's work. It reads the stored JSON and names, never
// guesses, every case where it cannot: pure, total and never throwing. A
// template that breaks the contract is one such case: the read refuses it with
// the rules it breaks (`templateContractViolations`), the same structural rules
// the application enforced on a template at install.

/** The content form of a project template item. */
export const PROJECT_TEMPLATE_MIME = "application/vnd.cinatra.project-template+json";

/** The object type of a project template item. */
export const PROJECT_TEMPLATE_OBJECT_TYPE = "@cinatra-ai/project-template-artifacts:project-template";

/** The format tag every template carries (the SDK's
 * `PROJECT_TEMPLATE_FORMAT_VERSION`). */
export const PROJECT_TEMPLATE_FORMAT_VERSION = "cinatra.ai/project-template@1";

// ---- The contract shape (structural copy of the SDK types) ----------------

export type VersionConstraint =
  | { kind: "semver-range"; range: string }
  | { kind: "exact"; version: string }
  | { kind: "git-ref"; ref: string };

export type WorkerAgentRef = {
  role: string;
  packageName: string;
  versionConstraint: VersionConstraint;
};

export type ApprovalGate = { id: string; assigneeRole?: string | null };

export type AcceptanceCheck = { id: string; description: string };

export type TaskSchedule = { startOffsetDays?: number | null; dueOffsetDays?: number | null };

export type ProjectTemplateTask = {
  id: string;
  title: string;
  body?: string | null;
  dependsOn?: string[];
  schedule?: TaskSchedule;
  worker?: WorkerAgentRef | null;
  approval?: ApprovalGate | null;
  acceptance?: AcceptanceCheck[];
};

export type ProjectTemplateAnchor = { id: string; label?: string | null };

export type ProjectTemplate = {
  formatVersion: string;
  id: string;
  name: string;
  anchor: ProjectTemplateAnchor;
  tasks: ProjectTemplateTask[];
};

// ---- The read ---------------------------------------------------------------

/** One task as the display draws it. A field the template does not carry is
 * null or empty. */
export interface TemplateTaskView {
  id: string;
  title: string;
  description: string | null;
  /** The titles of the tasks this one waits for, in the order written. */
  dependsOn: string[];
  startOffsetDays: number | null;
  dueOffsetDays: number | null;
  approval: { id: string; assigneeRole: string | null } | null;
  worker: { role: string | null; packageName: string; version: string | null } | null;
  acceptance: string[];
}

export interface TemplateView {
  id: string | null;
  name: string;
  anchorLabel: string;
  tasks: TemplateTaskView[];
}

export type TemplateParseReason = "not-json" | "not-an-object" | "format-version" | "no-tasks" | "contract";

export type TemplateParse =
  | { ok: true; template: TemplateView }
  | { ok: false; reason: Exclude<TemplateParseReason, "contract"> }
  | { ok: false; reason: "contract"; violations: string[] };

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** A text field as stored, or null when it holds nothing usable. */
function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function dayOffset(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) ? value : null;
}

/** The version a worker reference names, as written. */
export function versionText(value: unknown): string | null {
  if (!isObject(value)) return null;
  if (value.kind === "semver-range") return text(value.range);
  if (value.kind === "exact") return text(value.version);
  if (value.kind === "git-ref") return text(value.ref);
  return null;
}

// ---- The contract ------------------------------------------------------------

/** A stable id: a letter or a digit, then letters, digits, `.`, `_` and `-`
 * (the SDK's `PROJECT_TEMPLATE_ID_PATTERN`). */
const STABLE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const isStableId = (value: unknown): value is string => typeof value === "string" && STABLE_ID.test(value);

function versionConstraintOk(value: unknown): boolean {
  if (!isObject(value)) return false;
  if (value.kind === "semver-range") return typeof value.range === "string";
  if (value.kind === "exact") return typeof value.version === "string";
  if (value.kind === "git-ref") return typeof value.ref === "string";
  return false;
}

/**
 * Every rule of the `cinatra.ai/project-template@1` contract a value breaks, as
 * `<path>: <rule>`, in a fixed order; empty when it meets the contract. These
 * are the structural rules the application enforced on a template at install:
 * the format tag, stable ids, a non-empty task list with unique ids, dependency
 * edges to known tasks without a self-edge, a repeat or a cycle, whole day
 * offsets with due not before start, a well-formed worker reference with one
 * binding per role (compared by the field its constraint's kind names), approval
 * ids unique across the template and acceptance ids unique within a task. Pure
 * and total, also for a very long chain of tasks.
 */
export function templateContractViolations(input: unknown): string[] {
  const out: string[] = [];
  if (!isObject(input)) return ["(root): not an object"];
  if (input.formatVersion !== PROJECT_TEMPLATE_FORMAT_VERSION) out.push("formatVersion: wrong tag");
  if (!isStableId(input.id)) out.push("id: not a stable token");
  if (typeof input.name !== "string" || input.name.trim() === "") out.push("name: empty");
  if (!isObject(input.anchor) || !isStableId(input.anchor.id)) out.push("anchor.id: not a stable token");
  const tasks = input.tasks;
  if (!Array.isArray(tasks) || tasks.length === 0) return [...out, "tasks: empty"];

  const ids = new Set<string>();
  tasks.forEach((t, i) => {
    if (!isObject(t)) return void out.push(`tasks[${i}]: not an object`);
    if (!isStableId(t.id)) out.push(`tasks[${i}].id: not a stable token`);
    else if (ids.has(t.id)) out.push(`tasks[${i}].id: duplicate`);
    else ids.add(t.id);
    if (typeof t.title !== "string" || t.title.trim() === "") out.push(`tasks[${i}].title: empty`);
  });

  const roles = new Map<string, string>();
  const approvals = new Set<string>();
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
        if (typeof s === "number" && Number.isFinite(s) && typeof d === "number" && Number.isFinite(d) && d < s) {
          out.push(`${at}.schedule: due before start`);
        }
      }
    }

    if (t.worker !== undefined && t.worker !== null) {
      const w = isObject(t.worker) ? t.worker : {};
      if (!isStableId(w.role)) out.push(`${at}.worker.role: not a stable token`);
      if (typeof w.packageName !== "string" || w.packageName.trim() === "") out.push(`${at}.worker.packageName: empty`);
      if (!versionConstraintOk(w.versionConstraint)) out.push(`${at}.worker.versionConstraint: malformed`);
      if (isStableId(w.role) && typeof w.packageName === "string" && versionConstraintOk(w.versionConstraint)) {
        // The compared value is the one field the constraint's kind names; a
        // stray field of another kind never decides the binding.
        const vc = w.versionConstraint as Record<string, unknown>;
        const value = vc.kind === "semver-range" ? vc.range : vc.kind === "exact" ? vc.version : vc.ref;
        const binding = JSON.stringify([w.packageName, vc.kind, value]);
        const prev = roles.get(w.role);
        if (prev === undefined) roles.set(w.role, binding);
        else if (prev !== binding) out.push(`${at}.worker.role: bound to more than one package or version`);
      }
    }

    if (t.approval !== undefined && t.approval !== null) {
      if (!isObject(t.approval) || !isStableId(t.approval.id)) out.push(`${at}.approval.id: not a stable token`);
      else if (approvals.has(t.approval.id)) out.push(`${at}.approval.id: duplicate`);
      else approvals.add(t.approval.id);
    }

    if (t.acceptance !== undefined) {
      if (!Array.isArray(t.acceptance)) out.push(`${at}.acceptance: not an array`);
      else {
        const seen = new Set<string>();
        t.acceptance.forEach((c, j) => {
          if (!isObject(c) || !isStableId(c.id)) out.push(`${at}.acceptance[${j}].id: not a stable token`);
          else if (seen.has(c.id)) out.push(`${at}.acceptance[${j}].id: duplicate`);
          else seen.add(c.id);
          if (isObject(c) && (typeof c.description !== "string" || c.description.trim() === "")) {
            out.push(`${at}.acceptance[${j}].description: empty`);
          }
        });
      }
    }
  });

  // Acyclic: a depth-first walk over the known edges, with its own stack so a
  // long chain never exhausts the call stack (1 = on the path, 2 = finished).
  const state = new Map<string, 1 | 2>();
  const hasCycleFrom = (root: string): boolean => {
    const stack: Array<{ id: string; next: number }> = [{ id: root, next: 0 }];
    state.set(root, 1);
    while (stack.length > 0) {
      const frame = stack[stack.length - 1]!;
      const deps = edges.get(frame.id) ?? [];
      if (frame.next >= deps.length) {
        state.set(frame.id, 2);
        stack.pop();
        continue;
      }
      const dep = deps[frame.next]!;
      frame.next += 1;
      const seen = state.get(dep);
      if (seen === 1) return true;
      if (seen === undefined) {
        state.set(dep, 1);
        stack.push({ id: dep, next: 0 });
      }
    }
    return false;
  };
  for (const id of edges.keys()) {
    if (state.get(id) === undefined && hasCycleFrom(id)) {
      out.push("tasks: dependency cycle");
      break;
    }
  }
  return out;
}

/** Read a template from the stored text of a pinned revision. Total: every
 * input returns a template or a named reason; a template that breaks the
 * contract is refused with the rules it breaks. */
export function parseProjectTemplate(raw: string): TemplateParse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "not-json" };
  }
  if (!isObject(parsed)) return { ok: false, reason: "not-an-object" };
  if (parsed.formatVersion !== PROJECT_TEMPLATE_FORMAT_VERSION) return { ok: false, reason: "format-version" };

  const identified = (Array.isArray(parsed.tasks) ? parsed.tasks : [])
    .filter(isObject)
    .map((task) => ({ task, id: text(task.id) }))
    .filter((entry): entry is { task: Record<string, unknown>; id: string } => entry.id !== null);
  if (identified.length === 0) return { ok: false, reason: "no-tasks" };
  const violations = templateContractViolations(parsed);
  if (violations.length > 0) return { ok: false, reason: "contract", violations };

  const titleOf = new Map(identified.map(({ task, id }) => [id, text(task.title) ?? id]));
  const anchor = isObject(parsed.anchor) ? parsed.anchor : {};

  const tasks = identified.map(({ task, id }): TemplateTaskView => {
    const schedule = isObject(task.schedule) ? task.schedule : {};
    const approval = isObject(task.approval) ? task.approval : null;
    const approvalId = approval === null ? null : text(approval.id);
    const worker = isObject(task.worker) ? task.worker : null;
    const workerPackage = worker === null ? null : text(worker.packageName);
    return {
      id,
      title: titleOf.get(id) ?? id,
      description: text(task.body),
      dependsOn: Array.isArray(task.dependsOn)
        ? task.dependsOn.filter((d): d is string => typeof d === "string").map((d) => titleOf.get(d) ?? d)
        : [],
      startOffsetDays: dayOffset(schedule.startOffsetDays),
      dueOffsetDays: dayOffset(schedule.dueOffsetDays),
      approval: approval !== null && approvalId !== null
        ? { id: approvalId, assigneeRole: text(approval.assigneeRole) }
        : null,
      worker: worker !== null && workerPackage !== null
        ? { role: text(worker.role), packageName: workerPackage, version: versionText(worker.versionConstraint) }
        : null,
      acceptance: Array.isArray(task.acceptance)
        ? task.acceptance
            .map((c) => (isObject(c) ? text(c.description) : null))
            .filter((d): d is string => d !== null)
        : [],
    };
  });

  return {
    ok: true,
    template: {
      id: text(parsed.id),
      name: text(parsed.name) ?? text(parsed.id) ?? "Project template",
      anchorLabel: text(anchor.label) ?? text(anchor.id) ?? "the anchor date",
      tasks,
    },
  };
}

// ---- The lines a person reads ---------------------------------------------

/** A day offset from the anchor, in words. */
export function offsetText(days: number, anchorLabel: string): string {
  if (days === 0) return `On the ${anchorLabel.toLowerCase()}`;
  const count = Math.abs(days);
  const unit = count === 1 ? "day" : "days";
  return `${count} ${unit} ${days < 0 ? "before" : "after"} the ${anchorLabel.toLowerCase()}`;
}

/** One field as the display draws it: a label above its value. */
export interface TemplateField {
  key: string;
  label: string;
  value: string;
  multiline: boolean;
}

function line(key: string, label: string, value: string): TemplateField {
  return { key, label, value, multiline: false };
}

/** The fields of one task, in the order the display draws them. */
export function taskFields(task: TemplateTaskView, anchorLabel: string): TemplateField[] {
  const rows: Array<TemplateField | null> = [
    line("due", "Due", task.dueOffsetDays === null ? "No due date" : offsetText(task.dueOffsetDays, anchorLabel)),
    task.startOffsetDays === null ? null : line("start", "Starts", offsetText(task.startOffsetDays, anchorLabel)),
    line("dependsOn", "Depends on", task.dependsOn.length > 0 ? task.dependsOn.join(", ") : "No other task"),
    line(
      "approval",
      "Approval gate",
      task.approval === null
        ? "None"
        : task.approval.assigneeRole === null
          ? task.approval.id
          : `${task.approval.id}, approved at the ${task.approval.assigneeRole} level`,
    ),
    line(
      "worker",
      "Assigned agent",
      task.worker === null
        ? "None: a person does this task"
        : [task.worker.packageName, task.worker.version].filter((p): p is string => p !== null).join(" ")
          + (task.worker.role === null ? "" : `, as ${task.worker.role}`),
    ),
    task.acceptance.length === 0
      ? null
      : { key: "acceptance", label: "Accepted when", value: task.acceptance.join("\n"), multiline: true },
    task.description === null
      ? null
      : { key: "description", label: "Description", value: task.description, multiline: true },
  ];
  return rows.filter((row): row is TemplateField => row !== null);
}

function taskCount(template: TemplateView): string {
  const count = template.tasks.length;
  return `${count} ${count === 1 ? "task" : "tasks"}`;
}

/** The muted line under the title. */
export function templateFacts(template: TemplateView): string {
  return ["Project template", taskCount(template), `Dates count from the ${template.anchorLabel.toLowerCase()}`].join(" · ");
}

/** The one-line summary the preview slot draws. */
export function templateSummary(template: TemplateView): string {
  return ["Project template", template.name, taskCount(template)].join(" · ");
}
