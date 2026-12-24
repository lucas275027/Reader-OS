import React from "react";
import type { LibraryV3ViewModel } from "./libraryPresentationAdapter";

interface LibraryHeaderProps {
  viewModel: LibraryV3ViewModel;
  controls?: React.ReactNode;
}

const LibraryHeader: React.FC<LibraryHeaderProps> = ({
  viewModel,
  controls,
}) => (
  <header
    className="reader-library-v3 reader-library-v3-heading"
    aria-labelledby="reader-library-v3-title"
  >
    <div>
      <h1 id="reader-library-v3-title">{viewModel.title}</h1>
      <p>{viewModel.subtitle}</p>
    </div>
    {controls}
  </header>
);

export default LibraryHeader;
