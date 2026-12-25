import { DEFAULT_READER_DATA_FOLDER, readerDataPaths, folderAncestors } from '../storage/ReaderDataPaths';
import {
  annotationFilePath,
  annotationBookKey,
  legacyAnnotationFilePath,
  deleteAnnotationMarkdown,
  upgradeAnnotationMarkdown,
  upsertAnnotationMarkdown,
  upsertWeReadAnnotationMarkdown,
  deleteWeReadAnnotationMarkdown,
} from "./AnnotationMarkdown";
import type { ReaderCenterAnnotation } from "../runtime/ReaderCenterProtocol";
import {
  parseKnowledgeSourceAnnotations,
  type KnowledgeSourceAnnotation,
} from "../knowledge/KnowledgeSourceMarkdown";

export interface AnnotationVaultFile {
  path: string;
}

export interface AnnotationVault {
  getAbstractFileByPath(path: string): AnnotationVaultFile | null;
  getMarkdownFiles?: () => AnnotationVaultFile[];
  createFolder(path: string): Promise<unknown>;
  read(file: AnnotationVaultFile): Promise<string>;
  create(path: string, data: string): Promise<AnnotationVaultFile>;
  modify(file: AnnotationVaultFile, data: string): Promise<void>;
  rename?(file: AnnotationVaultFile, path: string): Promise<void>;
}

export class VaultAnnotationStore {
  private readonly queues = new Map<string, Promise<void>>();
  private writesPaused = false;
  pauseWrites(): void { this.writesPaused = true; }
  private folderReady: Promise<void> | null = null;

  private readonly folder: string;
  constructor(private readonly vault: AnnotationVault, root = DEFAULT_READER_DATA_FOLDER) { this.folder = readerDataPaths(root).annotations; }
  async settled(): Promise<void> { await Promise.all(this.queues.values()); }

  // File names are presentation; book identity always comes from frontmatter.
  private async findBookFile(bookKey:string, title:string):Promise<{file:AnnotationVaultFile;markdown:string}|null>{
    const candidates=this.vault.getMarkdownFiles?.().filter(file=>file.path.startsWith(`${this.folder}/`))||[];
    for(const path of [annotationFilePath(title,bookKey,this.folder),legacyAnnotationFilePath(title,bookKey,this.folder)]){
      const file=this.vault.getAbstractFileByPath(path);
      if(file&&!candidates.some(item=>item.path===path))candidates.push(file);
    }
    let found:{file:AnnotationVaultFile;markdown:string}|null=null;
    for(const file of candidates){
      const markdown=await this.vault.read(file);
      if(annotationBookKey(markdown)!==bookKey)continue;
      if(found)throw new Error('同一本书存在多份阅读笔记，请先合并后重试；未覆盖任何笔记。');
      found={file,markdown};
    }
    return found;
  }

  private availablePath(title:string,bookKey:string,author='',exclude=''):string{
    const occupied=new Set((this.vault.getMarkdownFiles?.()||[]).filter(file=>file.path!==exclude).map(file=>file.path.normalize('NFKC').toLocaleLowerCase()));
    const free=(path:string)=>!occupied.has(path.normalize('NFKC').toLocaleLowerCase())&&(!this.vault.getAbstractFileByPath(path)||path===exclude);
    const base=annotationFilePath(title,bookKey,this.folder);
    if(free(base))return base;
    const named=author.trim()?annotationFilePath(`${title} · ${author}`,bookKey,this.folder):base;
    if(named!==base&&free(named))return named;
    for(let n=2;n<10000;n++){
      const path=named.slice(0,-3)+`（${n}）.md`;
      if(free(path))return path;
    }
    throw new Error('同名阅读笔记过多，请调整书名后重试。');
  }

