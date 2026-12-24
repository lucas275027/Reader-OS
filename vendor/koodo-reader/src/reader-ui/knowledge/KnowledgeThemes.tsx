import React from 'react';
import type NoteModel from '../../models/Note';
import type { KnowledgeCardSummary } from '../../components/readerKnowledgeCenter/CreateCardPanel';
import { Button } from '../primitives/Controls';
import css from './KnowledgeWorkspace.module.css';
interface ThemeViewProps {
  annotations: NoteModel[];
  cards: KnowledgeCardSummary[];
  onSelectTheme: (tag: string) => void;
}
interface ThemeSummary {
  tag: string;
  count: number;
  excerpts: string[];
  cards: string[];
}
function buildThemes(annotations: NoteModel[], cards: KnowledgeCardSummary[]): ThemeSummary[] {
  const themes = new Map<string, ThemeSummary>();
  const ensure = (tag: string) => {
    const key = tag.trim();
    if (!key) return null;
    if (!themes.has(key)) {
      themes.set(key, {
        tag: key,
        count: 0,
        excerpts: [],
        cards: []
      });
    }
    return themes.get(key)!;
  };
  annotations.forEach(annotation => {
    (annotation.tag || []).forEach(tag => {
      const theme = ensure(tag);
      if (!theme) return;
      theme.count += 1;
      if (annotation.text && theme.excerpts.length < 2) {
        theme.excerpts.push(annotation.text);
      }
    });
  });
  cards.forEach(card => {
    card.tags.forEach(tag => {
      const theme = ensure(tag);
      if (!theme) return;
      theme.count += 1;
      if (theme.cards.length < 2) theme.cards.push(card.title);
    });
  });
  return [...themes.values()].sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
}
export function KnowledgeThemes({
  annotations,
  cards,
  onSelectTheme
}: ThemeViewProps) {
  const themes = React.useMemo(() => buildThemes(annotations, cards), [annotations, cards]);
  if (!themes.length) return <p className={css.empty} role="status">还没有可聚合的主题。为摘录或知识卡添加标签后，这里会自动形成主题。</p>;
  return <div className={css.grid} aria-label="知识主题">{themes.map(theme => <article className={`${css.card} ${css.themeCard}`} key={theme.tag}><div className={css.row}><h2>#{theme.tag}</h2><span className={css.tag}>{theme.count} 条内容</span></div>{theme.excerpts[0] && <blockquote>{theme.excerpts[0]}</blockquote>}{theme.cards.map(title => <p key={title}>{title}</p>)}<Button onClick={() => onSelectTheme(theme.tag)}>查看主题</Button></article>)}</div>;
}
