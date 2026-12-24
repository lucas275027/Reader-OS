import React from 'react';
import { DeleteDialogProps } from './interface';
import { ConfigService } from '../../../assets/lib/kookit-extra-browser.min';
import { resolveRemovalPlan } from '../../../reader-ui/adapters/removalCommands';
import { BookRemovalPanel } from '../../../reader-ui/library/BookRemovalPanel';
import { Dialog } from '../../../reader-ui/overlays/Dialog';
import { Message } from '../../../reader-ui/primitives/Controls';
export default function DeleteDialog(p: DeleteDialogProps) {
  const close = () => p.handleDeleteDialog(false);
  let plan;
  try {
    plan = resolveRemovalPlan({
      mode: p.mode,
      currentKey: p.currentBook?.key,
      selected: p.selectedBooks,
      isSelect: p.isSelectBook,
      deleted: ConfigService.getAllListConfig('deletedBooks'),
      shelfTitle: p.shelfTitle,
      deleteShelfBook: ConfigService.getReaderConfig('isDeleteShelfBook') === 'yes',
      disableTrash: ConfigService.getReaderConfig('isDisableTrashBin') === 'yes',
      clearAll: p.mode === 'trash' && !p.isSelectBook
    });
  } catch (reason) {
    return <Dialog open label="无法删除图书" onClose={close}><Message error>{reason instanceof Error ? reason.message : '请刷新后重试'}</Message></Dialog>;
  }
  return <BookRemovalPanel plan={plan} onClose={close} onChanged={() => {
    p.handleFetchBooks();
    p.handleFetchBookmarks();
    p.handleFetchNotes();
    if (p.isSelectBook) {
      p.handleSelectedBooks([]);
      p.handleSelectBook(false);
    }
    if (p.isSearch) p.handleSearch(false);
  }} />;
}
