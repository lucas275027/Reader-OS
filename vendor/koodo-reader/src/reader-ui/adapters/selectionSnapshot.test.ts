import { captureSelectionSnapshot } from './selectionSnapshot';
declare const it: any, expect: any, jest: any;
it('captures quote, source location and range before focus can clear the live selection', async () => {
  let selected = 'original selection';
  let finish!: (value: any) => void;
  const coords = jest.fn(() => {
    const captured = selected;
    return new Promise(r => {
      finish = () => r({
        captured
      });
    });
  });
  const location: any = {
    percentage: '.2',
    chapterTitle: 'c'
  };
  const pending = captureSelectionSnapshot({
    bookKey: 'a',
    chapter: 'c',
    chapterIndex: 1,
    docs: [({
      getSelection: () => ({
        toString: () => selected,
        anchorNode: null
      })
    } as any)],
    location,
    color: 'background-#ff0',
    rendition: {
      getHightlightCoords: coords
    },
    rawPdf: false
  });
  selected = '';
  location.percentage = '.9';
  finish({});
  const result = await pending;
  expect(result.quote).toBe('original selection');
  expect(result.anchor.percentage).toBe('.2');
  expect(result.anchor.cfi).toContain('".2"');
  expect(result.anchor.range).toContain('original selection');
  expect(coords).toHaveBeenCalledTimes(1);
});
it('refuses an empty selection rather than creating an empty new record', async () => {
  const coords = jest.fn();
  await expect(captureSelectionSnapshot({
    bookKey: 'a',
    chapter: 'c',
    chapterIndex: 0,
    docs: [],
    location: {},
    color: 'background-#ff0',
    rendition: {
      getHightlightCoords: coords
    },
    rawPdf: false
  })).rejects.toThrow();
  expect(coords).not.toHaveBeenCalled();
});
