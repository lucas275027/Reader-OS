import {openReaderCenterServiceSettings} from '../../utils/reader/readerCenterHostBridge';
import {WeReadWorkspace} from '../../reader-ui/weread/WeReadWorkspace';
import SyncedNoteList from "../../containers/lists/noteList";
import {ReadingPlanPage} from '../../reader-ui/planning/ReadingPlanPage';
import libraryCss from '../../reader-ui/library/LibraryWorkspace.module.css';
import {Button as UiButton,Message as UiMessage} from '../../reader-ui/primitives/Controls';
import knowledgeCss from '../../reader-ui/knowledge/KnowledgeWorkspace.module.css';
import {setLibraryCategory} from "../../reader-ui/library/libraryCategory";
import NativeLibrary, { NativeSidebar, NativeShell, NativeMain } from "./NativeLibrary";
import { getReaderAppearance } from "./readerAppearance";
import { observeReaderUiTheme } from "../manager/readerUiTheme";
import RecentReadingPanel from "./bookshelfV42/RecentReadingPanel";
import React from "react";
import { Popover, Toolbar } from "@flowstack-ui/brick";
import Header from "../../containers/header";
import DeleteDialog from "../../components/dialogs/deleteDialog";
import EditDialog from "../../components/dialogs/editDialog";
import AddDialog from "../../components/dialogs/addDialog";
import SortDialog from "../../components/dialogs/sortBookDialog";
import LocalFileDialog from "../../components/dialogs/localFileDialog";
import ImportDialog from "../../components/dialogs/importDialog";
import OPDSDialog from "../../components/dialogs/opdsDialog";
import { ManagerProps, ManagerState } from "./interface";
import { Trans } from "react-i18next";
import SettingDialog from "../../components/dialogs/settingDialog";
import { Route, Switch } from "react-router-dom";
import { routes } from "../../router/routes";
import Arrow from "../../components/arrow";
import LoadingDialog from "../../components/dialogs/loadingDialog";
import { Toaster } from "react-hot-toast";
import DetailDialog from "../../components/dialogs/detailDialog";
import { Tooltip } from "react-tooltip";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";
import SortShelfDialog from "../../components/dialogs/sortShelfDialog";
import PopupNote from "../../components/popups/popupNote";
import toast from "react-hot-toast";
import { supportedFormats } from "../../utils/common";
import {
  addBooksToFavorite,
  addBooksToShelf,
  isBookDragEvent,
  isExternalFileDragEvent,
  parseBookDragData,
} from "../../utils/reader/bookDrag";
import Footer from "../../components/footer";
import ProtectionOverlay from "../../components/protection";
import KnowledgeCenterShell from "../../components/readerKnowledgeCenter/KnowledgeCenterShell";
import KnowledgeCardGallery from "../../components/readerKnowledgeCenter/KnowledgeCardGallery";
import KnowledgeCardList from "../../components/readerKnowledgeCenter/KnowledgeCardList";
import KnowledgeCardInspector from "../../components/readerKnowledgeCenter/KnowledgeCardInspector";
import ThemeView from "../../components/readerKnowledgeCenter/ThemeView";
import type { KnowledgeCardSummary } from "../../components/readerKnowledgeCenter/CreateCardPanel";
import type {
  ReaderKnowledgeLayout,
  ReaderKnowledgeSubview,
} from "../../components/readerKnowledgeCenter/types";

import {
  readSystemPrefersDark,
  resolveReaderUiTheme,
} from "./readerUiTheme";
import type { ReaderUiAppearance } from "./readerUiTheme";
import "./readerUiFoundationV4.css";
import "./readerUiLibraryV4.css";
import "./readerUiKnowledgeV4.css";
import "./readerUiLegacyBoundaryV4.css";
import "./nativeLibrary.css";
import ReaderOsSidebar from "./ReaderOsSidebar";
import LibraryV3Heading from "./LibraryV3Heading";
import { createLibraryV3ViewModel } from "./libraryV3/libraryPresentationAdapter";




