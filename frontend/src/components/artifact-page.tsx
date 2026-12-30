"use client";
import { ContentButton } from "@/components/action-button";
import { AssistantLauncherSlot } from "@/components/personal-assistant-dock";
import { T, useT } from "@/components/i18n";
import { LoadingStatus } from "@/components/activity-mark";
import { ArrowLeft } from "@/components/action-icons";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Conversation, type Project } from "@/lib/api";
import { ArtifactManager } from "./artifact-manager";
import { Brand } from "./brand";
import { GuideLauncher } from "./user-guide";

export function ArtifactPage({ returnTo = "/app", initialProject = "" }: { returnTo?: string; initialProject?: string }) {
  const t = useT();

  const [attempt, setAttempt] = useState(0);
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.all([
      api<{ projects: Project[] }>("/api/v1/projects", { signal }),
      api<{ conversations: Conversation[] }>("/api/v1/conversations", { signal }),
    ])
      .then(([projectResult, conversationResult]) => {
        if (signal.aborted) return;
        setProjects(projectResult.projects);
        setConversations(conversationResult.conversations);
      })
      .catch((reason: unknown) => {
        if (!signal.aborted) {
          setError(reason instanceof Error ? reason.message : "站点页面加载失败");
        }
      });
    return () => controller.abort();
  }, [attempt]);

  return (
    <main className="artifacts-page-shell">
      <header className="artifacts-page-topbar">
        <AssistantLauncherSlot /><GuideLauncher />
        <Link className="artifacts-page-brand" href={returnTo} aria-label={t("返回 Lester 工作区")}>
          <Brand />
        </Link>
        <Link className="artifacts-page-back" href={returnTo}>
          <ArrowLeft size={16} />
          <T>{"返回工作区"}</T></Link>
      </header>
      {error ? (
        <div className="artifact-page-error" role="alert">
          {t(error)}
          <ContentButton type="button" onClick={() => { setError(""); setAttempt(value => value + 1); }}><T>{"重新加载"}</T></ContentButton>
        </div>
      ) : !projects ? (
        <div className="artifact-page-loading"><LoadingStatus label={t("正在载入已发布站点…")} /></div>
      ) : (
        <ArtifactManager projects={projects} conversations={conversations} initialProject={initialProject} />
      )}
    </main>
  );
}
