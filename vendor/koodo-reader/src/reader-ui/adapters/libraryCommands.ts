export const commandIds = (['read', 'favorite', 'shelf', 'select', 'pin', 'delete', 'edit', 'read-finished', 'read-unread', 'details', 'restore', 'export', 'pre-cache', 'delete-cache', 'copy-link', 'locate'] as const);
export type BookCommand = typeof commandIds[number];
export type ExportFormat = 'csv' | 'md' | 'txt' | 'html' | 'pdf';
export type ExportKind = 'original' | 'cover' | 'notes' | 'highlights' | 'dictionary';
export interface BookCommandPayload {
  kind: ExportKind;
  format?: ExportFormat;
}
export function createLibraryCommands(bookKey: string, dispatch: (bookKey: string, id: BookCommand, payload?: BookCommandPayload) => void | Promise<void>) {
  return {
    executeBookCommand: async (id: BookCommand, payload?: BookCommandPayload) => {
      if (!bookKey || !commandIds.includes(id)) throw new Error('无效的图书操作');
      if (id === 'export' && (!payload || !['original', 'cover', 'notes', 'highlights', 'dictionary'].includes(payload.kind) || ['notes', 'highlights'].includes(payload.kind) && !['csv', 'md', 'txt', 'html', 'pdf'].includes(payload.format || ''))) throw new Error('请选择导出内容和格式');
      await dispatch(bookKey, id, payload);
    }
  };
}
