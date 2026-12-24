import React, { useEffect, useState } from "react";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import {
  readMissingBooks,
  SHOW_MISSING_KEY,
} from "../../utils/reader/vaultInventory";
import "./style.css";
import {Dialog} from "../../reader-ui/overlays/Dialog";
import {Button} from "../../reader-ui/primitives/Controls";
export default function VaultShelfControls({
  onChange, onOpenTrash,
}: {
  onOpenTrash?:()=>void;
  onChange: () => void;
}) {
  const [confirmPublish,setConfirmPublish]=useState(false),[publishing,setPublishing]=useState(false),[publishStatus,setPublishStatus]=useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [missing, setMissing] = useState(
    () => readMissingBooks(ConfigService).length
  );
  const [show, setShow] = useState(
    () => ConfigService.getItem(SHOW_MISSING_KEY) === "yes"
  );
  useEffect(() => {
    const updated = (event?:Event) => {setMissing(readMissingBooks(ConfigService).length);const count=(event as CustomEvent)?.detail?.conflicts;if(count)setPublishStatus(`有 ${count} 本书的资料存在并发版本，请打开“编辑图书信息”选择后保存。`);};
    const message = (event: MessageEvent) => {
      if (
        event.source !== window.parent ||
        event.data?.type !== "reader-center:vault-status"
      )
        return;
      setBusy(event.data.busy === true);
      setError(typeof event.data.error === "string" ? event.data.error : "");
      updated();
    };
    window.addEventListener("message", message);
    window.addEventListener("reader-center:inventory-updated", updated);
    return () => {
      window.removeEventListener("message", message);
      window.removeEventListener("reader-center:inventory-updated", updated);
    };
  }, []);
  return (
    <section className="reader-center-vault-controls" aria-label="书库维护"><h3>书库维护</h3>
      <div className="reader-center-maintenance-row"><div><strong>刷新书架</strong><p>重新核对 Vault 中的图书文件与同步资料。</p></div><Button
        type="button"
        aria-label="刷新书架"
        disabled={busy}
        title="重新核对 Books 文件夹，不删除笔记和阅读进度"
        onClick={() => {
          setError("");
          window.parent.postMessage(
            { type: "reader-center:refresh-library", force: true },
            "*"
          );
        }}
      >
        {busy ? "刷新中…" : "刷新"}
      </Button></div>
      {window.parent!==window&&<div className="reader-center-maintenance-row"><div><strong>迁移旧书籍资料</strong><p>仅用于迁移旧版本保存在本机的封面和简介，新增图书无需执行。</p></div><Button disabled={busy||publishing} onClick={()=>setConfirmPublish(true)}>迁移旧资料</Button></div>}
      {onOpenTrash&&<div className="reader-center-maintenance-row"><div><strong>回收站</strong><p>查看和恢复已移除的图书。</p></div><Button aria-label="打开回收站" onClick={onOpenTrash}>打开回收站</Button></div>}
      {publishStatus&&<span role="status" className="reader-center-vault-publish-status">{publishStatus}</span>}
      {confirmPublish&&<Dialog open={confirmPublish} label="迁移旧书籍资料？" onClose={()=>{if(!publishing)setConfirmPublish(false);}} footer={<><Button disabled={publishing} onClick={()=>setConfirmPublish(false)}>取消</Button><Button disabled={publishing} onClick={async()=>{
        setPublishing(true);try{const {publishLocalBookMetadata}=await import("../../utils/reader/bookMetadataVaultBridge");setPublishStatus(await publishLocalBookMetadata(setPublishStatus));onChange();setConfirmPublish(false);}catch(e){setPublishStatus(e instanceof Error?e.message:"发布失败");}finally{setPublishing(false);}
      }}>{publishing?"迁移中…":"迁移资料"}</Button></>}>
        <p>请在保存过新封面、简介的 Mac 上执行一次。将本机尚未同步的书名、作者、出版社、简介和封面写入 Reader Center/Book Metadata，供网盘或 Syncthing 同步。</p>
        <p>请确认网盘包含该文件夹。已同步的书籍会跳过，笔记、划线和阅读进度保持原样。</p>
      </Dialog>}
      {missing > 0 && (
        <div className="reader-center-maintenance-row"><div><strong>缺失文件（{missing}）</strong><p>原文件已移出 Books，切换查看保留的缓存记录。</p></div><Button
          type="button"
          aria-label="显示或隐藏缺失文件"
          aria-pressed={show}
          title="文件已移出 Books；缓存、笔记和进度仍保留。点击切换查看。"
          onClick={() => {
            const next = !show;
            ConfigService.setItem(SHOW_MISSING_KEY, next ? "yes" : "no");
            setShow(next);
            onChange();
          }}
        >
          {show ? "含缺失文件" : "缺失文件"} ({missing})
        </Button></div>
      )}
      {error && (
        <span role="status" className="reader-center-vault-error" title={error}>
          {error}
        </span>
      )}
    </section>
  );
}
