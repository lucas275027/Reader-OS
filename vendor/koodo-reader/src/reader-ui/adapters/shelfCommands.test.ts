import { createShelfCommands } from './shelfCommands';
declare const it: any, expect: any;
function config() {
  const map: Record<string, string[]> = {
    old: ['a', 'b'],
    target: ['c']
  };
  let order = ['old', 'target'];
  return {
    map,
    getAllMapConfig: () => map,
    getAllListConfig: () => order,
    setOneMapConfig: (key: string, values: string[]) => {
      map[key] = [...values];
    },
    setAllListConfig: (value: string[]) => {
      order = [...value];
    },
    deleteMapConfig: (key: string) => {
      delete map[key];
    }
  };
}
it('adds a batch once, moves only selected books, and retains their source identities', () => {
  const c = config();
  createShelfCommands(c).add({
    target: 'target',
    bookKeys: ['a', 'a'],
    from: 'old',
    move: true,
    create: false
  });
  expect(c.map).toEqual({
    old: ['b'],
    target: ['c', 'a']
  });
});
it('validates empty and duplicate new shelf names before any writes', () => {
  const c = config();
  const command = createShelfCommands(c);
  expect(() => command.add({
    target: ' ',
    bookKeys: ['a'],
    create: true
  })).toThrow('名称');
  expect(() => command.add({
    target: 'old',
    bookKeys: ['a'],
    create: true
  })).toThrow('已存在');
  expect(c.map).toEqual({
    old: ['a', 'b'],
    target: ['c']
  });
});
it('renames and reorders shelves while keeping books, and deleting a shelf leaves book records alone', () => {
  const c = config(),
    command = createShelfCommands(c);
  command.rename('old', 'renamed');
  expect(c.map.renamed).toEqual(['a', 'b']);
  expect(c.map.old).toBeUndefined();
  command.reorder(['target', 'renamed']);
  expect(c.getAllListConfig()).toEqual(['target', 'renamed']);
  command.remove('renamed');
  expect(c.map).toEqual({
    target: ['c']
  });
});
it('recognizes an older empty shelf stored only in the sorted shelf list', () => {
  const c = config();
  c.setAllListConfig(['old', 'target', 'empty']);
  createShelfCommands(c).add({
    target: 'empty',
    bookKeys: ['a'],
    create: false
  });
  expect(c.map.empty).toEqual(['a']);
});
it('restores the shelf mapping after a failed move instead of losing the source membership', () => {
  const c = config(),
    set = c.setOneMapConfig;
  let fail = true;
  c.setOneMapConfig = (name, books) => {
    if (name === 'old' && fail) {
      fail = false;
      throw new Error('disk denied');
    }
    set(name, books);
  };
  expect(() => createShelfCommands(c).add({
    target: 'target',
    bookKeys: ['a'],
    from: 'old',
    move: true
  })).toThrow('disk denied');
  expect(c.map).toEqual({
    old: ['a', 'b'],
    target: ['c']
  });
});
