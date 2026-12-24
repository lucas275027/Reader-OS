import React from "react";
import "../manager/readerUiFoundationV4.css";
import "./readerUiReaderFoundationV4.css";
import "./readerUiReaderLegacyBoundaryV4.css";

export const READER_V3_VISUAL_FIXTURE_QUERY = "readerVisualFixture=reader-v3";
export const READER_V3_VISUAL_DARK_QUERY = "readerVisualTheme=dark";
export const READER_V4_VISUAL_STATES = [
  "reader-v4-floating",
  "reader-v4-drawer",
  "reader-v4-sheet",
  "reader-v4-drawer-long",
  "reader-v4-sheet-long",
] as const;
export type ReaderV4VisualState = (typeof READER_V4_VISUAL_STATES)[number];

export function resolveReaderV4VisualState(): ReaderV4VisualState | null {
  if (typeof window === "undefined") return null;
  const location = `${window.location.search}${window.location.hash}`;
  return (
    READER_V4_VISUAL_STATES.find((state) =>
      location.includes(`readerVisualFixture=${state}`)
    ) || null
  );
}

export function shouldRenderReaderV3VisualFixture(): boolean {
  if (typeof window === "undefined") return false;
  const location = `${window.location.search}${window.location.hash}`;
  return location.includes(READER_V3_VISUAL_FIXTURE_QUERY) || Boolean(resolveReaderV4VisualState());
}

export function resolveReaderV3VisualTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return `${window.location.search}${window.location.hash}`.includes(READER_V3_VISUAL_DARK_QUERY) ? "dark" : "light";
}

const railItems = [["目", "目录"], ["AI", "AI"], ["记", "笔记"], ["听", "朗读"], ["Aa", "外观"], ["•••", "更多"]] as const;
const manualThemes = [["羊皮", "#E9DFC7"], ["护眼", "#DCE8D7"], ["白天", "#FFFDF8"], ["黑夜", "#292725"]] as const;

