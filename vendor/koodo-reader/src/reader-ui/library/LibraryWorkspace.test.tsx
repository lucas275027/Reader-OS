import React, { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { Simulate } from 'react-dom/test-utils';
import { LibraryWorkspace } from './LibraryWorkspace';
import {STATE_STATUS} from '../../utils/reader/readerStateSync';
import {setLibraryCategory} from './libraryCategory';
declare const jest: any, it: any, expect: any, beforeEach: any, afterEach: any;
const mockLoad = jest.fn(),
  mockRedirect = jest.fn();
let mockRecent: string[] = [];
const mockMaps: any = {
  recordLocation: {
    a: {
      percentage: .2
    },
    b: {
      percentage: 0
    }
  }
};
jest.mock('./BookClassificationDialog',()=>({BookClassificationDialog:()=>null}));
jest.mock('../../assets/lib/kookit-extra-browser.min', () => ({
  ConfigService: {
    getAllMapConfig: (key: string) => mockMaps[key] || {},
    getAllListConfig: (key: string) => key === 'recentBooks' ? mockRecent : []
  }
}));
jest.mock('../../utils/storage/databaseService', () => ({
  __esModule: true,
  default: {
    getAllRecords: () => mockLoad()
  }
}));
jest.mock('../../utils/file/bookUtil', () => ({
  __esModule: true,
  default: {
    redirectBook: (book: any) => mockRedirect(book)
  }
}));
jest.mock('../../components/dialogs/readerBookActionMenu/component', () => ({
  __esModule: true,
  default: ({
    children, book, onDetails
  }: any) => <div>{children}<button onClick={()=>onDetails?.(null)}>Details {book.name}</button></div>
}));
jest.mock('./BookInspector', () => ({
  BookCover: () => null,
  BookProgress: () => null,
  BookInspector: ({
    book,
    onRead
  }: any) => <section><p>Inspector: {book.name}</p><button onClick={() => onRead(book)}>Read selected</button></section>
}));
jest.mock('./BatchActions', () => ({
  BatchActions: () => null
}));
jest.mock('../overlays/Drawer', () => ({
  Drawer: ({
    open,
    children
  }: any) => open ? <aside>{children}</aside> : null
}));
jest.mock('../overlays/Menu', () => ({
  Menu: ({
    trigger,
    actions
  }: any) => <div>{trigger}{actions.map((a: any) => <div key={a.id}><button onClick={a.onSelect}>{a.label}</button>{a.children?.map((child:any)=><button key={child.id} onClick={child.onSelect}>{child.label}</button>)}</div>)}</div>
}));
jest.mock('../overlays/Popover', () => ({
  Popover: ({trigger,children,label}:any) => {
    const [open,setOpen] = require('react').useState(false);
    return <>{require('react').cloneElement(trigger,{onClick:()=>setOpen(!open)})}{open&&<div role="dialog" aria-label={label}>{children}</div>}</>;
  }
}));
jest.mock('../primitives/Controls', () => {
  const React = require('react');
  return {
    Button: ({
      asChild,
      children,
      tone,
      variant,
      fullWidth,
      size,
      ...props
    }: any) => asChild ? React.cloneElement(children, props) : <button {...props}>{children}</button>,
    Input: (props: any) => <input {...props} />,
    Message: ({
      error,
      children
    }: any) => <p role={error ? 'alert' : 'status'}>{children}</p>
  };
});
jest.mock('@flowstack-ui/brick', () => {
  const React = require('react');
  return {
    ToggleGroup: {
      Root: ({
        children,
        onValueChange
      }: any) => <div>{React.Children.map(children, (child: any) => React.cloneElement(child, {
          onClick: () => onValueChange(child.props.value)
        }))}</div>,
      Item: ({
        value,
        iconOnly,
        ...props
      }: any) => <button {...props} />
    }
  };
});
const records: any[] = [{
  key: 'a',
  name: 'Full A',
  author: 'Author A'
}, {
  key: 'b',
  name: 'Full B',
  author: 'Author B'
}];
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  mockRecent = [];
  setLibraryCategory('');
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: 1400
  });
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  mockLoad.mockResolvedValue(records);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});
const props = () => ({
  books: ([{
    key: 'b'
  }, {
    key: 'a'
  }] as any),
  notes: [],
  section: ('library' as const),
  isSelectBook: false,
  selectedBooks: [],
  handleSelectBook: jest.fn(),
  handleSelectedBooks: jest.fn(),
  handleAddDialog: jest.fn(),
  handleDeleteDialog: jest.fn(),
  handleReadingBook: jest.fn(),
  onOpenNotes: jest.fn(),
  onImport: jest.fn(),
  onImportFolder: jest.fn(),
  onImportURL: jest.fn(),
  onImportCloud: jest.fn(),
  onImportOPDS: jest.fn(),
  onManage: jest.fn(),
  onSort: jest.fn()
});
const click = async (text: string) => act(async () => Simulate.click(Array.from(host.querySelectorAll('button')).find(e => e.textContent === text)!));
it('hydrates key-only book records, keeps library order and opens the selected book identity', async () => {
  const p = props();
  await act(async () => root.render(<LibraryWorkspace {...p} />));
  expect(host.querySelectorAll('article')[0].textContent).toContain('Full B');
  expect(host.textContent).not.toContain('Inspector: Full B');
  await act(async()=>Simulate.click(host.querySelector('[aria-label="打开阅读：Full B"]')!));
  expect(p.handleReadingBook).toHaveBeenCalledWith(records[1]);
  expect(host.textContent).not.toContain('Inspector: Full B');
  await click('Details Full B');
  expect(host.textContent).toContain('Inspector: Full B');
  await click('Read selected');
  expect(p.handleReadingBook).toHaveBeenCalledWith(records[1]);
  expect(mockRedirect).toHaveBeenCalledWith(records[1]);
  await click('在读');
  expect(host.querySelectorAll('article').length).toBe(1);
  expect(host.querySelector('article')?.textContent).toContain('Full A');
});
it('shows a load failure without falsely presenting an empty library, then retries', async () => {
  const p = props();
  mockLoad.mockRejectedValueOnce(new Error('database denied'));
  await act(async () => root.render(<LibraryWorkspace {...p} />));
  expect(host.querySelector('[role=alert]')?.textContent).toBe('database denied');
  expect(host.textContent).not.toContain('你的书库，从这里开始');
  await click('重试读取');
  expect(host.querySelectorAll('article').length).toBe(2);
});
it('keeps the visible books mounted while an inventory refresh is pending', async () => {
  const p = props();
  await act(async () => root.render(<LibraryWorkspace {...p} />));
  const firstCard = host.querySelector('article');
  let finish: (books: any[]) => void = () => {};
  mockLoad.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => window.dispatchEvent(new Event('reader-center:inventory-updated')));
  expect(host.querySelector('article')).toBe(firstCard);
  expect(host.textContent).not.toContain('正在读取书库…');
  await act(async () => finish([{...records[0], name: 'Updated A'}, records[1]]));
  expect(host.textContent).toContain('Updated A');
});
it('renders the last hydrated shelf immediately on return, then revalidates it', async () => {
  const p = props();
  await act(async () => root.render(<LibraryWorkspace {...p} />));
  await act(async () => root.render(<div>Reading</div>));
  let finish: (books: any[]) => void = () => {};
  mockLoad.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => root.render(<LibraryWorkspace {...p} />));
  expect(host.querySelectorAll('article')).toHaveLength(2);
  expect(host.textContent).not.toContain('正在读取书库…');
  await act(async () => finish(records));
});
it('combines category, reading state and search while keeping untagged books discoverable',async()=>{
 const p=props();mockLoad.mockResolvedValue([{...records[0],tags:['系统思考'],primaryCategory:'思维与战略'},records[1]]);
 await act(async()=>root.render(<LibraryWorkspace {...p}/>));
 act(()=>setLibraryCategory('思维与战略'));expect(host.querySelectorAll('article')).toHaveLength(1);expect(host.querySelector('article')?.textContent).toContain('Full A');
 await click('已读');expect(host.querySelectorAll('article')).toHaveLength(0);
 expect(host.querySelector('[aria-label="清除阅读状态筛选"]')?.textContent).toContain('已读');
 await click('全部状态');act(()=>setLibraryCategory(':unclassified'));
 expect(host.querySelectorAll('article')).toHaveLength(1);expect(host.querySelector('article')?.textContent).toContain('Full B');
});
it('puts saved plan books first and labels their covers without bypassing filters',async()=>{
 const p=props();localStorage.setItem('reader-os:reading-plan:v1',JSON.stringify({schema:1,goal:'目标',minutes:30,start:'2026-10-25',books:[{key:'b',reason:'r',question:'q'}],done:[],reflections:{}}));
 try{await act(async()=>root.render(<LibraryWorkspace {...p}/>));expect(host.querySelector('article')?.textContent).toContain('Full B');expect(host.querySelectorAll('[aria-label="参与阅读计划"]')).toHaveLength(1);await click('在读');expect(host.querySelectorAll('article')).toHaveLength(1);expect(host.querySelector('article')?.textContent).toContain('Full A');}finally{localStorage.clear();}
});

