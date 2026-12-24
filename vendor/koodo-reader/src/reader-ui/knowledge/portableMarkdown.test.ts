import { portableKnowledgeMarkdown } from './portableMarkdown';
declare const it: any, expect: any;
const card: any = {
  id: 'private-id',
  title: 'Title',
  statement: 'Reusable idea',
  reflection: 'Reflection',
  tags: ['one'],
  sourceAnnotationIds: ['private-annotation'],
  sourceBookKeys: ['private-book'],
  relatedCardIds: ['private-related'],
  aiInsight: 'Insight',
  createdAt: 1,
  updatedAt: 2,
  vaultPath: 'Secret/Vault'
};
it('exports useful content and attribution without internal IDs or paths', () => {
  const value = portableKnowledgeMarkdown(card, {
    quote: 'line1\nline2',
    bookTitle: 'Book',
    chapter: 'Chapter'
  });
  for (const text of ['Reusable idea', 'Reflection', 'Insight', '《Book》', 'Chapter', '> line1\n> line2', '#one']) expect(value).toContain(text);
  for (const text of ['private-id', 'private-annotation', 'private-book', 'private-related', 'Secret/Vault']) expect(value).not.toContain(text);
});
it('permits a standalone card and does not invent missing source metadata', () => {
  const value = portableKnowledgeMarkdown({
    ...card,
    sourceAnnotationIds: [],
    sourceBookKeys: []
  });
  expect(value).not.toContain('## 来源');
  expect(value).not.toContain('undefined');
});