const visualCss = `
.reader-v3-reader-visual-fixture{position:fixed;inset:0;z-index:280;width:100vw;height:100vh;overflow:hidden;background:var(--ros-v3-bg-app);font-family:-apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.reader-v3-reader-visual-fixture .viewer{position:relative;width:100%;height:100%;overflow:hidden;color:var(--ros-v3-text-primary);background:radial-gradient(circle at 18% 2%,rgba(122,145,137,.055),transparent 30%),var(--ros-v3-bg-app)}
.reader-v3-fixture-book-stage{position:absolute;inset:78px 76px 64px;display:grid;place-items:center;overflow:hidden;border-radius:24px;background:color-mix(in srgb,var(--ros-v3-bg-app) 90%,var(--ros-v3-surface-solid))}
.reader-v3-fixture-book-spread{display:grid;grid-template-columns:1fr 1fr;width:min(1000px,calc(100vw - 300px));height:min(690px,calc(100vh - 150px));min-height:560px;overflow:hidden;border:1px solid var(--ros-v3-line-soft);border-radius:18px;background:#fffdf8;box-shadow:0 2px 4px rgba(69,53,38,.07),0 24px 64px rgba(69,53,38,.12)}
.reader-v3-fixture-book-page{position:relative;box-sizing:border-box;padding:70px 62px 56px;overflow:hidden;background:#fffdf8;color:#2b2723;box-shadow:inset -1px 0 rgba(58,46,35,.075)}
.reader-v3-fixture-page-kicker{display:block;margin-bottom:22px;color:#8a8178;font-size:12px;letter-spacing:.12em}
.reader-v3-fixture-book-page h1,.reader-v3-fixture-book-page h2{max-width:360px;margin:0 0 28px;color:inherit;font-family:"Songti SC","STSong",Georgia,serif;font-size:25px;line-height:1.48;font-weight:650}
.reader-v3-fixture-book-page p{margin:0 0 22px;color:inherit;font-family:"Songti SC","STSong",Georgia,serif;font-size:15px;line-height:2;text-align:justify}
.reader-v3-fixture-book-page blockquote,.reader-v3-fixture-reading-note{margin:30px 0 0;padding:16px 18px;border-left:2px solid var(--ros-v3-brand);border-radius:0 10px 10px 0;background:rgba(199,43,35,.045);color:#665d54;font-family:"Songti SC","STSong",Georgia,serif;font-size:14px;line-height:1.9}
.reader-v3-fixture-reading-note span{display:block;margin-bottom:6px;color:var(--ros-v3-brand);font:10px -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.reader-v3-fixture-page-number{position:absolute;bottom:28px;left:0;right:0;color:#9d958d;font-size:11px;text-align:center}
.reader-v3-reader-visual-fixture .reader-center-reading-header{position:absolute;z-index:32;top:18px;left:28px;right:28px;display:grid;grid-template-columns:180px minmax(0,1fr) 180px;align-items:center;min-height:44px}
.reader-v3-reader-visual-fixture .reader-center-library-button,.reader-v3-reader-visual-fixture .reader-center-reading-header-actions button{height:36px;padding:0 12px;border:0;background:transparent;color:var(--ros-v3-text-secondary);font:inherit}
.reader-v3-fixture-reading-meta{justify-self:center;display:flex;align-items:baseline;gap:10px}.reader-center-reading-header-actions{justify-self:end;display:flex;gap:4px}
.reader-v3-reader-visual-fixture .reader-center-quick-menu{position:absolute;z-index:46;top:50%;right:24px;display:flex;flex-direction:column;gap:4px;width:58px;padding:8px 6px;transform:translateY(-50%);background:color-mix(in srgb,var(--ros-v3-glass) 92%,transparent)!important;box-shadow:var(--ros-v3-shadow-float);backdrop-filter:blur(24px)}
.reader-v3-reader-visual-fixture .reader-center-quick-menu-item{display:grid;place-items:center;gap:2px;width:46px;min-height:49px;padding:6px 2px;border:0;background:transparent;color:var(--ros-v3-text-secondary);font:inherit}.reader-v3-reader-visual-fixture .reader-center-quick-menu-item small{font-size:9px}.reader-v3-reader-visual-fixture .reader-center-quick-menu-item.is-active{background:var(--ros-v3-brand-soft);color:var(--ros-v3-brand)}
.reader-v3-reader-visual-fixture .reader-center-context-panel{overflow:hidden;border-radius:20px;box-shadow:var(--ros-v3-shadow-float)}
.reader-v3-reader-visual-fixture .reader-center-context-panel-header{display:flex;align-items:center;justify-content:space-between;min-height:72px;padding:14px 18px 12px 20px;background:transparent}.reader-v3-fixture-panel-eyebrow{display:block;color:var(--ros-v3-text-tertiary);font-size:9px;letter-spacing:.13em}.reader-v3-reader-visual-fixture .reader-center-context-panel-header h2{margin:2px 0 0;font-size:19px}
.reader-v3-reader-visual-fixture .reader-center-context-panel-close{width:32px;height:32px;border:0;background:transparent;font-size:20px}.reader-v3-reader-visual-fixture .reader-center-context-panel-body{height:calc(100% - 72px);box-sizing:border-box;padding:8px 18px 18px;overflow:hidden;background:transparent}
.reader-v3-fixture-appearance-section{padding:18px 2px 20px;border-bottom:1px solid var(--ros-v3-line-soft)}.reader-v3-fixture-section-heading{display:flex;justify-content:space-between;margin-bottom:14px}.reader-v3-fixture-section-heading span{color:var(--ros-v3-text-tertiary);font-size:10px}
.reader-v3-fixture-follow-theme{display:flex;align-items:center;gap:11px;width:100%;padding:12px;border:1px solid color-mix(in srgb,var(--ros-v3-brand) 24%,var(--ros-v3-line-soft));border-radius:12px;background:var(--ros-v3-brand-soft);color:var(--ros-v3-text-primary);text-align:left}.reader-v3-fixture-follow-check{display:grid;place-items:center;width:24px;height:24px;border-radius:8px;background:var(--ros-v3-brand);color:#fff}.reader-v3-fixture-follow-theme strong,.reader-v3-fixture-follow-theme small{display:block}.reader-v3-fixture-follow-theme small{margin-top:2px;color:var(--ros-v3-text-secondary);font-size:10px}
.reader-v3-fixture-manual-themes{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;margin-top:11px}.reader-v3-fixture-manual-themes button{display:grid;place-items:center;gap:5px;min-height:54px;border:1px solid var(--ros-v3-line-soft);border-radius:10px;background:color-mix(in srgb,var(--ros-v3-surface-solid) 72%,transparent);color:var(--ros-v3-text-secondary);font:9px inherit}.reader-v3-fixture-manual-themes i{width:20px;height:20px;border-radius:999px}.reader-v3-fixture-theme-hint{margin:10px 1px 0;color:var(--ros-v3-text-tertiary);font-size:9px}
.reader-v3-fixture-control-row{display:flex;align-items:center;min-height:44px;border-bottom:1px solid var(--ros-v3-line-soft);font-size:11px}.reader-v3-fixture-control-row>span{width:78px}.reader-v3-fixture-stepper{margin-left:auto;display:flex;align-items:center;gap:10px;height:30px;padding:0 5px;border:1px solid var(--ros-v3-line-soft);border-radius:9px}.reader-v3-fixture-stepper button{border:0;background:transparent;color:var(--ros-v3-text-secondary)}
.reader-v3-fixture-control-row.is-slider>i{position:relative;flex:1;height:3px;margin:0 11px;overflow:hidden;border-radius:999px;background:var(--ros-v3-line-strong)}.reader-v3-fixture-control-row.is-slider b{position:absolute;inset:0 auto 0 0;background:var(--ros-v3-brand)}.reader-v3-fixture-control-row.is-slider small{width:28px;color:var(--ros-v3-text-tertiary);font-size:9px;text-align:right}
.reader-v3-fixture-follow-status{display:flex;align-items:center;gap:8px;padding-top:16px;color:var(--ros-v3-text-secondary);font-size:9px}.reader-v3-fixture-follow-status>i{width:6px;height:6px;border-radius:999px;background:var(--ros-v3-brand)}.reader-v3-fixture-follow-status strong{color:var(--ros-v3-text-primary)}
.reader-v3-reader-visual-fixture .previous-chapter-single-container,.reader-v3-reader-visual-fixture .next-chapter-single-container{position:absolute;z-index:34;top:50%;display:grid;place-items:center;width:42px;height:56px;padding:0;border-radius:14px;transform:translateY(-50%);font-size:28px}.reader-v3-reader-visual-fixture .previous-chapter-single-container{left:26px}.reader-v3-reader-visual-fixture .next-chapter-single-container{right:94px}
.reader-v3-reader-visual-fixture .reader-center-passive-progress{position:absolute;z-index:36;left:50%;bottom:17px;display:flex;align-items:center;gap:8px;min-width:132px;height:32px;padding:0 12px;transform:translateX(-50%);background:color-mix(in srgb,var(--ros-v3-glass) 90%,transparent);backdrop-filter:blur(18px)}.reader-v3-reader-visual-fixture .reader-center-passive-progress i{flex:1;height:2px;border-radius:999px;background:linear-gradient(90deg,var(--ros-v3-brand) 68%,var(--ros-v3-line-strong) 68%)}
.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"]{background:radial-gradient(circle at 18% 2%,rgba(112,133,127,.07),transparent 30%),var(--ros-v3-bg-app)}.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"] .reader-v3-fixture-book-stage{background:color-mix(in srgb,var(--ros-v3-bg-app) 92%,black)}.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"] .reader-v3-fixture-book-spread,.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"] .reader-v3-fixture-book-page{background:#242321;color:#e9e4dd;border-color:rgba(246,238,228,.08);box-shadow:0 24px 64px rgba(0,0,0,.34)}.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"] .reader-v3-fixture-page-kicker,.reader-v3-reader-visual-fixture .viewer[data-reader-ui-theme="dark"] .reader-v3-fixture-page-number{color:#8f8981}
`;

