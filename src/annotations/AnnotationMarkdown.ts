import type { ReaderCenterAnnotation } from "../runtime/ReaderCenterProtocol";
import {
  parseAnnotationTimeline,
  renderAnnotationTimeline,
  timeLabel,
  type AnnotationTimelineBlock,
} from "./AnnotationTimeline";

const ANNOTATION_ROOT = "Reader Center/Annotations";

function safeSegment(value: string, fallback: string): string {
  const safe = value
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .replace(/^[ .-]+|[ .-]+$/g, "")
    .slice(0, 100);
  let segment=safe||fallback;
  if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment))segment='书籍-'+segment;
  while(new TextEncoder().encode(segment).length>180)segment=Array.from(segment).slice(0,-1).join('');
  return segment.replace(/[ .]+$/g,'')||fallback;
}

function safeIdentifier(value: string): string {
  return (
    value
      .normalize("NFKC")
      .replace(/[^\p{L}\p{N}_-]+/gu, "-")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || "annotation"
  );
}

function normalizeTag(value: string): string | null {
  const tag = value
    .trim()
    .replace(/^#+/, "")
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}_/-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^[-/]+|[-/]+$/g, "");
  return tag ? `#${tag}` : null;
}

function formatPercentage(value: string): string {
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return "0";
  return parsed.toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
}

function quotedLines(value: string, prefix = "> "): string[] {
  return value
    .trim()
    .split(/\r?\n/)
    .map((line) => `${prefix}${line}`);
}

function renderHeader(annotation: ReaderCenterAnnotation, existing = ""): string {
  const details = [
    annotation.bookAuthor.trim(),
    annotation.bookPublisher.trim(),
    annotation.bookFormat.trim(),
  ].filter(Boolean);
  const lines = [
    "---",
    `reader-center-book: ${JSON.stringify(annotation.bookKey)}`,
    "tags:",
    "  - reader-center",
    "  - 阅读批注",
    "cssclasses:",
    "  - reader-center-timeline",
    "---",
    "",
    `# 《${annotation.bookTitle}》`,
  ];
  if (details.length) lines.push("", details.join(" · "));
  const header=`${lines.join("\n").trimEnd()}\n`;
  const old=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(existing);
  if(old&&annotationBookKey(existing)===annotation.bookKey){
    // Keep user properties, aliases, tags and cssclasses intact when updating a generated journal.
    const preserved=old[1].replace(/^reader-center-book:[^\r\n]*$/m,`reader-center-book: ${JSON.stringify(annotation.bookKey)}`);
    return header.replace(/^---\n[\s\S]*?\n---/,`---\n${preserved}\n---`);
  }
  return header;
}

function timelineSummary(blocks: AnnotationTimelineBlock[]): string {
  const latest = blocks.reduce<number | null>(
    (value, block) =>
      block.createdAt !== null && (value === null || block.createdAt > value)
        ? block.createdAt
        : value,
    null,
  );
  if (latest === null) return `${blocks.length} 条摘录`;
  const date = new Date(latest);
  const day = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
  return `${blocks.length} 条摘录 · 最近摘录 ${day} · 最新在前`;
}

function renderAnnotation(annotation: ReaderCenterAnnotation): string {
  const markerId = safeIdentifier(annotation.id);
  const sourceTags = annotation.source === "weread" ? ["微信读书"] : [];
  const tags = [
    ...new Set(
      [...annotation.tags, ...sourceTags].map(normalizeTag).filter(Boolean),
    ),
  ];
  const returnUrl = new URL("obsidian://reader-center");
  returnUrl.searchParams.set("bookKey", annotation.bookKey);
  returnUrl.searchParams.set("annotationId", annotation.id);

  const lines = [
    `> **${timeLabel(annotation.createdAt)}**　${annotation.chapter || "未命名章节"}`,
    ">",
    ...(tags.length ? [`> ${tags.join(" · ")}`, ">"] : []),
    ...quotedLines(annotation.quote, "> > "),
  ];

  if (annotation.note.trim()) {
    lines.push(
      ">",
      "> *我的想法*",
      ">",
      ...quotedLines(annotation.note),
    );
  }

  const sourceLink =
    annotation.source === "weread"
      ? annotation.sourceUrl
        ? `[微信读书原文 →](${annotation.sourceUrl})`
        : "微信读书同步"
      : `[返回原文 →](${returnUrl.toString()})`;
  lines.push(">", `> \`${formatPercentage(annotation.percentage)}%\`　${sourceLink}`);
  lines.push(`^rc-${markerId}`);
  return lines.join("\n");
}

