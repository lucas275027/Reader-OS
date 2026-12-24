import {ItemView,WorkspaceLeaf} from 'obsidian';
import {WEREAD_NATIVE_VIEW_TYPE} from '../weread/WeReadNativeContainer';
export class WeReadNativeUnavailableView extends ItemView {
 constructor(leaf:WorkspaceLeaf){super(leaf);}
 getViewType():string{return WEREAD_NATIVE_VIEW_TYPE;}
 getDisplayText():string{return 'Reader OS · 原型不可用';}
 async onOpen():Promise<void>{this.contentEl.empty();this.contentEl.createEl('h2',{text:'原生容器原型暂不可用'});this.contentEl.createEl('p',{text:'请确认官方 Web Viewer 已启用，并允许 Reader OS 实验适配。宿主内部接口变化时，请继续使用现有稳定阅读入口。'});}
}
