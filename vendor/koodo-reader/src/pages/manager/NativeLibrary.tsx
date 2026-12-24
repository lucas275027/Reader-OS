import React from 'react';
import { useImportTask } from '../../reader-ui/imports/ImportTaskContext';
import type { LibraryWorkspaceProps } from '../../reader-ui/library/LibraryWorkspace';
import { connect } from 'react-redux';
import type { stateType } from '../../store';
import { handleReadingBook, handleSelectBook, handleSelectedBooks, handleAddDialog, handleDeleteDialog, handleSortDisplay } from '../../store/actions';
import { LibraryWorkspace } from '../../reader-ui/library/LibraryWorkspace';
export { LibrarySidebar as NativeSidebar, ReaderAppearanceSwitch } from '../../reader-ui/library/LibrarySidebar';
function NativeLibrary(p: Omit<LibraryWorkspaceProps, 'onImport' | 'onImportFolder' | 'onImportURL' | 'onSort'> & {
  handleSortDisplay: (open: boolean) => void;
}) {
  const task = useImportTask();
  return <LibraryWorkspace {...p} onImport={() => task.open('local')} onImportFolder={() => task.open('folder')} onImportURL={() => task.open('url')} onSort={() => p.handleSortDisplay(true)} />;
}
export default connect((state: stateType) => ({
  isSelectBook: state.manager.isSelectBook,
  selectedBooks: state.manager.selectedBooks || []
}), {
  handleReadingBook,
  handleSelectBook,
  handleSelectedBooks,
  handleAddDialog,
  handleDeleteDialog,
  handleSortDisplay
})(NativeLibrary);

export {LibraryShell as NativeShell,LibraryMain as NativeMain} from '../../reader-ui/library/LibraryShell';
