import type { ReviewFile } from "../types";

const KEYWORDS = new Set([
  "import",
  "from",
  "def",
  "class",
  "return",
  "with",
  "as",
  "for",
  "in",
  "None",
  "True",
  "False",
]);

function colorize(line: string) {
  const parts: { text: string; kind: "plain" | "comment" | "string" | "keyword" }[] = [];
  const commentAt = line.indexOf("#");
  const code = commentAt === -1 ? line : line.slice(0, commentAt);
  const comment = commentAt === -1 ? "" : line.slice(commentAt);
  const token = /("(?:\\.|[^"])*"|'(?:\\.|[^'])*'|\w+|\s+|[^\w\s]+)/g;
  let match: RegExpExecArray | null;
  while ((match = token.exec(code))) {
    const text = match[1];
    if (text.startsWith('"') || text.startsWith("'")) parts.push({ text, kind: "string" });
    else if (KEYWORDS.has(text)) parts.push({ text, kind: "keyword" });
    else parts.push({ text, kind: "plain" });
  }
  if (comment) parts.push({ text: comment, kind: "comment" });
  return parts;
}

export function CodeView({
  file,
  active,
}: {
  file: ReviewFile;
  active?: [number, number];
}) {
  const lines = file.source.split("\n");
  return (
    <div className="min-w-0 max-w-full overflow-x-auto border border-line bg-paper">
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-4 py-3">
        <p className="font-mono text-[13px]">{file.name}</p>
        <p className="text-xs text-muted">{file.role}</p>
      </div>
      <pre className="m-0 py-3 font-mono text-[12.5px] leading-6">
        {lines.map((line, index) => {
          const number = index + 1;
          const on = active ? number >= active[0] && number <= active[1] : false;
          return (
            <div
              key={number}
              id={`${file.id}-L${number}`}
              className={on ? "bg-fail/10" : undefined}
            >
              <span className="inline-block w-10 select-none pr-3 text-right text-muted">{number}</span>
              {file.language === "python"
                ? colorize(line).map((part, partIndex) => (
                    <span
                      key={partIndex}
                      className={
                        part.kind === "comment"
                          ? "text-muted"
                          : part.kind === "string"
                            ? "text-oxide"
                            : part.kind === "keyword"
                              ? "text-ink font-medium"
                              : undefined
                      }
                    >
                      {part.text}
                    </span>
                  ))
                : line || " "}
            </div>
          );
        })}
      </pre>
    </div>
  );
}
