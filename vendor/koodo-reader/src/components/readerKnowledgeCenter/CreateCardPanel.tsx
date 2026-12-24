import React from 'react';
import type NoteModel from '../../models/Note';
import { KnowledgeCardEditor } from '../../reader-ui/knowledge/KnowledgeCardEditor';
import { createKnowledgeCommands } from '../../reader-ui/adapters/knowledgeCommands';
export interface KnowledgeCardSummary {
  id: string;
  title: string;
  statement: string;
  reflection: string;
  cardType: string;
  tags: string[];
  sourceAnnotationIds: string[];
  sourceBookKeys: string[];
  relatedCardIds: string[];
  aiInsight?: string;
  createdAt: number;
  updatedAt: number;
}
interface Props {
  source: NoteModel;
  bookName: string;
  relatedCards: KnowledgeCardSummary[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}
export default function CreateCardPanel({
  source,
  bookName,
  relatedCards,
  onClose,
  onSaved
}: Props) {
  const lifetime = React.useMemo(() => new AbortController(), [source.key]);
  React.useEffect(() => () => lifetime.abort(), [lifetime]);
  const commands = React.useMemo(() => createKnowledgeCommands(lifetime.signal), [lifetime]);
  const initial = React.useMemo<KnowledgeCardSummary>(() => {
    const now = Date.now();
    return {
      id: `reader-card-${now}-${Math.random().toString(36).slice(2, 8)}`,
      title: source.chapter || bookName || '阅读知识卡',
      statement: source.text || '',
      reflection: '',
      cardType: 'viewpoint',
      tags: [...(source.tag || [])],
      sourceAnnotationIds: [source.key],
      sourceBookKeys: [source.bookKey],
      relatedCardIds: [],
      createdAt: now,
      updatedAt: now
    };
  }, [source.key, bookName]);
  return <KnowledgeCardEditor key={source.key} initialCard={initial} source={{
    quote: source.text,
    bookTitle: bookName,
    chapter: source.chapter
  }} relatedCards={relatedCards.filter(card => !card.sourceAnnotationIds.includes(source.key))} onClose={onClose} onSuggest={() => commands.suggest([source.key], initial.tags)} onSave={async card => {
    if (!(await commands.writeCard(card))) throw new Error('知识卡保存失败');
    if (!lifetime.signal.aborted) await onSaved();
  }} />;
}
