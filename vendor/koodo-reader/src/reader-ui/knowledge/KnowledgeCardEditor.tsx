import React from 'react';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import type { KnowledgeSuggestion } from '../adapters/knowledgeCommands';
import { Dialog } from '../overlays/Dialog';
import { Button, Input, Textarea, Field, Select, Message } from '../primitives/Controls';
import css from './KnowledgeWorkspace.module.css';
export const cardTypeOptions = [{
  value: 'viewpoint',
  label: '观点'
}, {
  value: 'concept',
  label: '概念'
}, {
  value: 'method',
  label: '方法'
}, {
  value: 'model',
  label: '模型'
}, {
  value: 'case',
  label: '案例'
}, {
  value: 'data',
  label: '数据'
}, {
  value: 'quote',
  label: '金句'
}, {
  value: 'question',
  label: '问题'
}];
interface Props {
  initialCard: KnowledgeCardSummary;
  source?: {
    quote: string;
    bookTitle: string;
    chapter: string;
  };
  relatedCards: KnowledgeCardSummary[];
  onSave: (card: KnowledgeCardSummary) => Promise<void>;
  onClose: () => void;
  onSuggest?: () => Promise<KnowledgeSuggestion>;
}
export function KnowledgeCardEditor({
  initialCard,
  source,
  relatedCards,
  onSave,
  onClose,
  onSuggest
}: Props) {
  const [draft, setDraft] = React.useState(initialCard),
    [tags, setTags] = React.useState(initialCard.tags.join(', ')),
    [busy, setBusy] = React.useState(false),
    [suggesting, setSuggesting] = React.useState(false),
    [error, setError] = React.useState(''),
    [suggestion, setSuggestion] = React.useState<KnowledgeSuggestion | null>(null),
    [discard, setDiscard] = React.useState(false);
  const version = React.useRef(0),
    running = React.useRef(false),
    title = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    version.current++;
    setDraft(initialCard);
    setTags(initialCard.tags.join(', '));
    setBusy(false);
    setSuggesting(false);
    setSuggestion(null);
    setError('');
    setDiscard(false);
    running.current = false;
    return () => {
      version.current++;
    };
  }, [initialCard]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialCard) || tags !== initialCard.tags.join(', ');
  const close = () => {
    if (busy) return;
    if (dirty) setDiscard(true);else onClose();
  };
  const update = (key: string, value: any) => setDraft(old => ({
    ...old,
    [key]: value
  }));
  const save = async () => {
    if (running.current) return;
    if (!draft.title.trim() || !draft.statement.trim()) {
      setError('请填写标题和核心观点');
      return;
    }
    running.current = true;
    setBusy(true);
    setError('');
    const token = version.current;
    try {
      await onSave({
        ...draft,
        title: draft.title.trim(),
        statement: draft.statement.trim(),
        reflection: draft.reflection.trim(),
        tags: Array.from(new Set(tags.split(/[,，\n]/).map(t => t.trim().replace(/^#/, '')).filter(Boolean))).slice(0, 32),
        updatedAt: Date.now()
      });
      if (token === version.current) onClose();
    } catch (reason) {
      if (token === version.current) setError(reason instanceof Error ? reason.message : '知识卡保存失败，请重试');
    } finally {
      if (token === version.current) {
        running.current = false;
        setBusy(false);
      }
    }
  };
  const suggest = async () => {
    if (!onSuggest || suggesting) return;
    const token = version.current;
    setSuggesting(true);
    setError('');
    try {
      const result = await onSuggest();
      if (token === version.current) setSuggestion(result);
    } catch (reason) {
      if (token === version.current) setError(reason instanceof Error ? reason.message : 'AI 建议失败，请重试');
    } finally {
      if (token === version.current) setSuggesting(false);
    }
  };
  return <><Dialog open label={initialCard.sourceAnnotationIds.length ? '编辑知识卡' : '知识卡'} description="整理观点、个人理解与来源。" initialFocus={title} onClose={close} footer={<><Button disabled={busy} onClick={close}>取消</Button>{onSuggest && <Button disabled={busy || suggesting} onClick={suggest}>{suggesting ? '获取建议中…' : 'AI 建议'}</Button>}<Button disabled={busy} variant="solid" tone="accent" onClick={save}>{busy ? '保存中…' : '保存知识卡'}</Button></>}><div className={css.form}>{source && <section className={css.source}><blockquote>{source.quote}</blockquote><p>《{source.bookTitle}》 · {source.chapter || '未标章节'}</p></section>}<Field label="标题"><Input ref={title} value={draft.title} maxLength={160} onChange={e => update('title', e.currentTarget.value)} /></Field><Field label="核心观点"><Textarea value={draft.statement} onChange={e => update('statement', e.currentTarget.value)} /></Field><Field label="我的理解"><Textarea value={draft.reflection} placeholder="用自己的话解释，AI 不会替你填写这里。" onChange={e => update('reflection', e.currentTarget.value)} /></Field><Select label="知识卡类型" value={draft.cardType} onChange={value => update('cardType', value)} options={cardTypeOptions} /><Field label="标签"><Input value={tags} placeholder="用逗号分隔" onChange={e => setTags(e.currentTarget.value)} /></Field>{relatedCards.length > 0 && <section className={css.section}><h3>关联知识卡</h3><div className={css.tags}>{relatedCards.filter(c => c.id !== draft.id).map(card => <Button key={card.id} aria-pressed={draft.relatedCardIds.includes(card.id)} onClick={() => update('relatedCardIds', draft.relatedCardIds.includes(card.id) ? draft.relatedCardIds.filter(id => id !== card.id) : [...draft.relatedCardIds, card.id].slice(0, 12))}>{card.title}</Button>)}</div></section>}{suggestion && <section className={css.source}><h3>AI 建议</h3><strong>{suggestion.title}</strong><p>{suggestion.statement}</p><Button onClick={() => {
            setDraft(old => ({
              ...old,
              title: suggestion.title,
              statement: suggestion.statement,
              cardType: suggestion.cardType,
              aiInsight: suggestion.aiInsight || ''
            }));
            setTags(suggestion.tags.join(', '));
            setSuggestion(null);
          }}>应用建议</Button><Button onClick={() => setSuggestion(null)}>忽略建议</Button></section>}{draft.aiInsight && <section className={css.section}><h3>AI 洞察</h3><p>{draft.aiInsight}</p></section>}{error && <Message error>{error}</Message>}</div></Dialog><Dialog open={discard} label="放弃未保存的知识卡修改？" onClose={() => setDiscard(false)} footer={<><Button onClick={() => setDiscard(false)}>继续编辑</Button><Button tone="danger" onClick={onClose}>放弃修改</Button></>}>未保存的内容将被放弃。</Dialog></>;
}
