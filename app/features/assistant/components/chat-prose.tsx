import type { ReactNode } from "react";

/** **bold** inside a line. Everything else is plain text. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts never reorder
      <strong className="font-semibold" key={index}>
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

const BULLET = /^\s*(?:[-•*]|\d+[.)])\s+/;

type Piece =
  | { kind: "text"; lines: string[] }
  | { kind: "list"; lines: string[]; numbered: boolean };

/** Splits a block into runs of plain lines and runs of list lines. */
function pieces(lines: string[]): Piece[] {
  const result: Piece[] = [];
  for (const line of lines) {
    const isItem = BULLET.test(line);
    const last = result.at(-1);
    if (isItem && last?.kind === "list") last.lines.push(line);
    else if (!isItem && last?.kind === "text") last.lines.push(line);
    else if (isItem) {
      result.push({
        kind: "list",
        lines: [line],
        numbered: /^\s*\d/.test(line),
      });
    } else result.push({ kind: "text", lines: [line] });
  }
  return result;
}

/**
 * The assistant's reply: paragraphs, bullet or numbered lines, and **bold**,
 * drawn as plain React nodes (nothing is parsed as HTML).
 */
export function ChatProse({ text }: { text: string }) {
  const parts = text
    .trim()
    .split(/\n{2,}/)
    .flatMap((block) => pieces(block.split("\n")));
  return (
    <div className="flex flex-col gap-2.5 text-[15px] leading-relaxed">
      {parts.map((part, partIndex) => {
        if (part.kind === "list") {
          const List = part.numbered ? "ol" : "ul";
          return (
            <List
              className={`flex flex-col gap-1 pl-5 ${part.numbered ? "list-decimal" : "list-disc"} marker:text-muted-foreground`}
              // biome-ignore lint/suspicious/noArrayIndexKey: parts never reorder
              key={partIndex}
            >
              {part.lines.map((line, lineIndex) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: lines never reorder
                <li key={lineIndex}>{inline(line.replace(BULLET, ""))}</li>
              ))}
            </List>
          );
        }
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: parts never reorder
          <p className="whitespace-pre-wrap" key={partIndex}>
            {inline(part.lines.join("\n"))}
          </p>
        );
      })}
    </div>
  );
}
