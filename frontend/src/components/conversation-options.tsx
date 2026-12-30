"use client";

import { Button } from "@astryxdesign/core/Button";
import { usePopover } from "@astryxdesign/core/Popover";
import type { ReactNode } from "react";
import { MoreHorizontal } from "@/components/action-icons";
import { useT } from "./i18n";
import { ConversationToolsSlot } from "./conversation-presentation";

export function ConversationOptions({ children, leading }: { children: ReactNode; leading?: ReactNode }) {
  const t = useT();
  const label = t("更多会话选项");
  const { triggerRef, triggerProps, toggle, render, hide } = usePopover({ dialogLabel: label, isModal: false, hasCloseButton: false, padding: 0 });
  return <>
    <Button ref={triggerRef} {...triggerProps} className="conversation-options-button"
      label={label} variant="ghost" isIconOnly icon={<MoreHorizontal size={20} />} onClick={toggle} />
    {render(<div className="conversation-options-popover" onChange={hide} onClick={event => {
      if ((event.target as Element).closest("button, a")) hide();
    }}>{leading}<ConversationToolsSlot onAction={hide} />{children}</div>, {
      placement: "below", alignment: "end", style: { width: "min(280px, calc(100vw - 16px))" },
    })}
  </>;
}
