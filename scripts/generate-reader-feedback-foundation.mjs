import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { getReaderLayerContract } from "./generate-reader-layer-css.mjs";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const contractPath = resolve(scriptRoot, "..", "ui-foundation", "feedback.json");

function readFeedbackDocument() {
  const document = JSON.parse(readFileSync(contractPath, "utf8"));
  if (document.schema !== "reader-os.feedback-foundation.v4.1") {
    throw new Error(`Unsupported Reader feedback schema: ${String(document.schema)}`);
  }
  return document;
}

export function getReaderFeedbackContract() {
  const document = readFeedbackDocument();
  const layers = getReaderLayerContract();
  if (!(document.layer in layers) || document.layer !== "toast") {
    throw new Error("Reader feedback must consume the formal toast layer.");
  }
  if (document.position !== "bottom-center") {
    throw new Error("Reader feedback position must be bottom-center.");
  }
  for (const name of ["info", "success", "error"]) {
    const value = document.duration?.[name];
    if (!Number.isInteger(value) || value <= 0) {
      throw new Error(`Reader feedback duration.${name} must be a positive integer.`);
    }
  }
  const expected = {
    info: ["status", "polite"],
    success: ["status", "polite"],
    error: ["alert", "assertive"],
    loading: ["status", "polite"],
  };
  for (const [name, [role, live]] of Object.entries(expected)) {
    const variant = document.variants?.[name];
    if (variant?.role !== role || variant?.live !== live) {
      throw new Error(`Reader feedback ${name} accessibility contract is invalid.`);
    }
  }
  return {
    layer: document.layer,
    position: document.position,
    duration: { ...document.duration },
    variants: Object.fromEntries(
      Object.entries(document.variants).map(([key, value]) => [key, { ...value }]),
    ),
  };
}

export function generateReaderFeedbackCss() {
  return `.ros-feedback-host {\n  z-index: var(--ros-layer-toast);\n  pointer-events: none;\n}\n\n.ros-feedback-toast {\n  max-width: min(420px, calc(100vw - 32px));\n  border: 1px solid var(--ros-border-soft, var(--background-modifier-border));\n  border-radius: 10px;\n  background: var(--ros-surface-1, var(--background-primary));\n  color: var(--text-normal);\n  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.2);\n  pointer-events: auto;\n  overflow-wrap: anywhere;\n}\n`;
}

export function generateReaderFeedbackRuntimeSource() {
  const contract = getReaderFeedbackContract();
  const serializedVariants = JSON.stringify(contract.variants);
  const serializedDuration = JSON.stringify(contract.duration);
  return `import React, { useEffect } from "react";\nimport toast, { Toaster } from "react-hot-toast";\n\nconst feedbackVariants = ${serializedVariants} as const;\nconst feedbackDuration = ${serializedDuration} as const;\n\ntype FeedbackKind = keyof typeof feedbackVariants;\ntype FeedbackOptions = Record<string, any>;\n\nfunction optionsFor(kind: FeedbackKind, options: FeedbackOptions = {}) {\n  const accessibility = feedbackVariants[kind];\n  const duration = kind === "loading" ? undefined : feedbackDuration[kind];\n  const {\n    ariaProps: callerAriaProps,\n    className: callerClassName,\n    duration: _callerDuration,\n    ...restOptions\n  } = options;\n  return {\n    ...restOptions,\n    ...(duration ? { duration } : {}),\n    className: ["ros-feedback-toast", callerClassName].filter(Boolean).join(" "),\n    ariaProps: {\n      ...(callerAriaProps ?? {}),\n      role: accessibility.role,\n      "aria-live": accessibility.live,\n    },\n  };\n}\n\nconst info = (message: any, options: FeedbackOptions = {}) =>\n  toast(message, optionsFor("info", options));\n\nexport const readerFeedback: any = info;\nreaderFeedback.success = (message: any, options: FeedbackOptions = {}) =>\n  toast.success(message, optionsFor("success", options));\nreaderFeedback.error = (message: any, options: FeedbackOptions = {}) =>\n  toast.error(message, optionsFor("error", options));\nreaderFeedback.loading = (message: any, options: FeedbackOptions = {}) =>\n  toast.loading(message, optionsFor("loading", options));\nreaderFeedback.dismiss = toast.dismiss;\nreaderFeedback.remove = toast.remove;\nreaderFeedback.custom = toast.custom;\nreaderFeedback.promise = toast.promise;\n\nexport function ReaderFeedbackHost() {\n  useEffect(() => {\n    if (typeof document === "undefined") return;\n    const onKeyDown = (event: KeyboardEvent) => {\n      if (event.key !== "Escape" || event.defaultPrevented) return;\n      toast.dismiss();\n    };\n    document.addEventListener("keydown", onKeyDown);\n    return () => document.removeEventListener("keydown", onKeyDown);\n  }, []);\n\n  return (\n    <Toaster\n      position=${JSON.stringify(contract.position)}\n      containerClassName="ros-feedback-host"\n      containerStyle={{ zIndex: "var(--ros-layer-toast)" }}\n      toastOptions={{\n        className: "ros-feedback-toast",\n        style: {\n          background: "var(--ros-surface-1, var(--background-primary))",\n          color: "var(--text-normal)",\n          border: "1px solid var(--ros-border-soft, var(--background-modifier-border))",\n          maxWidth: "min(420px, calc(100vw - 32px))",\n          wordBreak: "break-word",\n          whiteSpace: "normal",\n          overflowWrap: "anywhere",\n        },\n      }}\n    />\n  );\n}\n\nexport default readerFeedback;\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(generateReaderFeedbackCss());
}
