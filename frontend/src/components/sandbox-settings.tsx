"use client";

import { Collapsible } from "@astryxdesign/core/Collapsible";
import { useT } from "@/components/i18n";

export function SandboxSettings() {
  const t = useT();
  return <>
    <header className="settings-heading">
      <div>
        <h1>{t("Computer")}</h1>
        <p>{t("每个用户复用一个持久化 Computer，会话通过独立工作目录隔离。")}</p>
      </div>
    </header>
    <dl className="computer-settings-rows">
      <div><dt>{t("工作区")}</dt><dd><code>/workspace</code></dd></div>
      <div><dt>{t("会话目录")}</dt><dd><code>{"/workspace/conversations/{conversationId}"}</code></dd></div>
      <div><dt>{t("空闲时")}</dt><dd>{t("自动暂停，下次使用时恢复")}</dd></div>
    </dl>
    <Collapsible className="computer-settings-defaults" defaultIsOpen={false} trigger={t("Docker 默认配置")}>
      <p>{t("实际网络和资源限制由部署配置决定。")}</p>
      <dl className="computer-settings-rows">
        <div><dt>{t("网络访问")}</dt><dd><code>none</code></dd></div>
        <div><dt>{t("资源上限")}</dt><dd>2 CPU · 4 GB · 256 PIDs</dd></div>
      </dl>
    </Collapsible>
  </>;
}
