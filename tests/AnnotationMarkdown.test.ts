import { describe, expect, it } from "vitest";
import type { ReaderCenterAnnotation } from "../src/runtime/ReaderCenterProtocol";
import {
  annotationFilePath,
  annotationBookKey,
  deleteAnnotationMarkdown,
  upgradeAnnotationMarkdown,
  upsertAnnotationMarkdown,
} from "../src/annotations/AnnotationMarkdown";

const annotation: ReaderCenterAnnotation = {
  id: "note:123/unsafe",
  bookKey: "book-key-1234567890",
  bookTitle: "麦肯锡/方法:案例",
  bookAuthor: "作者",
  bookPublisher: "出版社",
  bookDescription: "书籍简介",
  bookFormat: "EPUB",
  chapter: "第 3 章",
  chapterIndex: 2,
  quote: "第一行\n第二行",
  note: "关联 [[招聘项目]]，稍后复盘。",
  percentage: "18.2",
  color: "background-#FEF3CD",
  tags: ["战略 咨询", "#待读", "战略 咨询"],
  cfi: '{"percentage":18.2}',
  range: '{"start":1}',
  // Timeline labels intentionally use the runtime's local clock. Construct the
  // fixture in local time so the assertion is stable on UTC CI and +08 Macs.
  createdAt: new Date(2026, 7, 21, 15, 20).getTime(),
  updatedAt: new Date(2026, 7, 21, 15, 30).getTime(),
};