it('applies a category selected before the library mounts and lets search combine with it',async()=>{
 const p=props();mockLoad.mockResolvedValue([{...records[0],primaryCategory:'思维与战略'},records[1]]);setLibraryCategory('思维与战略');
 await act(async()=>root.render(<LibraryWorkspace {...p}/>));expect(host.querySelectorAll('article')).toHaveLength(1);expect(host.querySelector('h1')?.textContent).toBe('我的书架');
 const search=host.querySelector('input[type="search"]') as HTMLInputElement;act(()=>{search.value='Full B';Simulate.change(search);});expect(host.querySelectorAll('article')).toHaveLength(0);
 await click('清除筛选');expect(host.querySelectorAll('article')).toHaveLength(2);
});

it('intersects tags and primary category, clearing a tag preserves the category',async()=>{
 const p=props();mockLoad.mockResolvedValue([{...records[0],primaryCategory:'思维与战略',tags:['系统思考']},{...records[1],primaryCategory:'政治与制度',tags:['系统思考']}]);
 await act(async()=>root.render(<LibraryWorkspace {...p}/>));
 act(()=>setLibraryCategory('思维与战略'));
 await click('系统思考 · 2');expect(host.querySelectorAll('article')).toHaveLength(1);
 expect(host.querySelector('article')?.textContent).toContain('Full A');
 await click('清除标签筛选');expect(host.querySelectorAll('article')).toHaveLength(1);
 expect(host.querySelector('h1')?.textContent).toBe('我的书架');
});
it('keeps multi-select from opening a book',async()=>{
 const p={...props(),isSelectBook:true};mockRedirect.mockClear();
 await act(async()=>root.render(<LibraryWorkspace {...p}/>));
 await act(async()=>Simulate.click(host.querySelector('[aria-label="选择图书：Full B"]')!));
 expect(p.handleSelectedBooks).toHaveBeenLastCalledWith(['b']);expect(mockRedirect).not.toHaveBeenCalled();
});

