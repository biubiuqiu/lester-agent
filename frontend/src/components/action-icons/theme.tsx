import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import { ActivityMark } from "../activity-mark";
import * as Icons from "./index";

// Keep the preset's metrics and interaction states. These slots also cover portalled
// menus, chat disclosures, code blocks and inputs rendered inside Astryx itself.
const slots = {
  close: Icons.X, chevronDown: Icons.ChevronDown, chevronLeft: Icons.ChevronLeft,
  chevronRight: Icons.ChevronRight, chevronsLeft: Icons.ChevronsLeft, chevronsRight: Icons.ChevronsRight,
  check: Icons.Check, success: Icons.CircleCheck, error: Icons.CircleX,
  warning: Icons.AlertTriangle, info: Icons.Info, calendar: Icons.Calendar, clock: Icons.Clock,
  externalLink: Icons.ExternalLink, menu: Icons.Menu, moreHorizontal: Icons.MoreHorizontal,
  search: Icons.Search, upload: Icons.Upload, arrowUp: Icons.ArrowUp, arrowDown: Icons.ArrowDown,
  arrowsUpDown: Icons.ArrowUpDown, funnel: Icons.Filter, eyeSlash: Icons.EyeOff,
  viewColumns: Icons.Columns, copy: Icons.Copy, checkDouble: Icons.CheckCheck, wrench: Icons.Wrench,
  stop: Icons.Square, microphone: Icons.Mic,
};

export const lesterTheme = {
  ...neutralTheme,
  // Astryx owns the accessible status, size and shade of the spinner slot.
  indicators: {
    ...neutralTheme.indicators,
    spinner: () => <ActivityMark className="themed-activity" />,
  },
  icons: {
    ...neutralTheme.icons,
    ...Object.fromEntries(Object.entries(slots).map(([name, Icon]) => [name, <Icon key={name} size="1em" />])),
  },
};
