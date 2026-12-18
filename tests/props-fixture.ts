// One authorized-snapshot fixture, shaped as the host builds one, so every
// suite pins the same shape and a field the host stopped sending fails in one
// place. The template fixtures are the two skeletons this package ships.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { ArtifactContentProjection } from "../src/artifact-content-channel";
import { PROJECT_TEMPLATE_MIME, PROJECT_TEMPLATE_OBJECT_TYPE } from "../src/project-template-model";
import type { ArtifactRendererProps } from "../src/renderer-props";

export const REVISION_ID = "rev_1";

/** The stored text of a shipped skeleton, exactly as the package ships it. */
export function shippedText(name: "release-announcement" | "blog-content"): string {
  return readFileSync(fileURLToPath(new URL(`../templates/${name}.json`, import.meta.url)), "utf8");
}

export function textContent(
  text: string,
  overrides: Partial<Extract<ArtifactContentProjection, { kind: "text" }>> = {},
): ArtifactContentProjection {
  const byteLength = Buffer.byteLength(text, "utf8");
  return {
    kind: "text",
    channelVersion: 1,
    representationRevisionId: REVISION_ID,
    text,
    encoding: "utf-8",
    byteLength,
    projectedByteLength: byteLength,
    cap: 256 * 1024,
    truncated: false,
    ...overrides,
  };
}

export function noContent(reason: "unsupported-form" | "absent" | "over-cap"): ArtifactContentProjection {
  return { kind: "none", channelVersion: 1, representationRevisionId: REVISION_ID, reason };
}

/** A first-party snapshot at props version 2. */
export function props(
  content: ArtifactContentProjection,
  overrides: Partial<ArtifactRendererProps> & Record<string, unknown> = {},
): ArtifactRendererProps {
  const base: ArtifactRendererProps = {
    propsApiVersion: 2,
    artifact: {
      id: "art_1",
      title: "Release announcement",
      objectType: PROJECT_TEMPLATE_OBJECT_TYPE,
      mime: PROJECT_TEMPLATE_MIME,
      size: 2048,
      createdAt: "2026-12-18T08:02:00.000Z",
      updatedAt: "2026-12-18T08:02:00.000Z",
      ownerLevel: "workspace",
      visibility: "organization",
      sourceUrl: null,
    },
    representation: { revisionId: REVISION_ID, mime: PROJECT_TEMPLATE_MIME },
    urls: {
      preview: "/api/artifacts/art_1/versions/rev_1/preview",
      download: "/api/artifacts/art_1/versions/rev_1/content",
    },
    identity: { kind: "extension", extension: "@cinatra-ai/project-template-artifacts" },
    actions: { download: "/api/artifacts/art_1/versions/rev_1/content", openInSource: null },
    content,
    bytes: {
      road: "session",
      preview: "/api/artifacts/art_1/versions/rev_1/preview",
      download: "/api/artifacts/art_1/versions/rev_1/content",
    },
  };
  return { ...base, ...overrides } as ArtifactRendererProps;
}

/** The same snapshot at the review version the detail slot declares (5). */
export function reviewProps(
  content: ArtifactContentProjection,
  overrides: Partial<ArtifactRendererProps> & Record<string, unknown> = {},
): ArtifactRendererProps {
  return props(content, {
    propsApiVersion: 5,
    edit: { kind: "refused", reason: "review-surface" },
    review: { reading: "pending", openLive: null },
    ...overrides,
  });
}
