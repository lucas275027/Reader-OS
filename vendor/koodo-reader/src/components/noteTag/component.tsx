import React from "react";
import "./noteTag.css";
import { NoteTagProps, NoteTagState } from "./interface";
import DeleteIcon from "../deleteIcon";
import { Trans } from "react-i18next";
import { ConfigService } from "../../assets/lib/kookit-extra-browser.min";

class NoteTag extends React.Component<NoteTagProps, NoteTagState> {
  constructor(props: NoteTagProps) {
    super(props);
    this.state = {
      tagIndex: [],
      isInput: false,
      isEntered: false,
      deleteIndex: -1,
      isShowTags: false,
    };
  }
  componentDidMount() {
    if (this.props.isReading || this.props.isShowPopupNote) {
      this.setState({ tagIndex: this.tagToIndex(this.props.tag) });
    }
  }
  UNSAFE_componentWillReceiveProps(nextProps: NoteTagProps) {
    if (
      (nextProps.isReading || nextProps.isShowPopupNote) &&
      nextProps.tag &&
      this.props.tag !== nextProps.tag
    ) {
      this.setState({ tagIndex: this.tagToIndex(nextProps.tag) });
    }
  }
  tagToIndex = (tag: string[]) => {
    let temp: number[] = [];
    if (!tag) return [];
    for (
      let i = 0;
      i < ConfigService.getAllListConfig("noteTags").length;
      i++
    ) {
      if (tag.indexOf(ConfigService.getAllListConfig("noteTags")[i]) > -1) {
        temp.push(i);
      }
    }
    return temp;
  };
  indextoTag = (tagIndex: number[]) => {
    let temp: any = [];
    for (let i = 0; i < tagIndex.length; i++) {
      temp.push(ConfigService.getAllListConfig("noteTags")[tagIndex[i]]);
    }
    return temp;
  };
  handleChangeTag = (index: number) => {
    let temp: number[] = [...this.state.tagIndex];
    if (this.state.tagIndex.indexOf(index) > -1) {
      temp = [...this.state.tagIndex];
      let indexResult = temp.indexOf(index);
      temp.splice(indexResult, 1);
      this.setState({ tagIndex: temp });
      this.props.handleTag(this.indextoTag(temp));
    } else {
      temp.push(index);
      this.setState({ tagIndex: temp });
      this.props.handleTag(this.indextoTag(temp));
    }
  };
  handleDeleteStandardTag = (tagName: string) => {
    const selectedTags = (this.props.tag || []).filter(
      (tag) => tag !== tagName
    );
    ConfigService.deleteListConfig(tagName, "noteTags");
    this.setState({ tagIndex: this.tagToIndex(selectedTags) }, () => {
      this.forceUpdate();
    });
    this.props.handleTag(selectedTags);
  };
  handleAddTag = (event: any) => {
    this.setState({ isInput: false });
    const tag = event.target.value.trim();
    if (!tag) {
      return;
    }
    ConfigService.setListConfig(tag, "noteTags");
    const selected = [...new Set([...(this.props.tag || []), tag])].slice(0, 10);
    this.setState({ tagIndex: this.tagToIndex(selected) }, () => {
      // Force re-render to update container width
      this.forceUpdate();
    });
    this.props.handleTag(selected);
  };
  handleInput = () => {
    this.setState({ isInput: true }, () => {
      document.getElementById("newTag")?.focus();
    });
  };
  handleShowTags = (bool: boolean) => {
    this.setState({ isShowTags: bool }, () => {
      if (document.querySelector(".card-list-container")) {
        (document.querySelector(".card-list-container") as any)?.setAttribute(
          "style",
          `height:calc(100% - ${
            (document.querySelector(".card-list-container") as any)?.offsetTop
          }px)`
        );
      }
    });
  };

  calculateContainerWidth = () => {
    const noteTags = this.props.isCard
      ? this.props.tag
      : ConfigService.getAllListConfig("noteTags");

    if (!noteTags || noteTags.length === 0) {
      return { minWidth: "100%" };
    }

    // Calculate approximate width based on tag count and average tag length
    const baseWidth = 100; // minimum width
    const tagWidth = 60; // approximate width per tag including margins
    const addButtonWidth = this.props.isCard ? 0 : 30; // width for add button
    const calculatedWidth =
      baseWidth + noteTags.length * tagWidth + addButtonWidth;

    return {
      maxWidth: "100%",
      width: `${Math.max(calculatedWidth, 300)}px`, // ensure minimum width
    };
  };
  render() {
    const renderTag = () => {
      let noteTags = this.props.isCard
        ? this.props.tag
        : ConfigService.getAllListConfig("noteTags");
      return noteTags.map((item: any, index: number) => {
        const isSelected = this.state.tagIndex.indexOf(index) > -1;
        return (
          <li
            key={item}
            className={
              isSelected && !this.props.isCard
                ? "tag-list-item active-tag "
                : "tag-list-item"
            }
          >
            <div
              className="center"
              onClick={() => {
                this.handleChangeTag(index);
              }}
            >
              <Trans>{item}</Trans>
            </div>
            {this.props.isShowPopupNote && !this.props.isCard ? (
              <button
                type="button"
                className="tag-remove-button"
                aria-label={`删除标准标签 ${item}`}
                title="从标准标签列表删除"
                onClick={(event) => {
                  event.stopPropagation();
                  this.handleDeleteStandardTag(item);
                }}
              >
                ×
              </button>
            ) : null}
            <div className="delete-tag-container">
              {isSelected &&
              !this.props.isReading &&
              !this.props.isShowPopupNote &&
              !this.props.isCard ? (
                <DeleteIcon
                  {...({
                    tagName: item,
                    mode: "tags",
                    index: index,
                    handleChangeTag: this.handleChangeTag,
                  } as any)}
                />
              ) : null}
            </div>
          </li>
        );
      });
    };
    return (
      <div className="note-tag-container">
        <ul className="tag-container" style={this.calculateContainerWidth()}>
          <span
            className="tag-title"
            style={{ marginRight: "10px", marginLeft: "0px" }}
          >
            <Trans>Tags</Trans>
          </span>

          <li
            className="tag-list-item-new"
            onClick={() => {
              this.handleInput();
            }}
            style={this.state.isInput ? { width: "80px" } : {}}
          >
            <div className="center">
              {this.state.isInput ? (
                <input
                  type="text"
                  name="newTag"
                  id="newTag"
                  onBlur={(event) => {
                    if (!this.state.isEntered) {
                      this.handleAddTag(event);
                    } else {
                      this.setState({ isEntered: false });
                    }
                  }}
                  onKeyDown={(event: any) => {
                    if (event.key === "Enter") {
                      this.setState({ isEntered: true });
                      this.handleAddTag(event);
                    }
                  }}
                />
              ) : (
                <span className="icon-add"></span>
              )}
            </div>
          </li>
          {renderTag()}
        </ul>
      </div>
    );
  }
}
export default NoteTag;
