import React from "react";
import type { LibraryV3ViewModel } from "./libraryPresentationAdapter";

interface LibraryToolbarProps {
  viewModel: LibraryV3ViewModel;
  children?: React.ReactNode;
}

const LibraryToolbar: React.FC<LibraryToolbarProps> = ({
  viewModel,
  children,
}) => (
  <section
    className="reader-library-v3-toolbar-boundary"
    aria-label={`${viewModel.shelfTitle} · ${viewModel.bookCount} 本`}
  >
    {children}
  </section>
);

export default LibraryToolbar;
