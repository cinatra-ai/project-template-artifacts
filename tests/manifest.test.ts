// @vitest-environment node
// The authoritative manifest (package.json#cinatra) and its typed mirror agree,
// and the package declares two types (the project template item and the project
// binding record) and nothing that runs.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  PROJECT_BINDING_OBJECT_TYPE,
  PROJECT_TEMPLATE_MIME,
  PROJECT_TEMPLATE_OBJECT_TYPE,
  SHIPPED_PROJECT_TEMPLATES,
  projectTemplateArtifactsManifest,
} from "../src/index";

const pkg = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8")) as {
  name: string;
  license: string;
  files: string[];
  exports: Record<string, string>;
  cinatra: Record<string, unknown> & {
    kind: string;
    apiVersion: string;
    displayName: string;
    dependencies: unknown[];
    artifact: {
      accepts: unknown;
      templates: Array<{ id: string; form: string; mimeType: string; path: string; default?: boolean }>;
      ui: { renderers: Record<string, { representations?: string[] }> };
      objectTypes: Array<{ type: string; claim: string; dispositions: unknown; schema: Record<string, unknown> }>;
    };
  };
};

// The allowlist of artifact manifest keys as cinatra main states it
// (packages/sdk-extensions/src/artifact-contract.ts ARTIFACT_ALLOWED_CINATRA_KEYS).
const ALLOWED_KEYS = new Set([
  "kind", "apiVersion", "artifact", "dependencies", "roles", "displayName", "vendor",
  "logo", "views", "fieldRenderers", "dashboardContribution", "declaredTables",
]);

describe("the package", () => {
  it("is the first-party project template artifact extension", () => {
    expect(pkg.name).toBe("@cinatra-ai/project-template-artifacts");
    expect(pkg.license).toBe("Apache-2.0");
    expect(pkg.cinatra.kind).toBe("artifact");
    expect(pkg.cinatra.apiVersion).toBe("cinatra.ai/v1");
    expect(pkg.cinatra.displayName).toBe("Cinatra project template");
    expect(pkg.cinatra.dependencies).toEqual([]);
    expect(pkg.files).toEqual(["src", "templates"]);
  });

  it("declares only the manifest keys an artifact extension may carry", () => {
    for (const key of Object.keys(pkg.cinatra)) expect(ALLOWED_KEYS.has(key), key).toBe(true);
  });

  it("declares no table: a template is content, kept as the item itself", () => {
    expect("declaredTables" in pkg.cinatra).toBe(false);
  });
});

describe("the item type", () => {
  it("accepts the one template form, and every content slot draws it", () => {
    expect(PROJECT_TEMPLATE_MIME).toBe("application/vnd.cinatra.project-template+json");
    expect(pkg.cinatra.artifact.accepts).toEqual({ file: { mimeTypes: [PROJECT_TEMPLATE_MIME] } });
    for (const slot of ["detail", "preview"]) {
      expect(pkg.cinatra.artifact.ui.renderers[slot]?.representations).toEqual([PROJECT_TEMPLATE_MIME]);
    }
  });

  it("claims the project template object type and the project binding record type", () => {
    expect(PROJECT_TEMPLATE_OBJECT_TYPE).toBe("@cinatra-ai/project-template-artifacts:project-template");
    expect(PROJECT_BINDING_OBJECT_TYPE).toBe("@cinatra-ai/project-template-artifacts:project-binding");
    expect(pkg.cinatra.artifact.objectTypes.map((c) => c.type)).toEqual([PROJECT_TEMPLATE_OBJECT_TYPE, PROJECT_BINDING_OBJECT_TYPE]);
  });

  it("is mirrored exactly by the typed manifest", () => {
    expect(projectTemplateArtifactsManifest).toEqual(pkg.cinatra.artifact);
  });
});

describe("the project binding record", () => {
  // One record per project reference: the project manager agent saves it only if
  // absent (identity = its externalId, project-binding:<project reference>) and
  // compares it on every later run. The package draws nothing for it: the host's
  // default detail shows the record, read only.
  const binding = () => pkg.cinatra.artifact.objectTypes.find((c) => c.type === PROJECT_BINDING_OBJECT_TYPE)!;
  const FIELDS = ["externalId", "projectRef", "templateArtifactId", "toolAgent", "toolWorkspace", "projectManager"];

  it("is a dedicated claim with the item type's dispositions", () => {
    expect(binding().claim).toBe("dedicated");
    expect(binding().dispositions).toEqual(pkg.cinatra.artifact.objectTypes[0]!.dispositions);
  });

  it("requires every binding field as text", () => {
    const schema = binding().schema as { type: string; required: string[]; properties: Record<string, { type: string; minLength?: number; pattern?: string }> };
    expect(schema.type).toBe("object");
    expect(schema.required).toEqual(FIELDS);
    for (const field of FIELDS) {
      expect(schema.properties[field]?.type, field).toBe("string");
      expect(schema.properties[field]?.minLength, field).toBe(1);
    }
    expect(schema.properties.externalId?.pattern).toBe("^project-binding:[A-Za-z0-9._:-]{1,64}$");
  });

  it("requires a nonblank toolWorkspace and accepts a Plane workspace and project ID", () => {
    const schema = binding().schema as { required: string[]; properties: { toolWorkspace: { pattern: string; maxLength?: number } } };
    expect(schema.required).toContain("toolWorkspace");
    const { pattern, maxLength } = schema.properties.toolWorkspace;
    const workspace = new RegExp(pattern);
    expect("").not.toMatch(workspace);
    expect(" \t\n").not.toMatch(workspace);
    const plane = "product-development-workspace/12345678-1234-4321-8123-123456789abc";
    expect(plane).toMatch(workspace);
    expect(plane.length).toBeLessThanOrEqual(maxLength ?? Infinity);
  });

  it("is drawn by no renderer of this package", () => {
    for (const renderer of Object.values(pkg.cinatra.artifact.ui.renderers)) {
      expect(JSON.stringify(renderer)).not.toContain("binding");
    }
    expect(projectTemplateArtifactsManifest).toEqual(pkg.cinatra.artifact);
  });
});

describe("the shipped skeletons", () => {
  it("are the two first-party templates, published as plain files", () => {
    expect(Object.keys(SHIPPED_PROJECT_TEMPLATES)).toEqual(["release-announcement", "blog-content"]);
    for (const path of Object.values(SHIPPED_PROJECT_TEMPLATES)) {
      expect(existsSync(fileURLToPath(new URL(`.${path}`, import.meta.url)))).toBe(true);
      expect(pkg.exports[path]).toBe(path);
    }
  });

  it("declares each shipped skeleton in the descriptor templates facet", () => {
    expect(pkg.cinatra.artifact.templates.map((x) => x.id)).toEqual(Object.keys(SHIPPED_PROJECT_TEMPLATES));
    for (const x of pkg.cinatra.artifact.templates) {
      expect(x.form).toBe("file");
      expect(x.mimeType).toBe(PROJECT_TEMPLATE_MIME);
      expect(x.path).toBe(SHIPPED_PROJECT_TEMPLATES[x.id]);
      expect(pkg.files).toContain(x.path.split("/")[1]);
    }
    expect(pkg.cinatra.artifact.templates.filter((x) => x.default).length).toBe(1);
  });
});
