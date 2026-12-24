import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer, type Server, type ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import { createRuntimeGuardBootstrap } from "./RuntimeSecurityPolicy";

const MIME_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

// Per-file provenance survives asynchronous hashing without suppressing later manual imports.
const IMPORT_BRIDGE_BOOTSTRAP = `<script>(()=>{const syncedInputs=new WeakSet();const waitForInput=()=>new Promise((resolveInput,rejectInput)=>{const existing=document.querySelector("#import-book-box");if(existing){resolveInput(existing);return;}const observer=new MutationObserver(()=>{const input=document.querySelector("#import-book-box");if(input){observer.disconnect();resolveInput(input);}});observer.observe(document.documentElement,{childList:true,subtree:true});setTimeout(()=>{observer.disconnect();rejectInput(new Error("Reader Center import input was not mounted"));},10000);});const readFile=(file)=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error||new Error("Reader Center could not read imported book"));reader.readAsArrayBuffer(file);});document.addEventListener("change",(event)=>{const input=event.target;if(!(input instanceof HTMLInputElement)||input.id!=="import-book-box"){return;}if(syncedInputs.delete(input)){return;}const files=Array.from(input.files||[]);if(files.length===0){return;}void Promise.all(files.map(async(file)=>({name:file.name,data:await readFile(file)}))).then((payload)=>{const transfer=payload.map((file)=>file.data);window.parent.postMessage({type:"reader-center:persist-books",files:payload},"*",transfer);}).catch((error)=>console.error("Reader Center could not persist imported books",error));},true);window.addEventListener("message",async(event)=>{const payload=event.data;if(event.source!==window.parent||!payload||payload.type!=="reader-center-import"||!Array.isArray(payload.files)){return;}const continueButton=document.querySelector(".add-dialog-cancel");if(continueButton instanceof HTMLElement){continueButton.click();}const input=await waitForInput();const files=payload.files.map((item)=>Object.defineProperty(new File([item.data],item.name),"readerCenterImportSource",{value:"vault-sync"}));syncedInputs.add(input);Object.defineProperty(input,"files",{configurable:true,value:files});input.dispatchEvent(new Event("change",{bubbles:true}));});})();</script>`;

const CONTENT_SECURITY_POLICY = [
  "default-src 'self' blob: data:",
  "connect-src 'self' blob:",
  "img-src 'self' blob: data:",
  "media-src 'self' blob: data:",
  "font-src 'self' blob: data:",
  // EPUB stylesheets are unpacked into local Blob URLs by the reader engine.
  "style-src 'self' 'unsafe-inline' blob:",
  "script-src 'self' 'unsafe-inline' blob:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob: data:",
].join("; ");

function securityHeaders(): Record<string, string> {
  return {
    "Content-Security-Policy": CONTENT_SECURITY_POLICY,
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  };
}

function stableLoopbackPort(root: string): number {
  const digest = createHash("sha256").update(root.toLowerCase()).digest();
  return 49152 + (digest.readUInt16BE(0) % 16384);
}

export class LocalKoodoServer {
  private readonly root: string;
  private server: Server | null = null;
  private runtimeUrl: string | null = null;

  constructor(root: string) {
    this.root = resolve(root);
  }

  async start(): Promise<string> {
    if (this.runtimeUrl) {
      return this.runtimeUrl;
    }

    const server = createServer((request, response) => {
      void this.serve(request.url ?? "/", response);
    });
    await new Promise<void>((resolveListening, reject) => {
      server.once("error", reject);
      server.listen(stableLoopbackPort(this.root), "127.0.0.1", () => {
        server.off("error", reject);
        resolveListening();
      });
    });

    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new Error("Reader Center loopback server did not expose a TCP port");
    }

    this.server = server;
    this.runtimeUrl = `http://127.0.0.1:${address.port}/`;
    return this.runtimeUrl;
  }

  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    this.runtimeUrl = null;
    if (!server) {
      return;
    }
    await new Promise<void>((resolveClosed, reject) => {
      server.close((error) => (error ? reject(error) : resolveClosed()));
    });
  }

  private async serve(rawUrl: string, response: ServerResponse): Promise<void> {
    try {
      const pathname = decodeURIComponent(
        new URL(rawUrl, "http://127.0.0.1").pathname,
      );
      const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
      const filePath = resolve(this.root, relativePath);
      if (filePath !== this.root && !filePath.startsWith(`${this.root}${sep}`)) {
        this.notFound(response);
        return;
      }

      const fileStat = await stat(filePath);
      if (!fileStat.isFile()) {
        this.notFound(response);
        return;
      }

      if (relativePath === "index.html") {
        const upstreamHtml = await readFile(filePath, "utf8");
        const adaptedHtml = upstreamHtml.replace(
          "<head>",
          `<head>${createRuntimeGuardBootstrap()}${IMPORT_BRIDGE_BOOTSTRAP}`,
        );
        const body = Buffer.from(adaptedHtml, "utf8");
        response.writeHead(200, {
          ...securityHeaders(),
          "Cache-Control": "no-store",
          "Content-Length": body.byteLength,
          "Content-Type": MIME_TYPES[".html"],
        });
        response.end(body);
        return;
      }

      response.writeHead(200, {
        ...securityHeaders(),
        "Cache-Control": "no-store",
        "Content-Length": fileStat.size,
        "Content-Type": MIME_TYPES[extname(filePath).toLowerCase()] ?? "application/octet-stream",
      });
      createReadStream(filePath)
        .on("error", () => response.destroy())
        .pipe(response);
    } catch {
      this.notFound(response);
    }
  }

  private notFound(response: ServerResponse): void {
    response.writeHead(404, {
      ...securityHeaders(),
      "Content-Type": "text/plain; charset=utf-8",
    });
    response.end("Not found");
  }
}
