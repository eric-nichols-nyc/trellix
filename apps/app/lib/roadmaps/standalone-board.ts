import type { Paragraph, PhrasingContent } from "mdast";
import type { Roadmap } from "./parse-roadmap";

type Phase = Roadmap["phases"][number];

// Keep deferred groups out of active progress, but render and save the same final list.
export function boardPhases(roadmap: Roadmap): Phase[] {
  const groups = roadmap.deferred.filter((group) => group.tasks.length > 0);
  if (!groups.length) {
    return roadmap.phases;
  }
  const notes = roadmap.deferred
    .filter((group) => !group.tasks.length)
    .flatMap((group) => group.description);
  return [
    ...roadmap.phases,
    {
      title: "To Do Later",
      line: roadmap.deferredLine ?? groups[0].line,
      number: "",
      description: notes,
      cards: groups.map((group) => ({
        title: group.title,
        line: group.line,
        number: "",
        description: [],
        checklists: [group],
      })),
    },
  ];
}

// Descriptions and tasks become plain text. Keep useful link destinations, never HTML.
function inlineText(node: PhrasingContent): string {
  switch (node.type) {
    case "text":
    case "inlineCode":
      return node.value;
    case "break":
      return "\n";
    case "image":
    case "imageReference":
      return node.alt ?? "";
    case "link": {
      const label = node.children.map(inlineText).join("");
      return node.url === label ? label : `${label} (${node.url})`;
    }
    case "footnoteReference":
    case "html":
      return "";
    default:
      return node.children.map(inlineText).join("");
  }
}

function plainText(paragraphs: Paragraph[]) {
  return paragraphs
    .map((p) => p.children.map(inlineText).join(""))
    .join("\n\n")
    .trim();
}

function projectBoard(roadmap: Roadmap, connected: boolean) {
  return {
    name: roadmap.title,
    lists: boardPhases(roadmap).map((phase) => ({
      name: phase.title,
      ...(connected && { line: phase.line, number: phase.number || null }),
      cards: phase.cards.map((card, index) => {
        // Ordinary lists and checklists have no description field.
        const notes = index === 0 ? plainText(phase.description) : "";
        const description = [
          plainText(card.description),
          ...card.checklists.map((group) => plainText(group.description)),
          notes && `List notes: ${notes}`,
        ]
          .filter(Boolean)
          .join("\n\n");
        return {
          name: card.title,
          ...(connected && { line: card.line, number: card.number || null }),
          description: description || undefined,
          checklists: card.checklists.map((group) => ({
            name: group.title,
            ...(connected && { line: group.line }),
            items: group.tasks.map((task) => ({
              name: plainText(task.paragraphs),
              completed: task.checked,
              ...(connected && {
                line: task.line,
                depth: task.depth,
                parentLine: task.parentLine,
              }),
            })),
          })),
        };
      }),
    })),
  };
}

export function standaloneBoard(roadmap: Roadmap) {
  return projectBoard(roadmap, false);
}

export function connectedBoard(roadmap: Roadmap) {
  return { ...projectBoard(roadmap, true), focus: roadmap.focus };
}
