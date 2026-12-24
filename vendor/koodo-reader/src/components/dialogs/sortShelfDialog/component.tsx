import React from 'react';
import type { SortShelfDialogProps } from './interface';
import { ShelfManager } from '../../../reader-ui/library/ShelfPanel';
export default function SortShelfDialog(p: SortShelfDialogProps) {
  return <ShelfManager onRenamed={(from, to) => {
    if (p.mode === 'shelf' && p.shelfTitle === from) p.handleShelf(to);
  }} onRemoved={name => {
    if (p.mode === 'shelf' && p.shelfTitle === name) {
      p.handleShelf('');
      p.handleMode('home');
      p.history.push('/manager/home');
    }
  }} onClose={() => p.handleSortShelfDialog(false)} onOpen={name => {
    p.handleShelf(name);
    p.handleMode('shelf');
    p.history.push('/manager/shelf');
    p.handleSortShelfDialog(false);
  }} />;
}
