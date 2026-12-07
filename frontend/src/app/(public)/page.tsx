import type { Metadata } from "next";
import { T } from "@/components/i18n";
import { WorkspaceEntry } from "@/components/site/site-shell";
import { getI18n } from "@/lib/i18n/server";

const headline = "和 AI 在同一份文件上工作";
const introduction = "你在对话里提出修改，Lester 在你的专属工作环境中读写文件、运行命令。打开旁边的预览，就能看到改动。";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const title = `Lester Agent · ${t(headline)}`;
  const description = t(introduction);
  return { title, description, openGraph: { title, description, type: "website", locale: locale.replace("-", "_") } };
}

export default function Home() {
  return (
    <main id="site-main" className="site-home" tabIndex={-1}>
      <section className="site-home-hero site-container" aria-labelledby="home-heading">
        <div className="site-home-copy">
          <h1 id="home-heading"><T>{headline}</T></h1>
          <p><T>{introduction}</T></p>
          <div className="site-home-actions"><WorkspaceEntry hero /></div>
        </div>
      </section>
      <section id="why-lester" className="site-home-about site-container" aria-label="Lester">
        <dl>
          <div>
            <dt><T>{"上次做到哪里，就从哪里继续"}</T></dt>
            <dd><T>{"每个会话都有独立的工作目录。隔几天再打开，文件和对话都在，可以沿着上次的版本继续改。"}</T></dd>
          </div>
          <div>
            <dt><T>{"模型和部署都由你选"}</T></dt>
            <dd><T>{"Lester 是开源的。你可以把工作区部署在自己的服务器上，接入自己的模型服务，为不同任务选择不同的模型。"}</T></dd>
          </div>
        </dl>
      </section>
    </main>
  );
}
