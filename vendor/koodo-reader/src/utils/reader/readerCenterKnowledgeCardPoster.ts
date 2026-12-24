export interface ReaderCenterKnowledgeCardPosterSource {
  title: string;
  statement: string;
  createdAt: number;
  quote: string;
  bookTitle: string;
  chapter: string;
  tags: string[];
}

export type ReaderCenterKnowledgeCardPosterTheme = "light" | "dark";

const POSTER_MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
] as const;

const clean = (value: string, maxLength: number) =>
  String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);

const wrapCanvasText = (
  ctx: CanvasRenderingContext2D,
  value: string,
  maxWidth: number,
  maxLines: number,
): string[] => {
  const text = clean(value, 4_000);
  if (!text) return [];
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = "";

  chars.forEach((char) => {
    const candidate = `${line}${char}`;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = char;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);

  if (lines.length <= maxLines) return lines;
  const bounded = lines.slice(0, maxLines);
  const last = bounded[maxLines - 1].replace(/[，。；、,.!?！？\s]+$/u, "");
  bounded[maxLines - 1] = `${last.slice(0, Math.max(1, last.length - 1))}…`;
  return bounded;
};

const drawCenteredLines = (
  ctx: CanvasRenderingContext2D,
  lines: string[],
  centerX: number,
  y: number,
  lineHeight: number,
) => {
  lines.forEach((line, index) => ctx.fillText(line, centerX, y + index * lineHeight));
  return y + lines.length * lineHeight;
};

export const sanitizeKnowledgeCardPosterFilename = (title: string) => {
  const sanitized = clean(title, 72)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return `${sanitized || "Knowledge Card"}.png`;
};

export const renderReaderCenterKnowledgeCardPoster = (
  source: ReaderCenterKnowledgeCardPosterSource,
  theme: ReaderCenterKnowledgeCardPosterTheme = "light",
): HTMLCanvasElement => {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("无法创建知识卡画布");

  const pageLeft = 120;
  const pageTop = 74;
  const pageWidth = 840;
  const pageHeight = 1292;
  const centerX = canvas.width / 2;
  const contentWidth = 660;
  const palette =
    theme === "dark"
      ? {
          canvas: "#151412",
          page: "#211f1c",
          primary: "#f4efe8",
          statement: "#eee8df",
          secondary: "#b8afa4",
          tertiary: "#8f877e",
          rule: "rgba(232, 222, 210, 0.24)",
          footer: "#777068",
        }
      : {
          canvas: "#f5f2ec",
          page: "#fffdf9",
          primary: "#2b2119",
          statement: "#302820",
          secondary: "#746d65",
          tertiary: "#9d958b",
          rule: "rgba(86, 70, 52, 0.24)",
          footer: "#aaa198",
        };
  const createdAt = Number.isFinite(source.createdAt)
    ? new Date(source.createdAt)
    : new Date();
  const day = String(createdAt.getDate()).padStart(2, "0");
  const monthYear = `${POSTER_MONTHS[createdAt.getMonth()]} ${createdAt.getFullYear()}`;
  const weekday = createdAt.toLocaleString("zh-CN", { weekday: "long" });

  ctx.fillStyle = palette.canvas;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = palette.page;
  ctx.fillRect(pageLeft, pageTop, pageWidth, pageHeight);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = palette.primary;
  ctx.font = '700 194px "Iowan Old Style", Baskerville, "Times New Roman", "Songti SC", serif';
  ctx.fillText(day, centerX, 302);

  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText(monthYear, centerX, 366);

  ctx.fillStyle = palette.secondary;
  ctx.font = '500 23px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.fillText(weekday, centerX, 410);

  ctx.fillStyle = palette.rule;
  ctx.fillRect(centerX - 34, 454, 68, 2);

  ctx.fillStyle = palette.statement;
  ctx.font = '400 38px "Iowan Old Style", "Songti SC", STSong, "Noto Serif CJK SC", serif';
  const statement = clean(source.statement || source.quote || source.title, 900);
  const statementLines = wrapCanvasText(ctx, statement, contentWidth, 9);
  drawCenteredLines(ctx, statementLines, centerX, 550, 62);

  const bookTitle = clean(source.bookTitle, 120);
  const chapter = clean(source.chapter, 120);
  const attribution = [bookTitle ? `《${bookTitle}》` : "", chapter]
    .filter(Boolean)
    .join(" · ");
  const sourceLine = attribution || clean(source.title, 120);

  ctx.fillStyle = palette.secondary;
  ctx.font = '400 25px "Iowan Old Style", "Songti SC", STSong, serif';
  const sourceLines = wrapCanvasText(ctx, sourceLine, 610, 2);
  drawCenteredLines(ctx, sourceLines, centerX, 1198, 36);

  const smallTitle = clean(source.title, 84);
  if (sourceLine !== smallTitle && smallTitle) {
    ctx.fillStyle = palette.tertiary;
    ctx.font = '500 20px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    const titleLines = wrapCanvasText(ctx, smallTitle, 560, 1);
    drawCenteredLines(ctx, titleLines, centerX, 1272, 28);
  }

  ctx.fillStyle = palette.footer;
  ctx.font = '500 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillText("Lucas Reader OS · Knowledge Card", centerX, 1334);

  return canvas;
};
