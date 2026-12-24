import { annotationDateLabel } from './annotationPresentation';
declare const it: any, expect: any;
it('uses the saved annotation date when its key is not a timestamp', () => {
  expect(annotationDateLabel({
    key: 'local-note',
    date: {
      year: 2026,
      month: 10,
      day: 16
    }
  })).toBe('2026.10.16');
});
it('does not render Invalid Date for missing or corrupt dates', () => {
  expect(annotationDateLabel({
    key: 'local-note'
  })).toBe('日期未知');
  expect(annotationDateLabel({
    key: 'x',
    date: {
      year: 2026,
      month: 40,
      day: 2
    }
  })).toBe('日期未知');
});
