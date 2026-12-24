import {validCategoryFields,PrimaryCategory} from '../../models/bookCategories';
import {validBookTags} from './bookTags';
import type Book from '../../models/Book';
export interface BookMetadataDraft {
  name: string;
  author: string;
  publisher: string;
  description: string;
  path: string;
  cover?: string;
  tags?: string[];
  primaryCategory?:PrimaryCategory;
  categorySource?:"manual"|"ai";
}
interface Services {
  publish?: (book:Book)=>Promise<Book>;
  save: (book: Book) => Promise<void>;
  saveCover: (book: Book) => Promise<void>;
  downloadCover: (url: string) => Promise<string>;
}
export async function saveBookMetadata(source: Book, draft: BookMetadataDraft, services: Services): Promise<Book> {
  if(!validCategoryFields(draft))throw Error('主分类无效');
  if(draft.tags!==undefined&&!validBookTags(draft.tags))throw Error('分类标签格式无效');
  if (!draft.name.trim()) throw new Error('请填写书名');
  let next = {
    ...source,
    name: draft.name.trim(),
    author: draft.author,
    publisher: draft.publisher,
    description: draft.description,
    path: draft.path,
    ...(draft.tags!==undefined?{tags:[...draft.tags]}:{}),...(draft.primaryCategory!==undefined?{primaryCategory:draft.primaryCategory,categorySource:draft.categorySource||"manual" as const}:{})
  };
  if (draft.cover && draft.cover !== source.cover) {
    next.cover = /^https?:\/\//.test(draft.cover) ? await services.downloadCover(draft.cover) : draft.cover;
    if (!next.cover.startsWith('data:image/')) throw new Error('封面图片无效，请重新选择');

  }
  if(services.publish)next=await services.publish(next);
  if(draft.cover && draft.cover!==source.cover)await services.saveCover(next);
  await services.save(next);
  return next;
}
