import React from "react";
import LibraryHeader from "./libraryV3/LibraryHeader";
import type { LibraryV3ViewModel } from "./libraryV3/libraryPresentationAdapter";
import { shouldRenderLibraryV3VisualFixture } from "../../utils/reader/visualFixtureQuery";
const LibraryVisualFixture = React.lazy(() => import("./libraryV3/LibraryVisualFixture"));

interface LibraryV3HeadingProps {
  viewModel: LibraryV3ViewModel;
  title?: string;
}

const LibraryV3Heading: React.FC<LibraryV3HeadingProps> = ({ viewModel, title }) =>
  shouldRenderLibraryV3VisualFixture() ? (
    <React.Suspense fallback={null}><LibraryVisualFixture /></React.Suspense>
  ) : (
    <LibraryHeader viewModel={{...viewModel, title: title || viewModel.title}} />
  );

export default LibraryV3Heading;
