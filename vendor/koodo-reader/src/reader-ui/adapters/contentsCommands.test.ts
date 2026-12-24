import { buildContentsTree, currentContentsNode, createContentsCommands } from './contentsCommands';
declare const it:any,expect:any,jest:any;
const chapters=[{index:0,href:'part',label:'同名',subitems:[{index:1,href:'chapter#one',label:'同名'},{index:1,href:'chapter#two',label:'同名'}]}];
it('retains duplicate labels and anchor identities, expands the current ancestors',()=>{
 const tree=buildContentsTree(chapters), nodes=tree[0].children;
 expect(new Set([tree[0].id,...nodes.map(n=>n.id)]).size).toBe(3);
 expect(currentContentsNode(tree,{chapterHref:'chapter#two',chapterDocIndex:1})?.id).toBe(nodes[1].id);
 expect(nodes[1].ancestors).toEqual([tree[0].id]);
 expect(currentContentsNode(tree,{chapterHref:'chapter#missing',chapterDocIndex:1})).toBeUndefined();
});
it('delegates original chapter arguments, records history only on success and permits retry',async()=>{
 const goToChapter=jest.fn().mockRejectedValueOnce(new Error('定位失败')).mockResolvedValue(undefined), history=jest.fn(), select=jest.fn();
 const commands=createContentsCommands({rendition:{goToChapter},readPosition:()=>({percentage:.2}),onSuccess:select,onHistory:history,isCurrent:()=>true});
 const node=buildContentsTree(chapters)[0].children[1];
 await expect(commands.jump(node)).rejects.toThrow('定位失败');expect(history).not.toHaveBeenCalled();expect(select).not.toHaveBeenCalled();
 await commands.jump(node);expect(goToChapter).toHaveBeenLastCalledWith(1,'chapter#two','同名');expect(history).toHaveBeenCalledWith({percentage:.2});expect(select).toHaveBeenCalledWith(node);
});
it('prevents overlap and stale completion after switching books',async()=>{
 let finish:any,current=true;const history=jest.fn(),select=jest.fn(),goToChapter=jest.fn(()=>new Promise(r=>finish=r));
 const commands=createContentsCommands({rendition:{goToChapter},readPosition:()=>({}),onHistory:history,onSuccess:select,isCurrent:()=>current});
 const node=buildContentsTree(chapters)[0];const pending=commands.jump(node);
 await expect(commands.jump(node)).rejects.toThrow('正在定位');current=false;finish();await pending;expect(history).not.toHaveBeenCalled();expect(select).not.toHaveBeenCalled();
 await expect(commands.jump(node)).rejects.toThrow('图书已切换');expect(goToChapter).toHaveBeenCalledTimes(1);
});
it('keeps deeply nested chapter identities bounded rather than recursively escaping parent ids',()=>{
 let chapter:any={index:20,href:'leaf',label:'叶节点'};
 for(let level=19;level>=0;level--)chapter={index:level,href:`chapter-${level}`,label:'章节',subitems:[chapter]};
 let node=buildContentsTree([chapter])[0];while(node.children.length)node=node.children[0];
 expect(node.id.length).toBeLessThan(2000);
});

it('keeps a snapshot of the prior location when the rendition mutates its position', async () => {
 const position={chapterHref:'one.xhtml',percentage:0.2};
 const onHistory=jest.fn();
 const commands=createContentsCommands({
  rendition:{goToChapter:async()=>{position.chapterHref='two.xhtml';position.percentage=0.7;}},
  readPosition:()=>position,onHistory,onSuccess:jest.fn(),isCurrent:()=>true,
 });
 await commands.jump({id:'two',label:'Second chapter',href:'two.xhtml',index:1,ancestors:[],children:[]});
 expect(onHistory).toHaveBeenCalledWith({chapterHref:'one.xhtml',percentage:0.2});
});
