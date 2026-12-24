import { createReaderEngine, subscribeRendition } from './readerEngine';
declare const it: any, expect: any, jest: any;
it('delegates real navigation shapes, persists only after success, validates bounds and retries failures', async () => {
  const rendition = {
    prev: jest.fn(),
    next: jest.fn(),
    goToPercentage: jest.fn(),
    goToChapterIndex: jest.fn(),
    goToBookPage: jest.fn(),
    getPosition: jest.fn(() => ({
      chapterHref: 'one',
      percentage: .2
    }))
  };
  const save = jest.fn(),
    engine = createReaderEngine({
      rendition,
      nativePages: false,
      chapterCount: 3,
      save
    });
  await engine.navigate({
    kind: 'chapter',
    value: 2
  });
  expect(rendition.goToChapterIndex).toHaveBeenCalledWith(1);
  await engine.navigate({
    kind: 'percentage',
    value: 25
  });
  expect(rendition.goToPercentage).toHaveBeenCalledWith(.25);
  await expect(engine.navigate({
    kind: 'chapter',
    value: 4
  })).rejects.toThrow('章节');
  expect(save).toHaveBeenCalledTimes(2);
  rendition.next.mockRejectedValueOnce(new Error('navigation failed'));
  await expect(engine.next()).rejects.toThrow('navigation failed');
  expect(save).toHaveBeenCalledTimes(2);
  await engine.next();
  expect(save).toHaveBeenCalledTimes(3);
});
it('uses native PDF page navigation and suppresses concurrent commands without wedging after failure', async () => {
  let finish: any;
  const rendition = {
    goToPage: jest.fn(() => new Promise(resolve => {
      finish = resolve;
    })),
    getPosition: () => ({
      page: 4
    })
  };
  const engine = createReaderEngine({
    rendition,
    nativePages: true,
    chapterCount: 0,
    save: jest.fn()
  });
  const pending = engine.navigate({
    kind: 'page',
    value: 4
  });
  await expect(engine.navigate({
    kind: 'page',
    value: 5
  })).rejects.toThrow('正在');
  finish();
  await pending;
  expect(rendition.goToPage).toHaveBeenCalledTimes(1);
});
it('unsubscribes only its own callbacks, is idempotent and can reopen without duplicating listeners', () => {
  const other = jest.fn(),
    callback = jest.fn();
  const rendition: any = {
    callbacks: {
      base: {
        rendered: [other]
      }
    },
    on: (name: string, fn: any) => rendition.callbacks.base[name].push(fn)
  };
  const close = subscribeRendition(rendition, ['rendered'], callback);
  rendition.callbacks.base.rendered.forEach((fn: any) => fn());
  expect(callback).toHaveBeenCalledTimes(1);
  close();
  close();
  expect(rendition.callbacks.base.rendered).toEqual([other]);
  const reopen = subscribeRendition(rendition, ['rendered'], callback);
  expect(rendition.callbacks.base.rendered).toHaveLength(2);
  reopen();
});
