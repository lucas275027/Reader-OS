import React from 'react';
const paths: Record<string, React.ReactNode> = {
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12 4 4L19 6" />,
  down: <path d="m6 9 6 6 6-6"/>,
  menu: <path d="M4 6h16 M4 12h16 M4 18h16"/>,
  filter: <path d="M4 6h16 M7 12h10 M10 18h4"/>,
  refresh: <><path d="M20 11a8 8 0 1 0-2 6 M20 5v6h-6"/></>,
  search: <><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></>,
  fullscreen: <path d="M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5"/>,
  previous: <path d="m14 5-7 7 7 7" />,
  external: <><path d="M13 4h7v7 M20 4l-9 9"/><path d="M10 5H5v14h14v-5"/></>,
  next: <path d="m10 5 7 7-7 7" />,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5"/></>,
  moon: <path d="M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z"/>,
  type: <path d="M3 5h18 M12 5v16 M8 21h8"/>,
  spark: <path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/>,
  headphones: <><path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="4" height="9" rx="2"/><rect x="17" y="12" width="4" height="9" rx="2"/></>,
  home: <path d="m3 10 9-7 9 7v10h-6v-6H9v6H3Z" />,
  library: <><rect x="4" y="3" width="16" height="6" rx="1.5" /><rect x="4" y="15" width="16" height="6" rx="1.5" /><path d="M4 12h16" /></>,
  recent: <><circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" /></>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />,
  knowledge: <><path d="m4 20 4-1 12-12-3-3L5 16l-1 4Z M14 7l3 3 M3 22h18" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  settings: <><path d="M19.180 10.210 L21.284 10.530 A9.4 9.4 0 0 1 21.284 13.470 L19.180 13.790 A7.4 7.4 0 0 1 18.343 15.811 L19.605 17.525 A9.4 9.4 0 0 1 17.525 19.605 L15.811 18.343 A7.4 7.4 0 0 1 13.790 19.180 L13.470 21.284 A9.4 9.4 0 0 1 10.530 21.284 L10.210 19.180 A7.4 7.4 0 0 1 8.189 18.343 L6.475 19.605 A9.4 9.4 0 0 1 4.395 17.525 L5.657 15.811 A7.4 7.4 0 0 1 4.820 13.790 L2.716 13.470 A9.4 9.4 0 0 1 2.716 10.530 L4.820 10.210 A7.4 7.4 0 0 1 5.657 8.189 L4.395 6.475 A9.4 9.4 0 0 1 6.475 4.395 L8.189 5.657 A7.4 7.4 0 0 1 10.210 4.820 L10.530 2.716 A9.4 9.4 0 0 1 13.470 2.716 L13.790 4.820 A7.4 7.4 0 0 1 15.811 5.657 L17.525 4.395 A9.4 9.4 0 0 1 19.605 6.475 L18.343 8.189 A7.4 7.4 0 0 1 19.180 10.210Z" /><circle cx="12" cy="12" r="3.2" /></>,
  trash: <><path d="M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  list: <path d="M7 5h14 M7 12h14 M7 19h14 M3 5h.01 M3 12h.01 M3 19h.01" />,
  more: <><circle cx="12" cy="5" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="12" cy="19" r="1" /></>,
  book: <><path d="M3 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H3Z M21 4h-6a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h5Z" /></>
};
export function ReaderIcon({
  name
}: {
  name: string;
}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{paths[name] || paths.book}</svg>;
}
