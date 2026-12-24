// @ts-nocheck

// Koodo's legacy CRA/Jest transform does not transpile ESM packages from
// node_modules. Production still runs the real Flowstack Brick package; this
// seam only gives component tests a small behavioral stand-in.
jest.mock("@flowstack-ui/brick", () => {
  const React = require("react");

  const createOverlay = () => {
    const Context = React.createContext({
      open: false,
      setOpen: (_next: boolean) => undefined,
    });

    const Root = ({ open, defaultOpen = false, onOpenChange, children }: any) => {
      const [internalOpen, setInternalOpen] = React.useState(defaultOpen);
      const isControlled = typeof open === "boolean";
      const currentOpen = isControlled ? open : internalOpen;
      const setOpen = (next: boolean) => {
        if (!isControlled) setInternalOpen(next);
        onOpenChange?.(next);
      };
      return React.createElement(
        Context.Provider,
        { value: { open: currentOpen, setOpen } },
        children
      );
    };

    const Trigger = ({ asChild, children, onClick, ...props }: any) => {
      const { open, setOpen } = React.useContext(Context);
      const handleClick = (event: any) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(!open);
      };
      if (asChild && React.isValidElement(children)) {
        const childClick = children.props.onClick;
        return React.cloneElement(children, {
          ...props,
          onClick: (event: any) => {
            childClick?.(event);
            handleClick(event);
          },
        });
      }
      return React.createElement(
        "button",
        { type: "button", ...props, onClick: handleClick },
        children
      );
    };

    const Portal = ({ children }: any) =>
      React.createElement(React.Fragment, null, children);

    const Content = ({ children, sideOffset, align, ...props }: any) => {
      const { open } = React.useContext(Context);
      return open ? React.createElement("div", props, children) : null;
    };

    const Item = ({ children, onSelect, value, ...props }: any) => {
      const { setOpen } = React.useContext(Context);
      return React.createElement(
        "button",
        {
          type: "button",
          role: "menuitem",
          ...props,
          onClick: (event: any) => {
            props.onClick?.(event);
            onSelect?.();
            setOpen(false);
          },
        },
        children
      );
    };

    const Pass = ({ children }: any) =>
      React.createElement(React.Fragment, null, children);

    return {
      Context,
      Root,
      Trigger,
      Portal,
      Content,
      Item,
      Sub: Pass,
      SubTrigger: Item,
      SubContent: Pass,
      Separator: () => React.createElement("hr"),
      Group: Pass,
      Label: Pass,
      CheckboxItem: Item,
      RadioGroup: Pass,
      RadioItem: Item,
      ItemIndicator: Pass,
      Leading: Pass,
      ItemLabel: Pass,
      Description: Pass,
      Shortcut: Pass,
      Arrow: () => null,
    };
  };

  const DropdownMenu = createOverlay();
  const Popover = createOverlay();

  const SelectContext = React.createContext({ value: "", setValue: () => undefined });
  const SelectRoot = ({ value = "", onValueChange, children }: any) =>
    React.createElement(
      SelectContext.Provider,
      { value: { value, setValue: onValueChange || (() => undefined) } },
      children
    );
  const SelectTrigger = ({ children, ...props }: any) =>
    React.createElement("button", { type: "button", ...props }, children);
  const SelectValue = ({ children }: any) => {
    const { value } = React.useContext(SelectContext);
    return React.createElement("span", null, children ?? value);
  };
  const SelectItem = ({ value, children, ...props }: any) => {
    const { setValue } = React.useContext(SelectContext);
    return React.createElement(
      "button",
      { type: "button", role: "option", ...props, onClick: () => setValue(value) },
      children
    );
  };
  const Pass = ({ children }: any) => React.createElement(React.Fragment, null, children);

  const ToolbarRoot = ({ children, ariaLabel, ...props }: any) =>
    React.createElement("div", { role: "toolbar", ...props, "aria-label": ariaLabel }, children);
  const ToolbarButton = ({ children, ...props }: any) =>
    React.createElement("button", { type: "button", ...props }, children);

  return {
    DropdownMenu,
    Popover,
    Select: {
      Root: SelectRoot,
      Trigger: SelectTrigger,
      Value: SelectValue,
      Portal: Pass,
      Content: Pass,
      Item: SelectItem,
      Group: Pass,
      Label: Pass,
      Separator: () => React.createElement("hr"),
      ItemIndicator: Pass,
      ScrollUpButton: Pass,
      ScrollDownButton: Pass,
    },
    Slider: {Root: Pass, Track: Pass, Range: Pass, Thumb: ({children}:any)=>React.createElement("span", {role:"slider"}, children)},
    Toolbar: {
      Root: ToolbarRoot,
      Button: ToolbarButton,
      Link: ({ children, ...props }: any) => React.createElement("a", props, children),
      Separator: () => React.createElement("hr"),
      ToggleGroup: Pass,
      ToggleItem: ToolbarButton,
    },
  };
});
