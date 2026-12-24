export interface LibraryV3Actions {
  onOpenLibrary: () => void;
  onOpenKnowledgeCenter: () => void;
  onSelectShelf: (shelfTitle: string) => void;
  onOpenTrash: () => void;
  onOpenSettings: () => void;
  onRefreshBooks: () => void;
}

export interface LibraryV3ViewModel {
  title: string;
  subtitle: "阅读 · 思考 · 构建你的长期知识资产";
  shelfTitle: string;
  bookCount: number;
  actions: LibraryV3Actions;
}

export interface CreateLibraryV3ViewModelInput {
  shelfTitle: string;
  bookCount: number;
  actions: LibraryV3Actions;
}

export function createLibraryV3ViewModel(
  input: CreateLibraryV3ViewModelInput
): LibraryV3ViewModel {
  return {
    title: "书架",
    subtitle: "阅读 · 思考 · 构建你的长期知识资产",
    shelfTitle: input.shelfTitle,
    bookCount: input.bookCount,
    actions: input.actions,
  };
}
