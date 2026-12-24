import React from 'react';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import { formatKnowledgeType, safeKnowledgeDate } from '../../components/readerKnowledgeCenter/knowledgePresentation';
import { Button } from '../primitives/Controls';
import css from './KnowledgeWorkspace.module.css';
interface Props {
  cards: KnowledgeCardSummary[];
  sourceBookNames: Record<string, string>;
  selectedCardId?: string;
  onOpenCard: (id: string, trigger: HTMLElement | null) => void;
  layout?: 'grid' | 'list';
}
export function KnowledgeCards({
  cards,
  sourceBookNames,
  onOpenCard,
  selectedCardId,
  layout = 'grid'
}: Props) {
  return <div className={layout === 'grid' ? css.grid : css.list} aria-label={layout === 'grid' ? '知识卡画廊' : '知识卡列表'}>{cards.map(card => {
      const source = card.sourceBookKeys.map(key => sourceBookNames[key]).filter(Boolean).slice(0, 2).join(' · ');
      const date = safeKnowledgeDate(card.updatedAt);
      return <article className={css.card} key={card.id} aria-current={selectedCardId === card.id ? 'true' : undefined}><div className={css.row}><span className={css.tag}>{formatKnowledgeType(card.cardType)}</span><time className={css.metadata} dateTime={date?.iso}>{date?.label || '日期未知'}</time></div><h2>{card.title}</h2><p className={css.cardSummary}>{card.statement}</p><div className={css.tags}>{card.tags.slice(0, 3).map(tag => <span key={tag} className={css.tag}>#{tag}</span>)}</div><p className={css.metadata}>{source ? `来源 · ${source}` : card.sourceAnnotationIds.length ? `${card.sourceAnnotationIds.length} 条关联摘录` : '未关联来源'}</p><Button size="sm" variant="ghost" tone="neutral" onClick={event => onOpenCard(card.id, event.currentTarget)} aria-label={`打开知识卡：${card.title}`}>打开知识卡</Button></article>;
    })}</div>;
}
