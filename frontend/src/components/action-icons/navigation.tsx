import { actionIcon } from "./base";

// A half-step of rounding at the tip keeps an arrow crisp at 14px without a sharp join.
const arrow = <path d="M3.5 12h16.7M13 4.8l6.8 6.7a.7.7 0 0 1 0 1L13 19.2" />;
export const ArrowRight = actionIcon("ArrowRight", arrow);
export const ArrowLeft = actionIcon("ArrowLeft", <g transform="rotate(180 12 12)">{arrow}</g>);
export const ArrowDown = actionIcon("ArrowDown", <g transform="rotate(90 12 12)">{arrow}</g>);
export const ArrowUp = actionIcon("ArrowUp", <g transform="rotate(-90 12 12)">{arrow}</g>);
export const ArrowUpRight = actionIcon("ArrowUpRight", <path d="M5.5 18.5 18.3 5.7M6.3 5.5h11.2a1 1 0 0 1 1 1v11.2" />);
export const ArrowLeftRight = actionIcon("ArrowLeftRight", <path d="M3 7.2h17.8m-3.6-3.6 3.6 3.6-3.6 3.6M21 16.8H3.2m3.6-3.6-3.6 3.6 3.6 3.6" />);

const chevron = <path d="m9 5.8 5.6 5.6a.85.85 0 0 1 0 1.2L9 18.2" />;
export const ChevronRight = actionIcon("ChevronRight", chevron);
export const ChevronLeft = actionIcon("ChevronLeft", <g transform="rotate(180 12 12)">{chevron}</g>);
export const ChevronDown = actionIcon("ChevronDown", <g transform="rotate(90 12 12)">{chevron}</g>);
export const ChevronUp = actionIcon("ChevronUp", <g transform="rotate(-90 12 12)">{chevron}</g>);
const enter = <path d="M20.5 4.5v6a4 4 0 0 1-4 4H4m5.1-5.3-5.3 5.3 5.3 5.3" />;
export const CornerDownLeft = actionIcon("CornerDownLeft", enter);
export const CornerDownRight = actionIcon("CornerDownRight", <g transform="translate(24 0) scale(-1 1)">{enter}</g>);
export const Undo2 = actionIcon("Undo2", <path d="M3.4 10.3h10.5a7 7 0 0 1 7 7v1.8M8.8 4.9l-5.4 5.4 5.4 5.4" />);

export const Plus = actionIcon("Plus", <path d="M12 3.8v16.4M3.8 12h16.4" />);
export const Minus = actionIcon("Minus", <path d="M3.8 12h16.4" />);
export const X = actionIcon("X", <path d="m5.7 5.7 12.6 12.6m0-12.6L5.7 18.3" />);
export const Square = actionIcon("Square", <rect x="4.5" y="4.5" width="15" height="15" rx="3.4" />);
export const Check = actionIcon("Check", <path pathLength={1} d="m3.8 12.6 5 5a.7.7 0 0 0 1 0L20.2 6.4" />);
export const Menu = actionIcon("Menu", <path d="M3 6.5h18M3 12h18M3 17.5h12" />);
export const MoreHorizontal = actionIcon("MoreHorizontal", <g fill="currentColor" stroke="none">
  <circle cx="4.5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19.5" cy="12" r="1.8" />
</g>);

export const Search = actionIcon("Search", <>
  <circle cx="10.5" cy="10.5" r="7.4" fill="currentColor" fillOpacity=".055" />
  <path d="m16 16 5.3 5.3" />
</>);
export const SquarePen = actionIcon("SquarePen", <>
  <path d="M11 3.5H7a4 4 0 0 0-4 4V17a4 4 0 0 0 4 4h9.5a4 4 0 0 0 4-4v-4" />
  <path data-icon-part="nib" d="m9.2 11.7 8.3-8.4a2.3 2.3 0 1 1 3.2 3.2l-8.4 8.3-4.1 1Z" fill="currentColor" fillOpacity=".14" />
</>);
export const ExternalLink = actionIcon("ExternalLink", <>
  <path d="M10 4H7.2A4.2 4.2 0 0 0 3 8.2v8.6A4.2 4.2 0 0 0 7.2 21h8.6a4.2 4.2 0 0 0 4.2-4.2V14M11 13l9.8-9.8M13 3h7a1 1 0 0 1 1 1v7" />
</>);
export const Download = actionIcon("Download", <>
  <path data-icon-part="stem" d="M12 2.8v12.6m-5-5 5 5 5-5" />
  <path d="M3 15.5v2.2a3.3 3.3 0 0 0 3.3 3.3h11.4a3.3 3.3 0 0 0 3.3-3.3v-2.2" />
</>);
const rotate = <path d="M20.6 8.5a9 9 0 1 0 .1 6.7M20.6 3v5.5h-5.5" />;
export const RotateCw = actionIcon("RotateCw", rotate);
export const RotateCcw = actionIcon("RotateCcw", <g transform="translate(24 0) scale(-1 1)">{rotate}</g>);
export const RefreshCw = actionIcon("RefreshCw", <>
  <path d="M3.4 8.5a9.3 9.3 0 0 1 17.2 0M20.6 3v5.5h-5.5M20.6 15.5a9.3 9.3 0 0 1-17.2 0M3.4 21v-5.5h5.5" />
</>);

// The tinted edge always identifies the pane being toggled. Only the direction changes.
const panel = <><rect x="2" y="3.5" width="20" height="17" rx="4" /><path d="M15.8 3.5H18a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-2.2Z" stroke="none" fill="currentColor" fillOpacity=".14" /><path d="M15.8 3.8v16.4" /></>;
const open = <>{panel}<path data-icon-part="inward" d="M10.6 8.6 7.2 12l3.4 3.4" /></>;
const close = <>{panel}<path data-icon-part="outward" d="m7.2 8.6 3.4 3.4-3.4 3.4" /></>;
export const PanelRight = actionIcon("PanelRight", panel);
export const PanelRightOpen = actionIcon("PanelRightOpen", open);
export const PanelRightClose = actionIcon("PanelRightClose", close);
export const PanelLeftOpen = actionIcon("PanelLeftOpen", <g transform="translate(24 0) scale(-1 1)">{open}</g>);
export const PanelLeftClose = actionIcon("PanelLeftClose", <g transform="translate(24 0) scale(-1 1)">{close}</g>);
export const Maximize2 = actionIcon("Maximize2", <>
  <path data-icon-part="ne" d="M13.5 3.5h7v7m0-7-6.5 6.5" />
  <path data-icon-part="sw" d="M10.5 20.5h-7v-7m0 7 6.5-6.5" />
</>);
export const Minimize2 = actionIcon("Minimize2", <>
  <path data-icon-part="sw" d="M20.5 9.6h-6.1V3.5m0 6.1 6.1-6.1" />
  <path data-icon-part="ne" d="M3.5 14.4h6.1v6.1m0-6.1-6.1 6.1" />
</>);
