import React from 'react';
export type ImportTask = 'local' | 'folder' | 'url';
const Context = React.createContext<{
  task: ImportTask | null;
  open: (task: ImportTask) => void;
  close: () => void;
} | null>(null);
export function ImportTaskProvider({
  children
}: {
  children: React.ReactNode;
}) {
  const [task, setTask] = React.useState<ImportTask | null>(null);
  return <Context.Provider value={React.useMemo(() => ({
    task,
    open: setTask,
    close: () => setTask(null)
  }), [task])}>{children}</Context.Provider>;
}
export function useImportTask() {
  const value = React.useContext(Context);
  if (!value) throw new Error('ReaderUiRoot is required');
  return value;
}
