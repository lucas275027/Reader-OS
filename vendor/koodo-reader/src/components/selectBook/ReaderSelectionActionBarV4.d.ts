/** Stable consumer signature; implementation is staged from workspace/component-foundation. */
import React from "react";
import Book from "../../models/Book";
export default function ReaderSelectionActionBarV4(props: {
  books: Book[]; visibleBooks: Book[]; selectedBooks: string[]; searchResults: Book[]; isSearch: boolean;
  handleSelectBook: (value:boolean)=>void; handleSelectedBooks: (keys:string[])=>void;
  handleAddDialog: (value:boolean)=>void; handleDeleteDialog: (value:boolean)=>void; t:(key:string)=>string;
}): React.ReactElement;
