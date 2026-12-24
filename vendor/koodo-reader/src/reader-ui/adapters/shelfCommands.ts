interface ShelfConfig {
  getAllMapConfig: (key: string) => Record<string, string[]>;
  getAllListConfig: (key: string) => string[];
  setOneMapConfig: (name: string, books: string[], key: string) => void;
  setAllListConfig: (values: string[], key: string) => void;
  deleteMapConfig: (name: string, key: string) => void;
}
export function createShelfCommands(config: ShelfConfig) {
  const snapshot = () => {
    const result = Object.fromEntries(Object.entries(config.getAllMapConfig('shelfList') || {}).map(([name, books]) => [name, [...books]]));
    for (const name of config.getAllListConfig('sortedShelfList') || []) if (!Object.prototype.hasOwnProperty.call(result, name)) result[name] = [];
    return result;
  };
  const order = () => [...(config.getAllListConfig('sortedShelfList') || [])];
  const exists = (map: Record<string, string[]>, name: string) => Object.prototype.hasOwnProperty.call(map, name);
  const title = (value: string) => {
    const name = value.trim();
    if (!name) throw new Error('请填写书架名称');
    if (['__proto__', 'prototype', 'constructor'].includes(name)) throw new Error('不支持这个书架名称');
    return name;
  };
  const transaction = (job: () => void) => {
    const before = snapshot(),
      beforeOrder = order();
    try {
      job();
    } catch (reason) {
      try {
        for (const name of Object.keys(snapshot())) if (!exists(before, name)) config.deleteMapConfig(name, 'shelfList');
        for (const [name, books] of Object.entries(before)) config.setOneMapConfig(name, books, 'shelfList');
        config.setAllListConfig(beforeOrder, 'sortedShelfList');
      } catch {}
      throw reason;
    }
  };
  return {
    list: () => Array.from(new Set([...order(), ...Object.keys(snapshot())])),
    add: ({
      target,
      bookKeys,
      from,
      move = false,
      create = false
    }: {
      target: string;
      bookKeys: string[];
      from?: string;
      move?: boolean;
      create?: boolean;
    }) => {
      const name = title(target),
        map = snapshot(),
        keys = Array.from(new Set(bookKeys.filter(Boolean)));
      if (!keys.length) throw new Error('请先选择图书');
      if (create && exists(map, name)) throw new Error('书架已存在');
      if (!create && !exists(map, name)) throw new Error('书架已不存在');
      if (move && from === name) throw new Error('请选择其他目标书架');
      transaction(() => {
        config.setOneMapConfig(name, Array.from(new Set([...(map[name] || []), ...keys])), 'shelfList');
        if (move && from && exists(map, from)) config.setOneMapConfig(from, map[from].filter(key => !keys.includes(key)), 'shelfList');
        if (create) config.setAllListConfig(Array.from(new Set([...order(), name])), 'sortedShelfList');
      });
    },
    create: (value: string) => {
      const name = title(value),
        map = snapshot();
      if (exists(map, name)) throw new Error('书架已存在');
      transaction(() => {
        config.setOneMapConfig(name, [], 'shelfList');
        config.setAllListConfig([...order(), name], 'sortedShelfList');
      });
    },
    rename: (from: string, value: string) => {
      const name = title(value),
        map = snapshot();
      if (!exists(map, from)) throw new Error('书架已不存在');
      if (name === from) return;
      if (exists(map, name)) throw new Error('书架已存在');
      transaction(() => {
        config.setOneMapConfig(name, map[from], 'shelfList');
        config.deleteMapConfig(from, 'shelfList');
        config.setAllListConfig(Array.from(new Set([...order(), ...Object.keys(map)])).map(item => item === from ? name : item), 'sortedShelfList');
      });
    },
    reorder: (values: string[]) => {
      const names = Array.from(new Set([...order(), ...Object.keys(snapshot())]));
      if (values.length !== names.length || new Set(values).size !== names.length || values.some(name => !names.includes(name))) throw new Error('书架列表已变化，请重试');
      config.setAllListConfig(values, 'sortedShelfList');
    },
    remove: (name: string) => {
      const map = snapshot();
      if (!exists(map, name)) throw new Error('书架已不存在');
      transaction(() => {
        config.deleteMapConfig(name, 'shelfList');
        config.setAllListConfig(order().filter(item => item !== name), 'sortedShelfList');
      });
    }
  };
}
