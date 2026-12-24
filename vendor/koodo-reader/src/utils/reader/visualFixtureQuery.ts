const locationText = () => typeof window === "undefined" ? "" : `${window.location.search}${window.location.hash}`;
export function shouldRenderLibraryV3VisualFixture(): boolean { return /readerVisualFixture=library-v[34]/.test(locationText()); }
export function shouldRenderKnowledgeCenterV3VisualFixture(): boolean { return /readerVisualFixture=(knowledge-center-v3|knowledge-v4)/.test(locationText()); }
export function shouldRenderReaderV3VisualFixture(): boolean { return /readerVisualFixture=reader-v3|readerVisualFixture=reader-v4-(floating|drawer|sheet)/.test(locationText()); }
export function resolveKnowledgeCenterV3VisualTheme(): "light" | "dark" { return locationText().includes("readerVisualTheme=dark") ? "dark" : "light"; }
