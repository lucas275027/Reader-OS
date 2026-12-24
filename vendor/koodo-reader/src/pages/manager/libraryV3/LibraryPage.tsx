import React from "react";
import LibraryHeader from "./LibraryHeader";
import LibraryToolbar from "./LibraryToolbar";
import LibraryBookGrid from "./LibraryBookGrid";
import type { LibraryV3ViewModel } from "./libraryPresentationAdapter";

interface LibraryPageProps {
  viewModel: LibraryV3ViewModel;
  headerControls?: React.ReactNode;
  toolbarControls?: React.ReactNode;
  children?: React.ReactNode;
}

const LibraryPage: React.FC<LibraryPageProps> = ({
  viewModel,
  headerControls,
  toolbarControls,
  children,
}) => (
  <div className="reader-library-v3-composition">
    <LibraryHeader viewModel={viewModel} controls={headerControls} />
    {toolbarControls ? (
      <LibraryToolbar viewModel={viewModel}>{toolbarControls}</LibraryToolbar>
    ) : null}
    {children ? <LibraryBookGrid>{children}</LibraryBookGrid> : null}
  </div>
);

export default LibraryPage;
