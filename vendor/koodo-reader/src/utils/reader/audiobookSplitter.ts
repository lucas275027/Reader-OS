export interface AudiobookSplitOptions {
  minLength?: number;
  maxLength?: number;
}

function sentenceSegments(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (typeof (Intl as any).Segmenter === "function") {
    const segmenter = new (Intl as any).Segmenter("zh", {
      granularity: "sentence",
    });
    return Array.from(segmenter.segment(trimmed))
      .map((item: any) => String(item.segment).trim())
      .filter(Boolean);
  }
  return (
    trimmed.match(/[^。！？!?；;]+[。！？!?；;]?/gu) ?? [trimmed]
  )
    .map((item) => item.trim())
    .filter(Boolean);
}

function hardSplit(text: string, maxLength: number): string[] {
  const result: string[] = [];
  for (let offset = 0; offset < text.length; offset += maxLength) {
    result.push(text.slice(offset, offset + maxLength));
  }
  return result;
}

function splitLongSentence(sentence: string, maxLength: number): string[] {
  if (sentence.length <= maxLength) return [sentence];
  const weakParts =
    sentence.match(/[^，,；;：:、]*[，,；;：:、]|[^，,；;：:、]+$/gu) ?? [];
  if (weakParts.length <= 1) return hardSplit(sentence, maxLength);

  const result: string[] = [];
  let current = "";
  const pushCurrent = () => {
    if (current) result.push(current);
    current = "";
  };

  for (const rawPart of weakParts) {
    const part = rawPart.trim();
    if (!part) continue;
    if (part.length > maxLength) {
      pushCurrent();
      result.push(...hardSplit(part, maxLength));
      continue;
    }
    if (!current || current.length + part.length <= maxLength) {
      current += part;
    } else {
      pushCurrent();
      current = part;
    }
  }
  pushCurrent();
  return result;
}

function joinSeparator(left: string, right: string): string {
  if (/[A-Za-z0-9.!?]$/u.test(left) && /^[A-Za-z0-9]/u.test(right)) {
    return " ";
  }
  return "";
}

export function splitAudiobookSentences(
  text: string,
  options: AudiobookSplitOptions = {}
): string[] {
  const minLength = Math.max(1, options.minLength ?? 40);
  const maxLength = Math.max(minLength, options.maxLength ?? 120);
  const atoms = sentenceSegments(text).flatMap((sentence) =>
    splitLongSentence(sentence, maxLength)
  );
  if (atoms.length <= 1) return atoms;

  const result: string[] = [];
  let current = "";
  for (const atom of atoms) {
    if (!current) {
      current = atom;
      continue;
    }
    const separator = joinSeparator(current, atom);
    const candidate = `${current}${separator}${atom}`;
    const shouldMerge =
      candidate.length <= maxLength &&
      (current.length < minLength || atom.length < minLength);
    if (shouldMerge) {
      current = candidate;
    } else {
      result.push(current);
      current = atom;
    }
  }
  if (current) result.push(current);
  return result.filter((chunk) => /[\p{L}\p{N}]/u.test(chunk));
}
