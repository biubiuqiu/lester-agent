import Image from "next/image";
import type { Metadata } from "next";
import { T } from "@/components/i18n";
import { WorkspaceEntry } from "@/components/site/site-shell";
import { getI18n } from "@/lib/i18n/server";

const headline = "Lester 给你一台云电脑";
const introduction = "把任务交给 Lester，它在云端运行程序、处理文件，你随时回来接着做。";

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const title = `Lester Agent · ${t(headline)}`;
  const description = t(introduction);
  return { title, description, openGraph: { title, description, type: "website", locale: locale.replace("-", "_") } };
}

export default function Home() {
  return (
    <main id="site-main" className="site-home" tabIndex={-1}>
      <section className="site-home-hero" aria-labelledby="home-heading">
        <div className="cloud-sky" aria-hidden="true" />
        <div className="site-home-copy site-container">
          <h1 id="home-heading"><T>{headline}</T></h1>
          <p><T>{introduction}</T></p>
          <div className="site-home-actions"><WorkspaceEntry hero /></div>
        </div>
        <div className="cloud-machine" aria-hidden="true">
          <Image src="/home/computer.webp" alt="" width={1254} height={1254} preload unoptimized />
        </div>
      </section>
      <section id="why-lester" className="site-home-about site-container" aria-label="Lester">
        <div className="cloud-steps">
          <section>
            <h2><T>{"模型和部署都由你选"}</T></h2>
            <p><T>{"Lester 是开源的。你可以把工作区部署在自己的服务器上，接入自己的模型服务，为不同任务选择不同的模型。"}</T></p>
          </section>
          <section>
            <h2><T>{"在云端运行"}</T></h2>
            <p><T>{"关掉浏览器，已经启动的任务仍能在服务器上继续运行。再打开会话，就能查看进度，也可以直接进入终端。"}</T></p>
          </section>
          <section>
            <h2><T>{"上次做到哪里，就从哪里继续"}</T></h2>
            <p><T>{"每个会话都有独立的工作目录。隔几天再打开，文件和对话都在，可以沿着上次的版本继续改。"}</T></p>
          </section>
        </div>
        <ol className="cloud-stack">
          <li><span aria-hidden="true" /><T>{"Lester 调用模型"}</T></li>
          <li><span aria-hidden="true" /><T>{"云电脑执行任务"}</T></li>
          <li><span aria-hidden="true" /><T>{"会话保存文件"}</T></li>
        </ol>
      </section>
    </main>
  );
}
