// THE TEMPLATE VIEW — the one composition the detail slot draws for a project
// template item, in the representation slot of the review target and on the
// artifact's own page alike.
//
// It reuses the read-only display the drawings already fix for a reviewed
// record of fields (specs/app-artifact-review.html section XI.14): the title
// with Download at the end of the same line, a muted line of facts beneath it,
// then each task as one record of fields, each label above its value, a long
// value in a bounded block that scrolls. It adds no control of its own: no
// decision, no edit, no form and no button.
//
// NEVER BLANK: content it cannot read becomes a named sentence in its place.
// NEVER MORE THAN THERE IS: a field the template does not carry draws no row.

import { type CSSProperties, type ReactNode } from "react";

import {
  parseProjectTemplate,
  taskFields,
  templateFacts,
  type TemplateField,
  type TemplateParseReason,
  type TemplateTaskView,
} from "./project-template-model";

const MONO =
  'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace)';

const listStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 };

const factsStyle: CSSProperties = {
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  margin: 0,
};

const taskStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 };

const taskTitleStyle: CSSProperties = {
  fontSize: "13px",
  fontWeight: 600,
  color: "var(--foreground, #111827)",
  margin: 0,
};

const fieldStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 };

const fieldLabelStyle: CSSProperties = {
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--foreground, #111827)",
};

const inlineValueStyle: CSSProperties = {
  fontSize: "13px",
  color: "var(--foreground, #111827)",
  wordBreak: "break-word",
};

const blockValueStyle: CSSProperties = {
  fontFamily: MONO,
  fontSize: "12px",
  color: "var(--foreground, #111827)",
  background: "var(--surface-muted, #f3f4f6)",
  border: "1px solid var(--border, #e5e7eb)",
  borderRadius: "6px",
  padding: "8px 10px",
  margin: 0,
  maxHeight: "320px",
  overflow: "auto",
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
};

const noticeStyle: CSSProperties = {
  fontFamily: MONO,
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  padding: "8px 0",
};

const PARSE_MESSAGES: Record<TemplateParseReason, string> = {
  "not-json": "This template cannot be drawn: its content is not a JSON document.",
  "not-an-object": "This template cannot be drawn: its content holds something other than one template.",
  "format-version":
    "This template cannot be drawn: it is not in the cinatra.ai/project-template@1 form this view reads.",
  "no-tasks": "This template cannot be drawn: it holds no task.",
  contract: "This template cannot be drawn: it does not meet the cinatra.ai/project-template@1 contract.",
};

/** The sentence a reader sees when the stored template cannot be read; for a
 * template that breaks the contract, followed by the rules it breaks. */
export function templateParseMessage(reason: TemplateParseReason, violations: readonly string[] = []): string {
  const message = PARSE_MESSAGES[reason] ?? PARSE_MESSAGES["format-version"];
  return reason === "contract" && violations.length > 0 ? `${message} ${violations.join("; ")}` : message;
}

/** One field, read only. */
export function TemplateFieldRow({ field }: { field: TemplateField }): ReactNode {
  return (
    <div style={fieldStyle} data-template-field={field.key}>
      <span style={fieldLabelStyle}>{field.label}</span>
      {field.multiline ? (
        <pre style={blockValueStyle} data-template-field-value>
          {field.value}
        </pre>
      ) : (
        <span style={inlineValueStyle} data-template-field-value>
          {field.value}
        </span>
      )}
    </div>
  );
}

/** One task as a record of fields, under its title. */
export function TemplateTaskRecord({ task, anchorLabel }: { task: TemplateTaskView; anchorLabel: string }): ReactNode {
  return (
    <div style={taskStyle} data-template-task={task.id}>
      <p style={taskTitleStyle}>{task.title}</p>
      {taskFields(task, anchorLabel).map((field) => (
        <TemplateFieldRow key={field.key} field={field} />
      ))}
    </div>
  );
}

/**
 * The template read from the stored text: the facts line and the tasks, or a
 * named sentence when the text is not a template. Returns the template's name
 * too, so the caller can title the view with it.
 */
export function readTemplateView(text: string): { heading: string | null; body: ReactNode } {
  const parsed = parseProjectTemplate(text);
  if (!parsed.ok) {
    return {
      heading: null,
      body: (
        <div style={noticeStyle} data-template-floor={parsed.reason}>
          {templateParseMessage(parsed.reason, parsed.reason === "contract" ? parsed.violations : [])}
        </div>
      ),
    };
  }
  const { template } = parsed;
  return {
    heading: template.name,
    body: (
      <div style={listStyle} data-project-template={template.id ?? ""}>
        <p style={factsStyle} data-template-facts>
          {templateFacts(template)}
        </p>
        {template.tasks.map((task) => (
          <TemplateTaskRecord key={task.id} task={task} anchorLabel={template.anchorLabel} />
        ))}
      </div>
    ),
  };
}
