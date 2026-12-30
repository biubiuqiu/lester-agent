import { actionIcon } from "./base";

// Supplementary controls used by Astryx menus, forms and the chat renderer.
export const ChevronsRight = actionIcon("ChevronsRight", <path d="m5 6 6 6-6 6m8-12 6 6-6 6" />);
export const ChevronsLeft = actionIcon("ChevronsLeft", <path d="m19 6-6 6 6 6M11 6l-6 6 6 6" />);
export const AlertTriangle = actionIcon("AlertTriangle", <>
  <path d="M9.9 4.5a2.4 2.4 0 0 1 4.2 0L22 17.3a2.3 2.3 0 0 1-2 3.4H4a2.3 2.3 0 0 1-2-3.4Z" fill="currentColor" fillOpacity=".07" />
  <path d="M12 9v4" /><circle cx="12" cy="16.8" r="1.1" stroke="none" fill="currentColor" />
</>);
export const Info = actionIcon("Info", <>
  <circle cx="12" cy="12" r="9.5" />
  <path d="M12 11.4v5" /><circle cx="12" cy="7.5" r="1.2" stroke="none" fill="currentColor" />
</>);
export const Calendar = actionIcon("Calendar", <>
  <rect x="2.8" y="4.5" width="18.4" height="16.8" rx="3.5" />
  <path d="M7.6 2.3v4.4m8.8-4.4v4.4M3 10.4h18M7.5 15.5h3.2" />
</>);
export const Clock = actionIcon("Clock", <>
  <circle cx="12" cy="12" r="9.5" /><path d="M12 6.8V12l3.6 2.2" />
</>);
export const Upload = actionIcon("Upload", <path d="M12 15V2.8m-5 5 5-5 5 5M3 15.5v2.2a3.3 3.3 0 0 0 3.3 3.3h11.4a3.3 3.3 0 0 0 3.3-3.3v-2.2" />);
export const ArrowUpDown = actionIcon("ArrowUpDown", <path d="M7.2 21V3.2M3.6 6.8l3.6-3.6 3.6 3.6M16.8 3v17.8m-3.6-3.6 3.6 3.6 3.6-3.6" />);
export const Filter = actionIcon("Filter", <path d="M3.6 3.6h16.8a1.3 1.3 0 0 1 1 2.2l-7.1 8v5.3l-4.6 2v-7.3l-7.1-8a1.3 1.3 0 0 1 1-2.2Z" />);
export const Columns = actionIcon("Columns", <>
  <rect x="2" y="3.5" width="20" height="17" rx="4" />
  <path d="M8.7 3.7v16.6m6.6-16.6v16.6" />
</>);
export const CheckCheck = actionIcon("CheckCheck", <path d="m1.8 12.4 4.6 4.7 9.5-10.2M13 17l9.2-9.9" />);
export const Wrench = actionIcon("Wrench", <path d="M21.1 7.5a6.5 6.5 0 0 1-8.2 7.1l-6.1 6.1a2.5 2.5 0 0 1-3.5-3.5l6.1-6.1a6.5 6.5 0 0 1 7.1-8.2l-4 4 4.6 4.6Z" />);
export const AtSign = actionIcon("AtSign", <>
  <circle cx="12" cy="12" r="4.1" />
  <path d="M16.1 8v5.2c0 4.5 5.6 3.5 5.6-1.2a9.7 9.7 0 1 0-5.4 8.7" />
</>);
export const Paperclip = actionIcon("Paperclip", <path d="m19.4 11.7-8.2 8.2a5.4 5.4 0 0 1-7.6-7.6l9.2-9.2a3.6 3.6 0 0 1 5.1 5.1l-9 9a1.8 1.8 0 0 1-2.5-2.6l7.7-7.7" />);
