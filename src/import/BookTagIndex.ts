import type {BookMetadataRevision} from './VaultBookMetadataStore';
const start='<!-- reader-center:book-info:start -->',end='<!-- reader-center:book-info:end -->';
/** Generated tag properties are a read-only projection; retain handwritten body additions. */
export function renderBookTagIndex(record:BookMetadataRevision,previous=''):string {
 const {fields:f,md5}=record;
 const header=['---',`reader-center-book-id: ${JSON.stringify(md5)}`,`title: ${JSON.stringify(f.name)}`,`aliases: ${JSON.stringify([f.name])}`,`author: ${JSON.stringify(f.author)}`,`tags: ${JSON.stringify(f.tags||[])}`,...(f.primaryCategory!==undefined?[`primary-category: ${JSON.stringify(f.primaryCategory)}`]:[]),'---'].join('\n');
 const title=f.name.replace(/[<>\r\n]/g,' ');
 const block=`${start}\n# ${title}\n\n作者：${f.author.replace(/[<>\r\n]/g,' ')}\n\n主分类与跨领域标签由 Reader OS 书架维护，请在「编辑图书信息」中修改。此笔记用于 Obsidian 标签查看与搜索。\n${end}`;
 if(!previous)return `${header}\n\n${block}\n`;
 const headerEnd=previous.indexOf('\n---\n',4),a=previous.indexOf(start,headerEnd+5),b=previous.indexOf(end,a+start.length);
 if(!previous.startsWith('---\n')||headerEnd<0||a<0||b<0||!previous.slice(0,headerEnd).includes(`reader-center-book-id: ${JSON.stringify(md5)}`))throw Error('图书资料笔记不是有效的自动生成文件，已保留原文件');
 return header+previous.slice(headerEnd+4, a)+block+previous.slice(b+end.length);
}
