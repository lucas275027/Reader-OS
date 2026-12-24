import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
export interface PublicKnowledgeSource {
  quote: string;
  bookTitle: string;
  chapter: string;
}
export function portableKnowledgeMarkdown(card: KnowledgeCardSummary, source?: PublicKnowledgeSource): string {
  const lines = [`# ${card.title}`, '', '## 核心知识', '', card.statement];
  if (card.reflection) lines.push('', '## 我的理解', '', card.reflection);
  if (source?.quote || source?.bookTitle || source?.chapter) {
    lines.push('', '## 来源', '');
    if (source.quote) lines.push(...source.quote.split(/\r?\n/).map(line => `> ${line}`), '');
    const attribution = [source.bookTitle ? `《${source.bookTitle}》` : '', source.chapter].filter(Boolean).join(' · ');
    if (attribution) lines.push(attribution);
  }
  if (card.tags.length) lines.push('', card.tags.slice(0, 12).map(tag => `#${tag}`).join(' '));
  if (card.aiInsight) lines.push('', '## AI 洞察', '', card.aiInsight);
  lines.push('', '---', 'Lucas Reader OS · Knowledge Card');
  return lines.join('\n');
}
