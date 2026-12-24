export const READER_CENTER_PRODUCT = Object.freeze({
  name: "Lucas Reader OS",
  brandPresentation: "wordmark",
  allowExternalBrandLink: false,
  allowUpstreamAccount: false,
  allowUpstreamSync: false,
  allowUpstreamAI: false,
  allowUpstreamPlugins: false,
  allowUpstreamUpgrade: false,
});

export const sanitizeReaderCenterText = (value: string): string =>
  value.replace(/Koodo Reader/g, READER_CENTER_PRODUCT.name).replace(
    /Koodo/g,
    READER_CENTER_PRODUCT.name,
  );
