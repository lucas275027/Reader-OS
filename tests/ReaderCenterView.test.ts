// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ReaderCenterView } from "../src/views/ReaderCenterView";
import { VaultBookStore } from "../src/import/VaultBookStore";
import type { VaultAnnotationStore } from "../src/annotations/VaultAnnotationStore";
import type { WorkspaceLeaf } from "obsidian";
import { ReaderPlaybackCoordinator } from "../src/playback/ReaderPlaybackCoordinator";
import type { ReaderPlaybackSession } from "../src/playback/ReaderPlaybackCoordinator";

function playbackSession(): ReaderPlaybackSession {
  return {
    sessionId: "session-1",
    state: "playing",
    bookKey: "book-1",
    bookTitle: "真实需求",
    chapterTitle: "第一章",
    playbackLocator: null,
    voiceLabel: "Vivi 2.0",
    speed: 1,
    stopRule: { type: "continuous" },
    startedAt: 1,
    updatedAt: 1,
  };
}

// Obsidian supplies these DOM helpers; use real DOM elements underneath.
vi.mock("obsidian", () => {
  function decorate(el: HTMLElement): any {
    return Object.assign(el, {
      empty: () => el.replaceChildren(),
      addClass: (name: string) => el.classList.add(name),
      createDiv: (options: any) => (el as any).createEl("div", options),
      createEl: (tag: string, options: any = {}) => {
        const child = decorate(document.createElement(tag));
        child.className = options.cls ?? "";
        for (const [key, value] of Object.entries(options.attr ?? {}))
          child.setAttribute(key, value);
        el.appendChild(child);
        return child;
      },
    });
  }
  return {
    ItemView: class {
      contentEl = decorate(document.createElement("div"));
      // Obsidian ItemView exposes its pane container and visibility helper.
      containerEl = { isShown: () => true };
      app: any;
      constructor(public leaf: any) {
        this.app = leaf.app;
      }
    },
    TFile: class {},
    setIcon: () => {},
  };
});

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

function syncFixture(folderAvailable = true, root = 'Reader Center') {
  const leaf: any = {
    app: {
      vault: { getAbstractFileByPath: () => (folderAvailable ? {} : null) },
      workspace: { onLayoutReady: (fn: () => void) => fn() },
    },
  };
  const view = new ReaderCenterView(
    leaf,
    "http://127.0.0.1:43123/",
    new VaultBookStore({} as any, root),
    {} as any,
    { synthesize: async () => ({ format: "mp3", audio: new ArrayBuffer(0) }) } as any,
  );
  const internals = view as any;
  const channel = { ready: true, status: vi.fn(), dispose: vi.fn() };
  internals.active = true;
  internals.channel = channel;
  internals.bookSync = { sync: vi.fn().mockResolvedValue(undefined) };
  return { view, channel, sync: internals.bookSync.sync };
}

it("reports an unavailable Books folder without committing an empty inventory", async () => {
  const { view, channel, sync } = syncFixture(false);
  await expect(view.syncVaultBooks()).rejects.toThrow("Books");
  expect(sync).not.toHaveBeenCalled();
  expect(channel.status).toHaveBeenLastCalledWith(
    false,
    expect.stringContaining("Books"),
  );
});

it("preserves manual force and reruns once after a file event during an in-flight scan", async () => {
  vi.useFakeTimers();
  const { view, sync } = syncFixture();
  let done!: () => void;
  sync.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        done = resolve;
      }),
  );
  const first = view.syncVaultBooks();
  await Promise.resolve();
  view.queueVaultSync(true);
  view.queueVaultSync(false);
  await vi.advanceTimersByTimeAsync(600);
  expect(sync).toHaveBeenCalledTimes(1);
  done();
  await first;
  await vi.advanceTimersByTimeAsync(600);
  expect(sync).toHaveBeenCalledTimes(2);
  expect(sync).toHaveBeenLastCalledWith(true);
  await view.onClose();
});

it("does not refresh when the reader, not the bookshelf, is open", async () => {
  const { view, channel, sync } = syncFixture();
  channel.ready = false;
  await view.syncVaultBooks(true);
  expect(sync).not.toHaveBeenCalled();
});

it("mounts the reader directly, with no duplicate host toolbar or reserved row", async () => {
  const vault = {
    getAbstractFileByPath: () => null,
    getFiles: () => [],
    createFolder: async () => {},
  };
  const leaf = { app: { vault, workspace: { activeLeaf: null } } };
  const view = new ReaderCenterView(
    leaf as unknown as WorkspaceLeaf,
    "http://127.0.0.1:43123/",
    new VaultBookStore(vault as any),
    { migrateLegacyFiles: async () => {} } as unknown as VaultAnnotationStore,
    { synthesize: async () => ({ format: "mp3", audio: new ArrayBuffer(0) }) } as any,
  );
  const style = document.createElement("style");
  style.textContent = readFileSync(resolve("styles.css"), "utf8");
  document.head.appendChild(style);
  document.body.appendChild(view.contentEl);
  try {
    await view.onOpen();
    expect(view.contentEl.querySelectorAll("button")).toHaveLength(0);
    expect(view.contentEl.children).toHaveLength(1);
    const frame = view.contentEl.querySelector("iframe")!;
    expect(getComputedStyle(frame).height).toBe("100%");
    frame.dispatchEvent(new Event("load"));
    expect(frame.dataset.readerCenterReady).toBe("true");
    view.setActive(true);
    expect(view.contentEl.querySelector("iframe")).toBe(frame);
  } finally {
    await view.onClose();
    style.remove();
  }
});


it("keeps the mounted runtime alive when its playback lease survives view deactivation", async () => {
  vi.useFakeTimers();
  const vault = {
    getAbstractFileByPath: () => null,
    getFiles: () => [],
    createFolder: async () => {},
  };
  const leaf = { app: { vault, workspace: { activeLeaf: null } } };
  const coordinator = new ReaderPlaybackCoordinator();
  const view = new ReaderCenterView(
    leaf as unknown as WorkspaceLeaf,
    "http://127.0.0.1:43123/",
    new VaultBookStore(vault as any),
    { migrateLegacyFiles: async () => {} } as unknown as VaultAnnotationStore,
    { synthesize: async () => ({ format: "mp3", audio: new ArrayBuffer(0) }) } as any,
    coordinator,
  );
  document.body.appendChild(view.contentEl);

  try {
    await view.onOpen();
    const host = (view as any).host;
    const frame = view.contentEl.querySelector("iframe")!;
    coordinator.setSession(host, playbackSession());

    view.setActive(false);
    vi.advanceTimersByTime(60_000);
    await Promise.resolve();

    expect(view.contentEl.contains(frame)).toBe(true);
    expect(frame.src).not.toBe("about:blank");
  } finally {
    await view.onClose();
  }
});

it('syncs inventory from a relocated reading data root', async () => {
  const {view, sync} = syncFixture(true, '30 Resources/Reader Center');
  await view.syncVaultBooks();
  expect(sync).toHaveBeenCalledOnce();
});
