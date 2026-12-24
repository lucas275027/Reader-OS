export function annotationDateLabel(note: {
  key: string;
  date?: {
    year: number;
    month: number;
    day: number;
  };
}): string {
  const {
    year,
    month,
    day
  } = note.date || ({} as any);
  if (Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day) && year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) return `${year}.${month}.${day}`;
  }
  if (/^\d{12,13}$/.test(note.key)) {
    const date = new Date(Number(note.key));
    if (Number.isFinite(date.getTime())) return date.toLocaleDateString('zh-CN');
  }
  return '日期未知';
}
