# Cinatra project template

The skeleton of a project, independent of any project tool: its tasks, their order, the due day of each counted from one named date, the approval gates, and the agent that does a task's work. The package `@cinatra-ai/project-template-artifacts` declares the item type `@cinatra-ai/project-template-artifacts:project-template`, the project binding record type `@cinatra-ai/project-template-artifacts:project-binding`, the display that draws one template, and ships two templates as plain files: `templates/release-announcement.json` and `templates/blog-content.json`.

A project template item is a JSON document of content type `application/vnd.cinatra.project-template+json` in the `cinatra.ai/project-template@1` form of the extension SDK. A template item is made from one of the shipped files only when someone asks for a project in the chat. No agent makes these items yet.

Once a release of this package is published, install it from the Cinatra marketplace by searching for "Cinatra project template" and clicking **Add**. No credentials or configuration are required.

## Works with

- The project manager agent, which reads a template item and runs the project from it
- The agent of a project tool, which sets a project up from a template

## Capabilities

- Read a template as one view: each task with its due day, the tasks it waits for, its approval gate and its assigned agent
- See a checklist as the row icon in the Artifacts list
- Read a named reason, never a blank panel, when a template cannot be drawn
- Keep each project on the template item, the tool agent and the project manager it was first set up with: the record type `@cinatra-ai/project-template-artifacts:project-binding` holds one project binding record per project reference, which the project manager agent saves once and compares on every later run. The record shows in the default detail, read only
- See a template that breaks the `cinatra.ai/project-template@1` contract refused with the rules it breaks (ids, dependencies without a cycle, day offsets, one agent binding per role, approval and acceptance ids), never drawn as a plan
