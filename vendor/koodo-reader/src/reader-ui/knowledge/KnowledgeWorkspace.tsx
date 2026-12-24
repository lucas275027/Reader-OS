import React from 'react';
import { Tabs, ToggleGroup } from '@flowstack-ui/brick';
import { KnowledgeSearchContext } from '../../components/readerKnowledgeCenter/KnowledgeSearchContext';
import type { ReaderKnowledgeLayout, ReaderKnowledgeSubview } from '../../components/readerKnowledgeCenter/types';
import { Button, Input } from '../primitives/Controls';
import { Popover } from '../overlays/Popover';
import { ReaderIcon } from '../primitives/ReaderIcon';
import css from './KnowledgeWorkspace.module.css';
export const AnnotationToolbarTarget = React.createContext<HTMLDivElement | null>(null);

export interface KnowledgeCardFilters {
  type: string;
  source: string;
  tag: string;
  link: string;
}
interface Props {
  activeSubview: ReaderKnowledgeSubview;
  searchQuery: string;
  layout: ReaderKnowledgeLayout;
  filters: KnowledgeCardFilters;
  sourceOptions: {
    value: string;
    label: string;
  }[];
  tagOptions: string[];
  onSubviewChange: (value: ReaderKnowledgeSubview) => void;
  onSearchChange: (value: string) => void;
  onLayoutChange: (value: ReaderKnowledgeLayout) => void;
  onFilterChange: (key: keyof KnowledgeCardFilters, value: string) => void;
  children?: React.ReactNode;
}
const views = [{
  value: 'excerpt',
  label: '摘录'
}, {
  value: 'note',
  label: '笔记'
}, {
  value: 'card',
  label: '知识卡'
}, {
  value: 'theme',
  label: '主题'
}];
export function KnowledgeWorkspace(p: Props) {
  const [annotationTools, setAnnotationTools] = React.useState<HTMLDivElement | null>(null);
  const filterFields = [
    { key: 'type', label: '知识类型', any: '全部类型', options: ['观点', '概念', '方法', '模型', '案例', '数据', '金句', '问题'].map(value => ({ value, label: value })) },
    { key: 'source', label: '知识来源', any: '全部来源', options: p.sourceOptions },
    { key: 'tag', label: '知识标签', any: '全部标签', options: p.tagOptions.map(value => ({ value, label: '#' + value })) },
    { key: 'link', label: '关联状态', any: '全部关联状态', options: [
      { value: 'linked', label: '已关联' }, { value: 'unlinked', label: '未关联' }
    ] },
  ] as const;
  const activeFilters = filterFields.filter(field => p.filters[field.key]);
  return <section className={css.workspace} aria-label="知识中心">
    <Tabs.Root variant="line" value={p.activeSubview} onValueChange={v => p.onSubviewChange(v as ReaderKnowledgeSubview)} className={css.tabs}>
      <header className={css.heading}>
        <h1>知识中心</h1>
        <Tabs.List aria-label="知识中心分类">{views.map(v => <Tabs.Trigger value={v.value} key={v.value}>{v.label}</Tabs.Trigger>)}</Tabs.List>
        <div className={css.headingTools}>
          <Input className={css.search} startAdornment={<ReaderIcon name="search"/>} type="search"
            aria-label="搜索知识中心" placeholder={`搜索${views.find(view => view.value === p.activeSubview)?.label || '知识中心'}`}
            value={p.searchQuery} onChange={e => p.onSearchChange(e.currentTarget.value)}/>
          <div ref={setAnnotationTools} className={css.annotationToolsSlot}/>
          {p.activeSubview === 'card' && <div className={css.cardTools} role="group" aria-label="知识卡工具">
            <Popover label="知识卡筛选" trigger={
              <Button className={css.annotationFilter} size="sm" variant="ghost" tone="neutral" data-filtered={activeFilters.length > 0}>
                <ReaderIcon name="filter"/>筛选
                {activeFilters.length > 0 && <span className={css.filterCount}>{activeFilters.length}</span>}
              </Button>
            }>
              <div className={css.annotationFilterPanel}>
                {filterFields.map(field => <label key={field.key} className={css.annotationBookField}>
                  {field.label}
                  <select value={p.filters[field.key]} onChange={event => p.onFilterChange(field.key, event.currentTarget.value)}>
                    <option value="">{field.any}</option>
                    {field.options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                </label>)}
                {activeFilters.length > 0 && <Button size="sm" variant="ghost" tone="neutral"
                  onClick={() => activeFilters.forEach(field => p.onFilterChange(field.key, ''))}>清除筛选</Button>}
              </div>
            </Popover>
            <Popover label="知识卡视图" trigger={
              <Button className={css.cardViewTrigger} size="sm" variant="ghost" tone="neutral">
                <ReaderIcon name={p.layout === 'grid' ? 'grid' : 'list'}/>视图
              </Button>
            }>
              <ToggleGroup.Root type="single" value={p.layout}
                onValueChange={value => { if (value === 'grid' || value === 'list') p.onLayoutChange(value); }}
                aria-label="知识卡布局" className={css.cardViewChoices} shape="rounded" size="sm" variant="ghost" tone="accent">
                <ToggleGroup.Item value="grid"><ReaderIcon name="grid"/>画廊</ToggleGroup.Item>
                <ToggleGroup.Item value="list"><ReaderIcon name="list"/>列表</ToggleGroup.Item>
              </ToggleGroup.Root>
            </Popover>
          </div>}
        </div>
      </header>
      <div id="reader-center-knowledge-context-actions" className={css.contextActions} aria-label="当前知识视图工具"/>
      {views.map(view => <Tabs.Content inset="none" key={view.value} value={view.value} className={css.scroll} data-reader-scroll-owner="knowledge-center">{view.value === p.activeSubview && <KnowledgeSearchContext.Provider value={p.searchQuery}><AnnotationToolbarTarget.Provider value={annotationTools}>{p.children}</AnnotationToolbarTarget.Provider></KnowledgeSearchContext.Provider>}</Tabs.Content>)}</Tabs.Root></section>;
}
