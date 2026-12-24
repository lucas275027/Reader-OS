import { buildReaderCenterAiPosterContent } from "./readerCenterAiPoster";

declare const describe: any;
declare const it: any;
declare const expect: any;

describe("Reader Center AI answer poster", () => {
  it("turns one grounded answer into a compact share card", () => {
    const poster = buildReaderCenterAiPosterContent({
      answer: [
        "## 功能价值的实质就是满足基础需求与效率需求。",
        "",
        "1. **满足基础需求**——产品必须真正解决用户的核心痛点。",
        "2. **提升效率**——用更短时间、更低成本完成同等或更高质量任务。",
        "",
        "也就是说，真正的功能价值来自让用户更快、更便宜、更简单地达成目标。",
      ].join("\n"),
      question: "功能价值的实质是什么？",
      bookTitle: "真需求",
      chapter: "第一章 功能价值与效率需求",
    });

    expect(poster.title).toBe("功能价值的实质就是满足基础需求与效率需求。");
    expect(poster.points).toEqual([
      "满足基础需求——产品必须真正解决用户的核心痛点。",
      "提升效率——用更短时间、更低成本完成同等或更高质量任务。",
    ]);
    expect(poster.summary).toContain("更快、更便宜、更简单");
    expect(poster.bookTitle).toBe("真需求");
    expect(poster.chapter).toBe("第一章 功能价值与效率需求");
  });

  it("never promotes the user prompt into the insight title and drops empty numbered points", () => {
    const question = "请结合当前章节解释这段选中文字的含义、作者意图和关键观点。";
    const poster = buildReaderCenterAiPosterContent({
      answer: [
        "专业思维建立在长期知识和经验积累之上，但它并不是解决所有复杂问题的唯一钥匙。",
        "1. 厚积薄发：只有把底层细节掌握扎实，才能形成可靠判断。",
        "2. 高效解决重复问题：经验能降低成熟问题的决策成本。",
        "3. 专业思维的局限：",
        "4. 跨界需要重新拆解：复杂问题往往要求跳出单一专业框架。",
        "所以，专业思维是重要入口，但面对跨界问题还需要重新定义和拆解。",
      ].join("\n"),
      question,
      bookTitle: "麦肯锡结构化战略思维",
      chapter: "2.2 跨界的简单按钮",
    });
    expect(poster.title).not.toBe(question);
    expect(poster.title).toContain("专业思维");
    expect(poster.points.length).toBeGreaterThanOrEqual(2);
    expect(poster.points.length).toBeLessThanOrEqual(4);
    expect(poster.points.every((point) => !/[：:]\s*$/.test(point))).toBe(true);
  });
});

it('wraps long metadata and grows the canvas to keep all poster text above the footer',()=>{
 const draw:any[]=[];const ctx:any={font:'',fillStyle:'',measureText:(text:string)=>({width:Array.from(text).length*(Number((ctx.font.match(/(\d+)px/)||[])[1])||30)}),fillText:(text:string,x:number,y:number)=>draw.push({text,x,y,width:ctx.measureText(text).width}),fillRect:()=>{},beginPath:()=>{},roundRect:()=>{},fill:()=>{},moveTo:()=>{},lineTo:()=>{},stroke:()=>{}};
 const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=(()=>ctx) as any;
 try{const canvas=require('./readerCenterAiPoster').renderReaderCenterAiPosterCanvas({title:'标题'.repeat(30),bookTitle:'很长的书名'.repeat(30),chapter:'很长的章节'.repeat(30),quote:'引用'.repeat(80),points:Array(4).fill('完整论点'.repeat(90)),summary:'总结'.repeat(90)});
 const content=draw.filter(item=>!item.text.startsWith('Lucas Reader OS'));
 expect(content.every(item=>item.x+item.width<=950)).toBe(true);
 expect(Math.max(...content.map(item=>item.y))).toBeLessThan(canvas.height-130);
 expect(canvas.height).toBeGreaterThan(1440);
 }finally{HTMLCanvasElement.prototype.getContext=original;}
});
