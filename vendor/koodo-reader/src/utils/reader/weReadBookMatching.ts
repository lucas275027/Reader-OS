import type {WeReadBook} from '../../reader-ui/weread/weReadBridge';
import type {LocalLink} from './weReadLocalNotes';

interface LocalBook {
  md5: string;
  name: string;
  author?: string;
}

function normalized(value: string | undefined): string {
  return (value ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function authorKey(value: string | undefined): string {
  const clean = (value ?? '').normalize('NFKC')
    .replace(/^\s*(?:\[[^\]]{1,5}\]|\([^)]{1,5}\))\s*/, '')
    .replace(/(?:\s|\))+(?:编著|著|编)\s*$/, '');
  const key = normalized(clean);
  return ['未知作者', '作者未知', '作者名', '佚名', 'unknown'].includes(key) ? '' : key;
}

function titleParts(value: string): {full: string; main: string; hasSubtitle: boolean} {
  const clean = value.normalize('NFKC').replace(/\.epub$/i, '').replace(/[《》]/g, '').trim();
  const parts = clean.split(/:|——/);
  return {full: normalized(clean), main: normalized(parts[0]), hasSubtitle: parts.length > 1};
}

export function matchWeReadBooks(
  remoteBooks: WeReadBook[],
  localBooks: LocalBook[],
  existing: LocalLink[],
): LocalLink[] {
  const matching = new Map<string, LocalBook[]>();
  const candidatesPerLocal = new Map<string, number>();
  const catalog = localBooks.map(book => ({book, title: titleParts(book.name), author: authorKey(book.author)}));
  for (const remote of remoteBooks) {
    const title = titleParts(remote.title);
    const author = authorKey(remote.author);
    if (!author || !title.full) continue;
    const candidates = catalog.filter(local =>
      local.author === author && (
        title.full === local.title.full ||
        (title.main.length >= 4 && title.main === local.title.main && title.hasSubtitle !== local.title.hasSubtitle)
      ),
    ).map(local => local.book);
    matching.set(remote.bookId, candidates);
    for (const candidate of candidates) {
      candidatesPerLocal.set(candidate.md5, (candidatesPerLocal.get(candidate.md5) ?? 0) + 1);
    }
  }
  const results: LocalLink[] = [];
  for (const [bookId, candidates] of matching) {
    if (candidates.length !== 1) continue;
    const localMd5 = candidates[0].md5;
    if (candidatesPerLocal.get(localMd5) !== 1 || existing.some(link => link.bookId === bookId || link.localMd5 === localMd5)) continue;
    results.push({bookId, localMd5});
  }
  return results;
}
