import VaultShelfControls from '../../components/vaultShelfControls';
import {Dialog} from '../overlays/Dialog';
import {PRIMARY_CATEGORIES} from '../../models/bookCategories';
import {STATE_STATUS,getReaderStateStatus} from '../../utils/reader/readerStateSync';
import {planBookKeys,prioritizePlanBooks,PLAN_CHANGED} from '../planning/readingPlan';
import {useLibraryCategory} from './libraryCategory';
import {bookTagOptions} from '../adapters/bookTags';
import {classificationCategoryMatches} from '../adapters/bookClassification';
import {BookClassificationDialog} from './BookClassificationDialog';
import React from 'react';
import {useCoverMotionPreference} from '../motion/coverMotionPreference';
import {createPortal} from 'react-dom';
import {useMobileLibraryHeader,useLibraryPhone} from './LibraryShell';
import { ToggleGroup } from '@flowstack-ui/brick';
import type Book from '../../models/Book';
import type Note from '../../models/Note';
import { ConfigService } from '../../assets/lib/kookit-extra-browser.min';
import DatabaseService from '../../utils/storage/databaseService';
import BookUtil from '../../utils/file/bookUtil';
import ReaderBookActionMenu from '../../components/dialogs/readerBookActionMenu/component';
import { selectNativeBooks, selectRecentAdditions, resolveNativeBooks, toggleNativeSelection, nativeReadingFraction, type NativeLibrarySection, type ReadingFilter } from '../../pages/manager/nativeLibraryModel';
import { Button, Input, Message } from '../primitives/Controls';
import { ReaderIcon } from '../primitives/ReaderIcon';
import { Menu } from '../overlays/Menu';
import { Popover } from '../overlays/Popover';
import { Drawer } from '../overlays/Drawer';
import { BookCover, BookProgress, BookInspector } from './BookInspector';
import { BatchActions } from './BatchActions';
import {WeReadHome} from '../weread/WeReadHome';
import css from './LibraryWorkspace.module.css';
import shelf from './ShelfPresentation.module.css';
export interface LibraryWorkspaceProps {
  isSelectBook: boolean;
  selectedBooks: string[];
  handleSelectBook: (value: boolean) => void;
  handleSelectedBooks: (keys: string[]) => void;
  handleAddDialog: (value: boolean) => void;
  handleDeleteDialog: (value: boolean) => void;
  books: Book[];
  notes: Note[];
  section: NativeLibrarySection;
  handleReadingBook: (book: Book) => void;
  onOpenNotes: (book: Book) => void;
  shelfTitle?: string;
  onNavigateShelf?: (section: string) => void;
  onImport: () => void;
  onImportFolder: () => void;
  onImportURL: () => void;
  onImportCloud: () => void;
  onImportOPDS: () => void;
  onRefresh?: () => void;
  onManage: () => void;
  onSort: () => void;
}
// The Redux inventory array identifies this bookshelf snapshot; weak keys do not retain old libraries.
const hydratedShelves = new WeakMap<Book[], Book[]>();
export function LibraryWorkspace(p: LibraryWorkspaceProps) {
  const phone=useLibraryPhone();
  const coverMotion=useCoverMotionPreference();
  const {target:mobileHeader}=useMobileLibraryHeader();
  const [syncStatus,setSyncStatus]=React.useState(getReaderStateStatus);
  React.useEffect(()=>{const changed=(e:Event)=>setSyncStatus((e as CustomEvent).detail);window.addEventListener(STATE_STATUS,changed);return()=>window.removeEventListener(STATE_STATUS,changed);},[]);
  const [category,setCategory]=useLibraryCategory();
  const [tag,setTag]=React.useState('');
  const [coverSize,setCoverSize]=React.useState(()=>{
    try { const size=Number(localStorage.getItem('reader-center:cover-size')); return Number.isFinite(size)&&size>=80&&size<=240?size:96; } catch { return 96; }
  });
  const resizeCovers=(size:number)=>{
    setCoverSize(size);
    try { localStorage.setItem('reader-center:cover-size',String(size)); } catch { /* Keep resizing available when storage is unavailable. */ }
  };
  const [searchOpen,setSearchOpen]=React.useState(false);
  const [maintenanceOpen,setMaintenanceOpen]=React.useState(false);
  const [classificationOpen,setClassificationOpen]=React.useState(false);
  const [query, setQuery] = React.useState(''),
    [filter, setFilter] = React.useState<ReadingFilter>('all'),
    [view, setView] = React.useState('grid'),
    [selectedKey, setSelectedKey] = React.useState(''),
    [detailOpen, setDetailOpen] = React.useState(false);
  const [records, setRecords] = React.useState<Book[]>(() => hydratedShelves.get(p.books) || []),
    [loading, setLoading] = React.useState(() => !hydratedShelves.has(p.books)),
    [error, setError] = React.useState(''),
    [revision, reload] = React.useState(0);
  React.useEffect(()=>{const changed=()=>reload(old=>old+1);window.addEventListener('reader-center:inventory-updated',changed);return()=>window.removeEventListener('reader-center:inventory-updated',changed);},[]);
  const detailTrigger = React.useRef<HTMLElement | null>(null);
  const hydrated = React.useRef(hydratedShelves.has(p.books));
  React.useEffect(() => {
    p.handleSelectBook(false);
    p.handleSelectedBooks([]);
    return () => {
      p.handleSelectBook(false);
      p.handleSelectedBooks([]);
    };
  }, [p.section, p.shelfTitle, p.handleSelectBook, p.handleSelectedBooks]);
  React.useEffect(() => {
    let active = true;
    setLoading(!hydrated.current);
    setError('');
    DatabaseService.getAllRecords('books').then(all => {
      if (active) {
        hydrated.current = true;
        const resolved = resolveNativeBooks(p.books || [], all || []);
        hydratedShelves.set(p.books, resolved);
        setRecords(resolved);
      }
    }, reason => {
      if (active) setError(reason instanceof Error ? reason.message : '书库读取失败');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [p.books, revision]);
  const [, refresh] = React.useState(0);
  React.useEffect(() => {
    const focus = () => refresh(old => old + 1);
    window.addEventListener('focus', focus);
    window.addEventListener(PLAN_CHANGED,focus);
    window.addEventListener('storage',focus);
    return () => {
      window.removeEventListener('focus', focus);
      window.removeEventListener(PLAN_CHANGED,focus);
      window.removeEventListener('storage',focus);
    };
  }, []);
  const locations = ConfigService.getAllMapConfig('recordLocation') || {},
    recent = ConfigService.getAllListConfig('recentBooks') || [],
    favorites = ConfigService.getAllListConfig('favoriteBooks') || [],
    shelfKeys = p.shelfTitle ? (ConfigService.getAllMapConfig('shelfList') || {})[p.shelfTitle] || [] : null;
  const plannedKeys=planBookKeys();
  const baseItems = selectNativeBooks(shelfKeys ? records.filter(book => shelfKeys.includes(book.key)) : records, query, filter, p.section, locations, recent, favorites, ConfigService.getAllListConfig('topBooks') || []),
    items=prioritizePlanBooks(baseItems.filter(book=>classificationCategoryMatches(book,category)&&(!tag||book.tags?.includes(tag))),plannedKeys),
    selected = items.find(book => book.key === selectedKey) || items[0];
  const home = p.section === 'home' && !query.trim() && !p.isSelectBook;
  const continuedBooks = home
    ? selectNativeBooks(records, '', 'all', 'recent', locations, recent, [])
      .filter(book => locations[book.key] && nativeReadingFraction(locations[book.key]?.percentage) !== 1).slice(0, 4)
    : [];
  const recentAdditions = home ? selectRecentAdditions(records).slice(0, 8) : [];
  const showResume = !loading && !error && p.section === 'library' && !p.shelfTitle &&
    !p.isSelectBook && !query.trim() && !category && !tag && filter === 'all';
  const resumeBook = showResume
    ? recent.map((key: string) => records.find(book => book.key === key))
      .find((book: Book | undefined) => book && nativeReadingFraction(locations[book.key]?.percentage) !== 1)
    : undefined;
  const resumeLocation = resumeBook ? locations[resumeBook.key] : undefined;
  const resumeProgress = nativeReadingFraction(resumeLocation?.percentage);
  const selectedNotes = selected ? (p.notes || []).filter(note => note.bookKey === selected.key).sort((a, b) => b.key.localeCompare(a.key)) : [];
  const read = (book: Book) => {
    p.handleReadingBook(book);
    BookUtil.redirectBook(book);
  };
  const motion = React.useRef<HTMLDivElement>(null);
  const title = p.shelfTitle || (p.section === 'home' ? '首页' : '我的书架');
  const filterActive = filter!=='all'||Boolean(category||tag);
  const showSyncStatus = !!syncStatus && syncStatus.text!=='已读取 Vault 中的阅读状态';
  const showShelfNavigation = p.section!=='home'&&p.onNavigateShelf;

  const tags=bookTagOptions(records);
  const inspector = selected ? <BookInspector key={selected.key} book={selected} notes={selectedNotes} location={locations[selected.key] || {}} onRead={read} onOpenNotes={p.onOpenNotes} /> : <p className={css.empty}>选中一本书，查看详情与笔记。</p>;
  const searchInput=<div className={css.searchSlot} data-open={searchOpen||!!query}><Input className={`${css.search} ${shelf.search}`} startAdornment={<ReaderIcon name="search"/>} type="search" aria-label="搜索书名、作者、标签或分类" placeholder="搜索书库" value={query} onChange={e=>setQuery(e.currentTarget.value)}/></div>;
  const savedShelves = Array.from(new Set([
    ...(ConfigService.getAllListConfig('sortedShelfList') || []),
    ...Object.keys(ConfigService.getAllMapConfig('shelfList') || {}),
  ])).filter(name=>typeof name==='string'&&name.trim());
  const shelfViews = [
    {id:'library', label:'全部图书', href:'#/manager/books'},
    {id:'recent', label:'最近阅读', href:'#/manager/recent'},
    {id:'favorite', label:'收藏', href:'#/manager/favorite'},
  ];
  const importActions=[{id:'local',label:'导入本地图书',onSelect:p.onImport},{id:'folder',label:'导入文件夹',onSelect:p.onImportFolder},{id:'url',label:'从链接导入',onSelect:p.onImportURL},{id:'cloud',label:'从云端导入',onSelect:p.onImportCloud},{id:'opds',label:'从 OPDS 导入',onSelect:p.onImportOPDS}];
  const libraryActions=[{id:'maintenance',label:'书库维护',onSelect:()=>setMaintenanceOpen(true)},{id:'trash',label:'回收站',onSelect:()=>p.onNavigateShelf?.('trash')},{id:'classify',label:'AI 分类',onSelect:()=>setClassificationOpen(true)},{id:'select',label:'多选',onSelect:()=>{p.handleSelectedBooks([]);p.handleSelectBook(true);}},{id:'manage',label:'管理书架',onSelect:p.onManage}];
  const maintenance=<Dialog open={maintenanceOpen} label="书库维护" onClose={()=>setMaintenanceOpen(false)}><VaultShelfControls onChange={()=>p.onRefresh?.()} onOpenTrash={()=>{setMaintenanceOpen(false);p.onNavigateShelf?.('trash');}}/></Dialog>;
  const headerActions=<div className={css.headerCommands}>
    {maintenance}{phone&&<Button variant="ghost" tone="neutral" aria-label="搜索书库" aria-expanded={searchOpen} onClick={()=>setSearchOpen(open=>!open)}><ReaderIcon name="search"/></Button>}
    {!phone&&p.section==='home'&&<Menu glass trigger={<Button variant="ghost" tone="neutral" aria-label="导入图书">导入</Button>} actions={importActions}/>}
    <Menu glass trigger={<Button variant="ghost" tone="neutral" aria-label="书库更多操作" title="更多操作"><ReaderIcon name="more"/></Button>} actions={phone||p.section!=='home'?[{id:'import',label:'导入图书',children:importActions},...libraryActions]:libraryActions}/>
  </div>;
  const categoryActions=[{id:'all',label:'全部分类',onSelect:()=>setCategory('')},...[...PRIMARY_CATEGORIES,'未分类'].map(name=>({id:name,label:name,onSelect:()=>setCategory(name==='未分类'?':unclassified':name)}))];
  const tagActions=[{id:'clear',label:'清除标签筛选',onSelect:()=>setTag('')},...tags.map(t=>({id:t.tag,label:`${t.tag} · ${t.count}`,onSelect:()=>setTag(t.tag)}))];
  const showDetails=(book:Book,trigger:HTMLElement|null)=>{detailTrigger.current=trigger;setSelectedKey(book.key);setDetailOpen(true);};
  const shelfNavigation = showShelfNavigation ? (
  <nav className={css.shelfViews} aria-label="我的书架视图">
    {shelfViews.map(view=>(
      <a key={view.id} href={view.href} aria-current={!p.shelfTitle&&p.section===view.id?'page':undefined}
        onClick={event=>{event.preventDefault();p.onNavigateShelf?.(view.id);}}>
        {view.label}
      </a>
    ))}
    {savedShelves.length>0&&(
      <Menu glass trigger={
        <Button variant="ghost" tone="neutral" size="sm" aria-label={p.shelfTitle?`自建书架：${p.shelfTitle}`:'自建书架'} data-active={Boolean(p.shelfTitle)}>
          <span>{p.shelfTitle||'自建书架'}</span><ReaderIcon name="down"/>
        </Button>
      } actions={savedShelves.map(name=>({id:name,label:name,onSelect:()=>p.onNavigateShelf?.('shelf:'+name)}))}/>
    )}
  </nav>
) : null;
  const shelfTools = (
  <div className={css.filterTools} role="group" aria-label="书架工具">
    <Menu glass
      trigger={<Button size="sm" variant="ghost" tone="neutral" data-active={filterActive} aria-label="筛选与排序" title="筛选与排序">
        <ReaderIcon name="filter"/>
      </Button>}
      actions={[
        {
          id:'reading-status',label:'阅读状态',
          children:[
            {id:'all',label:'全部状态',onSelect:()=>setFilter('all')},
            {id:'reading',label:'在读',onSelect:()=>setFilter('reading')},
            {id:'finished',label:'已读',onSelect:()=>setFilter('finished')},
          ],
        },
        {id:'category',label:'分类',children:categoryActions},
        ...(tags.length ? [{id:'tags',label:'标签',children:tagActions}] : []),
        {id:'sort',label:'排序',group:'sort',onSelect:p.onSort,disabled:p.section==='recent'},
      ]}/>
    <Popover label="书架视图"
      trigger={<Button size="sm" variant="ghost" tone="neutral" aria-label="视图" title="视图">
        <ReaderIcon name={view==='grid'?'grid':'list'}/>
      </Button>}>
      <div className={css.viewOptions}>
        <ToggleGroup.Root type="single" value={view} onValueChange={value=>{if(value)setView(value);}}
          aria-label="书架布局" className={css.viewSwitch} shape="rounded" size="sm" variant="ghost" tone="accent">
          <ToggleGroup.Item value="grid" aria-label="网格视图"><ReaderIcon name="grid"/>网格</ToggleGroup.Item>
          <ToggleGroup.Item value="list" aria-label="列表视图"><ReaderIcon name="list"/>列表</ToggleGroup.Item>
        </ToggleGroup.Root>
        {view==='grid'&&<div className={css.coverSizeControl}>
          <input type="range" min="80" max="240" step="8" value={coverSize}
            aria-label="封面大小" aria-valuetext={`${coverSize} 像素`}
            onChange={e=>resizeCovers(Number(e.currentTarget.value))}/>
        </div>}
      </div>
    </Popover>
  </div>
  );
  return <><section className={css.library} aria-label={title} data-cover-motion={coverMotion} style={{'--library-cover-size':`${coverSize}px`} as React.CSSProperties} data-selecting={p.isSelectBook||undefined}><div ref={motion} className={css.libraryMain}>
  <header className={`${css.topbar} ${css.quietHeader}`} data-shelf-header={p.section!=='home'||undefined} data-phone-search={phone&&(searchOpen||!!query)||undefined}>
    <div className={css.titleGroup}>
      <h1>{title}</h1>
      {p.section==='home'&&!home&&<span className={css.bookCount}>{loading?'正在读取…':`${items.length} 本图书`}</span>}
    </div>
    {phone ? <>{mobileHeader?createPortal(headerActions,mobileHeader):headerActions}{(searchOpen||!!query)&&searchInput}</> : <>
      {shelfNavigation}
      <div className={css.topbarActions}>{searchInput}{!home&&shelfTools}{headerActions}</div>
    </>}
  </header>
  <div className={css.browseControls} hidden={home||(!phone&&!filterActive&&!showSyncStatus)}>
    {phone&&<div className={css.filterRow}>{shelfNavigation}{shelfTools}</div>}
    {filterActive&&<div className={css.activeFilters} role="group" aria-label="当前筛选条件">
      {filter!=='all'&&<Button size="sm" variant="soft" onClick={()=>setFilter('all')} aria-label="清除阅读状态筛选">
        {filter==='reading'?'在读':'已读'} ×
      </Button>}
      {category&&<Button size="sm" variant="soft" onClick={()=>setCategory('')} aria-label="清除主分类筛选">
        {category===':unclassified'?'未分类':category.startsWith(':tag:')?category.slice(5):category} ×
      </Button>}
      {tag&&<Button size="sm" variant="soft" onClick={()=>setTag('')} aria-label="清除标签筛选">#{tag} ×</Button>}
    </div>}
    {showSyncStatus&&syncStatus&&(
      syncStatus.error ? <Message error>{syncStatus.text}</Message> : <p className={css.syncStatus} role="status">{syncStatus.text}</p>
    )}
  </div>
  {!home&&<span className={css.shelfCount} role="status">{loading?'正在读取书库…':`${items.length} 本图书`}</span>}
  <div className={css.libraryScroll} data-reader-library-scroll="">{p.isSelectBook&&<BatchActions books={records} visibleBooks={items} selectedBooks={p.selectedBooks} searchResults={items} isSearch={!!query} handleSelectBook={p.handleSelectBook} handleSelectedBooks={p.handleSelectedBooks} handleAddDialog={p.handleAddDialog} handleDeleteDialog={p.handleDeleteDialog} t={text=>text}/>}{loading ? <p className={css.empty} role="status">正在读取书库…</p> : error ? <div className={css.empty}><Message error>{error}</Message><Button onClick={() => reload(old => old + 1)}>重试读取</Button></div> : <>
    {home ? <div className={css.readingHome}>
      {continuedBooks.length > 0 && <section aria-label="继续阅读" className={css.homeSection}>
        <h2>继续阅读</h2>
        <div className={css.continueGrid}>{continuedBooks.map(book => {
          const location = locations[book.key];
          const progress = nativeReadingFraction(location.percentage);
          return <button type="button" key={book.key} className={css.resume} onClick={() => read(book)} aria-label={`继续阅读：${book.name}`}>
            <span className={css.resumeCover}><BookCover book={book} fit="cover" /></span>
            <span className={css.resumeText}>
              <span className={css.resumeTitle}>{book.name}</span>
              <span className={css.resumeMeta}>
                {location.chapterTitle || book.author || '上次阅读'}{progress !== null && ` · ${Math.round(progress * 100)}%`}
              </span>
            </span>
            <ReaderIcon name="next" />
          </button>;
        })}</div>
      </section>}
      {recentAdditions.length > 0 && <section aria-label="最近添加" className={css.homeSection}>
        <h2>最近添加</h2>
        <div className={css.additionsGrid}>{recentAdditions.map(book =>
          <Button asChild key={book.key} variant="ghost" tone="neutral" className={css.recentAddition}>
            <button type="button" aria-label={`打开阅读：${book.name}`} onClick={() => read(book)}>
              <span className={css.additionCover}><BookCover book={book} fit="cover" /></span>
              <span className={shelf.title} title={book.name}>{book.name}</span>
              <span className={shelf.author}>{book.author || '未知作者'}</span>
            </button>
          </Button>
        )}</div>
      </section>}
      <WeReadHome />
      {!continuedBooks.length && !recentAdditions.length && <div className={css.empty}>
        <p>{records.length ? '打开书架选择一本书，阅读后可在这里接着读。' : '导入图书后，点按封面开始阅读。'}</p>
        {!records.length && <Button onClick={p.onImport}>导入图书</Button>}
      </div>}
    </div> : <>
    {resumeBook && <button type="button" className={css.resume} onClick={() => read(resumeBook)}
      aria-label={`继续阅读：${resumeBook.name}`}>
      <span className={css.resumeCover}><BookCover book={resumeBook} fit="cover" /></span>
      <span className={css.resumeText}>
        <span className={css.resumeTitle}>{resumeBook.name}</span>
        <span className={css.resumeMeta}>
          {resumeLocation?.chapterTitle || resumeBook.author || '上次阅读'}
          {resumeProgress !== null && ` · ${Math.round(resumeProgress * 100)}%`}
        </span>
      </span>
      <span className={css.resumeAction}>继续阅读 <ReaderIcon name="next" /></span>
    </button>}
    <div className={view === 'grid' ? `${css.books} ${shelf.grid}` : css.bookList}>{items.map(book => {
              const active = p.isSelectBook ? p.selectedBooks.includes(book.key) : selected?.key === book.key;
              return <article className={`${css.book}${active ? ' ' + css.selected : ''}`} key={book.key}><Button asChild variant="ghost" className={css.bookSelect}><button type="button" aria-label={`${p.isSelectBook ? '选择图书' : '打开阅读'}：${book.name}`} aria-pressed={p.isSelectBook?active:undefined} onClick={() => {
                    if (p.isSelectBook) p.handleSelectedBooks(toggleNativeSelection(p.selectedBooks,book.key));else read(book);
                  }}><div className={css.bookCover} data-reader-book-cover="" data-reader-book-key={book.key}><div className={css.coverArtwork}><BookCover book={book} fit="cover" />{plannedKeys.includes(book.key)&&<span className={css.planBadge} aria-label="参与阅读计划"><ReaderIcon name="spark"/>阅读计划</span>}</div></div><div className={css.bookCopy}><h2 className={shelf.title} title={book.name}>{book.name}</h2><div className={css.bookMeta}><p className={shelf.author} title={book.author || '未知作者'}>{book.author || '未知作者'}</p></div></div></button></Button><div className={css.bookFooter}><div className={css.progressSlot}>{Number(locations[book.key]?.percentage)>0&&<BookProgress value={locations[book.key]?.percentage} label={`${book.name} 阅读进度`}/>}</div>{!p.isSelectBook && <div className={css.bookActions}><Button size="sm" variant="ghost" tone="neutral" className={css.detailsButton} aria-label={`查看详情：${book.name}`} onClick={e=>showDetails(book,e.currentTarget)}>详情</Button><ReaderBookActionMenu book={book} onDetails={trigger=>{showDetails(book,trigger);}}><Button size="sm" variant="ghost" aria-label={`更多操作：${book.name}`}><ReaderIcon name="more" /></Button></ReaderBookActionMenu></div>}</div></article>;
            })}</div>{!items.length && <div className={css.empty}><h2>{query || category || tag ? '没有找到图书' : filter === 'finished' ? '还没有已读图书' : filter === 'reading' ? '还没有在读图书' : p.section === 'favorite' ? '收藏喜欢的图书' : p.section === 'recent' ? '从一本书开始' : '你的书库，从这里开始'}</h2><p>{category?'试试其他分类，或清除筛选。':query ? '试试其他书名、作者、标签或分类。' : '导入图书后，点按封面即可开始阅读。'}</p>{query || category || tag || filter !== 'all' ? <Button onClick={() => {
              setQuery('');
              setFilter('all');setCategory('');setTag('');
            }}>清除筛选</Button> : <Button onClick={p.onImport}>导入图书</Button>}</div>}</>}</>}</div></div><Drawer open={detailOpen && !!selected && !p.isSelectBook} label="图书详情" triggerRef={detailTrigger} onClose={()=>setDetailOpen(false)}>{inspector}</Drawer></section>{classificationOpen&&<BookClassificationDialog onClose={()=>setClassificationOpen(false)}/>}</>;
}
