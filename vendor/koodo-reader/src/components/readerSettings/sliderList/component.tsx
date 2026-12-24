import React from "react";
import { SliderListProps, SliderListState } from "./interface";
import { NumericPreference } from "../../../reader-ui/reader/NumericPreference";
import { ConfigService } from "../../../assets/lib/kookit-extra-browser.min";
class SliderList extends React.Component<SliderListProps, SliderListState> {
  constructor(props: SliderListProps) {
    super(props);
    this.state = {
      isTyping: false,
      inputValue: "",
      isEntered: false,
      fontSize: ConfigService.getReaderConfig("fontSize") || "17",
      scale: ConfigService.getReaderConfig("scale") || "1",
      letterSpacing: ConfigService.getReaderConfig("letterSpacing") || "0",
      paraSpacing: ConfigService.getReaderConfig("paraSpacing") || "0",
      brightness: ConfigService.getReaderConfig("brightness") || "1",
      margin: ConfigService.getReaderConfig("margin") || "0"
    };
  }
  getClampedValue = (rawValue: string) => {
    const {
      minValue,
      maxValue
    } = this.props.item;
    const parsedValue = parseFloat(rawValue);
    const min = parseFloat(minValue);
    const max = parseFloat(maxValue);
    if (Number.isNaN(parsedValue)) {
      return this.state[this.props.item.mode];
    }
    return Math.min(Math.max(parsedValue, min), max).toString();
  };
  applyValue = (mode: string, nextValue: string) => {
    this.setState(({
      [mode]: nextValue
    } as any));
    ConfigService.setReaderConfig(mode, nextValue);
    if (mode === "scale") {
      this.props.handleScale(nextValue);
    }
    if (mode === "margin") {
      this.props.handleMargin(nextValue);
    }
  };
  handleRest = async mode => {
    this.props.renderBookFunc();
  };
  onValueChange = (event: any, mode: string) => {
    const nextValue = this.getClampedValue(event.target.value);
    event.target.value = nextValue;
    this.setState({
      inputValue: nextValue
    });
    this.applyValue(mode, nextValue);
  };
  onValueInput = (event: any, mode: string) => {
    this.setState(({
      [mode]: event.target.value
    } as any));
  };
  updateValueByStep = (step: number, mode: string, direction: 1 | -1) => {
    this.onValueChange({
      target: {
        value: (parseFloat(this.state[mode]) + step * direction).toString()
      }
    }, mode);
  };
  handleMinus = (step: number, mode: string) => {
    this.updateValueByStep(step, mode, -1);
  };
  handleAdd = (step: number, mode: string) => {
    this.updateValueByStep(step, mode, 1);
  };
  render() {
    const {
      item
    } = this.props;
    return <NumericPreference label={this.props.t(item.title)} value={Number(this.state[item.mode])} min={Number(item.minValue)} max={Number(item.maxValue)} step={Number(item.step)} compact={this.props.compact} onCommit={async value => {
      const next = this.getClampedValue(String(value));
      this.applyValue(item.mode, next);
      await this.props.renderBookFunc();
    }} />;
  }
}
export default SliderList;
