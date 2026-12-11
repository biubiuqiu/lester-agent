import type { SiteDocSection } from "./types";
import { T } from "@/components/i18n";

export const sections: SiteDocSection[] = [
{ id: "agents", title: "定义适合你的 Agent", content: <>
        <p><T>{"在 Agent 管理中创建 Agent。Agent Designer 会与你讨论目标、指令和技能，在你同意后保存定义；右侧配置面板可继续调整。"}</T></p>
        <p><T>{"新会话默认使用 Lester，也可以明确选择自己的 Agent。会话创建时会保存 Agent 的定义与资源引用；之后修改 Agent，不会改写已有会话的历史设置。"}</T></p>
      </> },
{ id: "context", title: "添加文件与引用", content: <>
        <p><T>{"只有明确选择的条目才会被加入请求。当前上下文库不提供自动检索、RAG 或跨会话记忆。"}</T></p>
        <p><T>{"点击输入框左下角的加号或输入 @，可上传文件、选择旧会话或添加 Skill。输入 @名称 可直接搜索会话和 Skill。用方向键选择，按 Enter 确认、Esc 关闭。每条消息最多添加 8 个引用，确认发送前都可以预览或移除。"}</T></p>
        <p><T>{"引用会话会保存名称、项目和发送时的消息截止位置，Agent 通过 read_conversation 按需分页读取可见的用户与助手文字；每页最多 20 条消息、12000 个字符，长消息可用返回的序号与字符游标继续读取。原会话后来新增的消息不会混入旧引用，文件和内部工具记录不会自动读取；跨工作区、未引用和已删除的会话均不能读取。"}</T></p>
        <p><T>{"上下文在发送时保存正文快照，历史内容不受词条后续修改影响。引用 Skill 会在发送后将尚未安装的包添加到当前会话，已有安装保留当前副本，再通过 load_skill 加载说明；历史选择不会自动为新任务安装 Skill。内置 Conversation Reader 可整理引用会话的背景、决定和待办，引用不等于记忆、全局搜索、自动发布或重新执行旧操作。"}</T></p>
      </> },
{ id: "skills", title: "安装会话 Skills", content: <>
        <p><T>{"从 Skill 广场选择并安装到当前会话。安装的技能位于"}</T><code>.agent/skills</code><T>{"，Agent 可按需要加载说明。Skill 提供可复用的方法和工具使用指导。"}</T></p>
        <p><T>{"安装前了解包的来源和内容。一个 Skill 的安装不会自动开始任务，也不代表相关外部服务已经完成配置。"}</T></p>
      </> }
];
