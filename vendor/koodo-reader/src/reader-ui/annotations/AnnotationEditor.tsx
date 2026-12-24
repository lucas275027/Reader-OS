import React from 'react';
import { Dialog } from '../overlays/Dialog';
import { Button, Field, Input, Textarea, Select, Message } from '../primitives/Controls';
import type { AnnotationDraft } from '../adapters/annotationCommands';
import css from './AnnotationEditor.module.css';
interface Props {
  initialDraft: AnnotationDraft;
  sourceLabel?: string;
  onSave: (draft: AnnotationDraft) => Promise<void>;
  onSaved: () => void;
  onClose: () => void;
  onDelete?: () => Promise<void>;
  onCopy?: (quote: string) => Promise<void>;
  standardTags: string[];
  onCreateTag?: (tag: string) => void;
  onRemoveStandardTag?: (tag: string) => void;
  onSuggest?: (draft: AnnotationDraft) => Promise<{
    tags: string[];
    message?: string;
  }>;
  styles: {
    value: string;
    label: string;
  }[];
  colors: Record<string, string[]>;
  parseColor: (value: string) => {
    styleType: string;
    color: string;
  };
  formatColor: (value: {
    styleType: string;
    color: string;
  }) => string;
}
export function AnnotationEditor(props: Props) {
  const {
    initialDraft,
    onSave,
    onSaved,
    onClose
  } = props;
  const [draft, setDraft] = React.useState(initialDraft),
    [message, setMessage] = React.useState(''),
    [busy, setBusy] = React.useState(false),
    [suggesting, setSuggesting] = React.useState(false),
    [suggestions, setSuggestions] = React.useState<string[]>([]),
    [newTag, setNewTag] = React.useState('');
  const [confirm, setConfirm] = React.useState<'discard' | 'delete' | null>(null),
    [tagManager, setTagManager] = React.useState(false),
    [standards, setStandards] = React.useState(props.standardTags);
  const [pendingStandardDelete, setPendingStandardDelete] = React.useState<string | null>(null);
  const lifecycle = React.useRef(0),
    running = React.useRef(false),
    bodyRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    lifecycle.current++;
    setDraft(initialDraft);
    setMessage('');
    setBusy(false);
    setSuggesting(false);
    setConfirm(null);
    setSuggestions([]);
    running.current = false;
    return () => {
      lifecycle.current++;
    };
  }, [initialDraft]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initialDraft);
  const close = () => {
    if (busy) return;
    if (dirty) setConfirm('discard');else onClose();
  };
  const run = async (job: () => Promise<void>) => {
    if (running.current) return;
    const generation = lifecycle.current;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await job();
      if (generation === lifecycle.current) onSaved();
    } catch (error) {
      if (generation === lifecycle.current) setMessage(error instanceof Error ? error.message : '保存失败，请重试');
    } finally {
      if (generation === lifecycle.current) {
        setBusy(false);
        running.current = false;
        setConfirm(null);
      }
    }
  };
  const save = () => {
    void run(() => onSave({
      ...draft,
      tags: [...draft.tags],
      anchor: {
        ...draft.anchor
      }
    }));
  };
  const addTag = (input: string) => {
    const tag = input.trim().replace(/^#+/, '').slice(0, 20);
    if (!tag) return;
    if (draft.tags.includes(tag)) return;
    if (draft.tags.length >= 10) {
      setMessage('最多选择 10 个标签；已有标签不会被自动删除');
      return;
    }
    props.onCreateTag?.(tag);
    setStandards(items => Array.from(new Set([...items, tag])));
    setDraft(value => ({
      ...value,
      tags: [...value.tags, tag]
    }));
    setSuggestions(items => items.filter(t => t !== tag));
    setNewTag('');
  };
  const suggest = async () => {
    if (!props.onSuggest || suggesting) return;
    const generation = lifecycle.current;
    setSuggesting(true);
    setMessage('');
    try {
      const result = await props.onSuggest(draft);
      if (generation === lifecycle.current) {
        setSuggestions(result.tags);
        if (result.message) setMessage(result.message);
      }
    } catch (error) {
      if (generation === lifecycle.current) setMessage(error instanceof Error ? error.message : '推荐失败，请重试');
    } finally {
      if (generation === lifecycle.current) setSuggesting(false);
    }
  };
  const highlight = props.parseColor(draft.color);
  return <><Dialog open label={draft.noteKey ? '编辑批注' : '写批注'} description={props.sourceLabel} onClose={close} initialFocus={bodyRef} footer={<><Button disabled={busy} onClick={close}>取消</Button>{props.onDelete && <Button disabled={busy} tone="danger" onClick={() => setConfirm('delete')}>删除批注</Button>}<Button disabled={busy} variant="solid" tone="accent" onClick={save}>{busy ? '保存中…' : '保存'}</Button></>}>
 <div className={css.form}><blockquote className={css.quote}>{draft.quote}</blockquote>
 {props.onCopy && <Button variant="ghost" onClick={async () => {
          try {
            await props.onCopy!(draft.quote);
            setMessage('已复制摘录');
          } catch (error) {
            setMessage(error instanceof Error ? error.message : '复制失败');
          }
        }}>复制摘录</Button>}
 <Field label="我的想法"><Textarea ref={bodyRef} rows={5} value={draft.body} onChange={event => setDraft(value => ({
            ...value,
            body: event.target.value
          }))} placeholder="写下你的想法" onKeyDown={event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && !(event.nativeEvent as any).isComposing) {
              event.preventDefault();
              save();
            }
          }} /></Field>
 <Field label="划线样式"><Select hideLabel label="划线样式" value={highlight.styleType} onChange={value => setDraft(d => ({
            ...d,
            color: props.formatColor({
              styleType: value,
              color: props.colors[value]?.[0] || highlight.color
            })
          }))} options={props.styles} /></Field>
 <div className={css.row} aria-label="划线颜色">{Array.from(new Set([highlight.color, ...(props.colors[highlight.styleType] || [])])).map((color, index) => <Button key={color} aria-label={`划线颜色 ${index + 1} ${color}`} aria-pressed={highlight.color === color} onClick={() => setDraft(d => ({
            ...d,
            color: props.formatColor({
              styleType: highlight.styleType,
              color
            })
          }))} startIcon={<span className={css.swatch} style={{
            backgroundColor: color
          }} aria-hidden="true" />}>颜色 {index + 1}{highlight.color === color ? ' · 已选' : ''}</Button>)}</div>
 <Field label="标签"><div className={css.tags}>{draft.tags.map(tag => <Button key={tag} aria-label={`移除标签 ${tag}`} onClick={() => setDraft(value => ({
              ...value,
              tags: value.tags.filter(t => t !== tag)
            }))}>{tag} · 移除</Button>)}</div><div className={css.row}><Input aria-label="添加标签" value={newTag} onChange={event => setNewTag(event.target.value)} onKeyDown={event => {
              if (event.key === 'Enter' && !(event.nativeEvent as any).isComposing) {
                event.preventDefault();
                addTag(newTag);
              }
            }} placeholder="输入或选择标签" /><Button disabled={!newTag.trim()} onClick={() => addTag(newTag)}>添加</Button><Button variant="ghost" onClick={() => setTagManager(true)}>管理标准标签</Button></div></Field>
 {standards.some(tag => !draft.tags.includes(tag)) && <div className={css.tags} aria-label="可用标签">{standards.filter(tag => !draft.tags.includes(tag)).map(tag => <Button key={tag} onClick={() => addTag(tag)}>{tag}</Button>)}</div>}
 {props.onSuggest && <Button disabled={suggesting || busy} onClick={() => {
          void suggest();
        }}>{suggesting ? '推荐中…' : 'AI 推荐标签'}</Button>}{suggestions.length > 0 && <div className={css.tags} aria-label="AI 推荐标签">{suggestions.map(tag => <Button key={tag} onClick={() => addTag(tag)}>{tag} · 添加</Button>)}</div>}
 {message && <Message error={!['已复制摘录'].includes(message)}>{message}</Message>}<p className={css.note}>⌘ / Ctrl + Enter 保存。取消不会删除已有批注。</p></div></Dialog>
 <Dialog open={!!confirm} label={confirm === 'delete' ? '删除这条批注？' : '放弃未保存的修改'} onClose={() => setConfirm(null)} footer={<><Button onClick={() => setConfirm(null)}>{confirm === 'delete' ? '保留批注' : '继续编辑'}</Button><Button tone="danger" variant="solid" disabled={busy} onClick={() => {
        if (confirm === 'delete' && props.onDelete) {
          void run(props.onDelete);
        } else onClose();
      }}>{confirm === 'delete' ? '确认删除' : '放弃修改'}</Button></>}><p>{confirm === 'delete' ? '这会删除当前批注及其对应划线。' : '修改尚未保存。放弃后将保留原有批注。'}</p></Dialog>
 <Dialog open={tagManager} label="管理标准标签" onClose={() => setTagManager(false)}><div className={css.form}>{standards.length === 0 ? <p>暂无标准标签，可在编辑器中添加。</p> : standards.map(tag => <div className={css.row} key={tag}><span>{tag}</span>{props.onRemoveStandardTag && <Button tone="danger" onClick={() => setPendingStandardDelete(tag)}>删除标准标签 {tag}</Button>}</div>)}</div></Dialog>
 <Dialog open={!!pendingStandardDelete} label="删除标准标签？" onClose={() => setPendingStandardDelete(null)} footer={<><Button onClick={() => setPendingStandardDelete(null)}>取消删除</Button><Button tone="danger" onClick={() => {
        const tag = pendingStandardDelete!;
        props.onRemoveStandardTag?.(tag);
        setStandards(items => items.filter(t => t !== tag));
        setDraft(d => ({
          ...d,
          tags: d.tags.filter(t => t !== tag)
        }));
        setPendingStandardDelete(null);
      }}>确认删除标签</Button></>}><p>删除标准标签“{pendingStandardDelete}”，并从当前批注中移除；其他批注的已有文字不受影响。</p></Dialog></>;
}
