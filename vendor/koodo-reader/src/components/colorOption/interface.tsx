import Note from "../../models/Note";
import { HighlightValue } from "../../utils/common";

export interface ColorProps {
  highlight: HighlightValue;
  noteItem?: Note;
  isEdit: boolean;
  handleHighlight: (value: HighlightValue) => void;
  handleDigest: (value?: HighlightValue) => void;
  onCommit?: (value: HighlightValue) => void | Promise<void>;
}
