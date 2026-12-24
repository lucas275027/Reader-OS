import React from "react";
import { OpdsImportPanel } from "../../../reader-ui/library/OpdsImportPanel";
import taskCss from "../../../reader-ui/library/LibraryTasks.module.css";
import { Trans } from "react-i18next";
import toast from "react-hot-toast";
import CryptoJS from "crypto-js";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
import { OPDSCatalog, OPDSEntry, OPDSFeed, OPDSLink, OPDSDialogProps, OPDSDialogState } from "./interface";
import { supportedFormats } from "../../../utils/common";
const BUILT_IN_CATALOGS: OPDSCatalog[] = [{
  id: "project-gutenberg",
  title: "Project Gutenberg",
  url: "https://www.gutenberg.org/ebooks.opds/",
  isBuiltIn: true,
  isElectronicOnly: false
}, {
  id: "manybooks",
  title: "ManyBooks",
  url: "https://manybooks.net/opds/index.php",
  isBuiltIn: true,
  isElectronicOnly: true
}];
const DOWNLOAD_TYPES: Record<string, string> = {
  "application/epub+zip": "epub",
  "application/pdf": "pdf",
  "application/x-mobipocket-ebook": "mobi",
  "application/x-cbz": "cbz",
  "application/x-cbr": "cbr",
  "text/html": "html",
  "application/fb2+zip": "fb2",
  "application/fb2": "fb2"
};
const ACQUISITION_RELS = ["http://opds-spec.org/acquisition", "http://opds-spec.org/acquisition/open-access", "http://opds-spec.org/acquisition/buy", "http://opds-spec.org/acquisition/borrow", "http://opds-spec.org/acquisition/sample"];
function encodeBasicAuth(username: string, password: string): string {
  return btoa(unescape(encodeURIComponent(`${username}:${password}`)));
}
function getBaseRequestHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    Accept: "application/atom+xml, application/xml, text/html, text/xml, */*",
    ...extraHeaders
  };
}
function getBasicAuthHeader(catalog?: Pick<OPDSCatalog, "username" | "password"> | null): string {
  if (!catalog?.username && !catalog?.password) return "";
  return `Basic ${encodeBasicAuth(catalog?.username || "", catalog?.password || "")}`;
}
function randomString(): string {
  return Math.random().toString(36).slice(2, 12);
}
function parseDigestChallenge(header: string): Record<string, string> {
  const digestPart = header.replace(/^Digest\s+/i, "");
  const result: Record<string, string> = {};
  const pattern = /([a-z0-9_-]+)=("([^"]*)"|([^,\s]+))/gi;
  let match: RegExpExecArray | null = null;
  while (match = pattern.exec(digestPart)) {
    result[match[1]] = match[3] || match[4] || "";
  }
  return result;
}
function buildDigestAuthHeader(url: string, method: string, catalog: Pick<OPDSCatalog, "username" | "password">, challengeHeader: string): string {
  const challenge = parseDigestChallenge(challengeHeader);
  const username = catalog.username || "";
  const password = catalog.password || "";
  const parsedUrl = new URL(url);
  const uri = `${parsedUrl.pathname}${parsedUrl.search}`;
  const realm = challenge.realm || "";
  const nonce = challenge.nonce || "";
  const algorithm = (challenge.algorithm || "MD5").toUpperCase();
  const qopList = (challenge.qop || "").split(",").map(item => item.trim()).filter(Boolean);
  const qop = qopList.includes("auth") ? "auth" : qopList[0] || "";
  const nc = "00000001";
  const cnonce = randomString();
  const hash = (value: string) => CryptoJS.MD5(value.trim()).toString();
  let ha1 = hash(`${username}:${realm}:${password}`);
  if (algorithm === "MD5-SESS") {
    ha1 = hash(`${ha1}:${nonce}:${cnonce}`);
  }
  const ha2 = hash(`${method.toUpperCase()}:${uri}`);
  const response = qop ? hash(`${ha1}:${nonce}:${nc}:${cnonce}:${qop}:${ha2}`) : hash(`${ha1}:${nonce}:${ha2}`);
  const parts = [`Digest username="${username}"`, `realm="${realm}"`, `nonce="${nonce}"`, `uri="${uri}"`, `response="${response}"`];
  if (challenge.opaque) {
    parts.push(`opaque="${challenge.opaque}"`);
  }
  if (algorithm) {
    parts.push(`algorithm="${challenge.algorithm || "MD5"}"`);
  }
  if (qop) {
    parts.push(`qop="${qop}"`);
    parts.push(`nc=${nc}`);
    parts.push(`cnonce="${cnonce}"`);
  }
  return parts.join(", ");
}
async function fetchWithCatalogAuth(url: string, init: RequestInit = {}, catalog?: Pick<OPDSCatalog, "username" | "password"> | null): Promise<Response> {
  const method = init.method || "GET";
  const baseHeaders = {
    ...getBaseRequestHeaders((init.headers as Record<string, string>))
  };
  const firstResponse = await fetch(url, {
    ...init,
    method,
    headers: baseHeaders
  });
  if (firstResponse.status !== 401 || !catalog || !catalog.username && !catalog.password) {
    return firstResponse;
  }
  const challengeHeader = firstResponse.headers.get("www-authenticate") || "";
  let authorization = "";
  if (/^Digest\s+/i.test(challengeHeader)) {
    authorization = buildDigestAuthHeader(url, method, catalog, challengeHeader);
  } else if (/^Basic\s+/i.test(challengeHeader)) {
    authorization = getBasicAuthHeader(catalog);
  } else if (challengeHeader.toLowerCase().includes("digest")) {
    authorization = buildDigestAuthHeader(url, method, catalog, challengeHeader);
  } else {
    authorization = getBasicAuthHeader(catalog);
  }
  return fetch(url, {
    ...init,
    method,
    headers: {
      ...baseHeaders,
      Authorization: authorization
    }
  });
}
function resolveUrl(href: string, baseUrl: string): string {
  if (!href) return "";
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return href;
  }
}

