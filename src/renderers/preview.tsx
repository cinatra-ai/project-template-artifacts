// The `preview` slot renderer of a project template item — the compact view,
// drawn where a template appears beside others rather than on its own: one
// muted line with what the item is, the template's name and its task count.
//
// It reads the same content leaf as the detail slot, at props version 2, and
// draws a short named reason in place of the line when it cannot.

import { type CSSProperties, type ReactNode } from "react";

import { contentFloorSummary, resolveArtifactTextView } from "../content-view";
import { parseProjectTemplate, templateSummary } from "../project-template-model";
import { PROPS_API_VERSION, type ArtifactRendererProps } from "../renderer-props";

const shellStyle: CSSProperties = { display: "flex", alignItems: "center", minWidth: 0, maxWidth: "100%" };

const mutedStyle: CSSProperties = {
  fontFamily:
    'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace)',
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function Line({ props }: { props: ArtifactRendererProps }): ReactNode {
  const view = resolveArtifactTextView(props);
  if (view.kind === "floor") {
    return (
      <span style={mutedStyle} data-template-preview-floor={view.reason}>
        {contentFloorSummary(view.reason)}
      </span>
    );
  }
  if (view.truncated) {
    return (
      <span style={mutedStyle} data-template-preview-floor="content-truncated">
        incomplete template
      </span>
    );
  }
  const parsed = parseProjectTemplate(view.text);
  if (!parsed.ok) {
    return (
      <span style={mutedStyle} data-template-preview-floor={parsed.reason}>
        not a readable template
      </span>
    );
  }
  return (
    <span style={mutedStyle} data-template-preview-summary>
      {templateSummary(parsed.template)}
    </span>
  );
}

/**
 * The default-exported preview renderer. Mounted in the main realm with the
 * shared React singleton; owns no React root.
 */
export default function ProjectTemplatePreview(props: ArtifactRendererProps): ReactNode {
  return (
    <div style={shellStyle} data-project-template-preview data-props-api-version={PROPS_API_VERSION}>
      <Line props={props} />
    </div>
  );
}
