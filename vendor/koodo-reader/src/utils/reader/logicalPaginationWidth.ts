const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const toTwelve = (value: number) => Math.max(12, Math.floor(value / 12) * 12);

/**
 * Returns the width of the hidden two-page spread used to define logical
 * EPUB pages. It intentionally has no readerMode input: single/double are
 * presentation choices, not logical-pagination identities.
 *
 * The current page-width setting still affects the logical page density. The
 * hidden host may be wider than the visible viewport; it is off-screen and is
 * never used to size the live reader surface.
 */
export function getLogicalPaginationSpreadWidth(
  viewportWidth: number,
  scaleValue: string,
  marginValue: number,
): number {
  const viewport = Math.max(360, Number.isFinite(viewportWidth) ? viewportWidth : 0);
  const parsedScale = Math.abs(Number.parseFloat(scaleValue));
  const scale = clamp(Number.isFinite(parsedScale) ? parsedScale : 1, 0.5, 1.3);
  const margin = clamp(Number.isFinite(marginValue) ? marginValue : 0, 0, 160);
  const baseSpread = Math.max(360, viewport - 80 - margin * 2);
  return toTwelve(baseSpread * scale);
}