  upsert(annotation: ReaderCenterAnnotation): Promise<void> {
    return this.enqueue('annotations',async()=>{
      await this.ensureFolders();
      const existing=await this.findBookFile(annotation.bookKey,annotation.bookTitle);
      const render=annotation.source==='weread'?upsertWeReadAnnotationMarkdown:upsertAnnotationMarkdown;
      if(existing){await this.vault.modify(existing.file,render(existing.markdown,annotation));return;}
      const path=this.availablePath(annotation.bookTitle,annotation.bookKey,annotation.bookAuthor);
      await this.vault.create(path,render('',annotation));
    });
  }

  delete(annotation:{id:string;bookKey:string;bookTitle:string}):Promise<void>{
    return this.enqueue('annotations',async()=>{
      const existing=await this.findBookFile(annotation.bookKey,annotation.bookTitle);
      if(existing){const render=annotation.bookKey.startsWith('weread-')||existing.markdown.includes('<!-- reader-os-weread-managed:')?deleteWeReadAnnotationMarkdown:deleteAnnotationMarkdown;await this.vault.modify(existing.file,render(existing.markdown,annotation.id));}
    });
  }

  async findByIds(ids: string[]): Promise<{
    annotations: KnowledgeSourceAnnotation[];
    missingIds: string[];
  }> {
    const requestedIds = ids.map((id) => id.trim()).filter(Boolean);
    if (!requestedIds.length) return { annotations: [], missingIds: [] };

    const requested = new Set(requestedIds);
    const found = new Map<string, KnowledgeSourceAnnotation>();
    const files =
      this.vault
        .getMarkdownFiles?.()
        .filter(
          (file) =>
            file.path.startsWith(`${this.folder}/`) &&
            file.path.endsWith(".md"),
        ) ?? [];

    for (const file of files) {
      if (found.size === requested.size) break;
      const markdown = await this.vault.read(file);
      for (const annotation of parseKnowledgeSourceAnnotations(markdown)) {
        if (requested.has(annotation.id) && !found.has(annotation.id)) {
          found.set(annotation.id, annotation);
        }
      }
    }

    return {
      annotations: requestedIds
        .map((id) => found.get(id))
        .filter((item): item is KnowledgeSourceAnnotation => item !== undefined),
      missingIds: requestedIds.filter((id) => !found.has(id)),
    };
  }

  migrateLegacyFiles():Promise<void>{
    return this.enqueue('annotations',async()=>{
      const files=this.vault.getMarkdownFiles?.().filter(file=>file.path.startsWith(`${this.folder}/`))||[];
      const records=await Promise.all(files.map(async file=>({file,markdown:await this.vault.read(file)})));
      for(const {file,markdown} of records){
        const cleaned=upgradeAnnotationMarkdown(markdown);
        if(cleaned!==markdown)await this.vault.modify(file,cleaned);
        const key=annotationBookKey(cleaned), title=/^# 《([^\r\n]+)》[ \t]*$/m.exec(cleaned)?.[1];
        if(!key||!title||!this.vault.rename)continue;
        if(records.filter(record=>annotationBookKey(record.markdown)===key).length>1)continue;
        const legacy=legacyAnnotationFilePath(title,key,this.folder);
        if(!file.path.endsWith(legacy.slice(legacy.lastIndexOf('--'))))continue;
        const path=this.availablePath(title,key,'',file.path);
        if(path!==file.path)await this.vault.rename(file,path);
      }
    });
  }

  private ensureFolders(): Promise<void> {
    if (!this.folderReady) {
      this.folderReady = (async () => {
        for (const folder of folderAncestors(this.folder)) {
          if (!this.vault.getAbstractFileByPath(folder)) {
            await this.vault.createFolder(folder);
          }
        }
      })();
    }
    return this.folderReady;
  }

  private enqueue(path: string, action: () => Promise<void>): Promise<void> {
    if (this.writesPaused) return Promise.reject(new Error('阅读数据正在移动，请稍后重试'));
    const previous = this.queues.get(path) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(action);
    this.queues.set(path, current);
    const release = () => {
      if (this.queues.get(path) === current) {
        this.queues.delete(path);
      }
    };
    void current.then(release,release);
    return current;
  }
}
