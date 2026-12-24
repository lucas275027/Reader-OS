import type Note from '../../models/Note';

export interface AnnotationSort {
  sort: number;
  order: number;
}

export function hasAnnotationThought(item: Note) {
  const body = item.notes?.trim();
  return Boolean(body && body !== 'annotation');
}

export function hasAnnotationQuote(item: Note) {
  return Boolean(item.text?.trim());
}

export function sortAnnotationRecords(records: Note[], sortCode?: AnnotationSort) {
  const direction = sortCode?.order === 1 ? 1 : -1;
  const sortValue = (item: Note) => {
    if (sortCode?.sort === 2) return Number(item.percentage) || 0;
    return Number(item.key) ||
      Number(new Date(item.date?.year, (item.date?.month ?? 1) - 1, item.date?.day)) ||
      0;
  };
  return [...records].sort((left, right) => direction * (sortValue(left) - sortValue(right)));
}
