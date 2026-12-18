// @vitest-environment node
// Each slot declares the props version it reads. The host builds the snapshot
// AT the declared version, so a manifest that declares one version while the
// display checks another floors every reader, on every surface.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { ARTIFACT_CONTENT_CHANNEL_VERSION } from "../src/artifact-content-channel";
import { DETAIL_PROPS_API_VERSION } from "../src/renderers/detail";
import {
  ARTIFACT_OWNER_LEVELS,
  ARTIFACT_VISIBILITIES,
  EFFECTIVE_IDENTITY_KINDS,
  PROPS_API_VERSION,
} from "../src/renderer-props";

const pkg = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8")) as {
  exports: Record<string, string>;
  cinatra: { artifact: { ui: { renderers: Record<string, { entry: string; propsApiVersion: number }> } } };
};
const renderers = pkg.cinatra.artifact.ui.renderers;

describe("the declared props versions", () => {
  it("are 5 for detail (the review snapshot), 2 for preview (the content leaf) and 1 for the row icon", () => {
    expect(Object.keys(renderers).sort()).toEqual(["detail", "listRow", "preview"]);
    expect(renderers.detail?.propsApiVersion).toBe(DETAIL_PROPS_API_VERSION);
    expect(DETAIL_PROPS_API_VERSION).toBe(5);
    expect(renderers.preview?.propsApiVersion).toBe(PROPS_API_VERSION);
    expect(PROPS_API_VERSION).toBe(2);
    expect(renderers.listRow?.propsApiVersion).toBe(1);
  });

  it("read the content channel at version 1, a separate number", () => {
    expect(ARTIFACT_CONTENT_CHANNEL_VERSION).toBe(1);
  });

  it("publish each renderer entry through the package exports", () => {
    for (const { entry } of Object.values(renderers)) {
      const key = entry.replace(/\.tsx$/, "");
      expect(pkg.exports[key]).toBe(entry);
    }
  });
});

describe("the props mirror names the shapes the host actually sends", () => {
  it("projects ownership, visibility and identity at the host's values", () => {
    expect([...ARTIFACT_OWNER_LEVELS]).toEqual(["user", "team", "organization", "workspace"]);
    expect([...ARTIFACT_VISIBILITIES]).toEqual(["private", "team", "organization", "public"]);
    expect([...EFFECTIVE_IDENTITY_KINDS]).toEqual(["extension", "no-primary"]);
  });
});