const responsiveVisualCss = `
@media (max-width:880px){.reader-v3-reader-visual-fixture .reader-center-reading-header{left:16px;right:16px;grid-template-columns:112px minmax(0,1fr) 112px}.reader-v3-fixture-reading-meta{min-width:0;overflow:hidden;gap:6px}.reader-v3-fixture-reading-meta .reader-center-chapter-label,.reader-v3-fixture-reading-meta .reader-center-page-control-label{display:none}.reader-v3-fixture-book-stage{inset:70px 78px 54px 18px}.reader-v3-fixture-book-spread{grid-template-columns:1fr;width:min(520px,calc(100vw - 120px));height:min(730px,calc(100vh - 130px));min-height:0}.reader-v3-fixture-book-page{padding:52px 44px 48px}.reader-v3-fixture-book-page:nth-child(2){display:none}.reader-v3-reader-visual-fixture .reader-center-quick-menu{right:10px}.reader-v3-reader-visual-fixture .next-chapter-single-container{right:72px}}
`;

const ReaderVisualFixture: React.FC = () => {
  const theme = resolveReaderV3VisualTheme();
  const isDark = theme === "dark";
  const visualState = resolveReaderV4VisualState();
  const presentation = visualState?.includes("sheet")
    ? "sheet"
    : visualState?.includes("drawer")
      ? "drawer"
      : "floating";
  const hasLongPanelContent = visualState?.endsWith("-long") || false;
  return (
    <div
      className="reader-v3-visual-fixture reader-v3-reader-visual-fixture"
      data-reader-visual-state={visualState || "reader-v3"}
    >
      <style>{visualCss}</style>
      <style>{responsiveVisualCss}</style>
      <main className="viewer" data-reader-ui-theme={theme} data-reader-content-theme="follow">
        {/* EXISTING BOOK RENDERER / IMMUTABLE — visual evidence only; production layout is untouched. */}
        <section className="reader-v3-fixture-book-stage" aria-label="现有阅读器书页区域">
          <div className="reader-v3-fixture-book-spread">
            <article className="reader-v3-fixture-book-page">
              <span className="reader-v3-fixture-page-kicker">第二章 · 定义问题</span><h1>真正的解题，始于把问题定义正确</h1>
              <p>面对复杂问题，第一步不是立刻寻找答案，而是先识别问题的边界、关键假设与因果关系。当问题被准确描述之后，后续的拆解、验证与表达才真正有意义。</p>
              <p>结构化思考的价值，不是把内容机械地分成几块，而是建立一条可以验证、可以沟通、也可以持续修正的思考路径。</p>
              <blockquote>好的问题定义，会把原本模糊的复杂度，转化为一组可以逐步验证的判断。</blockquote><span className="reader-v3-fixture-page-number">42</span>
            </article>
            <article className="reader-v3-fixture-book-page">
              <span className="reader-v3-fixture-page-kicker">结构化战略思维</span><h2>从答案驱动，转向假设驱动</h2>
              <p>一个可用的假设必须能够被证伪。它不是提前宣布答案，而是帮助我们把有限的注意力集中到最值得验证的关键变量上。</p>
              <p>专业判断并不来自“知道得更多”，而来自能否持续把经验抽象成条件、变量和判断规则，再迁移到新的问题环境中。</p>
              <div className="reader-v3-fixture-reading-note"><span>阅读提示</span><strong>先建立判断，再主动寻找反例。</strong></div><span className="reader-v3-fixture-page-number">43</span>
            </article>
          </div>
        </section>

        <header className="reader-center-reading-header">
          <button className="reader-center-library-button" type="button">← 书架</button>
          <div className="reader-v3-fixture-reading-meta"><span className="reader-center-chapter-label">第二章</span><strong className="reader-center-reading-title">麦肯锡结构化战略思维</strong><span className="reader-center-page-control-label">定义问题</span></div>
          <div className="reader-center-reading-header-actions"><button type="button">搜索</button><button type="button">全屏</button></div>
        </header>

        {presentation !== "floating" && (
          <button type="button" className="reader-center-context-scrim" aria-label="关闭阅读面板" />
        )}

        <nav className="reader-center-quick-menu" aria-label="阅读快捷工具">
          {railItems.map(([icon, label]) => <button key={label} type="button" className={`reader-center-quick-menu-item${label === "外观" ? " is-active" : ""}`} aria-label={label}><span>{icon}</span><small>{label}</small></button>)}
        </nav>

        <aside
          className="reader-center-context-panel reader-v3-fixture-appearance-panel"
          data-reader-context-presentation={presentation}
          aria-label="外观"
        >
          <header className="reader-center-context-panel-header"><div><span className="reader-v3-fixture-panel-eyebrow">APPEARANCE</span><h2>外观</h2></div><button className="reader-center-context-panel-close" type="button">×</button></header>
          <div className="reader-center-context-panel-body">
            <section className="reader-v3-fixture-appearance-section">
              <div className="reader-v3-fixture-section-heading"><strong>阅读主题</strong><span>{isDark ? "Dark" : "Light"}</span></div>
              <button className="reader-v3-fixture-follow-theme is-selected" type="button"><span className="reader-v3-fixture-follow-check">✓</span><span><strong>跟随 Reader OS</strong><small>Light / Dark 自动同步，推荐</small></span></button>
              <div className="reader-v3-fixture-manual-themes">{manualThemes.map(([label, color]) => <button key={label} type="button"><i style={{ background: color }} /><span>{label}</span></button>)}</div>
              <p className="reader-v3-fixture-theme-hint">手动选择主题时，手动设置始终优先。</p>
            </section>
            <section className="reader-v3-fixture-appearance-section">
              <div className="reader-v3-fixture-section-heading"><strong>阅读设置</strong><span>当前书籍</span></div>
              <div className="reader-v3-fixture-control-row"><span>字号</span><div className="reader-v3-fixture-stepper"><button type="button">−</button><strong>16</strong><button type="button">＋</button></div></div>
              <div className="reader-v3-fixture-control-row is-slider"><span>行距</span><i><b style={{ width: "54%" }} /></i><small>默认</small></div>
              <div className="reader-v3-fixture-control-row is-slider"><span>页面宽度</span><i><b style={{ width: "62%" }} /></i><small>默认</small></div>
            </section>
            {hasLongPanelContent && (
              <section className="reader-v4-fixture-long-content" aria-label="长内容面板测试">
                <h3>长内容滚动验证</h3>
                <p>这一状态用于验证 Drawer 与 Sheet 在真实共享面板结构中只有面板正文滚动，不让页面主体重新参与布局。</p>
                <p>目录、笔记、AI 与外观共用同一个 context surface；内容高度变化时，关闭按钮和标题仍应保持可达。</p>
                <p>窄窗口下，面板应成为明确的焦点平面；正文留在遮罩后方，不与面板争夺阅读层级。</p>
                <p>最后一段确保内容超过一屏，从而验证 overscroll containment、底部可达性以及滚动边界。</p>
              </section>
            )}
            <footer className="reader-v3-fixture-follow-status"><i /><span>当前阅读区域正在<strong>跟随 Reader OS {isDark ? "Dark" : "Light"}</strong></span></footer>
          </div>
        </aside>

        <button type="button" className="previous-chapter-single-container">‹</button><button type="button" className="next-chapter-single-container">›</button>
        <button type="button" className="reader-center-passive-progress"><span>68%</span><i /><small>42 / 61</small></button>
      </main>
    </div>
  );
};

export default ReaderVisualFixture;
