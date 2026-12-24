import React from "react";

interface ReaderOsSidebarProps {
  isLibraryActive: boolean;
  isKnowledgeCenter: boolean;
  onOpenLibrary: () => void;
  onOpenKnowledgeCenter: () => void;
  onOpenSettings: () => void;
}

const ReaderOsSidebar: React.FC<ReaderOsSidebarProps> = ({
  isLibraryActive,
  isKnowledgeCenter,
  onOpenLibrary,
  onOpenKnowledgeCenter,
  onOpenSettings,
}) => (
  <aside className="reader-os-sidebar" aria-label="Reader Center 主导航">
    <div className="reader-os-sidebar-brand">
      <div className="reader-os-sidebar-mark" aria-hidden="true">R</div>
      <div className="reader-os-sidebar-brand-copy">
        <strong>Lucas Reader OS</strong>
        <span>阅读 · 思考 · 构建</span>
      </div>
      <button
        type="button"
        className="reader-os-sidebar-settings"
        aria-label="设置"
        title="设置"
        onClick={onOpenSettings}
      >
        <span className="icon-setting" aria-hidden="true" />
      </button>
    </div>

    <div className="reader-os-sidebar-section-label">Reader Center</div>
    <nav className="reader-os-sidebar-nav" aria-label="Reader Center">
      <button
        type="button"
        className={isLibraryActive ? "is-active" : ""}
        aria-label="书架"
        title="书架"
        aria-current={isLibraryActive ? "page" : undefined}
        onClick={onOpenLibrary}
      >
        <span className="reader-os-sidebar-icon" aria-hidden="true">▤</span>
        <span className="reader-os-sidebar-label">书架</span>
      </button>
      <button
        type="button"
        className={isKnowledgeCenter ? "is-active" : ""}
        aria-label="知识中心"
        title="知识中心"
        aria-current={isKnowledgeCenter ? "page" : undefined}
        onClick={onOpenKnowledgeCenter}
      >
        <span className="reader-os-sidebar-icon" aria-hidden="true">◇</span>
        <span className="reader-os-sidebar-label">知识中心</span>
      </button>
    </nav>

    <div className="reader-os-sidebar-spacer" />
    <div className="reader-os-sidebar-footer">
      <span className="reader-os-sidebar-status-dot" aria-hidden="true" />
      <span className="reader-os-sidebar-label">Reader OS</span>
    </div>
  </aside>
);

export default ReaderOsSidebar;
