export interface ReaderCenterSpeechEntryRoot {
  querySelector(selectors: string): Element | null;
}

export const activateReaderCenterSpeechEntry = (
  root: ReaderCenterSpeechEntryRoot,
  fallback: () => void
): void => {
  const speechButton = root.querySelector(
    'nav[aria-label="阅读菜单"] button[aria-label="朗读"]'
  ) as HTMLButtonElement | null;

  if (!speechButton) {
    fallback();
    return;
  }

  if (speechButton.getAttribute("aria-pressed") !== "true") {
    speechButton.click();
  }
};
