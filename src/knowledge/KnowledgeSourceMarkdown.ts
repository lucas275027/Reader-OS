import {annotationBookKey} from '../annotations/AnnotationMarkdown';
import { parseAnnotationTimeline } from "../annotations/AnnotationTimeline";

export interface KnowledgeSourceAnnotation {
  id: string;
  bookKey: string;
  bookTitle: string;
  chapter: string;
  quote: string;
  note: string;
  tags: string[];
  createdAt: number | null;
}


function parseBookTitle(markdown: string): string {
  return /^# 《([^\r\n]+)》\s*$/m.exec(markdown)?.[1]?.trim() ?? "";
}

function originalAnnotationId(body: string, fallback: string): string {
  for (const match of body.matchAll(/\]\((obsidian:\/\/reader-center[^)\s]*)\)/g)) {
    try {
      const id = new URL(match[1]).searchParams.get("annotationId")?.trim();
      if (id) return id;
    } catch {
      // Keep scanning and fall back to the persisted marker id.
    }
  }
  return fallback.trim();
}

function contentLine(value: string): string {
  return value.replace(/^> ?/, "");
}

function parseBlock(
  body: string,
  markerId: string,
  createdAt: number | null,
  bookKey: string,
  bookTitle: string,
): KnowledgeSourceAnnotation | null {
  const id = originalAnnotationId(body, markerId);
  if (!id || !bookKey || !bookTitle) return null;

  const lines = body.split(/\r?\n/);
  const heading = lines.find((line) => /^> \*\*\d{2}:\d{2}\*\*/.test(line));
  const chapter = heading
    ? heading.replace(/^> \*\*\d{2}:\d{2}\*\*[\t 　]*/, "").trim()
    : "";
  const quote = lines
    .filter((line) => line.startsWith("> > "))
    .map((line) => line.slice(4))
    .join("\n")
    .trim();

  const noteHeading = lines.findIndex((line) => line.trim() === "> *我的想法*");
  let note = "";
  if (noteHeading >= 0) {
    const noteLines: string[] = [];
    for (const line of lines.slice(noteHeading + 1)) {
      if (/^>\s+#[^\s]/.test(line) || /^>\s+`[^`]*%`/.test(line)) break;
      if (line.trim() === ">" || !line.startsWith(">")) continue;
      noteLines.push(contentLine(line));
    }
    note = noteLines.join("\n").trim();
  }

  const tagLine = lines.find((line) => /^>\s+#[^\s]/.test(line));
  const tags = tagLine
    ? tagLine
        .replace(/^>\s+/, "")
        .split(/\s+·\s+/)
        .map((tag) => tag.replace(/^#+/, "").trim())
        .filter(Boolean)
    : [];

  return {
    id,
    bookKey,
    bookTitle,
    chapter,
    quote,
    note,
    tags,
    createdAt,
  };
}

export function parseKnowledgeSourceAnnotations(
  markdown: string,
): KnowledgeSourceAnnotation[] {
  const bookKey = annotationBookKey(markdown);
  const bookTitle = parseBookTitle(markdown);
  if (!bookKey || !bookTitle) return [];
  return parseAnnotationTimeline(markdown).blocks
    .map((block) =>
      parseBlock(block.body, block.id, block.createdAt, bookKey, bookTitle),
    )
    .filter((item): item is KnowledgeSourceAnnotation => item !== null);
}
