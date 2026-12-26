// @cinatra-ai/project-template-artifacts — the Cinatra project template item
// (cinatra#6285, step 1).
//
// A project template is the skeleton of a project: its tasks, their order, the
// due day of each counted from one named date, the approval gates, and the
// agent that does a task's work. It is content, independent of any project
// tool, in the SDK's `cinatra.ai/project-template@1` form. This package declares
// the item type, its content form and the display that draws one template, and
// it ships the first-party skeletons as plain files under `templates/`.
//
// It also declares the PROJECT BINDING record type: one record per project
// reference, naming the template item, tool agent, tool workspace and project
// manager used at setup. The project manager agent saves it only if it
// is absent and compares it on every later run; the host's default detail shows
// it, read only. This package draws nothing for it and decides nothing.
//
// IT HOLDS DATA SHAPE AND DISPLAY ONLY. A template item is created on request,
// by the project manager agent through the host's artifact tools, from one of
// the shipped files; setting a project up in a tool and running it are agent
// work. Nothing here decides anything about a project.
//
// The AUTHORITATIVE manifest is the `cinatra` block in package.json (what the
// host and the marketplace publish gate read). This module re-declares its
// `artifact` descriptor as a typed value; the manifest test keeps the two equal.

// The slot renderers (default-exported React components the host mounts).
export { default as ProjectTemplateDetail } from "./renderers/detail";
export { default as ProjectTemplatePreview } from "./renderers/preview";
export { default as ProjectTemplateRowIcon } from "./renderers/list-row";

// The host-supplied props contract the content leaf binds to (v2, no host ports).
export { PROPS_API_VERSION } from "./renderer-props";
export type { ArtifactRendererProps } from "./renderer-props";

// The content channel the display reads, and the total resolver over it.
export {
  ARTIFACT_CONTENT_CHANNEL_VERSION,
  ARTIFACT_CONTENT_CLASSES,
  ARTIFACT_CONTENT_ABSENCES,
} from "./artifact-content-channel";
export type { ArtifactContentProjection, ArtifactContentClass, ArtifactContentAbsence } from "./artifact-content-channel";
export { resolveArtifactTextView, contentFloorMessage, contentFloorSummary, byteDownloadHref } from "./content-view";
export type { ArtifactTextView, ArtifactTextViewInput, ContentFloorReason } from "./content-view";

// The template form, and its pure, never-throwing read.
export {
  PROJECT_TEMPLATE_MIME,
  PROJECT_TEMPLATE_OBJECT_TYPE,
  PROJECT_TEMPLATE_FORMAT_VERSION,
  parseProjectTemplate,
  templateContractViolations,
  taskFields,
  templateFacts,
  templateSummary,
  offsetText,
  versionText,
} from "./project-template-model";
export type {
  ProjectTemplate,
  ProjectTemplateTask,
  ProjectTemplateAnchor,
  WorkerAgentRef,
  ApprovalGate,
  AcceptanceCheck,
  TaskSchedule,
  VersionConstraint,
  TemplateView,
  TemplateTaskView,
  TemplateField,
  TemplateParse,
  TemplateParseReason,
} from "./project-template-model";
export { TemplateFieldRow, TemplateTaskRecord, readTemplateView, templateParseMessage } from "./project-template-view";

import { PROJECT_TEMPLATE_MIME, PROJECT_TEMPLATE_OBJECT_TYPE } from "./project-template-model";

/** The object type of a project binding record. */
export const PROJECT_BINDING_OBJECT_TYPE = "@cinatra-ai/project-template-artifacts:project-binding";

/** The fields of a project binding record, all required text. `externalId` is
 * `project-binding:<project reference>`, the record's identity. */
export const PROJECT_BINDING_FIELDS = ["externalId", "projectRef", "templateArtifactId", "toolAgent", "toolWorkspace", "projectManager"] as const;

type TextField = { type: "string"; minLength: 1; pattern?: string };

