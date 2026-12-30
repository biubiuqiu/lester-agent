"use client";
import { PendingSlot } from "./activity-mark";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { ShieldCheck, ShieldAlert, Check } from "@/components/action-icons";
import { useT } from "./i18n";
export type PermissionModeValue = "standard" | "auto" | "full";
const modes = ["standard", "auto", "full"] as const;
const names = { standard: "默认权限", auto: "自动审批", full: "完全访问权限" };
const descriptions = { standard: "读取普通文件无需确认；修改文件和执行命令前确认。", auto: "普通文件自动处理；命令由独立 AI 审批，不确定时请你确认。", full: "在已授权的 Computer 内执行，无需逐次确认。" };
export function PermissionMode({ mode, disabled, saving, currentTask, onChange }: { mode: PermissionModeValue; disabled?: boolean; saving?: boolean; currentTask?: boolean; onChange: (mode: PermissionModeValue) => void }) {
 const t = useT();
 const icon = mode === "full" ? <ShieldAlert size={15} /> : <ShieldCheck size={15} />;
 const items = modes.map(value => ({
   label: t(names[value]),
   description: <span className="permission-mode-description">{t(descriptions[value])}</span>,
   endContent: value === mode ? <Check size={16} /> : undefined,
   onClick: () => onChange(value),
 }));
 return <DropdownMenu button={{ className: "composer-permission-trigger", variant: "ghost", size: "sm", label: t("权限设置"), children: <span className="permission-mode-label">{t(names[mode])}</span>, isDisabled: disabled, "aria-busy": saving || undefined, icon: saving ? <PendingSlot>{icon}</PendingSlot> : icon, tooltip: t(currentTask ? "权限更改立即用于当前任务的后续操作" : names[mode]) }}
   items={currentTask ? [{ type: "section", title: t("权限更改立即用于当前任务的后续操作"), items }] : items} />;
}
