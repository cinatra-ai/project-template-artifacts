// @vitest-environment node
// The authoritative manifest (package.json#cinatra) and its typed mirror agree,
// and the package declares one item type and nothing that runs.

import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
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
      objectTypes: Array<{ type: string }>;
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

  it("claims the one project template object type", () => {
    expect(PROJECT_TEMPLATE_OBJECT_TYPE).toBe("@cinatra-ai/project-template-artifacts:project-template");
    expect(pkg.cinatra.artifact.objectTypes.map((c) => c.type)).toEqual([PROJECT_TEMPLATE_OBJECT_TYPE]);
  });

  it("is mirrored exactly by the typed manifest", () => {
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