function upgradeTimelineBlockBody(body: string): string {
  if (/^> \*\*\d{2}:\d{2}\*\*/.test(body) && !body.includes("[!quote]")) {
    // Move only the generated tag/footer tail; preserve handwritten note lines verbatim.
    const tail = /^> (#[\p{L}\p{N}_/-]+(?: · #[\p{L}\p{N}_/-]+)*)\r?\n>\r?\n(?=> `[^`]*%`[^\r\n]*\r?\n\^rc-[^\s]+$)/mu.exec(body);
    const header = /^(> \*\*\d{2}:\d{2}\*\*[^\r\n]*\r?\n>)(\r?\n)/;
    if (!tail || !header.test(body) || !/^> > /m.test(body.slice(0, tail.index))) return body;
    return body
      .replace(tail[0], "")
      .replace(header, `$1$2> ${tail[1]}$2>$2`);
  }

  const heading = /^#### (\d{2}:\d{2})(?::\d{2})? · (.+)$/m.exec(body);
  const blockId = /\^rc-([^\s]+)/.exec(body)?.[1]?.trim();
  if (!heading || !blockId) return body;

  const quote: string[] = [];
  const note: string[] = [];
  let state: "quote" | "note" | null = null;
  let metadata = "";
  for (const rawLine of body.slice((heading.index ?? 0) + heading[0].length).split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (line === "> [!quote]") {
      state = "quote";
      continue;
    }
    if (line.startsWith("> [!note]")) {
      state = "note";
      continue;
    }
    if (line.startsWith("`") && line.includes(`^rc-${blockId}`)) {
      metadata = line.replace(new RegExp(`\\s*\\^rc-${blockId.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\$&")}\\s*$`), "");
      state = null;
      continue;
    }
    if (state && line.startsWith(">")) {
      const value = line.replace(/^> ?/, "");
      (state === "quote" ? quote : note).push(value);
    }
  }

  const metadataParts = metadata.split(/\s+·\s+/).filter(Boolean);
  const progress = metadataParts.shift() || "`0%`";
  const source = (metadataParts.shift() || "")
    .replace("[↩ 返回原文]", "[返回原文 →]")
    .replace("[↗ 微信读书原文]", "[微信读书原文 →]");
  const tags = metadataParts.filter((part) => part.startsWith("#"));
  const lines = [`> **${heading[1]}**　${heading[2]}`, ">"];
  if (tags.length) lines.push(`> ${tags.join(" · ")}`, ">");
  if (quote.length) lines.push(...quote.map((line) => `> > ${line}`));
  if (note.some((line) => line.trim())) {
    lines.push(">", "> *我的想法*", ">", ...note.map((line) => `> ${line}`));
  }
  lines.push(">", `> ${progress}${source ? `　${source}` : ""}`, `^rc-${blockId}`);
  return lines.join("\n");
}

function upgradeTimelineBlocks(
  blocks: AnnotationTimelineBlock[],
): AnnotationTimelineBlock[] {
  return blocks.map((block) => ({
    ...block,
    body: upgradeTimelineBlockBody(block.body),
  }));
}

export function cleanLegacyAnnotationMarkdown(markdown: string): string {
  return markdown.replace(
    /^\s*<!--\s*reader-center:(?:annotation:[^>]*|location:[^>]*)-->\s*$/gm,
    "",
  );
}

export function upgradeAnnotationMarkdown(markdown: string): string {
  const cleaned = cleanLegacyAnnotationMarkdown(markdown);
  const parsed = parseAnnotationTimeline(cleaned);
  if (!parsed.blocks.length) return cleaned;

  const timelineHeading = /^## (?:阅读时间线|阅读摘录)[ \t]*$/m.exec(cleaned);
  const title = /^# 《[^\r\n]+》[ \t]*$/m.exec(cleaned);
  if (!timelineHeading || !title) return cleaned;

  // Current journals already have their layout: upgrade paired bodies in place so
  // personal text between or after records stays where the reader wrote it.
  if (timelineHeading[0].trimEnd() === "## 阅读摘录" &&
      parsed.blocks.every((block) => /^> \*\*\d{2}:\d{2}\*\*/.test(block.body)) &&
      /^(?:<!--|%%) rc-start:/m.test(cleaned)) {
    return cleaned.replace(
      /^((?:<!--|%%) rc-start:([^:\r\n]+):(?:\d+|unknown) (?:-->|%%)[ \t]*\r?\n)([\s\S]*?)(^(?:<!--|%%) rc-end:\2 (?:-->|%%)[ \t]*$)/gm,
      (_match, start: string, _id: string, body: string, end: string) =>
        start + body.replace(body.trim(), upgradeTimelineBlockBody(body.trim())) + end,
    );
  }

  const header = cleaned.slice(0, timelineHeading.index);
  const details = ["作者", "出版社", "格式"]
    .map((label) =>
      new RegExp(`^- ${label}：(.+)$`, "m").exec(header)?.[1]?.trim(),
    )
    .filter(Boolean);
  const titleEnd = (title.index ?? 0) + title[0].length;
  const existingMetadata = header
    .slice(titleEnd)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith("##") && !line.startsWith("-") && !line.startsWith(">"));
  const metadata = details.length ? details.join(" · ") : existingMetadata || "";
  const prefix = cleaned.slice(0, titleEnd).trimEnd();
  const blocks = upgradeTimelineBlocks(parsed.blocks);
  return `${prefix}${metadata ? `\n\n${metadata}` : ""}\n\n${renderAnnotationTimeline(
    blocks,
    timelineSummary(blocks),
  )}`;
}