class Manager extends React.Component<ManagerProps, ManagerState> {
  timer!: NodeJS.Timeout;
  private isDraggingFromApp = false;
  private knowledgeReturnFocus: HTMLElement | null = null;
  private knowledgeListSequence = 0;
  private knowledgeListRequestId = "";
  private knowledgeListTimer: ReturnType<typeof setTimeout> | null = null;
  constructor(props: ManagerProps) {
    super(props);
    this.state = {
      totalBooks: parseInt(ConfigService.getReaderConfig("totalBooks")) || 0,
      favoriteBooks: Object.keys(
        ConfigService.getAllListConfig("favoriteBooks")
      ).length,
      isAuthed: false,
      isError: false,
      isCopied: false,
      isUpdated: false,
      isDrag: false,
      token: "",
      isShelfSurfaceOpen: false,
      isMoreOpen: false,
      isInternalBookDrag: false,
      knowledgeSubview: props.mode === "note" ? "note" : "excerpt",
      knowledgeSearch: "",
      knowledgeLayout: "grid",
      knowledgeCards: [],
      knowledgeCardsLoading: false,
      knowledgeCardsError: "",
      selectedKnowledgeCardId: "",
      knowledgeTypeFilter: "",
      knowledgeSourceFilter: "",
      knowledgeTagFilter: "",
      knowledgeLinkFilter: "",
    };
  }

  UNSAFE_componentWillReceiveProps(nextProps: ManagerProps) {
    if (nextProps.books && this.state.totalBooks !== nextProps.books.length) {
      this.setState(
        {
          totalBooks: nextProps.books.length,
        },
        () => {
          ConfigService.setReaderConfig(
            "totalBooks",
            this.state.totalBooks.toString()
          );
        }
      );
    }
    if (nextProps.books && nextProps.books.length === 1 && !this.props.books) {
      this.props.history.push("/manager/home");
    }
    if (this.props.mode !== nextProps.mode) {
      this.setState({
        favoriteBooks: Object.keys(
          ConfigService.getAllListConfig("favoriteBooks")
        ).length,
      });
    }
    if (
      this.props.mode !== nextProps.mode ||
      this.props.shelfTitle !== nextProps.shelfTitle
    ) {
      this.setState({ isShelfSurfaceOpen: false, isMoreOpen: false });
    }
  }
  UNSAFE_componentWillMount() {
    this.props.handleFetchBooks();
    this.props.handleFetchPlugins();
    this.props.handleFetchNotes();
    this.props.handleFetchBookmarks();
    this.props.handleFetchBookSortCode();
    this.props.handleFetchNoteSortCode();
    this.props.handleFetchViewMode();
  }
  private stopThemeObserver: (() => void) | null = null;
  componentDidMount() {
    ConfigService.setReaderConfig("appSkin", getReaderAppearance() === "dark" ? "night" : "light");
    this.stopThemeObserver = observeReaderUiTheme(() => this.forceUpdate());
    this.props.handleReadingState(false);
    window.addEventListener("message", this.handleKnowledgeCardMessage);
    document.addEventListener("dragstart", this.handleDocumentDragStart, true);
    document.addEventListener("dragend", this.handleDocumentDragEnd, true);
    document.addEventListener("dragenter", this.handleExternalDragEnter, true);
    // Auto switch to configured startup shelf
    const startupShelf = ConfigService.getReaderConfig("startupShelf");
    if (startupShelf && ["/manager", "/manager/home", "/manager/"].includes(this.props.location.pathname)) {
      const shelfList = ConfigService.getAllMapConfig("shelfList") || {};
      if (shelfList.hasOwnProperty(startupShelf)) {
        this.props.handleShelf(startupShelf);
        this.props.handleMode("shelf");
        this.props.history.push("/manager/shelf");
      }
    }
  }
  componentWillUnmount() {
    this.stopThemeObserver?.();
    window.removeEventListener("message", this.handleKnowledgeCardMessage);
    if (this.knowledgeListTimer) {
      clearTimeout(this.knowledgeListTimer);
      this.knowledgeListTimer = null;
    }
    document.removeEventListener(
      "dragstart",
      this.handleDocumentDragStart,
      true
    );
    document.removeEventListener("dragend", this.handleDocumentDragEnd, true);
    document.removeEventListener(
      "dragenter",
      this.handleExternalDragEnter,
      true
    );
  }

  handleDocumentDragStart = (e: DragEvent) => {
    if (isBookDragEvent(e)) {
      this.isDraggingFromApp = true;
      this.setState({ isInternalBookDrag: true });
    }
  };
  handleDocumentDragEnd = () => {
    if (this.isDraggingFromApp) {
      this.handleDrag(false);
    }
    this.isDraggingFromApp = false;
    this.setState({ isInternalBookDrag: false });
  };
  handleExternalDragEnter = (e: DragEvent) => {
    if (isExternalFileDragEvent(e)) {
      this.handleDrag(true);
    }
  };