describe("Reader Center annotation Markdown", () => {
  it("uses a safe, stable per-book vault path", () => {
    expect(annotationFilePath(annotation.bookTitle, annotation.bookKey)).toBe(
      "Reader Center/Annotations/麦肯锡-方法-案例.md",
    );
  });

  it("renders book metadata, a summary, native tags and exact return link", () => {
    const markdown = upsertAnnotationMarkdown("", annotation);

    expect(markdown).toContain("# 《麦肯锡/方法:案例》");
    expect(markdown).toContain("作者 · 出版社 · EPUB");
    expect(markdown).toContain("## 阅读摘录");
    expect(markdown).toContain("1 条摘录 · 最近摘录 2026-08-21");
    expect(markdown).toContain("> > 第一行\n> > 第二行");
    expect(markdown).toContain("关联 [[招聘项目]]，稍后复盘。");
    expect(markdown).toContain("> **15:20**　第 3 章\n>\n> #战略-咨询 · #待读\n>\n> > 第一行");
    expect(markdown).toContain("18.2%");
    expect(markdown).toContain("^rc-note-123-unsafe");
    expect(markdown).not.toContain("#FEF3CD");
    expect(markdown).not.toContain("颜色：");
    expect(markdown).toContain("obsidian://reader-center?");
    expect(markdown).not.toContain("reader-center:annotation:");
    expect(markdown).not.toContain("reader-center:location:");
    expect(markdown).not.toContain("Koodo");
  });

  it("encodes the exact book and annotation identifiers in its return link", () => {
    const markdown = upsertAnnotationMarkdown("", annotation);

    expect(markdown).toMatch(
      /\[返回原文 →\]\(obsidian:\/\/reader-center\?bookKey=book-key-1234567890&annotationId=note%3A123%2Funsafe\)\n\^rc-note-123-unsafe/,
    );
  });

  it("labels WeRead imports without inventing a local EPUB return target", () => {
    const markdown = upsertAnnotationMarkdown("", {
      ...annotation,
      id: "weread-bookmark-1",
      bookKey: "weread-remote-book",
      bookFormat: "微信读书",
      source: "weread",
      sourceUrl: "weread://book-detail?bookId=remote-book",
    });

    expect(markdown).toContain("[微信读书原文 →](weread://book-detail?bookId=remote-book)");
    expect(markdown).toContain("#微信读书");
    expect(markdown).not.toContain("obsidian://reader-center?");
  });

  it("updates an annotation in place instead of duplicating it", () => {
    const first = upsertAnnotationMarkdown("", annotation);
    const updated = upsertAnnotationMarkdown(first, {
      ...annotation,
      note: "更新后的 [[双链]]",
      tags: ["已完成"],
    });

    expect(updated.match(/\^rc-note-123-unsafe/g)).toHaveLength(1);
    expect(updated).toContain("更新后的 [[双链]]");
    expect(updated).not.toContain("稍后复盘");
    expect(updated).toContain("#已完成");
  });

  it("updates the second annotation without changing the first one", () => {
    const firstAnnotation = {
      ...annotation,
      id: "first",
      quote: "第一条原文",
      note: "第一条笔记",
    };
    const secondAnnotation = {
      ...annotation,
      id: "second",
      quote: "第二条原文",
      note: "第二条旧笔记",
    };
    const first = upsertAnnotationMarkdown("", firstAnnotation);
    const both = upsertAnnotationMarkdown(first, secondAnnotation);

    const updated = upsertAnnotationMarkdown(both, {
      ...secondAnnotation,
      quote: "第二条更新后原文",
      note: "第二条更新后笔记",
    });

    expect(updated).toContain("第一条原文");
    expect(updated).toContain("第一条笔记");
    expect(updated).toContain("^rc-first");
    expect(updated).toContain("第二条更新后原文");
    expect(updated).toContain("第二条更新后笔记");
    expect(updated).not.toContain("第二条旧笔记");
    expect(updated.match(/\^rc-(?:first|second)/g)).toHaveLength(2);
  });

  it("removes only the selected annotation block", () => {
    const first = upsertAnnotationMarkdown("", annotation);
    const secondAnnotation = { ...annotation, id: "second", quote: "保留" };
    const both = upsertAnnotationMarkdown(first, secondAnnotation);
    const remaining = deleteAnnotationMarkdown(both, annotation.id);

    expect(remaining).not.toContain("第一行");
    expect(remaining).toContain("保留");
    expect(remaining).toContain("^rc-second");
  });

  it("removes the second annotation without deleting the first one", () => {
    const firstAnnotation = {
      ...annotation,
      id: "first",
      quote: "第一条必须保留",
    };
    const secondAnnotation = {
      ...annotation,
      id: "second",
      quote: "第二条应被删除",
    };
    const first = upsertAnnotationMarkdown("", firstAnnotation);
    const both = upsertAnnotationMarkdown(first, secondAnnotation);

    const remaining = deleteAnnotationMarkdown(both, secondAnnotation.id);

    expect(remaining).toContain("第一条必须保留");
    expect(remaining).toContain("^rc-first");
    expect(remaining).not.toContain("第二条应被删除");
    expect(remaining).not.toContain("^rc-second");
  });

  it("removes a middle annotation while preserving both neighbors", () => {
    const firstAnnotation = {
      ...annotation,
      id: "first",
      quote: "前一条必须保留",
    };
    const middleAnnotation = {
      ...annotation,
      id: "middle",
      quote: "中间条应被删除",
    };
    const lastAnnotation = {
      ...annotation,
      id: "last",
      quote: "后一条必须保留",
    };
    const first = upsertAnnotationMarkdown("", firstAnnotation);
    const firstTwo = upsertAnnotationMarkdown(first, middleAnnotation);
    const all = upsertAnnotationMarkdown(firstTwo, lastAnnotation);

    const remaining = deleteAnnotationMarkdown(all, middleAnnotation.id);

    expect(remaining).toContain("前一条必须保留");
    expect(remaining).toContain("^rc-first");
    expect(remaining).not.toContain("中间条应被删除");
    expect(remaining).not.toContain("^rc-middle");
    expect(remaining).toContain("后一条必须保留");
    expect(remaining).toContain("^rc-last");
  });

  it("keeps an earlier note with a level-two heading when updating a later annotation", () => {
    const firstAnnotation = {
      ...annotation,
      id: "first",
      quote: "带标题笔记的原文",
      note: "笔记开头\n\n## 用户自己的二级标题\n\n标题后的笔记内容",
    };
    const secondAnnotation = {
      ...annotation,
      id: "second",
      quote: "后续批注",
      note: "等待更新",
    };
    const first = upsertAnnotationMarkdown("", firstAnnotation);
    const both = upsertAnnotationMarkdown(first, secondAnnotation);

    const updated = upsertAnnotationMarkdown(both, {
      ...secondAnnotation,
      note: "后续批注已更新",
    });

    expect(updated).toContain("带标题笔记的原文");
    expect(updated).toContain("## 用户自己的二级标题");
    expect(updated).toContain("标题后的笔记内容");
    expect(updated).toContain("^rc-first");
    expect(updated).toContain("后续批注已更新");
    expect(updated).not.toContain("等待更新");
  });

  it("cleans legacy visible bridge comments when an old note is touched", () => {
    const legacy = [
      "# 《旧书》阅读批注",
      "",
      "<!-- reader-center:annotation:old:start -->",
      "## 第一章 · 0.01668290483594289%",
      "",
      "> 旧划线",
      "",
      "^rc-old",
      "<!-- reader-center:location:%7B%22cfi%22%3A%22%7D -->",
      "<!-- reader-center:annotation:old:end -->",
      "",
    ].join("\n");
    const cleaned = upsertAnnotationMarkdown(legacy, {
      ...annotation,
      id: "old",
      bookTitle: "旧书",
      quote: "新划线",
    });

    expect(cleaned).not.toContain("reader-center:location:");
    expect(cleaned).not.toContain("reader-center:annotation:");
    expect(cleaned).toContain("新划线");
  });

  it("upgrades an existing timeline without waiting for another highlight", () => {
    const legacy = upsertAnnotationMarkdown("", annotation)
      .replace("> #战略-咨询 · #待读\n>\n", "")
      .replace("> `18.2%`", "> #战略-咨询 · #待读\n>\n> `18.2%`")
      .replace("作者 · 出版社 · EPUB", "## 书籍介绍\n- 作者：作者\n- 出版社：出版社\n- 格式：EPUB")
      .replace("## 阅读摘录\n\n1 条摘录 · 最近摘录 2026-08-21 · 最新在前", "## 阅读时间线")
      .replace("> **15:20**　第 3 章\n>\n> > 第一行\n> > 第二行", "#### 15:20:00 · 第 3 章\n\n> [!quote]\n> 第一行\n> 第二行")
      .replace(">\n> *我的想法*\n>\n> 关联 [[招聘项目]]，稍后复盘。", "> [!note] 我的笔记\n> 关联 [[招聘项目]]，稍后复盘。")
      .replace(">\n> #战略-咨询 · #待读\n>\n> `18.2%`　[返回原文 →]", "`18.2%` · [↩ 返回原文]")
      .replace("\n^rc-note-123-unsafe", " · #战略-咨询 · #待读 ^rc-note-123-unsafe");

    const upgraded = upgradeAnnotationMarkdown(legacy);

    expect(upgraded).toContain("作者 · 出版社 · EPUB");
    expect(upgraded).toContain("## 阅读摘录");
    expect(upgraded).toContain("1 条摘录 · 最近摘录 2026-08-21");
    expect(upgraded).not.toContain("## 书籍介绍");
    expect(upgraded).toContain("^rc-note-123-unsafe");
    expect(upgraded).toContain("### 2026.08.21  周五");
    expect(upgraded).toContain("> **15:20**　第 3 章");
    expect(upgraded).toContain("> > 第一行\n> > 第二行");
    expect(upgraded).not.toContain("[!quote]");
    expect(upgraded).not.toContain("15:20:00");
  });
});

