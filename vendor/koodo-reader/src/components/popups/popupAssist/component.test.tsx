import PopupAssist from './component';
import {requestReaderCenterAi} from '../../../utils/reader/readerCenterHostBridge';
declare const it:any,expect:any,jest:any;
jest.mock('../../../reader-ui/reader/AiPanel',()=>({AiPanel:()=>null}));
jest.mock('../../../reader-ui/reader/AiSharePanel',()=>({AiSharePanel:()=>null}));
jest.mock('../../../assets/lib/kookit-extra-browser.min',()=>({ConfigService:{getReaderConfig:()=>'',getObjectConfig:()=>[],setObjectConfig:require('@jest/globals').jest.fn()}}));
jest.mock('../../../utils/reader/readerCenterHostBridge',()=>({requestReaderCenterAi:require('@jest/globals').jest.fn(),requestReaderCenterAiStatus:require('@jest/globals').jest.fn(),openReaderCenterAiSettings:()=>{}}));
jest.mock('../../../utils/request/reader',()=>({getAnswerStream:()=>{}}));
jest.mock('../../../utils/request/common',()=>({chatStream:()=>{}}));
jest.mock('file-saver',()=>({saveAs:()=>{}}));
function create(){const p:any={embedded:true,currentBook:{key:'a',name:'测试书'},chapter:'第一章',originalText:'正文',quoteText:'',plugins:[],t:(s:string)=>s,handleQuoteText:()=>{}};const instance=new (PopupAssist as any)(p);instance.mounted=true;instance.setState=(next:any,done:any)=>{instance.state={...instance.state,...(typeof next==='function'?next(instance.state):next)};instance.lastRendered=instance.render();done?.();};instance.state.hostAiConfigured=true;return instance;}
it('retains a failed question, retries without duplicate history and rejects duplicate in-flight sends',async()=>{
 const panel=create();(requestReaderCenterAi as any).mockRejectedValueOnce(new Error('服务暂不可用')).mockResolvedValueOnce('真实回答');
 await panel.handleEmbeddedQuestion('原来的问题');expect(panel.state.inputQuestion).toBe('原来的问题');expect(panel.state.hostAiError).toBe('服务暂不可用');expect(panel.lastRendered.props.children[0].props.busy).toBe(false);
 await panel.retryQuestion();expect(panel.state.askHistory).toEqual([{role:'user',content:'原来的问题'},{role:'assistant',content:'真实回答'}]);
 let finish:any;(requestReaderCenterAi as any).mockImplementationOnce(()=>new Promise(r=>finish=r));const pending=panel.handleEmbeddedQuestion('下一问');await panel.handleEmbeddedQuestion('不应发送');expect(requestReaderCenterAi).toHaveBeenCalledTimes(3);finish('第二个回答');await pending;panel.componentWillUnmount();
});
it('ignores old answers when cancelled or switched to another book and resets waiting state',async()=>{
 const panel=create();let finish:any;(requestReaderCenterAi as any).mockImplementationOnce(()=>new Promise(r=>finish=r));const pending=panel.handleEmbeddedQuestion('未完成的问题');panel.stopWaiting();finish('过期回答');await pending;expect(panel.state.isWaiting).toBe(false);expect(panel.state.inputQuestion).toBe('未完成的问题');expect(panel.state.askHistory.some((m:any)=>m.content==='过期回答')).toBe(false);
 let next:any;(requestReaderCenterAi as any).mockImplementationOnce(()=>new Promise(r=>next=r));const second=panel.handleEmbeddedQuestion('另一个问题');const previous=panel.props;panel.props={...previous,currentBook:{key:'b',name:'新书'}};panel.componentDidUpdate(previous,panel.state);next('上一本书的回答');await second;expect(panel.state.isWaiting).toBe(false);expect(panel.state.askHistory).toEqual([]);panel.componentWillUnmount();
});
it('aborts the bridge listener on close and cannot publish a late answer',async()=>{
 const panel=create();let finish:any;(requestReaderCenterAi as any).mockImplementationOnce(()=>new Promise(r=>finish=r));const pending=panel.handleEmbeddedQuestion('关闭前的问题');
 const signal=(requestReaderCenterAi as any).mock.calls.slice(-1)[0][1].signal;panel.componentWillUnmount();expect(signal.aborted).toBe(true);finish('关闭后的回答');await pending;
 expect(panel.state.askHistory.some((message:any)=>message.content==='关闭后的回答')).toBe(false);
});
it('deletes only the chosen exchange and clears only this book and mode while preserving the draft',()=>{
 const panel=create();panel.state.askHistory=[{role:'user',content:'问题一'},{role:'assistant',content:'回答一'},{role:'user',content:'问题二'},{role:'assistant',content:'回答二'}];panel.state.chatHistory=[{role:'user',content:'另一模式'}];panel.state.inputQuestion='未发送草稿';
 panel.deleteExchange(1);expect(panel.state.askHistory).toEqual([{role:'user',content:'问题二'},{role:'assistant',content:'回答二'}]);
 panel.deleteExchange(0);expect(panel.state.askHistory).toHaveLength(2);
 panel.requestPending=true;panel.clearConversation();expect(panel.state.askHistory).toHaveLength(2);
 panel.requestPending=false;panel.clearConversation();expect(panel.state.askHistory).toEqual([]);expect(panel.state.chatHistory).toEqual([{role:'user',content:'另一模式'}]);expect(panel.state.inputQuestion).toBe('未发送草稿');panel.componentWillUnmount();
});
