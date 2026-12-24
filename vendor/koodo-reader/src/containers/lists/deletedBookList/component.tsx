import React from 'react';
import { BookListProps } from './interface';
import { TrashWorkspace } from '../../../reader-ui/library/TrashWorkspace';
export default function DeletedBookList(p: BookListProps) {
  return <TrashWorkspace deletedBooks={p.deletedBooks || []} onRefresh={p.handleFetchBooks} />;
}
