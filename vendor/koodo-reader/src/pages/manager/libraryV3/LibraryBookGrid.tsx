import React from "react";

interface LibraryBookGridProps {
  children?: React.ReactNode;
}

const LibraryBookGrid: React.FC<LibraryBookGridProps> = ({ children }) => (
  <section className="reader-library-v3-grid-boundary" aria-label="书籍列表">
    {children}
  </section>
);

export default LibraryBookGrid;
