export type RemovalPlan = {
  kind: 'shelf';
  keys: string[];
  shelf: string;
} | {
  kind: 'trash' | 'purge';
  keys: string[];
};
export function resolveRemovalPlan(input: {
  mode: string;
  currentKey?: string;
  selected: string[];
  isSelect: boolean;
  deleted: string[];
  shelfTitle: string;
  deleteShelfBook: boolean;
  disableTrash: boolean;
  clearAll?: boolean;
}): RemovalPlan {
  const keys = Array.from(new Set(input.clearAll ? input.deleted : input.isSelect ? input.selected : [input.currentKey || ''])).filter(Boolean);
  if (!keys.length) throw new Error('请先选择图书');
  if (input.mode === 'trash' && keys.some(key => !input.deleted.includes(key))) throw new Error('所选图书已不在回收站，请刷新后重试');
  if (input.mode === 'shelf' && !input.deleteShelfBook && !input.disableTrash) {
    if (!input.shelfTitle) throw new Error('书架不存在');
    return {
      kind: 'shelf',
      keys,
      shelf: input.shelfTitle
    };
  }
  return {
    kind: input.mode === 'trash' || input.disableTrash ? 'purge' : 'trash',
    keys
  };
}
export async function executeRemovalPlan(plan: RemovalPlan, services: {
  removeFromShelf: (key: string, shelf: string) => unknown;
  trash: (key: string) => unknown;
  purge: (key: string) => Promise<unknown>;
}) {
  for (const key of plan.keys) {
    if (plan.kind === 'shelf') await services.removeFromShelf(key, plan.shelf);else if (plan.kind === 'trash') await services.trash(key);else await services.purge(key);
  }
}