// Query Dublin Core elements across dc: and dcterms: namespaces
function getDC(entry: Element, localName: string): string {
  return entry.getElementsByTagNameNS("http://purl.org/dc/elements/1.1/", localName)[0]?.textContent || entry.getElementsByTagNameNS("http://purl.org/dc/terms/", localName)[0]?.textContent || "";
}
function parseOPDSFeed(xmlText: string, feedUrl: string): OPDSFeed {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "application/xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("Invalid XML response");
  }
  const feedTitle = doc.querySelector("feed > title")?.textContent || doc.querySelector("title")?.textContent || "";
  const feedLinks: OPDSLink[] = Array.from(doc.querySelectorAll("feed > link")).map(link => ({
    href: resolveUrl(link.getAttribute("href") || "", feedUrl),
    type: link.getAttribute("type") || "",
    rel: link.getAttribute("rel") || "",
    title: link.getAttribute("title") || undefined
  }));
  let searchTemplate = "";
  const searchLink = feedLinks.find(l => l.rel === "search" || l.type?.includes("opensearch") || l.type?.includes("application/opensearchdescription"));
  if (searchLink) searchTemplate = searchLink.href;
  const entries: OPDSEntry[] = Array.from(doc.querySelectorAll("entry")).map(entry => {
    const entryLinks: OPDSLink[] = Array.from(entry.querySelectorAll("link")).map(link => ({
      href: resolveUrl(link.getAttribute("href") || "", feedUrl),
      type: link.getAttribute("type") || "",
      rel: link.getAttribute("rel") || "",
      title: link.getAttribute("title") || undefined
    }));
    const hasAcquisitionLink = entryLinks.some(l => ACQUISITION_RELS.some(rel => l.rel === rel));
    const hasSupportedDownload = entryLinks.some(l => ACQUISITION_RELS.some(rel => l.rel === rel) && supportedFormats.includes("." + (DOWNLOAD_TYPES[l.type] || "")));
    const hasNavigationLink = entryLinks.some(l => l.type?.includes("application/atom+xml") || l.type?.includes("text/html") || l.rel === "subsection" || l.rel === "related");
    const isNavigation = hasNavigationLink && !hasAcquisitionLink && !hasSupportedDownload;
    const coverLink = entryLinks.find(l => l.rel === "http://opds-spec.org/image" || l.rel === "http://opds-spec.org/cover");
    const thumbnailLink = entryLinks.find(l => l.rel === "http://opds-spec.org/image/thumbnail" || l.rel === "http://opds-spec.org/thumbnail") || coverLink;
    const authors = Array.from(entry.querySelectorAll("author")).map(a => a.querySelector("name")?.textContent || "").filter(Boolean);
    const categories = Array.from(entry.querySelectorAll("category")).map(c => c.getAttribute("label") || c.getAttribute("term") || "").filter(Boolean);
    return {
      id: entry.querySelector("id")?.textContent || "",
      title: entry.querySelector("title")?.textContent || "",
      authors,
      summary: entry.querySelector("summary")?.textContent || entry.querySelector("content")?.textContent || "",
      coverUrl: coverLink?.href || "",
      thumbnailUrl: thumbnailLink?.href || "",
      links: entryLinks,
      updated: entry.querySelector("updated")?.textContent || "",
      isNavigation,
      publisher: getDC(entry, "publisher"),
      language: getDC(entry, "language"),
      pubDate: getDC(entry, "date") || getDC(entry, "issued"),
      rights: getDC(entry, "rights"),
      categories
    };
  });
  return {
    title: feedTitle,
    url: feedUrl,
    entries,
    links: feedLinks,
    searchTemplate
  };
}
async function fetchOPDSFeed(url: string, catalog?: Pick<OPDSCatalog, "username" | "password"> | null): Promise<OPDSFeed> {
  const response = await fetchWithCatalogAuth(url, {}, catalog);
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  const text = await response.text();
  return parseOPDSFeed(text, url);
}
interface AuthenticatedImageProps {
  src: string;
  alt: string;
  className: string;
  catalogAuth?: Pick<OPDSCatalog, "username" | "password"> | null;
  onError?: () => void;
}
interface AuthenticatedImageState {
  blobUrl: string;
  isFailed: boolean;
}
class AuthenticatedImage extends React.PureComponent<AuthenticatedImageProps, AuthenticatedImageState> {
  private currentBlobUrl = "";
  constructor(props: AuthenticatedImageProps) {
    super(props);
    this.state = {
      blobUrl: "",
      isFailed: false
    };
  }
  componentDidMount() {
    this.loadImage();
  }
  componentDidUpdate(prevProps: AuthenticatedImageProps) {
    if (prevProps.src !== this.props.src || prevProps.catalogAuth?.username !== this.props.catalogAuth?.username || prevProps.catalogAuth?.password !== this.props.catalogAuth?.password) {
      this.loadImage();
    }
  }
  componentWillUnmount() {
    this.revokeBlobUrl();
  }
  revokeBlobUrl() {
    if (this.currentBlobUrl) {
      URL.revokeObjectURL(this.currentBlobUrl);
      this.currentBlobUrl = "";
    }
  }
  async loadImage() {
    const {
      src,
      catalogAuth,
      onError
    } = this.props;
    if (!src) {
      this.revokeBlobUrl();
      this.setState({
        blobUrl: "",
        isFailed: true
      });
      return;
    }
    try {
      const response = await fetchWithCatalogAuth(src, {}, catalogAuth);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const blob = await response.blob();
      this.revokeBlobUrl();
      const blobUrl = URL.createObjectURL(blob);
      this.currentBlobUrl = blobUrl;
      this.setState({
        blobUrl,
        isFailed: false
      });
    } catch {
      this.revokeBlobUrl();
      this.setState({
        blobUrl: "",
        isFailed: true
      });
      onError?.();
    }
  }
  render() {
    const {
      alt,
      className
    } = this.props;
    const {
      blobUrl,
      isFailed
    } = this.state;
    if (!blobUrl || isFailed) return null;
    return <img src={blobUrl} alt={alt} className={className} />;
  }
}
class OPDSDialog extends React.Component<OPDSDialogProps, OPDSDialogState> {
  constructor(props: OPDSDialogProps) {
    super(props);
    this.state = {
      view: "catalog",
      userCatalogs: this.loadUserCatalogs(),
      currentFeed: null,
      feedStack: [],
      currentCatalogAuth: null,
      selectedBook: null,
      isLoading: false,
      error: "",
      searchQuery: "",
      isAddingCatalog: false,
      newCatalogUrl: "",
      newCatalogTitle: "",
      newCatalogUsername: "",
      newCatalogPassword: "",
      isTesting: false
    };
  }
  loadUserCatalogs(): OPDSCatalog[] {
    try {
      const catalogMap = ConfigService.getAllObjectConfig("opdsCatalogs") || {};
      const catalogList = ConfigService.getAllListConfig("opdsCatalogList") || [];
      return (catalogList.map((id: string) => catalogMap[id]).filter(Boolean) as OPDSCatalog[]);
    } catch {
      return [];
    }
  }
  handleClose = () => this.props.handleOPDSDialog(false);
  openCatalog = async (catalog: OPDSCatalog) => {
    this.setState({
      view: "feed",
      isLoading: true,
      error: "",
      feedStack: [{
        url: catalog.url,
        title: catalog.title
      }],
      currentCatalogAuth: {
        username: catalog.username || "",
        password: catalog.password || ""
      },
      currentFeed: null,
      searchQuery: ""
    });
    try {
      const feed = await fetchOPDSFeed(catalog.url, catalog);
      this.setState({
        currentFeed: feed,
        isLoading: false
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.setState({
        isLoading: false,
        error: msg
      });
      toast.error(this.props.t("Failed to load catalog") + ": " + msg);
    }
  };
  navigateToEntry = async (entry: OPDSEntry) => {
    const {
      currentCatalogAuth
    } = this.state;
    const navLink = entry.links.find(l => l.type?.includes("application/atom+xml") || l.type?.includes("text/html") || l.rel === "subsection" || l.rel === "related");
    if (!navLink) return;
    this.setState(prev => ({
      isLoading: true,
      error: "",
      feedStack: [...prev.feedStack, {
        url: navLink.href,
        title: entry.title
      }],
      searchQuery: ""
    }));
    try {
      const feed = await fetchOPDSFeed(navLink.href, currentCatalogAuth);
      this.setState({
        currentFeed: feed,
        isLoading: false
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.setState(prev => ({
        isLoading: false,
        error: msg,
        feedStack: prev.feedStack.slice(0, -1)
      }));
      toast.error(this.props.t("Failed to load catalog") + ": " + msg);
    }
  };
  handleBack = () => {
    const {
      view,
      feedStack,
      currentCatalogAuth
    } = this.state;
    if (view === "detail") {
      this.setState({
        view: "feed",
        selectedBook: null
      });
      return;
    }
    if (view === "feed") {
      if (feedStack.length <= 1) {
        this.setState({
          view: "catalog",
          currentFeed: null,
          feedStack: []
        });
        return;
      }
      const newStack = feedStack.slice(0, -1);
      const parentUrl = newStack[newStack.length - 1].url;
      this.setState({
        isLoading: true,
        error: "",
        feedStack: newStack,
        searchQuery: ""
      });
      fetchOPDSFeed(parentUrl, currentCatalogAuth).then(feed => this.setState({
        currentFeed: feed,
        isLoading: false
      })).catch(err => {
        const msg = err instanceof Error ? err.message : String(err);
        this.setState({
          isLoading: false,
          error: msg
        });
      });
    }
  };
  handleSearch = async () => {
    const {
      currentFeed,
      searchQuery,
      currentCatalogAuth
    } = this.state;
    if (!currentFeed?.searchTemplate || !searchQuery.trim()) return;
    let searchUrl = currentFeed.searchTemplate;
    if (!searchUrl.includes("searchTerms")) {
      try {
        const resp = await fetchWithCatalogAuth(searchUrl, {}, currentCatalogAuth);
        const text = await resp.text();
        const parser = new DOMParser();
        const osDoc = parser.parseFromString(text, "application/xml");
        const urlEl = osDoc.querySelector("Url[type*='atom'], Url[type*='opds']");
        if (urlEl) searchUrl = urlEl.getAttribute("template") || searchUrl;
      } catch {
        // fallback to original
      }
    }
    let finalUrl = searchUrl.replace("{searchTerms}", encodeURIComponent(searchQuery.trim())).replace("%7BsearchTerms%7D", encodeURIComponent(searchQuery.trim()));
    if (!finalUrl.startsWith("http")) {
      const baseUrl = this.state.feedStack[0]?.url || currentFeed?.url || "";
      if (baseUrl) {
        finalUrl = new URL(finalUrl, baseUrl).href;
      }
    }
    this.setState({
      isLoading: true,
      error: ""
    });
    try {
      const feed = await fetchOPDSFeed(finalUrl, currentCatalogAuth);
      this.setState(prev => ({
        currentFeed: {
          ...feed,
          searchTemplate: prev.currentFeed?.searchTemplate || ""
        },
        feedStack: [...prev.feedStack, {
          url: finalUrl,
          title: this.props.t("Search") + ": " + searchQuery
        }],
        isLoading: false,
        searchQuery: ""
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("404")) {
        this.setState(prev => ({
          currentFeed: {
            title: this.props.t("Search") + ": " + searchQuery,
            url: finalUrl,
            entries: [],
            links: [],
            searchTemplate: prev.currentFeed?.searchTemplate || ""
          },
          feedStack: [...prev.feedStack, {
            url: finalUrl,
            title: this.props.t("Search") + ": " + searchQuery
          }],
          isLoading: false,
          searchQuery: ""
        }));
      } else {
        this.setState({
          isLoading: false,
          error: msg
        });
        toast.error(this.props.t("Search failed") + ": " + msg);
      }
    }
  };
  handleDownloadBook = async (entry: OPDSEntry, link: OPDSLink) => {
    const {
      currentCatalogAuth
    } = this.state;
    const ext = DOWNLOAD_TYPES[link.type] || link.href.split(".").pop() || "";
    if (!supportedFormats.includes("." + ext)) {
      toast.error(this.props.t("Unsupported file format") + ": " + link.type);
      return;
    }
    toast.loading(this.props.t("Downloading") + ": " + entry.title, {
      id: "opds-download"
    });
    try {
      const response = await fetchWithCatalogAuth(link.href, {}, currentCatalogAuth);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const arrayBuffer = await response.arrayBuffer();
      const fileName = entry.title.replace(/[/\\?%*:|"<>]/g, "-") + "." + ext;
      const file = new File([arrayBuffer], fileName);
      toast.dismiss("opds-download");
      await this.props.importBookFunc(file);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(this.props.t("Import failed") + ": " + msg, {
        id: "opds-download"
      });
      throw err;
    }
  };
  handleAddCatalog = () => {
    const {
      newCatalogUrl,
      newCatalogTitle,
      newCatalogUsername,
      newCatalogPassword
    } = this.state;
    if (!newCatalogUrl.trim()) {
      toast.error(this.props.t("Please enter a valid URL"));
      return;
    }
    const id = Date.now() + "";
    const newCatalog: OPDSCatalog = {
      id,
      title: newCatalogTitle.trim() || newCatalogUrl.trim(),
      url: newCatalogUrl.trim(),
      username: newCatalogUsername.trim(),
      password: newCatalogPassword
    };
    ConfigService.setObjectConfig(id, newCatalog, "opdsCatalogs");
    ConfigService.setListConfig(id, "opdsCatalogList");
    this.setState({
      userCatalogs: this.loadUserCatalogs(),
      isAddingCatalog: false,
      newCatalogUrl: "",
      newCatalogTitle: "",
      newCatalogUsername: "",
      newCatalogPassword: "",
      isTesting: false
    });
    toast.success(this.props.t("Added successfully"));
  };
  handleTestCatalog = async () => {
    const {
      newCatalogUrl,
      newCatalogUsername,
      newCatalogPassword
    } = this.state;
    if (!newCatalogUrl.trim()) {
      toast.error(this.props.t("Please enter a valid URL"));
      return;
    }
    this.setState({
      isTesting: true
    });
    try {
      const auth = newCatalogUsername || newCatalogPassword ? {
        username: newCatalogUsername,
        password: newCatalogPassword
      } : null;
      await fetchOPDSFeed(newCatalogUrl.trim(), auth);
      toast.success(this.props.t("Connection successful"));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(this.props.t("Connection failed") + ": " + msg);
      throw err;
    } finally {
      this.setState({
        isTesting: false
      });
    }
  };
  handleRemoveCatalog = (id: string) => {
    ConfigService.deleteObjectConfig(id, "opdsCatalogs");
    ConfigService.deleteListConfig(id, "opdsCatalogList");
    this.setState({
      userCatalogs: this.loadUserCatalogs()
    });
  };
  getDownloadLinks(entry: OPDSEntry): OPDSLink[] {
    return entry.links.filter(l => ACQUISITION_RELS.some(rel => l.rel === rel) && (DOWNLOAD_TYPES[l.type] || supportedFormats.includes("." + l.href.split(".").pop()?.toLowerCase())));
  }
  render() {
    const {
      view,
      selectedBook,
      currentCatalogAuth
    } = this.state;
    return <OpdsImportPanel state={this.state} catalogs={this.state.userCatalogs} patch={next => this.setState((next as any))} onClose={this.handleClose} onBack={this.handleBack} onOpen={this.openCatalog} onEntry={entry => entry.isNavigation ? this.navigateToEntry(entry) : this.setState({
      view: "detail",
      selectedBook: entry
    })} onSearch={this.handleSearch} onAdd={this.handleAddCatalog} onTest={this.handleTestCatalog} onRemove={this.handleRemoveCatalog} links={view === "detail" && selectedBook ? this.getDownloadLinks(selectedBook) : []} onDownload={link => selectedBook && this.handleDownloadBook(selectedBook, link)} renderCover={entry => entry.coverUrl ? <AuthenticatedImage src={entry.coverUrl} alt={entry.title} className={taskCss.cover} catalogAuth={currentCatalogAuth} /> : null} />;
  }
}
export default OPDSDialog;
