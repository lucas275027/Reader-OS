export function isAllowedRuntimeUrl(
  rawUrl: string,
  runtimeOrigin: string,
): boolean {
  try {
    const normalizedOrigin = new URL(runtimeOrigin).origin;
    const destination = new URL(rawUrl, `${normalizedOrigin}/`);
    if (destination.protocol === "blob:") {
      return destination.origin === normalizedOrigin;
    }
    return (
      (destination.protocol === "http:" || destination.protocol === "https:") &&
      destination.origin === normalizedOrigin
    );
  } catch {
    return false;
  }
}

export function computeBottomInset(
  frameBottom: number,
  obstructionTop: number,
): number {
  if (!Number.isFinite(frameBottom) || !Number.isFinite(obstructionTop)) {
    return 0;
  }
  return Math.min(128, Math.max(0, Math.ceil(frameBottom - obstructionTop)));
}

export function createRuntimeGuardBootstrap(): string {
  return `<script id="reader-center-runtime-guard">(()=>{const blockedMessage="Reader Center blocked system network access";const runtimeOrigin=location.origin;const resolveUrl=(value)=>{if(typeof Request!=="undefined"&&value instanceof Request){return value.url;}if(value&&typeof value==="object"&&typeof value.url==="string"){return value.url;}return String(value);};const isAllowed=(value)=>{try{const destination=new URL(resolveUrl(value),location.href);if(destination.protocol==="blob:"){return destination.origin===runtimeOrigin;}return(destination.protocol==="http:"||destination.protocol==="https:")&&destination.origin===runtimeOrigin;}catch{return false;}};const assertAllowed=(value)=>{if(!isAllowed(value)){throw new Error(blockedMessage);}};try{const userAgent=navigator.userAgent;Object.defineProperty(navigator,"userAgent",{configurable:true,get:()=>userAgent.replace(/\\sElectron\\\/[\\d.]+/gi,"")});}catch{}if(typeof window.fetch==="function"){const originalFetch=window.fetch.bind(window);window.fetch=(input,init)=>{assertAllowed(input);return originalFetch(input,init);};}if(typeof XMLHttpRequest!=="undefined"){const originalOpen=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(method,url,...rest){assertAllowed(url);return originalOpen.call(this,method,url,...rest);};}const guardConstructor=(name)=>{const Original=window[name];if(typeof Original!=="function"){return;}window[name]=new Proxy(Original,{construct(target,args,newTarget){assertAllowed(args[0]);return Reflect.construct(target,args,newTarget);},apply(target,thisArg,args){assertAllowed(args[0]);return Reflect.apply(target,thisArg,args);}});};guardConstructor("WebSocket");guardConstructor("EventSource");if(typeof navigator.sendBeacon==="function"){const originalSendBeacon=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=(url,data)=>{assertAllowed(url);return originalSendBeacon(url,data);};}window.open=(url)=>{assertAllowed(url);const destination=new URL(String(url),location.href);location.href=destination.href;return window;};window.addEventListener("message",(event)=>{const payload=event.data;if(event.source!==window.parent||!payload||payload.type!=="reader-center:viewport-insets"){return;}const bottom=payload.bottom;if(typeof bottom!=="number"||!Number.isFinite(bottom)||bottom<0||bottom>128){return;}document.documentElement.style.setProperty("--reader-center-safe-bottom",String(bottom)+"px");});})();</script>`;
}