export function annotationBookKey(markdown: string): string {
  const frontmatter=/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(markdown)?.[1];
  const raw=frontmatter&&/^reader-center-book:[ \t]*(.+)$/m.exec(frontmatter)?.[1].trim();
  if(!raw)return '';
  if(raw.startsWith("'")&&raw.endsWith("'"))return raw.slice(1,-1).replace(/''/g,"'");
  try{const key=JSON.parse(raw);if(typeof key==='string')return key;}catch{}
  return /^[\p{L}\p{N}_:.-]+$/u.test(raw)?raw:'';
}

export function annotationFilePath(bookTitle: string, _bookKey: string, folder = ANNOTATION_ROOT): string {
  return `${folder}/${safeSegment(bookTitle, "未命名书籍")}.md`;
}

export function legacyAnnotationFilePath(bookTitle: string, bookKey: string, folder = ANNOTATION_ROOT): string {
  return `${folder}/${safeSegment(bookTitle,"未命名书籍")}--${safeSegment(bookKey,"book").slice(0,12)}.md`;
}

function newTimelineBlock(
  annotation: ReaderCenterAnnotation,
  sourceOrder: number,
): AnnotationTimelineBlock {
  return {
    id: safeIdentifier(annotation.id),
    createdAt: annotation.createdAt,
    body: renderAnnotation(annotation),
    sourceOrder,
  };
}

export function upsertAnnotationMarkdown(
  existing: string,
  annotation: ReaderCenterAnnotation,
): string {
  const normalizedExisting = cleanLegacyAnnotationMarkdown(existing);
  const parsed = parseAnnotationTimeline(normalizedExisting);
  const markerId = safeIdentifier(annotation.id);
  const blocks = upgradeTimelineBlocks(parsed.blocks).filter(
    (block) => block.id !== markerId,
  );
  blocks.push(newTimelineBlock(annotation, parsed.blocks.length));
  return `${renderHeader(annotation, normalizedExisting)}\n${renderAnnotationTimeline(
    blocks,
    timelineSummary(blocks),
  )}`;
}

