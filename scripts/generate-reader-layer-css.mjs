import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const contractPath = resolve(scriptRoot, "..", "ui-foundation", "layers.json");
const layerOrder = [
  "base",
  "sticky",
  "header",
  "dropdown",
  "popover",
  "selection",
  "modal",
  "toast",
];

function readContractDocument() {
  const document = JSON.parse(readFileSync(contractPath, "utf8"));
  if (document.schema !== "reader-os.layer-system.v4.1") {
    throw new Error(`Unsupported Reader layer schema: ${String(document.schema)}`);
  }
  return document;
}

export function getReaderLayerContract() {
  const { layers } = readContractDocument();
  const normalized = {};
  let previous = Number.NEGATIVE_INFINITY;
  for (const name of layerOrder) {
    const value = layers?.[name];
    if (!Number.isInteger(value)) {
      throw new Error(`Reader layer ${name} must be an integer.`);
    }
    if (value <= previous) {
      throw new Error(`Reader layer ${name} must be greater than the previous layer.`);
    }
    normalized[name] = value;
    previous = value;
  }
  const extras = Object.keys(layers ?? {}).filter((name) => !layerOrder.includes(name));
  if (extras.length > 0) {
    throw new Error(`Unknown Reader layer names: ${extras.join(", ")}`);
  }
  return normalized;
}

export function generateReaderLayerCss() {
  const contract = getReaderLayerContract();
  const declarations = layerOrder
    .map((name) => `  --ros-layer-${name}: ${contract[name]};`)
    .join("\n");
  return `:root {\n${declarations}\n}\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(generateReaderLayerCss());
}
