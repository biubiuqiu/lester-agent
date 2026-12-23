"use client";
import { LoadingStatus } from "@/components/activity-mark";

import { ActionButton } from "@/components/action-button";
import { T, useT } from "@/components/i18n";


import { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api, Skill } from "@/lib/api";
import { ProductGlyph, SkillGlyph } from "@/components/product-glyph";

export function SkillMarketplace() {
  const t = useT();

  const [skills, setSkills] = useState<Skill[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api<{ skills: Skill[] }>("/api/v1/skills")
      .then((result) => { if (active) { setSkills(result.skills); setError(""); } })
      .catch((reason: Error) => { if (active) setError(reason.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return <>
    <header className="settings-heading">
      <div><p className="eyebrow">Settings / Skills</p><h1><T>{"Skill 广场"}</T></h1><p><T>{"浏览可复用能力，并在具体会话的 Computer 面板中按需安装。"}</T></p></div>

    </header>
    {error ? <p className="settings-error" role="alert"><T>{"加载失败："}</T>{t(error)} <ActionButton label={t("重试")} isLoading={loading} loadingLabel={t("正在加载 Skill")} isDisabled={loading} variant="ghost" type="button" className="text-button" onClick={() => { setLoading(true); setAttempt(value => value + 1); }} /></p> : null}
    {loading && !error ? <LoadingStatus className="skill-market-notice" label={t("正在加载 Skill")} /> : !error && !skills.length ? <section className="skill-market-empty"><span className="skill-market-empty-mark" aria-hidden="true"><ProductGlyph kind="skill" size={28} /></span><h2>{t("还没有可用的 Skill")}</h2><p>{t("这里会展示工作区中可用的技能包。")}</p></section> : null}
    <section className="skill-market-grid" aria-busy={loading}>
      {skills.map((skill) => <article className="skill-market-card" key={skill.id}>
        <span className="card-icon catalog-skill-mark"><SkillGlyph slug={skill.slug} size={32} /></span>
        <div className="skill-card-copy"><span className="skill-source">{skill.source === "builtin" ? t("官方内置") : t("工作区")}</span><h2>{skill.name}</h2><p>{skill.description}</p></div>
        <footer><span>v{skill.version}</span><span><CheckCircle2 /><T>{"会话级安装"}</T></span></footer>
      </article>)}
    </section>
  </>;
}
