export interface TtsSeekClickState {
  isAudioOn: boolean;
  button: number;
  hasSelection: boolean;
  isInteractiveTarget: boolean;
}

const normalize = (text: string) =>
  (text || "").replace(/\s+/g, "").replace(/\u00a0/g, "");

export const shouldHandleTtsSeekClick = ({
  isAudioOn,
  button,
  hasSelection,
  isInteractiveTarget,
}: TtsSeekClickState) =>
  isAudioOn && button === 0 && !hasSelection && !isInteractiveTarget;

export const clearTtsHighlight = (rendition: any) => {
  rendition?.highlightAudioNode?.("", "");
};

export const findSpeechIndexForClickedText = (
  blockText: string,
  clickedPrefixText: string,
  nodeTexts: string[],
  currentIndex: number
) => {
  const block = normalize(blockText);
  const clickOffset = Math.min(normalize(clickedPrefixText).length, block.length);
  if (!block) return -1;

  const candidates: { index: number; start: number; end: number; distance: number }[] = [];
  const occurrenceCursor = new Map<string, number>();

  nodeTexts.forEach((text, index) => {
    const node = normalize(text);
    if (!node) return;

    const cursor = occurrenceCursor.get(node) || 0;
    let start = block.indexOf(node, cursor);
    if (start < 0 && block.includes(node)) start = block.indexOf(node);
    if (start < 0 && node.includes(block)) start = 0;
    if (start < 0) return;

    occurrenceCursor.set(node, start + Math.max(1, node.length));
    const end = Math.min(block.length, start + Math.min(node.length, block.length));
    const distance =
      clickOffset >= start && clickOffset < end
        ? 0
        : Math.min(Math.abs(clickOffset - start), Math.abs(clickOffset - end));
    candidates.push({ index, start, end, distance });
  });

  if (candidates.length === 0) return -1;
  candidates.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    return Math.abs(a.index - currentIndex) - Math.abs(b.index - currentIndex);
  });
  return candidates[0].index;
};