  handleDrag = (isDrag: boolean) => {
    this.setState({ isDrag });
  };
  handleLibraryMode = (mode: "home" | "note" | "highlight" | "trash") => {
    this.props.handleShelf("");
    this.props.handleMode(mode);
    this.props.history.push(`/manager/${mode}`);
    this.setState({ isShelfSurfaceOpen: false, isMoreOpen: false });
  };
  handleKnowledgeCenter = () => {
    if (["note", "highlight"].includes(this.props.mode) && this.props.location.pathname !== "/manager/plan") return;
    this.handleKnowledgeSubview("excerpt");
  };
  handleKnowledgeSubview = (knowledgeSubview: ReaderKnowledgeSubview) => {
    this.setState({
      knowledgeSubview,
      isShelfSurfaceOpen: false,
      isMoreOpen: false,
    });
    if (knowledgeSubview === "theme" || knowledgeSubview === "card") {
      this.loadKnowledgeCards();
    }
    if (knowledgeSubview === "excerpt") {
      this.props.handleShelf("");
      this.props.handleMode("highlight");
      this.props.history.push("/manager/highlight");
      return;
    }
    if (knowledgeSubview === "note") {
      this.props.handleShelf("");
      this.props.handleMode("note");
      this.props.history.push("/manager/note");
      return;
    }
    if (!["note", "highlight"].includes(this.props.mode)) {
      this.props.handleShelf("");
      this.props.handleMode("highlight");
      this.props.history.push("/manager/highlight");
    }
  };
  handleKnowledgeSearch = (knowledgeSearch: string) => {
    this.setState({ knowledgeSearch });
  };
  isKnowledgeCardSummary = (value: any): value is KnowledgeCardSummary =>
    Boolean(
      value &&
        typeof value === "object" &&
        typeof value.id === "string" &&
        typeof value.title === "string" &&
        typeof value.statement === "string" &&
        typeof value.cardType === "string" &&
        Array.isArray(value.tags) &&
        Array.isArray(value.sourceAnnotationIds) &&
        Array.isArray(value.sourceBookKeys) &&
        Array.isArray(value.relatedCardIds) &&
        typeof value.createdAt === "number" &&
        typeof value.updatedAt === "number"
    );
  handleKnowledgeCardMessage = (event: MessageEvent) => {
    const data = event.data;
    if (
      event.source !== window.parent ||
      !data ||
      typeof data !== "object" ||
      data.type !== "reader-center:knowledge-card-list-result" ||
      data.requestId !== this.knowledgeListRequestId
    ) {
      return;
    }
    if (this.knowledgeListTimer) {
      clearTimeout(this.knowledgeListTimer);
      this.knowledgeListTimer = null;
    }
    this.knowledgeListRequestId = "";
    const knowledgeCards = Array.isArray(data.cards)
      ? data.cards.filter(this.isKnowledgeCardSummary)
      : [];
    this.setState((state) => ({
      knowledgeCards,
      knowledgeCardsLoading: false,
      knowledgeCardsError: "",
      selectedKnowledgeCardId: knowledgeCards.some(
        (card: KnowledgeCardSummary) => card.id === state.selectedKnowledgeCardId
      )
        ? state.selectedKnowledgeCardId
        : "",
    }));
  };
  loadKnowledgeCards = () => {
    if (window.parent === window) return;
    const requestId = `knowledge-list-${Date.now()}-${++this.knowledgeListSequence}`;
    this.knowledgeListRequestId = requestId;
    if (this.knowledgeListTimer) clearTimeout(this.knowledgeListTimer);
    this.setState({
      knowledgeCardsLoading: true,
      knowledgeCardsError: "",
    });
    window.parent.postMessage(
      {
        type: "reader-center:knowledge-card-list-request",
        requestId,
      },
      "*"
    );
    this.knowledgeListTimer = setTimeout(() => {
      if (this.knowledgeListRequestId !== requestId) return;
      this.knowledgeListRequestId = "";
      this.knowledgeListTimer = null;
      this.setState({
        knowledgeCardsLoading: false,
        knowledgeCardsError: "知识卡读取超时，请重试",
      });
    }, 8000);
  };
  handleKnowledgeLayoutChange = (knowledgeLayout: ReaderKnowledgeLayout) => {
    this.setState({ knowledgeLayout });
  };
  handleKnowledgeFilterChange = (
    key: "type" | "source" | "tag" | "link",
    value: string
  ) => {
    if (key === "type") {
      this.setState({ knowledgeTypeFilter: value });
    } else if (key === "source") {
      this.setState({ knowledgeSourceFilter: value });
    } else if (key === "tag") {
      this.setState({ knowledgeTagFilter: value });
    } else {
      this.setState({ knowledgeLinkFilter: value });
    }
  };
  handleOpenKnowledgeCard = (
    cardId: string,
    trigger: HTMLElement | null
  ) => {
    this.knowledgeReturnFocus = trigger;
    this.setState({ selectedKnowledgeCardId: cardId });
  };
  handleCloseKnowledgeCard = () => {
    this.setState({ selectedKnowledgeCardId: "" });
  };
  handleSelectKnowledgeCard = (cardId: string) => {
    this.setState({ selectedKnowledgeCardId: cardId });
  };
  handleKnowledgeCardUpdated = (card: KnowledgeCardSummary) => {
    this.setState((state) => ({
      knowledgeCards: state.knowledgeCards.map((item) =>
        item.id === card.id ? card : item
      ),
    }));
  };
  handleKnowledgeThemeSelect = (tag: string) => {
    this.setState(
      {
        knowledgeSubview: "card",
        knowledgeSearch: "",
        knowledgeTagFilter: tag,
      },
      this.loadKnowledgeCards
    );
  };
  handleShelfSurfaceToggle = () => {
    this.setState((state) => ({
      isShelfSurfaceOpen: !state.isShelfSurfaceOpen,
      isMoreOpen: false,
    }));
  };
  handleMoreToggle = () => {
    this.setState((state) => ({
      isMoreOpen: !state.isMoreOpen,
      isShelfSurfaceOpen: false,
    }));
  };
  closeLibraryPopovers = () => {
    this.setState({ isShelfSurfaceOpen: false, isMoreOpen: false });
  };
  handleLibraryShelfDrop = (
    shelfTitle: string,
    event: React.DragEvent
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isBookDragEvent(event)) return;

