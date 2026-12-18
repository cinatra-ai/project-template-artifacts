// The `listRow` display: the row icon of a project template item in the
// Artifacts list, a checklist, at 17 pixels inside the application's cell,
// whose size and tint stay the application's. It reads nothing on its props,
// requests no host port and fetches nothing.

import { ListChecks } from "lucide-react";
import type { ReactElement } from "react";

import type { ArtifactRendererProps } from "../renderer-props";

export interface ListRowProps {
  artifact: Pick<ArtifactRendererProps["artifact"], "objectType">;
}

export default function ProjectTemplateRowIcon(_props: ListRowProps): ReactElement {
  return <ListChecks aria-hidden size={17} strokeWidth={2} data-row-glyph="list-checks" />;
}