function headerFromExisting(markdown: string, firstBlockStart: number | null): string {
  const timelineHeading = /^## (?:阅读时间线|阅读摘录)[ \t]*$/m.exec(markdown);
  if (timelineHeading) {
    return markdown.slice(0, timelineHeading.index).trimEnd();
  }
  if (firstBlockStart !== null) {
    return markdown.slice(0, firstBlockStart).trimEnd();
  }
  return markdown.trimEnd();
}

export function deleteAnnotationMarkdown(
  existing: string,
  annotationId: string,
): string {
  const normalizedExisting = cleanLegacyAnnotationMarkdown(existing);
  const parsed = parseAnnotationTimeline(normalizedExisting);
  const markerId = safeIdentifier(annotationId);
  const blocks = upgradeTimelineBlocks(parsed.blocks).filter(
    (block) => block.id !== markerId,
  );
  if (blocks.length === parsed.blocks.length) {
    return normalizedExisting.replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
  }
  const header = headerFromExisting(normalizedExisting, parsed.firstBlockStart);
  return `${header}\n\n${renderAnnotationTimeline(
    blocks,
    timelineSummary(blocks),
  )}`;
}

const WEREAD_MANAGED_START='<!-- reader-os-weread-managed:start -->';
const WEREAD_MANAGED_END='<!-- reader-os-weread-managed:end -->';
const timelineHeading=/^## (?:阅读时间线|阅读摘录)[ \t]*$/m;
function weReadManagedParts(existing:string):{prefix:string;owned:string;suffix:string}{
  const start=WEREAD_MANAGED_START,end=WEREAD_MANAGED_END;
  const starts=existing.split(start),ends=existing.split(end);
  if(starts.length===2&&ends.length===2&&existing.indexOf(start)<existing.indexOf(end))return {
    prefix:existing.slice(0,existing.indexOf(start)),owned:existing.slice(existing.indexOf(start)+start.length,existing.indexOf(end)).trim(),suffix:existing.slice(existing.indexOf(end)+end.length),
  };
  if(starts.length!==1||ends.length!==1)throw Error('微信读书笔记受管区标记异常，未覆盖原文件。');
  const match=timelineHeading.exec(existing),endings=[...existing.matchAll(/^(?:<!--|%%) rc-end:[^\r\n]+(?:-->|%%)[ \t]*$/gm)];
  if(!match||!endings.length)throw Error('旧版微信读书笔记无法安全识别受管区，未覆盖原文件。');
  const last=endings.at(-1)!,boundary=last.index!+last[0].length;
  const prefix=existing.slice(0,match.index),owned=existing.slice(match.index,boundary).trim(),suffix=existing.slice(boundary);
  const parsed=parseAnnotationTimeline(owned),expected=renderAnnotationTimeline(upgradeTimelineBlocks(parsed.blocks),timelineSummary(parsed.blocks)).trim();
  if(owned!==expected)throw Error('旧版微信读书笔记包含未归属文字，请先整理受管区；原文件已保留。');
  return {prefix,owned,suffix};
}
function renderWeReadRegion(prefix:string,rendered:string,suffix:string):string{
  const heading=timelineHeading.exec(rendered);if(!heading)throw Error('微信读书受管区格式异常，未覆盖原文件。');
  return prefix+WEREAD_MANAGED_START+'\n'+rendered.slice(heading.index).trimEnd()+'\n'+WEREAD_MANAGED_END+suffix;
}
/** WeRead owns only this explicit region. Everything outside is user content. */
export function upsertWeReadAnnotationMarkdown(existing:string,annotation:ReaderCenterAnnotation):string {
  if(!existing){const rendered=upsertAnnotationMarkdown('',annotation),at=timelineHeading.exec(rendered)!.index;return renderWeReadRegion(rendered.slice(0,at),rendered,'\n\n## 自由笔记\n\n');}
  const {prefix,owned,suffix}=weReadManagedParts(existing);
  return renderWeReadRegion(prefix,upsertAnnotationMarkdown(prefix+owned,annotation),suffix);
}
export function deleteWeReadAnnotationMarkdown(existing:string,annotationId:string):string{
  const {prefix,owned,suffix}=weReadManagedParts(existing);
  return renderWeReadRegion(prefix,deleteAnnotationMarkdown(prefix+owned,annotationId),suffix);
}