    const bookKeys = parseBookDragData(event);
    if (bookKeys.length === 0) return;

    this.setState({ isInternalBookDrag: false });
    const added = addBooksToShelf(bookKeys, shelfTitle);
    if (added === 0) {
      toast(this.props.t("Duplicate book"));
      return;
    }
    toast.success(this.props.t("Addition successful"));
    this.props.handleFetchBooks();
    this.props.handleShelf(shelfTitle);
    this.props.handleMode("shelf");
    this.props.history.push("/manager/shelf");
    this.closeLibraryPopovers();
  };
  handleLibraryFavoriteDrop = async (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isBookDragEvent(event)) return;

    const bookKeys = parseBookDragData(event);
    if (bookKeys.length === 0) return;

    this.setState({ isInternalBookDrag: false });
    let added:number;try{added=await addBooksToFavorite(bookKeys);}catch(e){toast.error(e instanceof Error?e.message:"操作失败");return;}
    if (added === 0) {
      toast(this.props.t("Duplicate book"));
      return;
    }
    toast.success(this.props.t("Addition successful"));
    this.props.handleFetchBooks();
    this.props.handleShelf("");
    this.props.handleMode("favorite");
    this.props.history.push("/manager/favorite");
    this.closeLibraryPopovers();
  };
  handleNativeDestination = (section: string) => {
    setLibraryCategory("");
    if (section === "trash") { this.handleLibraryMode("trash"); return; }
    if (section === "knowledge") {
      this.handleKnowledgeCenter();
      return;
    }
    if (section.startsWith("shelf:")) {
      this.props.handleShelf(section.slice(6));
      this.props.handleMode("shelf");
      this.props.history.push("/manager/shelf");
      return;
    }
    const destinations: Record<string, string> = {
      home: "/manager/home",
      library: "/manager/books",
      recent: "/manager/recent",
      favorite: "/manager/favorite",
      weread: "/manager/weread",
      plan: "/manager/plan",
    };
    this.props.handleShelf("");
    this.props.handleMode(section === "favorite" ? "favorite" : "home");
    this.props.history.push(destinations[section] || destinations.library);
  };
  render() {
    let { books } = this.props;
    const PopupProps = {
      chapterDocIndex: 0,
      chapter: "test",
    };
    const readerUiTheme = getReaderAppearance();
    const isLibraryDark = readerUiTheme === "dark";
    const isReadingHome = ["/manager", "/manager/", "/manager/home"].includes(this.props.location.pathname);
    const browseSection = this.props.location.pathname === "/manager/recent" ? "recent" : "library";
    const isWeRead = this.props.location.pathname === "/manager/weread";
    const isReadingPlan = this.props.location.pathname === "/manager/plan";
    const isKnowledgeCenter = ["note", "highlight"].includes(this.props.mode);
    const isBookshelfV42 = ["home", "shelf", "favorite", "trash"].includes(this.props.mode);
    const managerRoutes =
      (!books || books.length === 0) && this.state.totalBooks ? null : (
        <Switch>
          {routes.map((ele) => (
            <Route
              render={() => <ele.component />}
              key={ele.path}
              path={ele.path}
            />
          ))}
        </Switch>
      );
    const sourceBookNames: Record<string, string> = {};
    (books || []).forEach((book) => {
      sourceBookNames[book.key] = book.name;
    });
    const typeLabels: Record<string, string> = {
      viewpoint: "观点",
      concept: "概念",
      method: "方法",
      model: "模型",
      case: "案例",
      data: "数据",
      quote: "金句",
      question: "问题",
    };
    const usedSourceKeys = new Set<string>();
    const tagSet = new Set<string>();
    this.state.knowledgeCards.forEach((card) => {
      (card.sourceBookKeys || []).forEach((key) => usedSourceKeys.add(key));
      (card.tags || []).forEach((tag) => tagSet.add(tag));
    });
    const sourceOptions = (books || [])
      .filter((book) => usedSourceKeys.has(book.key))
      .map((book) => ({ value: book.key, label: book.name }));
    const tagOptions = [...tagSet].sort((left, right) =>
      left.localeCompare(right)
    );
    const search = this.state.knowledgeSearch.trim().toLowerCase();
    const filteredKnowledgeCards = this.state.knowledgeCards.filter((card) => {
      const sourceNames = (card.sourceBookKeys || [])
        .map((key) => sourceBookNames[key] || "")
        .join(" ");
      const searchable = [
        card.title,
        card.statement || "",
        card.reflection || "",
        card.aiInsight || "",
        ...(card.tags || []),
        sourceNames,
      ]
        .join(" ")
        .toLowerCase();
      const typeMatches =
        !this.state.knowledgeTypeFilter ||
        card.cardType === this.state.knowledgeTypeFilter ||
        typeLabels[card.cardType || ""] === this.state.knowledgeTypeFilter;
      const sourceMatches =
        !this.state.knowledgeSourceFilter ||
        (card.sourceBookKeys || []).includes(this.state.knowledgeSourceFilter);
      const tagMatches =
        !this.state.knowledgeTagFilter ||
        (card.tags || []).includes(this.state.knowledgeTagFilter);
      const linked = (card.relatedCardIds || []).length > 0;
      const linkMatches =
        !this.state.knowledgeLinkFilter ||
        (this.state.knowledgeLinkFilter === "linked" ? linked : !linked);
      return (
        (!search || searchable.includes(search)) &&
        typeMatches &&
        sourceMatches &&
        tagMatches &&
        linkMatches
      );
    });
    const selectedKnowledgeCard = this.state.knowledgeCards.find(
      (card) => card.id === this.state.selectedKnowledgeCardId
    );
    const knowledgeAnnotations = [
      ...(this.props.highlights || []),
      ...(this.props.notes || []),
    ].filter(
      (annotation, index, all) =>
        all.findIndex((candidate) => candidate.key === annotation.key) === index
    );
    let knowledgeContent: React.ReactNode = <SyncedNoteList/>;
    if (this.state.knowledgeSubview === "theme") {
      knowledgeContent = (
        <ThemeView
          annotations={knowledgeAnnotations}
          cards={this.state.knowledgeCards}
          onSelectTheme={this.handleKnowledgeThemeSelect}
        />
      );
    } else if (this.state.knowledgeSubview === "card") {
      knowledgeContent = (
        <div className={knowledgeCss.content}>
          {this.state.knowledgeCardsError && (
            <div><UiMessage error>{this.state.knowledgeCardsError}</UiMessage><UiButton onClick={this.loadKnowledgeCards}>重试</UiButton></div>
          )}
          {this.state.knowledgeCardsLoading &&
          this.state.knowledgeCards.length === 0 ? (
            <div className={knowledgeCss.empty} role="status">
              正在读取知识卡…
            </div>
          ) : filteredKnowledgeCards.length === 0 ? (
            <div className={knowledgeCss.empty} role="status">
              没有符合当前条件的知识卡。
            </div>
          ) : this.state.knowledgeLayout === "grid" ? (
            <KnowledgeCardGallery
              cards={filteredKnowledgeCards}
              sourceBookNames={sourceBookNames}
              selectedCardId={this.state.selectedKnowledgeCardId}
              onOpenCard={this.handleOpenKnowledgeCard}
            />
          ) : (
            <KnowledgeCardList
              cards={filteredKnowledgeCards}
              sourceBookNames={sourceBookNames}
              onOpenCard={this.handleOpenKnowledgeCard}
            />
          )}
          {selectedKnowledgeCard && (
            <KnowledgeCardInspector
              card={selectedKnowledgeCard}
              allCards={this.state.knowledgeCards}
              returnFocus={this.knowledgeReturnFocus}
              onClose={this.handleCloseKnowledgeCard}
              onSelectCard={this.handleSelectKnowledgeCard}
              onCardUpdated={this.handleKnowledgeCardUpdated}
            />
          )}
        </div>
      );
    }
    const libraryTools = (<>
        <Toolbar.Root
          className="reader-center-library-topbar ros-library-utility-toolbar"
          aria-label="资料库工具栏"
          size="sm"
          variant="plain"
        >
          <div className="reader-center-library-brand">Reader Center</div>
          <nav className="reader-center-library-nav" aria-label="资料库导航">
            <button
              type="button"
              className={
                ["home", "shelf", "favorite"].includes(this.props.mode)
                  ? "is-active"
                  : ""
              }
              aria-current={
                ["home", "shelf", "favorite"].includes(this.props.mode)
                  ? "page"
                  : undefined
              }
              onClick={() => this.handleLibraryMode("home")}
            >书架</button>
            <button
              type="button"
              className={isKnowledgeCenter ? "is-active" : ""}
              aria-current={isKnowledgeCenter ? "page" : undefined}
              onClick={this.handleKnowledgeCenter}
            >知识中心</button>
          </nav>
          {["home", "shelf", "favorite"].includes(this.props.mode) && (
            <Popover.Root
              open={
                this.state.isShelfSurfaceOpen || this.state.isInternalBookDrag
              }
              onOpenChange={(isShelfSurfaceOpen) => {
                this.setState({ isShelfSurfaceOpen, isMoreOpen: false });
              }}
            >
              <Popover.Trigger asChild>
                <button
                  type="button"
                  className="reader-center-library-shelf-trigger ros-button"
                  aria-controls="reader-center-library-shelf-surface"
                  aria-label="书架筛选"
                  title="书架筛选"
                >
                  <span className="icon-folder" aria-hidden="true"></span>
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  id="reader-center-library-shelf-surface"
                  className="reader-center-library-shelf-surface ros-popover"
                  align="start"
                  density="compact"
                  size="sm"
                >
                  <Popover.Title className="reader-center-library-surface-title">
                    书架筛选
                  </Popover.Title>
                  <Popover.Body className="reader-center-library-shelf-list">
                    <button
                      type="button"
                      className={
                        !this.props.shelfTitle && this.props.mode !== "favorite"
                          ? "reader-center-library-shelf-option is-active"
                          : "reader-center-library-shelf-option"
                      }
                      onClick={() => {
                        this.props.handleShelf("");
                        this.props.handleMode("home");
                        this.props.history.push("/manager/home");
                        this.closeLibraryPopovers();
                      }}
                    >
                      全部图书
                    </button>
                    <button
                      type="button"
                      className={
                        this.props.mode === "favorite"
                          ? "reader-center-library-shelf-option is-active"
                          : "reader-center-library-shelf-option"
                      }
                      onDragOver={(event) => {
                        if (isBookDragEvent(event)) {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "copy";
                        }
                      }}
                      onDrop={(event) =>
                        this.handleLibraryFavoriteDrop(event)
                      }
                      onClick={() => {
                        this.props.handleShelf("");
                        this.props.handleMode("favorite");
                        this.props.history.push("/manager/favorite");
                        this.closeLibraryPopovers();
                      }}
                    >
                      喜爱
                    </button>
                    {Array.from(
                      new Set<string>([
                        ...(ConfigService.getAllListConfig("sortedShelfList") || []),
                        ...Object.keys(
                          ConfigService.getAllMapConfig("shelfList") || {}
                        ),
                      ])
                    ).map((shelfTitle) => (
                      <button
                        key={shelfTitle}
                        type="button"
                        className={
                          this.props.shelfTitle === shelfTitle
                            ? "reader-center-library-shelf-option is-active"
                            : "reader-center-library-shelf-option"
                        }
                        onDragOver={(event) => {
                          if (isBookDragEvent(event)) {
                            event.preventDefault();
                            event.dataTransfer.dropEffect = "copy";
                          }
                        }}
                        onDrop={(event) =>
                          this.handleLibraryShelfDrop(shelfTitle, event)
                        }
                        onClick={() => {
                          this.props.handleShelf(shelfTitle);
                          this.props.handleMode("shelf");
                          this.props.history.push("/manager/shelf");
                          this.closeLibraryPopovers();
                        }}
                      >
                        {shelfTitle}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="reader-center-library-shelf-option is-secondary"
                      onClick={() => {
                        this.closeLibraryPopovers();
                        this.props.handleSortShelfDialog(true);
                      }}
                    >
                      管理书架
                    </button>
                  </Popover.Body>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}

        </Toolbar.Root>
        {!isKnowledgeCenter && (
          <Header {...({ handleDrag: this.handleDrag } as any)} />
        )}
    </>);
    return (
      <NativeShell
        className={`${libraryCss.app} ${isLibraryDark ? "is-dark" : "is-light"}${isKnowledgeCenter ? " is-knowledge-center ros-knowledge-shell" : " ros-library-shell"}${isBookshelfV42 ? " is-bookshelf-v42" : ""}`}
        data-reader-ui-theme={readerUiTheme}
        onDragEnter={(e) => {
          if (isExternalFileDragEvent(e)) {
            this.handleDrag(true);
          }
        }}
      >
        <ProtectionOverlay />
        <Tooltip id="my-tooltip" style={{ zIndex: 25 }} />
        {this.props.isShowPopupNote && <PopupNote {...(PopupProps as any)}/>}

        <div
          className={`drag-background${this.state.isDrag ? " drag-active" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onDrop={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.handleDrag(false);
            const collectFiles = (entry: FileSystemEntry): Promise<File[]> => {
              return new Promise((resolve) => {
                if (entry.isFile) {
                  (entry as FileSystemFileEntry).file(
                    (file) => resolve([file]),
                    () => resolve([])
                  );
                } else if (entry.isDirectory) {
                  const reader = (
                    entry as FileSystemDirectoryEntry
                  ).createReader();
                  const readAll = (
                    collected: FileSystemEntry[] = []
                  ): Promise<FileSystemEntry[]> =>
                    new Promise((res) => {
                      reader.readEntries(
                        (results) => {
                          if (results.length === 0) {
                            res(collected);
                          } else {
                            readAll([
                              ...collected,
                              ...Array.from(results),
                            ]).then(res);
                          }
                        },
                        () => res(collected)
                      );
                    });
                  readAll().then((entries) =>
                    Promise.all(entries.map(collectFiles)).then((arrays) =>
                      resolve(([] as File[]).concat(...arrays))
                    )
                  );
                } else {
                  resolve([]);
                }
              });
            };
            const items = e.dataTransfer.items;
            let allFiles: File[] = [];
            if (items && items.length > 0) {
              const entries: FileSystemEntry[] = [];
              for (let i = 0; i < items.length; i++) {
                const entry = items[i].webkitGetAsEntry();
                if (entry) entries.push(entry);
              }
              const fileArrays = await Promise.all(entries.map(collectFiles));
              allFiles = ([] as File[]).concat(...fileArrays);
            }
            for (const file of allFiles) {
              const ext = "." + file.name.split(".").pop()?.toLowerCase();
              if (!supportedFormats.includes(ext)) {
                toast.error(
                  this.props.t("Unsupported file format") + ": " + ext
                );
                continue;
              }
              try {await this.props.importBookFunc(file);} catch(error) {toast.error(error instanceof Error?error.message:"导入失败，请重试");return;}
            }
            if (
              ConfigService.getReaderConfig("isDisableAutoSync") !== "yes" &&
              ConfigService.getItem("defaultSyncOption")
            ) {
              await this.props.cloudSyncFunc();
            }
          }}
          onClick={() => {
            this.props.handleEditDialog(false);
            this.props.handleDeleteDialog(false);
            this.props.handleAddDialog(false);
            this.props.handleDetailDialog(false);
            this.props.handleLoadingDialog(false);
            if (!this.props.isAuthed) {
              this.props.handleNewDialog(false);
              this.props.handleShowSupport(false);
            }
            this.props.handleLocalFileDialog(false);
            this.props.handleImportDialog(false);
            this.props.handleShowPopupNote(false);
            this.props.handleSortShelfDialog(false);
            this.props.handleSetting(false);
            this.handleDrag(false);
          }}
          style={
            this.props.isSettingOpen ||
            this.props.isOpenImportDialog ||
            this.props.isOpenOPDSDialog ||
            this.props.isOpenSortShelfDialog ||
            this.props.isShowNew ||
            this.props.isShowSupport ||
            this.props.isOpenDeleteDialog ||
            this.props.isOpenEditDialog ||
            this.props.isOpenLocalFileDialog ||
            this.props.isDetailDialog ||
            this.props.isOpenAddDialog ||
            this.props.isShowLoading ||
            this.state.isDrag
              ? {}
              : {
                  display: "none",
                }
          }
        >
          {this.state.isDrag && (
            <div className="drag-info">
              <p className="arrow-text">
                <Trans>Drop your books here</Trans>
              </p>
            </div>
          )}
        </div>
        <NativeSidebar section={isWeRead ? "weread" : isReadingPlan ? "plan" : isKnowledgeCenter ? "knowledge" : this.props.mode === "trash" ? "trash" : this.props.mode === "favorite" ? "favorite" : this.props.mode === "shelf" ? `shelf:${this.props.shelfTitle}` : isReadingHome ? "home" : browseSection}
          onSelect={this.handleNativeDestination}
          onSettings={() => openReaderCenterServiceSettings('general')} />
        <NativeMain className={libraryCss.mainContent}>
        {!isWeRead && !isReadingPlan && !isKnowledgeCenter && !isBookshelfV42 && (
          <LibraryV3Heading
            title={this.props.mode === "trash" ? "回收站" : undefined}
            viewModel={createLibraryV3ViewModel({
              shelfTitle:
                this.props.shelfTitle ||
                (this.props.mode === "favorite" ? "喜爱" : "全部图书"),
              bookCount: books ? books.length : this.state.totalBooks,
              actions: {
                onOpenLibrary: () => this.handleLibraryMode("home"),
                onOpenKnowledgeCenter: this.handleKnowledgeCenter,
                onSelectShelf: (shelfTitle) => {
                  this.props.handleShelf(shelfTitle);
                  this.props.handleMode(shelfTitle ? "shelf" : "home");
                  this.props.history.push(
                    shelfTitle ? "/manager/shelf" : "/manager/home"
                  );
                },
                onOpenTrash: () => this.handleLibraryMode("trash"),
                onOpenSettings: () => openReaderCenterServiceSettings('general'),
                onRefreshBooks: this.props.handleFetchBooks,
              },
            })}
          />
        )}
        {!isWeRead && !isReadingPlan && !isKnowledgeCenter && !isBookshelfV42 && <div className="ros-bookshelf-tools">{libraryTools}</div>}
        <Toaster
          toastOptions={{
            style: {
              wordWrap: "break-word",
              wordBreak: "break-word",
              whiteSpace: "normal",
              overflowWrap: "break-word",
            },
          }}
        />

        {this.props.isOpenDeleteDialog && <DeleteDialog />}
        {this.props.isOpenEditDialog && <EditDialog />}
        {this.props.isOpenAddDialog && <AddDialog />}
        {this.props.isShowLoading && <LoadingDialog />}
        {this.props.isSortDisplay && <SortDialog />}
        {this.props.isOpenLocalFileDialog && <LocalFileDialog />}
        {this.props.isOpenImportDialog && <ImportDialog />}
        {this.props.isOpenOPDSDialog && <OPDSDialog />}
        {this.props.isOpenSortShelfDialog && <SortShelfDialog />}
        {this.props.isSettingOpen && <SettingDialog />}
        {this.props.isDetailDialog && <DetailDialog />}
        {isWeRead ? <WeReadWorkspace/> : isReadingPlan ? <ReadingPlanPage/> : isKnowledgeCenter ? (
          <KnowledgeCenterShell
            activeSubview={this.state.knowledgeSubview}
            searchQuery={this.state.knowledgeSearch}
            layout={this.state.knowledgeLayout}
            filters={{
              type: this.state.knowledgeTypeFilter,
              source: this.state.knowledgeSourceFilter,
              tag: this.state.knowledgeTagFilter,
              link: this.state.knowledgeLinkFilter,
            }}
            sourceOptions={sourceOptions}
            tagOptions={tagOptions}
            onSubviewChange={this.handleKnowledgeSubview}
            onSearchChange={this.handleKnowledgeSearch}
            onLayoutChange={this.handleKnowledgeLayoutChange}
            onFilterChange={this.handleKnowledgeFilterChange}
          >
            {knowledgeContent}
          </KnowledgeCenterShell>
        ) : (
          isBookshelfV42 && this.props.mode !== "trash" ? (<><Header {...({handleDrag:this.handleDrag} as any)}/><NativeLibrary books={books || []} notes={knowledgeAnnotations} section={this.props.mode === "favorite" ? "favorite" : isReadingHome && this.props.mode !== "shelf" ? "home" : browseSection}
            shelfTitle={this.props.mode === "shelf" ? this.props.shelfTitle : undefined} onNavigateShelf={this.handleNativeDestination} onOpenNotes={(book) => {this.setState({knowledgeSearch:book.name});this.handleKnowledgeCenter();}}
            onRefresh={this.props.handleFetchBooks} onImportCloud={() => this.props.handleImportDialog(true)} onImportOPDS={() => this.props.handleOPDSDialog(true)} onManage={() => this.props.handleSortShelfDialog(true)}/></>) : isBookshelfV42 ? (
            <>{managerRoutes}</>
          ) : managerRoutes
        )}
        {!isWeRead && !isReadingPlan && !isKnowledgeCenter && <Footer />}
        </NativeMain>
      </NativeShell>
    );
  }
}
export default Manager;