it('keeps pending and completed sync feedback visible after reading',async()=>{
 await act(async()=>root.render(<LibraryWorkspace {...props()}/>));
 for(const text of ['已保存在本机，等待写入 Vault','已写入 Vault，等待网盘同步到其他设备']){
  act(()=>window.dispatchEvent(new CustomEvent(STATE_STATUS,{detail:{text,error:false}})));
  expect(host.querySelector('[role="status"]')?.textContent).toBe(text);
 }
});

it('hides only the settled Vault-read message and retains actionable sync warnings',async()=>{
 await act(async()=>root.render(<LibraryWorkspace {...props()}/>));
 act(()=>window.dispatchEvent(new CustomEvent(STATE_STATUS,{detail:{text:'已读取 Vault 中的阅读状态',error:false}})));
 expect(host.textContent).not.toContain('已读取 Vault 中的阅读状态');
 act(()=>window.dispatchEvent(new CustomEvent(STATE_STATUS,{detail:{text:'本机修改等待同步',error:false}})));
 expect(host.querySelector('[role="status"]')?.textContent).toBe('本机修改等待同步');
 act(()=>window.dispatchEvent(new CustomEvent(STATE_STATUS,{detail:{text:'写入失败，本机修改已保留',error:true}})));
 expect(host.querySelector('[role="alert"]')?.textContent).toContain('写入失败');
});

