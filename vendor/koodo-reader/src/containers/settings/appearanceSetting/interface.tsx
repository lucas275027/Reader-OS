import { RouteComponentProps } from "react-router-dom";
export interface SettingInfoProps extends RouteComponentProps<any> {
  t: (title: string) => string;
}
export interface SettingInfoState {
  fontListVersion: number;
  fontOptions: {
    label: string;
    value: string;
  }[];
  ttsHighlightStyleType: string;
  ttsHighlightColor: string;
  searchHighlightStyleType: string;
  searchHighlightColor: string;
}
