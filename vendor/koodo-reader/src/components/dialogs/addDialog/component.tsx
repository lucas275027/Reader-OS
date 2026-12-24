import React from 'react';
import { useHistory } from 'react-router-dom';
import type { AddDialogProps } from './interface';
import { ShelfPanel } from '../../../reader-ui/library/ShelfPanel';
export default function AddDialog(p: AddDialogProps) {
  const history = useHistory();
  return <ShelfPanel bookKeys={p.isSelectBook ? p.selectedBooks : [p.currentBook.key]} from={p.mode === 'shelf' ? p.shelfTitle : undefined} onClose={() => p.handleAddDialog(false)} onSaved={name => {
    if (p.isSelectBook) {
      p.handleSelectBook(false);
      p.handleSelectedBooks([]);
    }
    p.handleActionDialog(false);
    p.handleMode('shelf');
    p.handleShelf(name);
    history.push('/manager/shelf');
  }} />;
}
