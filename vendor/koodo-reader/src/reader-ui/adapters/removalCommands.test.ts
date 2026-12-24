import { resolveRemovalPlan, executeRemovalPlan } from './removalCommands';
declare const it: any, expect: any, jest: any;
const base = {
  mode: 'home',
  currentKey: 'a',
  selected: ['b'],
  isSelect: false,
  deleted: ['old'],
  shelfTitle: 's',
  deleteShelfBook: false,
  disableTrash: false
};
it('permanently removes only the current book when trash is disabled', () => expect(resolveRemovalPlan({
  ...base,
  disableTrash: true
})).toEqual({
  kind: 'purge',
  keys: ['a']
}));
it('uses only the selected keys in trash, preserving unrelated trash', () => expect(resolveRemovalPlan({
  ...base,
  mode: 'trash',
  isSelect: true,
  selected: ['b', 'b'],
  deleted: ['old', 'b']
})).toEqual({
  kind: 'purge',
  keys: ['b']
}));
it('makes clear-all explicit and rejects stale selections', () => {
  expect(resolveRemovalPlan({
    ...base,
    mode: 'trash',
    clearAll: true
  })).toEqual({
    kind: 'purge',
    keys: ['old']
  });
  expect(() => resolveRemovalPlan({
    ...base,
    mode: 'trash',
    isSelect: true
  })).toThrow();
});
it('removes shelf membership without touching book records', async () => {
  const removeFromShelf = jest.fn(),
    purge = jest.fn(),
    trash = jest.fn();
  await executeRemovalPlan(resolveRemovalPlan({
    ...base,
    mode: 'shelf'
  }), {
    removeFromShelf,
    purge,
    trash
  });
  expect(removeFromShelf).toHaveBeenCalledWith('a', 's');
  expect(purge).not.toHaveBeenCalled();
  expect(trash).not.toHaveBeenCalled();
});
it('awaits each operation, stops on failure and reports completed keys for refresh', async () => {
  const done: string[] = [],
    purge = jest.fn(async k => {
      if (k === 'b') throw Error('disk denied');
      done.push(k);
    });
  await expect(executeRemovalPlan({
    kind: 'purge',
    keys: ['a', 'b', 'c']
  }, {
    purge,
    trash: jest.fn(),
    removeFromShelf: jest.fn()
  })).rejects.toThrow('disk denied');
  expect(done).toEqual(['a']);
  expect(purge).toHaveBeenCalledTimes(2);
});
