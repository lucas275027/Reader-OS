import React from 'react';
import {LocalFileDialogProps} from './interface';
import {ConfigService} from '../../../assets/lib/kookit-extra-browser.min';
import {LocalFileManager,exportToLocalFile} from '../../../utils/file/localFile';
import {Dialog} from '../../../reader-ui/overlays/Dialog';
import {Button,Message} from '../../../reader-ui/primitives/Controls';
import css from '../../../reader-ui/library/LibraryTasks.module.css';
export default function LocalFileDialog(p:LocalFileDialogProps){
 const [status,setStatus]=React.useState<any>(null),[loading,setLoading]=React.useState(true),[busy,setBusy]=React.useState(false),[error,setError]=React.useState(''),[done,setDone]=React.useState(false),[retry,setRetry]=React.useState(0);
 React.useEffect(()=>{let active=true;setLoading(true);setError('');LocalFileManager.getPermissionStatus().then(value=>{if(active)setStatus(value);},reason=>{if(active)setError(reason instanceof Error?reason.message:'无法读取存储状态');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[retry]);
 const close=()=>{if(!busy)p.handleLocalFileDialog(false);};
 const choose=async()=>{setBusy(true);setError('');try{if(!LocalFileManager.isSupported())throw new Error('当前浏览器不支持直接访问本地文件夹，可继续使用浏览器存储。');const handle=status?.needsReauthorization?await LocalFileManager.ensureDirectoryAccess():await LocalFileManager.requestDirectoryAccess();if(!handle)throw new Error('尚未取得文件夹访问权限，可重新选择。');if(!status?.needsReauthorization){const files=await LocalFileManager.listFiles('config');if(!files.includes('books.db'))await exportToLocalFile();}ConfigService.setItem('isUseLocal','yes');setStatus(await LocalFileManager.getPermissionStatus());setDone(true);p.handleFetchBooks();p.history.push('/manager/home');}catch(reason){setError(reason instanceof Error?reason.message:'设置存储失败，请重试');}finally{setBusy(false);}};
 return <Dialog open label="图书与阅读记录存储" description="选择浏览器存储，或将阅读数据保存在你指定的本地文件夹。" onClose={close} footer={done?<Button onClick={close}>完成</Button>:<><Button disabled={busy||loading} onClick={()=>{try{ConfigService.setItem('isUseLocal','no');close();}catch(reason){setError(reason instanceof Error?reason.message:'保存失败');}}}>使用浏览器存储</Button><Button variant="solid" tone="accent" disabled={busy||loading||!LocalFileManager.isSupported()} onClick={choose}>{busy?'正在准备…':status?.needsReauthorization?'重新授权文件夹':'选择本地文件夹'}</Button></>}><div className={css.form}>{loading?<Message>正在读取存储状态…</Message>:done?<Message>本地存储已启用{status?.directoryName?`：${status.directoryName}`:'。'}</Message>:<p>{status?.needsReauthorization?`需要重新授权对“${status.directoryName||'原文件夹'}”的访问。`:'浏览器存储可直接使用；本地文件夹需通过系统选择器取得访问权限。'}</p>}{error&&<><Message error>{error}</Message><Button disabled={busy} onClick={()=>setRetry(old=>old+1)}>重新读取状态</Button></>}</div></Dialog>;
}
