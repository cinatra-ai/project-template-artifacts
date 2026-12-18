// The `detail` slot renderer of a project template item — the full view of
// one template, on the artifact's own page and in the representation slot of
// the review target, which resolve the same entry.
//
// IT DRAWS FROM THE CONTENT CHANNEL AND FROM NOTHING ELSE. The template arrives
// on these props, read from the pinned revision on the server and capped there.
// This display requests no bytes of its own and no host port.
//
// It declares the review snapshot (props version 5) and projects only the
// version 2 fields of it onto the shared content leaf, so the leaf never reads
// a field it does not know. Half a JSON document is not a smaller template, so
// a truncated projection is a named floor, never a partial template.
//
// READ-ONLY: no decision control by construction. NEVER BLANK: content it
// cannot draw becomes a named sentence under the title and its download link.

import { type CSSProperties, type ReactNode } from "react";

import { byteDownloadHref, contentFloorMessage, resolveArtifactTextView } from "../content-view";
import { readTemplateView } from "../project-template-view";
import { PROPS_API_VERSION, type ArtifactRendererProps } from "../renderer-props";

/** The props version this slot declares in package.json. */
export const DETAIL_PROPS_API_VERSION = 5;

/** The title drawn when neither the artifact nor the template carries one. */
const FALLBACK_TITLE = "Project template";

const TRUNCATED_MESSAGE =
  "This template arrived incomplete, so it is not shown rather than shown wrongly. Download it to read all of it.";

const wrapStyle: CSSProperties = { display: "flex", flexDirection: "column", gap: "12px", minWidth: 0 };

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "12px",
  flexWrap: "wrap",
};

const titleStyle: CSSProperties = {
  fontSize: "14px",
  fontWeight: 600,
  color: "var(--foreground, #111827)",
  margin: 0,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const linkStyle: CSSProperties = {
  fontSize: "12px",
  color: "var(--primary, #2563eb)",
  textDecoration: "none",
  flex: "none",
};

const noticeStyle: CSSProperties = {
  fontFamily:
    'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace)',
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  padding: "8px 0",
};

/** A text with something in it, or null. A value of any other shape never
 * reaches the markup, so a malformed snapshot cannot throw the view. */
function present(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function artifactField(props: unknown, key: "title"): unknown {
  const artifact = props !== null && typeof props === "object" ? (props as { artifact?: unknown }).artifact : undefined;
  return artifact !== null && typeof artifact === "object" ? (artifact as Record<string, unknown>)[key] : undefined;
}

/**
 * The default-exported detail renderer. The host mounts this in the main realm
 * with the shared React singleton; it owns no React root.
 */
export default function ProjectTemplateDetail(props: ArtifactRendererProps): ReactNode {
  const isDetailSnapshot = props !== null && typeof props === "object"
    && !Array.isArray(props) && props.propsApiVersion === DETAIL_PROPS_API_VERSION;
  const contentProps = isDetailSnapshot ? {
    propsApiVersion: PROPS_API_VERSION,
    artifact: props.artifact,
    representation: props.representation,
    urls: props.urls,
    identity: props.identity,
    actions: props.actions,
    content: props.content,
    bytes: props.bytes,
  } : props;
  const view = resolveArtifactTextView(contentProps);
  const handedVersion = props !== null && typeof props === "object"
    ? (props as { propsApiVersion?: unknown }).propsApiVersion
    : undefined;
  const propsApiVersion = isDetailSnapshot
    ? DETAIL_PROPS_API_VERSION
    : handedVersion === PROPS_API_VERSION
      ? PROPS_API_VERSION
      : undefined;

  let heading: string | null = null;
  let body: ReactNode;
  if (view.kind === "floor") {
    body = (
      <div style={noticeStyle} data-template-detail-floor={view.reason}>
        {contentFloorMessage(view.reason)}
      </div>
    );
  } else if (view.truncated) {
    body = (
      <div style={noticeStyle} data-template-detail-floor="content-truncated">
        {TRUNCATED_MESSAGE}
      </div>
    );
  } else {
    const read = readTemplateView(view.text);
    heading = read.heading;
    body = read.body;
  }

  const title = present(artifactField(props, "title")) ?? heading ?? FALLBACK_TITLE;
  const download = byteDownloadHref(props);
  return (
    <div style={wrapStyle} data-project-template-detail data-props-api-version={propsApiVersion}>
      <div style={headerStyle}>
        <p style={titleStyle} title={title}>
          {title}
        </p>
        {download ? (
          <a style={linkStyle} href={download} download data-template-download>
            Download
          </a>
        ) : null}
      </div>
      {body}
    </div>
  );
}
