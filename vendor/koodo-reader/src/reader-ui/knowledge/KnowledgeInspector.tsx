import React from 'react';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import { formatKnowledgeType, safeKnowledgeDate } from '../../components/readerKnowledgeCenter/knowledgePresentation';
import { createKnowledgeCommands, KnowledgeSourceAnnotation } from '../adapters/knowledgeCommands';
import { visibleRelatedCards } from '../adapters/relatedKnowledge';
import BookUtil from '../../utils/file/bookUtil';
import DatabaseService from '../../utils/storage/databaseService';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import { Dialog } from '../overlays/Dialog';
import { Button, Message } from '../primitives/Controls';
import { KnowledgeSharePanel } from './KnowledgeSharePanel';
import { KnowledgeCardEditor } from './KnowledgeCardEditor';
import css from './KnowledgeWorkspace.module.css';
interface Props {
  card: KnowledgeCardSummary;
  allCards: KnowledgeCardSummary[];
  returnFocus: HTMLElement | null;
  onClose: () => void;
  onSelectCard: (id: string) => void;
  onCardUpdated: (card: KnowledgeCardSummary) => void;
}
export function KnowledgeInspector({
  card,
  allCards,
  returnFocus,
  onClose,
  onSelectCard,
  onCardUpdated
}: Props) {
  const [sources, setSources] = React.useState<KnowledgeSourceAnnotation[]>([]),
    [missing, setMissing] = React.useState<string[]>([]),
    [loading, setLoading] = React.useState(true),
    [error, setError] = React.useState(''),
    [retry, setRetry] = React.useState(0),
    [saving, setSaving] = React.useState(false),
    [share, setShare] = React.useState(false),
    [editing, setEditing] = React.useState(false);
  const epoch = React.useRef(0),
    running = React.useRef(false),
    trigger = React.useRef<HTMLElement | null>(returnFocus),
    shareTrigger = React.useRef<HTMLElement>(null);
  trigger.current = returnFocus;
  const lifetime = React.useMemo(() => new AbortController(), [card.id]);
  const commands = React.useMemo(() => createKnowledgeCommands(lifetime.signal), [lifetime]);
  React.useEffect(() => {
    epoch.current++;
    running.current = false;
    setSaving(false);
    setShare(false);
    setEditing(false);
    return () => {
      epoch.current++;
      lifetime.abort();
    };
  }, [lifetime]);
  React.useEffect(() => {
    const abort = new AbortController();
    setSources([]);
    setMissing([]);
    setError('');
    setLoading(true);
    createKnowledgeCommands(abort.signal).sources(card.sourceAnnotationIds).then(result => {
      if (!abort.signal.aborted) {
        setSources(result.annotations);
        setMissing(result.missingIds);
      }
    }, reason => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : '来源读取失败');
    }).finally(() => {
      if (!abort.signal.aborted) setLoading(false);
    });
    return () => abort.abort();
  }, [card.id, card.sourceAnnotationIds, retry]);
  const saveCard = async (next: KnowledgeCardSummary) => {
    const token = epoch.current;
    const ok = await commands.writeCard(next);
    if (!ok) throw new Error('知识卡保存失败');
    if (token === epoch.current) onCardUpdated(next);
  };
  const toggle = async (id: string) => {
    if (running.current) return;
    const token = epoch.current;
    running.current = true;
    setSaving(true);
    setError('');
    try {
      await saveCard({
        ...card,
        relatedCardIds: card.relatedCardIds.includes(id) ? card.relatedCardIds.filter(key => key !== id) : [...card.relatedCardIds, id],
        updatedAt: Date.now()
      });
    } catch (reason) {
      if (token === epoch.current) setError(reason instanceof Error ? reason.message : '关联保存失败');
    } finally {
      if (token === epoch.current) {
        running.current = false;
        setSaving(false);
      }
    }
  };
  const jump = async (source: KnowledgeSourceAnnotation) => {
    const token = epoch.current;
    try {
      const [note, book] = await Promise.all([DatabaseService.getRecord(source.id, 'notes'), DatabaseService.getRecord(source.bookKey, 'books')]);
      if (!note || !book || note.bookKey !== source.bookKey || !note.cfi) throw new Error('原始摘录或书籍已不可用');
      let location: any;
      try {
        location = JSON.parse(note.cfi) || {};
      } catch {
        location = {
          cfi: note.cfi,
          chapterTitle: note.chapter
        };
      }
      if (token !== epoch.current) return;
      ConfigService.setObjectConfig(source.bookKey, location, 'recordLocation');
      BookUtil.redirectBook(book);
    } catch (reason) {
      if (token === epoch.current) setError(reason instanceof Error ? reason.message : '无法回到原文');
    }
  };
  const source = sources[0] ? {
    quote: sources[0].quote,
    bookTitle: sources[0].bookTitle,
    chapter: sources[0].chapter
  } : undefined;
  const related = visibleRelatedCards(card, allCards);
  return <><Dialog open label="知识卡详情" description={`${formatKnowledgeType(card.cardType)} · ${safeKnowledgeDate(card.updatedAt)?.label || '日期未知'}`} triggerRef={trigger} onClose={() => {
      if (!saving) onClose();
    }} footer={<><Button disabled={saving} onClick={() => setEditing(true)}>编辑知识卡</Button><Button ref={shareTrigger} disabled={loading || saving} variant="solid" tone="accent" onClick={() => setShare(true)}>分享知识卡</Button></>}><div className={css.content}><h2>{card.title}</h2><section className={css.section}><h3>核心知识</h3><p className={css.statement}>{card.statement}</p></section><section className={css.section}><h3>来源摘录</h3>{loading && <Message>正在读取来源…</Message>}{!loading && !sources.length && !error && <Message>未关联可用来源</Message>}{sources.map(item => <div className={css.source} key={item.id}><blockquote>{item.quote}</blockquote><p>《{item.bookTitle}》 · {item.chapter || '未标章节'}</p><Button onClick={() => jump(item)}>回到原文</Button></div>)}{!!missing.length && <Message>{missing.length} 条历史来源当前不可用</Message>}</section><section className={css.section}><h3>我的理解</h3><p>{card.reflection || '尚未补充个人理解。'}</p></section>{card.aiInsight && <section className={css.section}><h3>AI 洞察</h3><p>{card.aiInsight}</p></section>}{!!card.tags.length && <div className={css.tags} aria-label="知识卡标签">{card.tags.map(tag => <span className={css.tag} key={tag}>#{tag}</span>)}</div>}<section className={css.section}><h3>相关知识</h3>{!related.length && <Message>暂未发现高相关知识卡。</Message>}{related.map(({
            candidate
          }) => <div className={css.row} key={candidate.id}><Button variant="ghost" onClick={() => onSelectCard(candidate.id)}>{candidate.title}</Button><Button disabled={saving} onClick={() => toggle(candidate.id)}>{card.relatedCardIds.includes(candidate.id) ? '取消关联' : '关联'}</Button></div>)}</section>{error && <><Message error>{error}</Message><Button onClick={() => setRetry(old => old + 1)}>重试读取来源</Button></>}</div></Dialog>{share && <KnowledgeSharePanel card={card} source={source} triggerRef={shareTrigger} onClose={() => setShare(false)} />} {editing && <KnowledgeCardEditor initialCard={card} source={source} relatedCards={allCards} onSave={saveCard} onClose={() => setEditing(false)} onSuggest={card.sourceAnnotationIds.length ? () => commands.suggest(card.sourceAnnotationIds, card.tags) : undefined} />}</>;
}
