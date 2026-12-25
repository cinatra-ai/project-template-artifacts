// @vitest-environment node
// Every slot, drawn to static markup from the snapshot the host builds.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import Detail from "../src/renderers/detail";
import ListRow from "../src/renderers/list-row";
import Preview from "../src/renderers/preview";
import { noContent, props, reviewProps, shippedText, textContent } from "./props-fixture";

const release = textContent(shippedText("release-announcement"));
const blog = textContent(shippedText("blog-content"));

describe("the detail slot", () => {
  it("draws a template from the review snapshot: title, Download, facts and each task", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps(release)} />);
    expect(html).toContain('data-props-api-version="5"');
    expect(html).toContain("Release announcement");
    expect(html).toContain("data-template-download");
    expect(html).toContain('data-project-template="release-announcement"');
    expect(html).toContain("Project template · 4 tasks · Dates count from the target release date");
    for (const id of ["kickoff", "blog", "legal", "announce"]) expect(html).toContain(`data-template-task="${id}"`);
    for (const key of ["due", "dependsOn", "approval", "worker", "description"]) {
      expect(html).toContain(`data-template-field="${key}"`);
    }
    expect(html).toContain("14 days before the target release date");
    expect(html).toContain("@cinatra-ai/blog-pipeline-agent ^0.1.0, as launch-blog-writer");
    expect(html).toContain("legal-signoff, approved at the organization level");
  });

  it("draws the other shipped skeleton", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps(blog)} />);
    expect(html).toContain('data-project-template="blog-content"');
    expect(html).toContain("@cinatra-ai/blog-wordpress-publish-agent ^0.1.0, as wordpress-draft-writer");
    expect(html).toContain("No due date");
  });

  it("still reads a v2 snapshot", () => {
    const html = renderToStaticMarkup(<Detail {...props(release)} />);
    expect(html).toContain('data-props-api-version="2"');
    expect(html).toContain('data-project-template="release-announcement"');
  });

  it("carries no decision control", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps(release)} />);
    expect(html).not.toMatch(/<button|<form|<input|<textarea|<select/);
  });

  it("names a floor, never a blank", () => {
    const text = shippedText("release-announcement");
    const cases: Array<[ReturnType<typeof props>, string]> = [
      [reviewProps(noContent("absent")), "content-absent"],
      [reviewProps(noContent("unsupported-form")), "content-unsupported-form"],
      [props(release, { propsApiVersion: 1 }), "props-version"],
      [reviewProps(textContent(text.slice(0, 20), { byteLength: 9999, truncated: true })), "content-truncated"],
      [reviewProps(textContent("not json")), "not-json"],
      [reviewProps(textContent(JSON.stringify({ formatVersion: "x" }))), "format-version"],
      [reviewProps(textContent(JSON.stringify({ ...JSON.parse(text), id: "a b" }))), "contract"],
    ];
    for (const [snapshot, reason] of cases) {
      const html = renderToStaticMarkup(<Detail {...snapshot} />);
      expect(html, reason).toMatch(new RegExp(`data-template-(detail-)?floor="${reason}"`));
      expect(html).toContain("Release announcement");
    }
  });

  it("names the rules a template breaks", () => {
    const broken = { ...JSON.parse(shippedText("release-announcement")), id: "a b" };
    const html = renderToStaticMarkup(<Detail {...reviewProps(textContent(JSON.stringify(broken)))} />);
    expect(html).toContain("it does not meet the cinatra.ai/project-template@1 contract. id: not a stable token");
  });

  it("never throws on a snapshot that is not one", () => {
    expect(() => renderToStaticMarkup(<Detail {...(null as never)} />)).not.toThrow();
    expect(renderToStaticMarkup(<Detail {...({} as never)} />)).toContain("Project template");
  });
});

describe("the preview slot", () => {
  it("draws one line per template", () => {
    expect(renderToStaticMarkup(<Preview {...props(release)} />)).toContain(
      "Project template · Release announcement · 4 tasks",
    );
    expect(renderToStaticMarkup(<Preview {...props(blog)} />)).toContain("Project template · Blog content publish · 4 tasks");
  });

  it("names a floor in place of the line", () => {
    expect(renderToStaticMarkup(<Preview {...props(noContent("absent"))} />)).toContain(
      'data-template-preview-floor="content-absent"',
    );
    expect(renderToStaticMarkup(<Preview {...props(textContent("[]"))} />)).toContain(
      'data-template-preview-floor="not-an-object"',
    );
  });
});

describe("the list-row slot", () => {
  it("draws a checklist", () => {
    expect(
      renderToStaticMarkup(<ListRow artifact={{ objectType: "@cinatra-ai/project-template-artifacts:project-template" }} />),
    ).toContain('data-row-glyph="list-checks"');
  });
});
