import { actionIcon } from "./base";

const ring = <circle cx="12" cy="12" r="9.5" />;
const tick = <path d="m7.9 12 2.8 2.8 5.6-5.9" />;
const shield = <path d="M11.1 2.7c.6-.3 1.2-.3 1.8 0 2 1.1 4 1.9 6.1 2.4a1.7 1.7 0 0 1 1.3 1.7v4c0 5.1-3 8.3-7.5 10.6a1.9 1.9 0 0 1-1.6 0C6.7 19.1 3.7 15.9 3.7 10.8v-4A1.7 1.7 0 0 1 5 5.1c2.1-.5 4.1-1.3 6.1-2.4Z" fill="currentColor" fillOpacity=".08" />;

export const Activity = actionIcon("Activity",
  <path d="M2 12.5h3.6c.8 0 1.1-.3 1.4-1l2.6-7.7 4.7 16.4 2.7-7.7c.3-.7.6-1 1.4-1H22" />,
);

export const Brain = actionIcon("Brain", <>
  <path d="M12 5.7a3.2 3.2 0 0 0-6.4.2A4.1 4.1 0 0 0 3.3 12a4.3 4.3 0 0 0 1.6 6.3 3.6 3.6 0 0 0 7.1-.4Zm0 0a3.2 3.2 0 0 1 6.4.2 4.1 4.1 0 0 1 2.3 6.1 4.3 4.3 0 0 1-1.6 6.3 3.6 3.6 0 0 1-7.1-.4" />
  <path d="M5.6 5.9a3.5 3.5 0 0 0 2 3.2M4.9 18.3a3.5 3.5 0 0 1 2.3-3.9M18.4 5.9a3.5 3.5 0 0 1-2 3.2m2.7 9.2a3.5 3.5 0 0 0-2.3-3.9" />
</>);

export const CircleCheck = actionIcon("CircleCheck", <>{ring}{tick}</>);

export const CircleX = actionIcon("CircleX", <>
  {ring}
  <path d="m9 9 6 6m0-6-6 6" />
</>);

export const Cpu = actionIcon("Cpu", <>
  <rect x="5" y="5" width="14" height="14" rx="3.3" />
  <rect x="9" y="9" width="6" height="6" rx="1.4" fill="currentColor" fillOpacity=".12" />
  <path d="M9 2v3m6-3v3m4 4h3m-3 6h3M9 19v3m6-3v3M2 9h3m-3 6h3" />
</>);

export const GripVertical = actionIcon("GripVertical",
  <g fill="currentColor" stroke="none">
    <circle cx="9" cy="5" r="1.55" /><circle cx="15" cy="5" r="1.55" />
    <circle cx="9" cy="12" r="1.55" /><circle cx="15" cy="12" r="1.55" />
    <circle cx="9" cy="19" r="1.55" /><circle cx="15" cy="19" r="1.55" />
  </g>,
);

export const HelpCircle = actionIcon("HelpCircle", <>
  {ring}
  <path d="M9.2 9.1a2.8 2.8 0 0 1 2.9-2.2c1.7 0 2.9 1 2.9 2.4 0 2.2-3 2.2-3 4" />
  <circle cx="12" cy="17" r="1.15" fill="currentColor" stroke="none" />
</>);

export const LockKeyhole = actionIcon("LockKeyhole", <>
  <path d="M7.5 9.5V7a4.5 4.5 0 0 1 9 0v2.5" />
  <rect x="3.7" y="9.5" width="16.6" height="11.8" rx="3.1" fill="currentColor" fillOpacity=".08" />
  <path d="M12 14.2v2.4" />
</>);

export const LogOut = actionIcon("LogOut", <>
  <path d="M12.2 4.3c-.6-.7-1.5-1.1-2.7-1.1H6.8c-2.3 0-3.6 1.3-3.6 3.6v10.4c0 2.3 1.3 3.6 3.6 3.6h2.7c1.2 0 2.1-.4 2.7-1.1" />
  <path d="M9 12h12m-4.7-4.7L21 12l-4.7 4.7" />
</>);

export const Mail = actionIcon("Mail", <>
  <rect x="2.3" y="4.5" width="19.4" height="15" rx="3.5" />
  <path d="m2.9 6.3 7.2 5.6a3.1 3.1 0 0 0 3.8 0l7.2-5.6" />
</>);

export const Mic = actionIcon("Mic", <>
  <rect x="8.5" y="2.2" width="7" height="11.2" rx="3.5" fill="currentColor" fillOpacity=".1" />
  <path d="M4.5 9.9a7.5 7.5 0 0 0 15 0M12 17.4v4M8.8 21.4h6.4" />
</>);

export const Pause = actionIcon("Pause", <>
  <rect x="5.5" y="4" width="4.5" height="16" rx="1.5" fill="currentColor" stroke="none" />
  <rect x="14" y="4" width="4.5" height="16" rx="1.5" fill="currentColor" stroke="none" />
</>);

export const Play = actionIcon("Play",
  <path d="M5.8 5.5a1.9 1.9 0 0 1 2.9-1.6l11 6.5a1.9 1.9 0 0 1 0 3.2l-11 6.5a1.9 1.9 0 0 1-2.9-1.6Z" fill="currentColor" stroke="none" />,
);

export const Settings = actionIcon("Settings", <>
  <path d="M10.8 2.4h2.4q1.1 0 1.4 1.3l.2.6c.3 1.1 1.4 1.7 2.5 1.4l.7-.2q1.1-.3 1.7.7l1.2 2q.6 1-.3 1.8l-.6.6a2 2 0 0 0 0 2.8l.6.6q.9.8.3 1.8l-1.2 2q-.6 1-1.7.7l-.7-.2c-1.1-.3-2.2.3-2.5 1.4l-.2.6q-.3 1.3-1.4 1.3h-2.4q-1.1 0-1.4-1.3l-.2-.6c-.3-1.1-1.4-1.7-2.5-1.4l-.7.2q-1.1.3-1.7-.7l-1.2-2q-.6-1 .3-1.8l.6-.6a2 2 0 0 0 0-2.8l-.6-.6q-.9-.8-.3-1.8l1.2-2q.6-1 1.7-.7l.7.2c1.1.3 2.2-.3 2.5-1.4l.2-.6q.3-1.3 1.4-1.3Z" />
  <circle cx="12" cy="12" r="3.1" />
</>);

export const ShieldAlert = actionIcon("ShieldAlert", <>
  {shield}
  <path d="M12 7.3v4.3" />
  <circle cx="12" cy="15.4" r="1.2" fill="currentColor" stroke="none" />
</>);

export const ShieldCheck = actionIcon("ShieldCheck", <>{shield}{tick}</>);

export const SlidersHorizontal = actionIcon("SlidersHorizontal", <>
  <path d="M2.5 7h3m5.6 0h10.4m-19 10h10.4m5.6 0h3" />
  <circle cx="8.3" cy="7" r="2.8" />
  <circle cx="15.7" cy="17" r="2.8" />
</>);

export const Users = actionIcon("Users", <>
  <circle cx="9" cy="7.6" r="4" />
  <path d="M2.3 20.4c0-3.7 2.9-5.6 6.7-5.6s6.7 1.9 6.7 5.6M16.7 4.2a3.6 3.6 0 0 1 0 6.8m1.1 4.1a5.4 5.4 0 0 1 3.9 5.3" />
</>);
