import React from "react";
import { READER_CENTER_PRODUCT } from "../../../constants/readerCenterProduct";

const SOURCE_URLS = [
  "https://github.com/koodo-reader/koodo-reader",
  "https://github.com/koodo-reader/kookit",
];

const OpenSourceSetting = () => (
  <div style={{ lineHeight: 1.6, padding: "0 10px 24px" }}>
    <div className="setting-dialog-new-title">{READER_CENTER_PRODUCT.name}</div>
    <p>
      {READER_CENTER_PRODUCT.name} reuses and adapts open-source reading components under the
      GNU Affero General Public License, version 3.
    </p>
    <p>
      This program is distributed in the hope that it will be useful, but
      WITHOUT ANY WARRANTY; without even the implied warranty of
      MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
    </p>
    <p>Upstream source code (select and copy if needed):</p>
    {SOURCE_URLS.map((url) => (
      <div key={url} style={{ userSelect: "text", wordBreak: "break-all" }}>
        <code>{url}</code>
      </div>
    ))}
  </div>
);

export default OpenSourceSetting;
