import React from "react";
import "./colorOption.css";
import { ColorProps } from "./interface";
import {
  ConfigService,
  HighlightUtil,
  KookitConfig,
} from "../../assets/lib/kookit-extra-browser.min";

class ColorOption extends React.Component<ColorProps> {
  highlightUtil: any;
  constructor(props: ColorProps) {
    super(props);
    this.highlightUtil = new HighlightUtil(ConfigService);
  }

  commitHighlight = (value: { styleType: string; color: string }) => {
    this.props.handleHighlight(value);
    this.highlightUtil.saveNoteHighlightValue(value);
    void this.props.onCommit?.(value);
    if (!this.props.isEdit) {
      this.props.handleDigest(value);
    }
  };

  handleStyleType = (styleType: string) => {
    const color = KookitConfig.HighlightPresetColors[styleType][0];
    const value = { styleType, color };
    this.commitHighlight(value);
  };

  handlePresetColor = (index: number) => {
    const styleType = this.props.noteItem?.color
      ? this.highlightUtil.getHighlightValue(this.props.noteItem.color).styleType
      : this.props.highlight.styleType;
    const color = KookitConfig.HighlightPresetColors[styleType][index];
    const value = { styleType, color };
    this.commitHighlight(value);
  };

  render() {
    const activeHighlight = this.props.noteItem?.color
      ? this.highlightUtil.getHighlightValue(this.props.noteItem.color)
      : this.props.highlight;
    const { styleType, color } = activeHighlight;
    const presetColors = KookitConfig.HighlightPresetColors[styleType];

    return (
      <div
        className={
          this.props.isEdit
            ? "color-option-container color-option-container-edit"
            : "color-option-container"
        }
      >
        <ul className="note-highlight-style-tabs">
          {KookitConfig.HighlightStyleTypes.map((item, index) => {
            const previewColor =
              item.value === styleType
                ? color
                : KookitConfig.HighlightPresetColors[item.value][0];
            return (
              <li
                key={item.value}
                className={
                  styleType === item.value
                    ? "note-highlight-style-tab active-note-highlight-tab"
                    : "note-highlight-style-tab"
                }
                style={
                  styleType === item.value
                    ? { borderColor: "currentColor" }
                    : {}
                }
              >
                <button
                  type="button"
                  className="note-highlight-style-control"
                  aria-label={item.value === "handdrawn" ? "手绘线" : `划线样式 ${index + 1}`}
                  title={({background:"背景高亮",underline:"下划线",strikethrough:"删除线",wavy:"波浪线",handdrawn:"手绘线"} as Record<string,string>)[item.value] || item.label}
                  aria-pressed={styleType === item.value}
                  onClick={() => this.handleStyleType(item.value)}
                >
                  <span
                    className="note-highlight-style-preview"
                    style={{
                      ...this.highlightUtil.buildHighlightPreviewStyle(
                        item.value,
                        previewColor
                      ),
                      ...(item.value === "background"
                        ? { borderRadius: "50%" }
                        : {}),
                    }}
                  >
                    Aa
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <ul className="note-highlight-color-container">
          {presetColors.map((presetColor, index) => (
            <li
              key={presetColor}
              className={
                presetColors.indexOf(color) === index
                  ? "note-highlight-color-item active-note-highlight-color"
                  : "note-highlight-color-item"
              }
            >
              <button
                type="button"
                className="note-highlight-color-control"
                aria-label={`划线颜色 ${index + 1}`}
                aria-pressed={presetColors.indexOf(color) === index}
                style={{ backgroundColor: presetColor }}
                onClick={() => this.handlePresetColor(index)}
              />
            </li>
          ))}
        </ul>
      </div>
    );
  }
}

export default ColorOption;