it("moves existing generated footer tags above the quote without changing handwritten content", () => {
  const current = upsertAnnotationMarkdown("", {
    ...annotation,
    note: "我的 [[关联]]\n#手写标签\n含有 `代码` 与 **加粗** 的想法。",
  });
  const old = current
    .replace("> #战略-咨询 · #待读\n>\n", "")
    .replace("> `18.2%`", "> #战略-咨询 · #待读\n>\n> `18.2%`");
  const upgraded = upgradeAnnotationMarkdown(old);
  expect(upgraded).toBe(current);
  expect(upgradeAnnotationMarkdown(upgraded)).toBe(upgraded);
  expect(upgraded).toContain("> #手写标签\n> 含有 `代码` 与 **加粗** 的想法。");
});

it("keeps a handwritten tag paragraph when it is not the generated footer tail", () => {
  const current = upsertAnnotationMarkdown("", { ...annotation, tags: [], note: "#手写标签\n保留这行" });
  expect(upgradeAnnotationMarkdown(current)).toBe(current);
});

it("preserves handwritten text outside managed records during a current journal upgrade", () => {
  const current = upsertAnnotationMarkdown("", annotation)
    .replace("<!-- rc-start:", "手写前言 [[关联]]\n\n<!-- rc-start:") + "\n手写后记，不属于摘录。\n";
  const old = current
    .replace("> #战略-咨询 · #待读\n>\n", "")
    .replace("> `18.2%`", "> #战略-咨询 · #待读\n>\n> `18.2%`");
  expect(upgradeAnnotationMarkdown(old)).toBe(current);
  expect(upgradeAnnotationMarkdown(current)).toBe(current);
});

it('keeps exact book identity after Obsidian YAML serialization and bounds file name bytes',()=>{
 for(const value of ['"1787924107371"',"'1787924107371'",'1787924107371'])expect(annotationBookKey(`---\nreader-center-book: ${value}\n---\n`)).toBe('1787924107371');
 expect(new TextEncoder().encode(annotationFilePath('书'.repeat(200),'key').split('/').at(-1)).length).toBeLessThan(200);
 expect(annotationFilePath('CON','key')).not.toMatch(/\/CON\.md$/);
});

it('protects WeRead managed markers and the free-writing area',async()=>{
 const {upsertWeReadAnnotationMarkdown}=await import('../src/annotations/AnnotationMarkdown');
 const value={...annotation,source:'weread' as const,bookKey:'weread-a'};
 const first=upsertWeReadAnnotationMarkdown('',value)+'用户自写总结\n';
 const second=upsertWeReadAnnotationMarkdown(first,{...value,quote:'新划线'});
 expect(second).toContain('用户自写总结');
 expect(second).toContain('新划线');
 expect(()=>upsertWeReadAnnotationMarkdown(first.replace('<!-- reader-os-weread-managed:end -->',''),value)).toThrow('标记');
 const old=upsertAnnotationMarkdown('',value)+'\n历史手写内容\n';
 expect(upsertWeReadAnnotationMarkdown(old,value)).toContain('历史手写内容');
});