const PROJECT_BINDING_SCHEMA = {
  type: "object" as const,
  required: [...PROJECT_BINDING_FIELDS],
  properties: Object.fromEntries(
    PROJECT_BINDING_FIELDS.map((field): [string, TextField] => [
      field,
      field === "externalId"
        ? { type: "string", minLength: 1, pattern: "^project-binding:[A-Za-z0-9._:-]{1,64}$" }
        : field === "toolWorkspace"
          ? { type: "string", minLength: 1, pattern: "\\S" }
          : { type: "string", minLength: 1 },
    ]),
  ),
};

/** The first-party skeletons this package ships, by template id, as paths
 * inside the package. They are data: a template item is made from one only
 * when someone asks for a project in the chat. */
export const SHIPPED_PROJECT_TEMPLATES: Readonly<Record<string, string>> = {
  "release-announcement": "./templates/release-announcement.json",
  "blog-content": "./templates/blog-content.json",
};

/** The closed v1 renderer-slot names. */
export type ArtifactUiSlot = "detail" | "preview" | "listRow";

export interface ArtifactUiRenderer {
  entry: string;
  propsApiVersion: number;
  representations?: string[];
}

export interface ProjectTemplateObjectTypeClaim {
  type: string;
  claim: "dedicated";
  dispositions: { projection: "artifact-safe"; pinnable: true; snapshotPolicy: "none"; sensitivity: "normal" };
  schema: { type: "object"; required?: string[]; properties?: Record<string, TextField> };
}

/** One file template the package declares in its descriptor `templates` facet. */
export interface ProjectTemplateVariant {
  id: string;
  form: "file";
  mimeType: string;
  path: string;
  default?: boolean;
}

/** The typed mirror of the authoritative `cinatra.artifact` descriptor. */
export interface ProjectTemplateArtifactsManifest {
  accepts: { file: { mimeTypes: string[] } };
  templates: ProjectTemplateVariant[];
  ui: {
    abiVersion: 1;
    sdkAbiRange: string;
    renderers: Partial<Record<ArtifactUiSlot, ArtifactUiRenderer>>;
  };
  objectTypes: ProjectTemplateObjectTypeClaim[];
}

export const projectTemplateArtifactsManifest: ProjectTemplateArtifactsManifest = {
  accepts: { file: { mimeTypes: [PROJECT_TEMPLATE_MIME] } },
  templates: [
    {
      id: "release-announcement",
      form: "file",
      mimeType: PROJECT_TEMPLATE_MIME,
      path: SHIPPED_PROJECT_TEMPLATES["release-announcement"]!,
      default: true,
    },
    { id: "blog-content", form: "file", mimeType: PROJECT_TEMPLATE_MIME, path: SHIPPED_PROJECT_TEMPLATES["blog-content"]! },
  ],
  ui: {
    abiVersion: 1,
    sdkAbiRange: "^2.10.0",
    renderers: {
      detail: { entry: "./src/renderers/detail.tsx", propsApiVersion: 5, representations: [PROJECT_TEMPLATE_MIME] },
      preview: { entry: "./src/renderers/preview.tsx", propsApiVersion: 2, representations: [PROJECT_TEMPLATE_MIME] },
      listRow: { entry: "./src/renderers/list-row.tsx", propsApiVersion: 1 },
    },
  },
  objectTypes: [
    {
      type: PROJECT_TEMPLATE_OBJECT_TYPE,
      claim: "dedicated",
      dispositions: { projection: "artifact-safe", pinnable: true, snapshotPolicy: "none", sensitivity: "normal" },
      schema: { type: "object" },
    },
    {
      type: PROJECT_BINDING_OBJECT_TYPE,
      claim: "dedicated",
      dispositions: { projection: "artifact-safe", pinnable: true, snapshotPolicy: "none", sensitivity: "normal" },
      schema: PROJECT_BINDING_SCHEMA,
    },
  ],
};
