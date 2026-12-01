"use client";
import { ContentButton } from "@/components/action-button";
import { AssistantLauncherSlot } from "@/components/personal-assistant-dock";
import { T, useT } from "@/components/i18n";


import { ArrowLeft, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Conversation, type Project } from "@/lib/api";
import { ArtifactManager } from "./artifact-manager";
import { Brand } from "./brand";
import { GuideLauncher } from "./user-guide";

export function ArtifactPage({ returnTo = "/app", initialProject = "" }: { returnTo?: string; initialProject?: string }) {
  const t = useT();

  const [attempt, setAttempt] = useState(0);
  const [projects, setProjects] = useState<Project[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api<{ projects: Project[] }>("/api/v1/projects"),
      api<{ conversations: Conversation[] }>("/api/v1/conversations"),
    ])
      .then(([projectResult, conversationResult]) => {
        if (!active) return;
        setProjects(projectResult.projects);
        setConversations(conversationResult.conversations);
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "站点页面加载失败");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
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
      {loading ? (
        <div className="artifact-page-loading">
          <LoaderCircle className="spin" size={20} />
          <T>{"正在载入已发布站点…"}</T></div>
      ) : error ? (
        <div className="artifact-page-error" role="alert">
          {t(error)}
          <ContentButton type="button" onClick={() => { setError(""); setLoading(true); setAttempt(value => value + 1); }}><T>{"重新加载"}</T></ContentButton>
        </div>
      ) : (
        <ArtifactManager projects={projects} conversations={conversations} initialProject={initialProject} />
      )}
    </main>
  );
}
