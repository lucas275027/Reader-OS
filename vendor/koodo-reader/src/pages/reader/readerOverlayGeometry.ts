export function clampOverlayRect(anchor: {left:number;top:number;right:number;bottom:number}, surface: {width:number;height:number}, viewport: {width:number;height:number}, margin: number): {left:number;top:number} {
  return { left: Math.min(Math.max(margin, anchor.left), Math.max(margin, viewport.width - surface.width - margin)), top: Math.min(Math.max(margin, anchor.top), Math.max(margin, viewport.height - surface.height - margin)) };
}