it('offers a visible details button without opening the reader',async()=>{
 const p=props();mockRedirect.mockClear();await act(async()=>root.render(<LibraryWorkspace {...p}/>));
 const details=host.querySelector('[aria-label="查看详情：Full B"]');expect(details).not.toBeNull();
 await act(async()=>Simulate.click(details!));expect(host.textContent).toContain('Inspector: Full B');expect(mockRedirect).not.toHaveBeenCalled();
});

it('resizes covers immediately and restores the chosen size when reopening the shelf', async () => {
  localStorage.removeItem('reader-center:cover-size');
  const p=props();
  await act(async()=>root.render(<LibraryWorkspace {...p}/>));
  expect(host.querySelector('input[aria-label="封面大小"]')).toBeNull();
  await act(async()=>Simulate.click(host.querySelector('[aria-label="视图"]')!));
  const slider=host.querySelector('input[aria-label="封面大小"]') as HTMLInputElement;
  expect(slider.value).toBe('96');
  expect(slider.parentElement?.parentElement?.querySelector('[aria-label="网格视图"]')).not.toBeNull();
  expect(slider.parentElement?.textContent).toBe('');
  expect(slider.parentElement?.querySelector('output')).toBeNull();
  await act(async()=>{slider.value='176';Simulate.change(slider);});
  expect((host.querySelector('section') as HTMLElement).style.getPropertyValue('--library-cover-size')).toBe('176px');
  await click('列表');
  expect(host.querySelector('input[aria-label="封面大小"]')).toBeNull();
  await click('网格');
  expect((host.querySelector('input[aria-label="封面大小"]') as HTMLInputElement).value).toBe('176');
  await act(async()=>root.render(<div/>));
  await act(async()=>root.render(<LibraryWorkspace {...p}/>));
  await act(async()=>Simulate.click(host.querySelector('[aria-label="视图"]')!));
  expect((host.querySelector('input[aria-label="封面大小"]') as HTMLInputElement).value).toBe('176');
  localStorage.removeItem('reader-center:cover-size');
});

it('falls back to the default cover size for an invalid saved preference', async () => {
  localStorage.setItem('reader-center:cover-size','9999');
  await act(async()=>root.render(<LibraryWorkspace {...props()}/>));
  await act(async()=>Simulate.click(host.querySelector('[aria-label="视图"]')!));
  expect((host.querySelector('input[aria-label="封面大小"]') as HTMLInputElement).value).toBe('96');
  localStorage.removeItem('reader-center:cover-size');
});

it('resumes the most recent available unfinished book without reordering the shelf', async () => {
  mockRecent = ['removed', 'b', 'a'];
  const p = props();
  mockMaps.recordLocation.b.percentage = 1;
  try {
    await act(async () => root.render(<LibraryWorkspace {...p} />));
    const resume = host.querySelector('[aria-label="继续阅读：Full A"]');
    expect(resume?.textContent).toContain('20%');
    expect(host.querySelector('article')?.textContent).toContain('Full B');
    await act(async () => Simulate.click(resume!));
    expect(p.handleReadingBook).toHaveBeenCalledWith(records[0]);
    await act(async () => root.render(<LibraryWorkspace {...p} isSelectBook />));
    expect(host.querySelector('[aria-label^="继续阅读："]')).toBeNull();
  } finally {
    mockMaps.recordLocation.b.percentage = 0;
  }
});

it('shows reading history and additions in independent home sections', async () => {
  const p = props();
  const older = {...records[0], key: '1760000000000'};
  const newer = {...records[1], key: '1760000000001'};
  mockLoad.mockResolvedValueOnce([older, newer]);
  mockRecent = [older.key, newer.key];
  mockMaps.recordLocation[older.key] = {percentage: .2};
  mockMaps.recordLocation[newer.key] = {percentage: .1};
  try {
    await act(async () => root.render(<LibraryWorkspace {...p} books={[older, newer]} section="home" />));
    const titles = (label: string) => Array.from(host.querySelectorAll(`section[aria-label="${label}"] button`)).map(button => button.textContent);
    expect(titles('继续阅读')).toEqual([expect.stringContaining('Full A'), expect.stringContaining('Full B')]);
    expect(titles('最近添加')).toEqual([expect.stringContaining('Full B'), expect.stringContaining('Full A')]);
  } finally {
    delete mockMaps.recordLocation[older.key];
    delete mockMaps.recordLocation[newer.key];
  }
});
