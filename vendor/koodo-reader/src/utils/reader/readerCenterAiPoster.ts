export interface ReaderCenterAiPosterContent {
  title: string;
  quote: string;
  points: string[];
  summary: string;
  bookTitle: string;
  chapter: string;
}

export interface ReaderCenterAiPosterSource {
  answer: string;
  question: string;
  bookTitle: string;
  chapter: string;
  quote?: string;
}

const cleanMarkdown = (value: string): string =>
  value
    .replace(/^\s{0,3}#{1,6}\s*/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*>\s?/g, "")
    .trim();

const SECTION_LABEL =
  /^(?:直接回答|关键观点|放回本章理解|本章理解|一句话总结|总结)[：:]?$/;
const LIST_PREFIX = /^\s*(?:\d+[.)、]|[-*•])\s+/;

const stripSectionPrefix = (value: string): string =>
  cleanMarkdown(value)
    .replace(/^(?:直接回答|关键观点|放回本章理解|本章理解|一句话总结|总结)[：:]\s*/u, "")
    .trim();

const isSubstantive = (value: string): boolean =>
  Boolean(value) && !SECTION_LABEL.test(value) && !/[：:]\s*$/.test(value);

const sentenceChunks = (value: string): string[] =>
  cleanMarkdown(value)
    .split(/(?<=[。！？!?])\s*/)
    .map((item) => stripSectionPrefix(item))
    .filter(isSubstantive);

const distillInsightTitle = (value: string): string => {
  const cleaned = stripSectionPrefix(value);
  if (cleaned.length <= 54) return cleaned;
  const clause = cleaned.split(/[，；;]/u)[0]?.trim() || "";
  if (clause.length >= 10 && clause.length <= 54) return clause;
  return `${cleaned.slice(0, 52).trim()}…`;
};

export const buildReaderCenterAiPosterContent = ({
  answer,
  bookTitle,
  chapter,
  quote = "",
}: ReaderCenterAiPosterSource): ReaderCenterAiPosterContent => {
  const rawLines = answer
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const normalizedLines = rawLines
    .map((line) => stripSectionPrefix(line))
    .filter(Boolean);

  const headingLine = rawLines.find((line) => {
    if (!/^#{1,6}\s+/.test(line)) return false;
    return isSubstantive(stripSectionPrefix(line));
  });
  const titleSource =
    (headingLine ? stripSectionPrefix(headingLine) : "") ||
    normalizedLines.find(
      (line) => !LIST_PREFIX.test(line) && isSubstantive(line)
    ) ||
    rawLines
      .filter((line) => LIST_PREFIX.test(line))
      .map((line) => stripSectionPrefix(line.replace(LIST_PREFIX, "")))
      .find(isSubstantive) ||
    "阅读洞察";
  const title = distillInsightTitle(titleSource);

  const points: string[] = rawLines
    .filter((line) => LIST_PREFIX.test(line))
    .map((line) => stripSectionPrefix(line.replace(LIST_PREFIX, "")))
    .filter(isSubstantive)
    .slice(0, 4);

  const proseLines = rawLines
    .filter((line) => line !== headingLine)
    .filter((line) => !LIST_PREFIX.test(line))
    .map((line) => stripSectionPrefix(line))
    .filter(isSubstantive)
    .filter((line) => line !== titleSource);

  if (points.length < 2) {
    for (const candidate of sentenceChunks(proseLines.join(" "))) {
      if (candidate === titleSource || points.includes(candidate)) continue;
      points.push(candidate);
      if (points.length >= 3) break;
    }
  }

  if (points.length === 0) {
    const fallback = sentenceChunks(answer).find(isSubstantive);
    if (fallback) points.push(fallback);
  }

  const summaryCandidate =
    proseLines[proseLines.length - 1] ||
    sentenceChunks(answer).find((line) => line !== titleSource) ||
    "";
  const summary =
    summaryCandidate && summaryCandidate !== points[points.length - 1]
      ? summaryCandidate.slice(0, 220)
      : "";

  return {
    title,
    quote: cleanMarkdown(quote).slice(0, 220),
    points: points.slice(0, 4),
    summary,
    bookTitle: cleanMarkdown(bookTitle),
    chapter: cleanMarkdown(chapter),
  };
};

const wrapCanvasText = (
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] => {
  const lines: string[] = [];
  let current = "";
  for (const char of text) {
    const candidate = current + char;
    if (current && context.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = char;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
};

export const renderReaderCenterAiPosterCanvas = (poster:ReaderCenterAiPosterContent):HTMLCanvasElement => {
 const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1440;
 const ctx=canvas.getContext("2d");if(!ctx)throw new Error("当前环境无法生成海报");
 const left=132,maxWidth=816;
 const fonts={title:'700 58px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',meta:'400 27px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',body:'500 31px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'};
 const lines=(text:string,font:string,width:number)=>{ctx.font=font;return wrapCanvasText(ctx,text,width);};
 const title=lines(poster.title,fonts.title,maxWidth),meta=lines([poster.bookTitle,poster.chapter].filter(Boolean).join(" · ")||"Lucas Reader OS · AI 阅读洞察",fonts.meta,maxWidth);
 const quote=poster.quote?lines(poster.quote,fonts.meta,maxWidth-56):[];
 const points=poster.points.slice(0,4).map(point=>lines(point,fonts.body,maxWidth-58));
 const summary=poster.summary?lines(poster.summary,fonts.body,maxWidth):[];
 let cursor=176;
 const draws:{text:string;x:number;y:number;font:string;color:string}[]=[];
 const add=(values:string[],x:number,font:string,color:string,lineHeight:number)=>{values.forEach(text=>{draws.push({text,x,y:cursor,font,color});cursor+=lineHeight;});};
 add(title,left,fonts.title,"#111827",78);cursor+=12;
 add(meta,left,fonts.meta,"#788596",40);cursor+=38;
 let quoteBox:{y:number;height:number}|null=null;
 if(quote.length){quoteBox={y:cursor-28,height:quote.length*42+48};add(quote,left+28,fonts.meta,"#64748b",42);cursor+=60;}
 points.forEach((point,index)=>{draws.push({text:String(index+1).padStart(2,"0"),x:left,y:cursor,font:fonts.body,color:"#3f79b7"});add(point,left+58,fonts.body,"#111827",48);cursor+=34;});
 if(summary.length){cursor+=20;add(summary,left,fonts.body,"#374151",48);}
 if(cursor+180>30000)throw new Error("海报内容过长，请先精简回答后重试。");
 canvas.height=Math.max(1440,Math.ceil(cursor+180));
 ctx.fillStyle="#eef8ff";ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle="#ffffff";ctx.beginPath();ctx.roundRect(76,80,928,canvas.height-160,34);ctx.fill();
 if(quoteBox){ctx.fillStyle="#f4f7fa";ctx.beginPath();ctx.roundRect(left,quoteBox.y,maxWidth,quoteBox.height,20);ctx.fill();}
 draws.forEach(item=>{ctx.font=item.font;ctx.fillStyle=item.color;ctx.fillText(item.text,item.x,item.y);});
 ctx.font=fonts.meta;ctx.fillStyle="#8a96a6";ctx.fillText("Lucas Reader OS · AI 阅读洞察",left,canvas.height-110);
 return canvas;
};
