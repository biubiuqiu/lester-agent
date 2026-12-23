"use client";
import { LoadingStatus } from "@/components/activity-mark";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Banner } from "@astryxdesign/core/Banner";

import { DropdownMenu, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Selector } from "@astryxdesign/core/Selector";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { DateTimeInput, type ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import { TimeInput, type ISOTimeString } from "@astryxdesign/core/TimeInput";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { Dialog } from "@astryxdesign/core/Dialog";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { FormTextInput, FormTextArea, renderModelOption } from "@/components/form-field";
import { ActionButton, ContentButton } from "@/components/action-button";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, MoreHorizontal, Plus, RefreshCw, X } from "lucide-react";
import { api, API, ApiError, type Agent, type Deployment, type Project } from "@/lib/api";
import { automations, type Automation, type AutomationConfig, type AutomationDelivery } from "@/lib/automation";
import { useI18n, useT } from "./i18n";
import { ProductGlyph } from "./product-glyph";

function mergeVersions(current:Automation[],incoming:Automation[]){return incoming.map(item=>current.find(old=>old.id===item.id&&old.revision>item.revision)||item);}

export function AutomationSettings() {
 const t = useT(), { locale } = useI18n();
 const [items, setItems] = useState<Automation[]>([]), [projects, setProjects] = useState<Project[]>([]), [models, setModels] = useState<Deployment[]>([]), [agents, setAgents] = useState<Agent[]>([]);
 const [loading, setLoading] = useState(true), [error, setError] = useState(""), [attempt, setAttempt] = useState(0), [notice, setNotice] = useState("");
 const [editor, setEditor] = useState<Automation | "new" | null>(null), [history, setHistory] = useState<string | null>(null), [busy, setBusy] = useState<{ id: string; action: "run" | "toggle" | "remove" } | null>(null), [removing, setRemoving] = useState<Automation | null>(null);
 const mutation = useRef(false), receipts = useRef(new Map<string,string>()), mutationEpoch=useRef(0);
 const [removeError, setRemoveError] = useState("");
 const [historyRevision,setHistoryRevision]=useState(0);
 const dialogOrigin = useRef<HTMLElement | null>(null);
 const focusAfterClose = useRef<"origin" | "create" | null>(null);
 useEffect(() => {
  if (editor || removing || busy || !focusAfterClose.current) return;
  const frame = requestAnimationFrame(() => {
   const origin = dialogOrigin.current;
   const target = focusAfterClose.current === "origin" && origin?.isConnected ? origin : document.getElementById("new-automation");
   focusAfterClose.current = null;
   target?.focus({ preventScroll: true });
  });
  return () => cancelAnimationFrame(frame);
 }, [editor, removing, busy]);
 function closeEditor() { focusAfterClose.current = "origin"; setEditor(null); }
 function closeRemoval() { focusAfterClose.current = "origin"; setRemoving(null); setRemoveError(""); }
 useEffect(() => {
  const controller = new AbortController(),epoch=mutationEpoch.current;
  Promise.all([automations.list(controller.signal), api<{projects:Project[]}>("/api/v1/projects",{signal:controller.signal}), api<{deployments:Deployment[]}>("/api/v1/model-deployments",{signal:controller.signal}), api<{agents:Agent[]}>("/api/v1/agents",{signal:controller.signal})])
   .then(([list,projectList,modelList,agentList])=>{if(!controller.signal.aborted){if(epoch===mutationEpoch.current)setItems(old=>mergeVersions(old,list.automations));setProjects(projectList.projects);setModels(modelList.deployments.filter(item=>item.enabled));setAgents(agentList.agents);setError("");}})
   .catch(()=>{if(!controller.signal.aborted)setError("自动任务加载失败");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[attempt,t]);
 useEffect(()=>{
  let pending=false;const controller=new AbortController();
  const refresh=async()=>{if(document.hidden||pending)return;pending=true;const epoch=mutationEpoch.current;try{const list=await automations.list(controller.signal);if(!controller.signal.aborted&&epoch===mutationEpoch.current)setItems(old=>mergeVersions(old,list.automations));}catch{if(!controller.signal.aborted)setError("自动任务加载失败");}finally{pending=false;}};
  const timer=setInterval(refresh,15000);document.addEventListener("visibilitychange",refresh);return()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
 },[t]);
 const update=(item:Automation)=>{mutationEpoch.current++;setItems(old=>old.some(value=>value.id===item.id&&value.revision>item.revision)?old:[item,...old.filter(value=>value.id!==item.id)]);};
 const run=async(item:Automation)=>{
  if(mutation.current)return;mutation.current=true;setBusy({ id: item.id, action: "run" });setError("");setNotice("");
  const delivery=receipts.current.get(item.id)||crypto.randomUUID();receipts.current.set(item.id,delivery);
  try{
   try{await automations.trigger(item.id,delivery);}catch(reason){if(reason instanceof ApiError&&reason.status<500&&reason.status!==408)throw reason;try{await automations.receipt(item.id,delivery);}catch{throw new Error("unconfirmed");}}
   receipts.current.delete(item.id);setHistory(item.id);setHistoryRevision(value=>value+1);setNotice("已加入触发队列");
  }catch(reason){setError(reason instanceof ApiError&&reason.status<500?reason.message:"触发结果未确认，请检查记录后再操作。");}
  finally{mutation.current=false;setBusy(null);}
 };
 const toggle=async(item:Automation)=>{if(mutation.current)return;mutation.current=true;setBusy({ id: item.id, action: "toggle" });setError("");setNotice("");try{const result=await automations.save(item.id,{...item,enabled:!item.enabled},item.revision);update(result.automation);}catch(reason){setError(reason instanceof ApiError?reason.message:"操作结果未确认，请刷新后检查。");}finally{mutation.current=false;setBusy(null);}};
 const remove=async()=>{if(!removing||mutation.current)return;mutation.current=true;setBusy({ id: removing.id, action: "remove" });setRemoveError("");setNotice("");try{await automations.remove(removing);mutationEpoch.current++;setItems(old=>old.filter(item=>item.id!==removing.id));focusAfterClose.current="create";setRemoving(null);}catch(reason){setRemoveError(reason instanceof ApiError?reason.message:"操作结果未确认，请刷新后检查。");}finally{mutation.current=false;setBusy(null);}};
 const stamp=(value:string,zone?:string)=>new Intl.DateTimeFormat(locale,{dateStyle:"medium",timeStyle:"short",...(zone?{timeZone:zone}:{})}).format(new Date(value));
 return <>
  <header className="settings-heading"><div><p className="eyebrow">Settings / Automations</p><h1>{t("自动任务")}</h1><p>{t("按时间或外部事件，让 Lester 开始工作。")}</p></div><ActionButton id="new-automation" label={t("新建自动任务")} variant="primary" icon={<Plus size={16}/>} type="button" isDisabled={loading||Boolean(busy)||Boolean(error)&&!projects.length} onClick={event=>{dialogOrigin.current=event.currentTarget;setEditor("new");}} /></header>
  {error?<Banner className="settings-error" status="error" role="alert" title={t(error)} endContent={<ActionButton label={t("刷新")} isLoading={loading} loadingLabel={t("正在加载…")} isDisabled={loading || Boolean(busy)} variant="ghost" type="button" className="text-button" onClick={()=>{setLoading(true);setAttempt(value=>value+1);}} />} />:null}
  {notice?<Banner status="info" role="status" title={t(notice)} />:null}
  {loading && !error ? <LoadingStatus label={t("正在加载…")} /> : null}
  {!loading&&!error&&!items.length?<EmptyState className="automation-empty" headingLevel={2} icon={<ProductGlyph kind="automation" size={42} />} title={t("把下一次工作安排好")} description={t("设置定时任务，或让外部系统通过 Webhook 触发。每次执行都会创建独立会话。")} />:null}
  <div className="automation-list">{items.map(item=><article key={item.id} className="automation-card">
   <header><span className="automation-icon"><ProductGlyph kind={item.kind === "schedule" ? "automation" : "connections"} size={28}/></span><div><h2>{item.name}</h2><p>{t(item.kind==="schedule"?"定时触发":"Webhook 触发")}{item.kind==="schedule"?` · ${item.timezone}`:""}</p></div><ContentButton type="button" className={`automation-status ${item.enabled?"enabled":""}`} aria-label={t(item.enabled?"暂停自动任务：{0}":"启用自动任务：{0}",[item.name])} aria-pressed={item.enabled} isLoading={busy?.action === "toggle" && busy.id === item.id} loadingLabel={t("正在处理…")} disabled={Boolean(busy)} onClick={()=>void toggle(item)}>{t(item.enabled?"已启用":"已暂停")}</ContentButton></header>
   <p className="automation-prompt">{item.prompt}</p>
   <footer><span>{item.kind==="schedule"?(item.next_run_at?t("下次：{0}",[stamp(item.next_run_at,item.timezone)]):item.run_at?`${t("单次")} · ${stamp(item.run_at,item.timezone)}`:item.cron):t("凭证验证后接收 JSON 事件")}</span><div><ContentButton type="button" onClick={()=>setHistory(value=>value===item.id?null:item.id)} aria-expanded={history===item.id}>{t("触发记录")}</ContentButton><ContentButton type="button" disabled={Boolean(busy)} isLoading={busy?.action === "run" && busy.id === item.id} loadingLabel={t("正在处理…")} onClick={()=>void run(item)}>{t("立即运行")}</ContentButton>
     <DropdownMenu alignment="end" button={{ id: `automation-menu-${item.id}`, label: t("更多操作：{0}", [item.name]), icon: <MoreHorizontal size={17} />, isIconOnly: true, variant: "ghost", size: "sm" }}>
       <DropdownMenuItem label={t("编辑")} isDisabled={Boolean(busy)} onClick={() => {
         dialogOrigin.current = document.getElementById(`automation-menu-${item.id}`);
         setEditor(item);
       }} />
       <DropdownMenuItem label={t("删除")} variant="destructive" isDisabled={Boolean(busy)} onClick={() => {
         dialogOrigin.current = document.getElementById(`automation-menu-${item.id}`);
         setRemoving(item);
       }} />
     </DropdownMenu></div></footer>
   {history===item.id?<TriggerHistory id={item.id} revision={historyRevision}/>:null}
  </article>)}</div>
  {editor?<AutomationEditor key={typeof editor==="string"?"new":editor.id} item={editor==="new"?null:editor} projects={projects} models={models} agents={agents} onSaved={update} onClose={closeEditor}/>:null}
  {removing?<AutomationDialog title={t("删除自动任务")} pending={busy?.action === "remove"} onClose={()=>{if(!busy)closeRemoval();}}><p>{t("删除会取消尚未开始的触发，不会停止已进入会话的任务。")}</p>{removeError && <Banner status="error" role="alert" title={t(removeError)} />}<div className="automation-actions"><ContentButton type="button" disabled={Boolean(busy)} onClick={closeRemoval}>{t("取消")}</ContentButton><ContentButton type="button" disabled={Boolean(busy)} isLoading={busy?.action === "remove"} loadingLabel={t("处理中…")} onClick={()=>void remove()}>{t("确认删除")}</ContentButton></div></AutomationDialog>:null}
 </>;
}

function AutomationDialog({title,onClose,children,pending}:{title:string;onClose:()=>void;children:React.ReactNode;pending:boolean}){
 const t=useT();
 return <Dialog className="automation-dialog" isOpen purpose="form" width={570} maxHeight="calc(100dvh - 24px)" aria-label={title} onOpenChange={open => { if (!open) onClose(); }}><header><h2>{title}</h2><ContentButton type="button" disabled={pending} onClick={onClose} aria-label={t("关闭")}><X size={19}/></ContentButton></header>{children}</Dialog>;
}

function AutomationEditor({item,projects,models,agents,onSaved,onClose}:{item:Automation|null;projects:Project[];models:Deployment[];agents:Agent[];onSaved:(item:Automation)=>void;onClose:()=>void}){
 const t=useT();const [id]=useState(()=>item?.id||crypto.randomUUID());const zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
 const [config,setConfig]=useState<AutomationConfig>(()=>item||{name:"",kind:"schedule",project_id:projects.find(value=>value.is_default)?.id||projects[0]?.id||"",agent_slug:"lester",model_deployment_id:models.find(value=>value.is_default)?.id||models[0]?.id||"",prompt:"",permission_mode:"standard",enabled:false,cron:"0 9 * * *",timezone:zone,run_at:null});
 const [saved,setSaved]=useState(item),[secret,setSecret]=useState(""),[action,setAction]=useState<"save" | "rotate" | null>(null),[error,setError]=useState(""),[confirmRotate,setConfirmRotate]=useState(false);
 const pending = action !== null;
 const initialParts=config.cron.split(" ");const [cadence,setCadence]=useState(()=>config.run_at?"once":/^\d+ \d+ \* \* \*$/.test(config.cron)?"daily":/^\d+ \d+ \* \* [0-6]$/.test(config.cron)?"weekly":"cron");
 const [clock,setClock]=useState(()=>`${(/^\d+$/.test(initialParts[1]||"")?initialParts[1]:"9").padStart(2,"0")}:${(/^\d+$/.test(initialParts[0]||"")?initialParts[0]:"0").padStart(2,"0")}`),[weekday,setWeekday]=useState(/^[0-6]$/.test(initialParts[4]||"")?initialParts[4]:"1");
 const [date,setDate]=useState(()=>{if(!config.run_at)return "";const value=new Date(config.run_at);return new Date(value.getTime()-value.getTimezoneOffset()*60000).toISOString().slice(0,16);});
 const mutation=useRef(false),zoneID=useId();
 const change=<K extends keyof AutomationConfig>(key:K,value:AutomationConfig[K])=>setConfig(old=>({...old,[key]:value}));
 const needsTime = config.kind === "schedule" &&
   (cadence === "once" ? !date : (cadence === "daily" || cadence === "weekly") && !clock);
 const missingSelection = !projects.some(project => project.id === config.project_id) || !models.some(model => model.id === config.model_deployment_id);
 const submit=async(event:FormEvent)=>{
  event.preventDefault();if(mutation.current || needsTime || missingSelection)return;mutation.current=true;setAction("save");setError("");
  try{const [hour,minute]=clock.split(":");const cron=cadence==="daily"?`${Number(minute)} ${Number(hour)} * * *`:cadence==="weekly"?`${Number(minute)} ${Number(hour)} * * ${weekday}`:config.cron;
   const payload={...config,cron:config.kind==="webhook"||cadence==="once"?"":cron,run_at:config.kind==="schedule"&&cadence==="once"?new Date(date).toISOString():null,timezone:cadence==="once"?zone:config.timezone};
   const result=await automations.save(id,payload,saved?.revision||0);setSaved(result.automation);onSaved(result.automation);if(result.secret){setSecret(result.secret);}else onClose();
  }catch(reason){setError(reason instanceof ApiError?reason.message:"操作结果未确认，请刷新后检查。");}finally{mutation.current=false;setAction(null);}
 };
 const rotate=async()=>{if(!saved||mutation.current)return;mutation.current=true;setAction("rotate");setError("");try{const result=await automations.rotate(saved);setSaved(result.automation);onSaved(result.automation);setSecret(result.secret);setConfirmRotate(false);}catch(reason){setError(reason instanceof ApiError?reason.message:"操作结果未确认，请刷新后检查。");}finally{mutation.current=false;setAction(null);}};
 return <AutomationDialog title={t(item?"编辑自动任务":"新建自动任务")} pending={pending} onClose={()=>{if(!pending)onClose();}}>
  {secret&&saved?<><WebhookInstructions item={saved} secret={secret}/><div className="automation-actions"><ActionButton type="button" variant="primary" label={t("完成")} onClick={onClose} /></div></>:<form onSubmit={event=>void submit(event)}>
   <fieldset disabled={pending}><FormLayout>
    <FormTextInput label={t("名称")} autoFocus required maxLength={120} value={config.name} onChange={event=>change("name",event.target.value)} />
    <div className="automation-field-row"><Selector label={t("触发方式")} presentation="adaptive" value={config.kind} onChange={value => change("kind", value as AutomationConfig["kind"])}
      isDisabled={pending || Boolean(saved)} options={[{ value: "schedule", label: t("定时触发") }, { value: "webhook", label: t("Webhook 触发") }]} />
     <Selector label={t("项目")} presentation="adaptive" value={config.project_id} onChange={value => change("project_id", value)}
      isDisabled={pending} isRequired hasSearch={projects.length > 6} options={projects.map(project => ({ value: project.id, label: project.name }))} /></div>
    <FormTextArea label={t("任务内容")} required rows={4} maxLength={16000} value={config.prompt} onChange={event=>change("prompt",event.target.value)} />
    <Selector label={t("模型")} presentation="adaptive" renderOption={renderModelOption} value={config.model_deployment_id} onChange={value => change("model_deployment_id", value)}
      isDisabled={pending} isRequired placeholder={t("选择模型")} hasSearch={models.length > 6} options={models.map(model => ({ value: model.id, label: model.name }))} />
    {!models.length?<p><Link href="/app/settings/models">{t("先配置一个可用模型")}</Link></p>:null}
    {config.kind==="schedule"?<><Selector label={t("重复")} presentation="adaptive" value={cadence} onChange={setCadence}
      isDisabled={pending} options={[{ value: "once", label: t("单次") }, { value: "daily", label: t("每天") }, { value: "weekly", label: t("每周") }, { value: "cron", label: t("高级 Cron") }]} />
     {cadence==="once"?<DateTimeInput label={t("执行时间（本地时间）")} isDisabled={pending} presentation="native" value={date ? date as ISODateTimeString : undefined} onChange={value=>setDate(value || "")} />:<>
      <div className="automation-field-row">{cadence==="cron"?<FormTextInput label={t("Cron 表达式")} required maxLength={100} value={config.cron} placeholder="0 9 * * 1-5" onChange={event=>change("cron",event.target.value)} />:<TimeInput label={t("时间")} isDisabled={pending} presentation="native" value={clock ? clock as ISOTimeString : undefined} onChange={value=>setClock(value || "")} />}
       {cadence==="weekly"?<Selector label={t("星期")} presentation="adaptive" value={weekday === "*" ? "1" : weekday} onChange={setWeekday}
      isDisabled={pending} options={["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"].map((day, index) => ({ value: String(index), label: t(day) }))} />:null}
      </div><FormTextInput label={t("时区")} required list={zoneID} maxLength={100} value={config.timezone} onChange={event=>change("timezone",event.target.value)}/><datalist id={zoneID}>{[zone,"UTC","Asia/Shanghai","Asia/Tokyo","Asia/Seoul","Europe/Paris","Europe/Madrid","America/New_York"].filter((value,index,all)=>all.indexOf(value)===index).map(value=><option key={value} value={value}/>)}</datalist>
      {cadence==="cron"?<small>{t("五段格式：分钟 小时 日 月 星期；最小间隔一分钟。")}</small>:null}</>}</>:null}
    <Collapsible className="automation-advanced" defaultIsOpen={false} trigger={<>{t("Agent 和权限")}</>}><Selector label="Agent" presentation="adaptive" value={config.agent_slug} onChange={value => change("agent_slug", value)}
      isDisabled={pending} options={agents.map(agent => ({ value: agent.slug, label: agent.name }))} />
     <Selector label={t("权限设置")} presentation="adaptive" value={config.permission_mode} onChange={value => change("permission_mode", value as AutomationConfig["permission_mode"])}
      isDisabled={pending} options={[{ value: "standard", label: t("默认权限") }, { value: "auto", label: t("自动审批") }, { value: "full", label: t("完全访问权限") }]} /><small>{t(config.permission_mode==="full"?"在已授权的 Computer 内执行，无需逐次确认。":"需要确认或回答时，任务会等待你在会话中处理。")}</small></Collapsible>
    <CheckboxInput className="automation-checkbox" label={t("启用此自动任务")} value={config.enabled} onChange={value => change("enabled", value)} />
    <small>{t("暂停会取消尚未开始的触发。已进入会话的任务需要在会话中停止。")}</small>
   </FormLayout></fieldset>
   {saved?.kind==="webhook"?<Collapsible className="automation-connection" defaultIsOpen={false} trigger={<>{t("连接说明")}</>}><WebhookInstructions item={saved}/>{confirmRotate?<div><p>{t("重置后旧密钥立即失效，已接收的事件保留。")}</p><ContentButton type="button" disabled={pending} isLoading={action === "rotate"} loadingLabel={t("正在处理…")} onClick={()=>void rotate()}>{t("确认重置密钥")}</ContentButton><ContentButton type="button" disabled={pending} onClick={()=>setConfirmRotate(false)}>{t("取消")}</ContentButton></div>:<ContentButton type="button" disabled={pending} onClick={()=>setConfirmRotate(true)}>{t("重置密钥")}</ContentButton>}</Collapsible>:null}
   <div className="automation-actions"><ContentButton type="button" disabled={pending} onClick={onClose}>{t("取消")}</ContentButton><ActionButton type="submit" variant="primary" isLoading={action === "save"} loadingLabel={t("正在保存…")} isDisabled={pending || missingSelection || needsTime} label={t("保存")} /></div>
  </form>}
  {error?<Banner className="settings-error" status="error" role="alert" title={t(error)} />:null}
 </AutomationDialog>;
}

function WebhookInstructions({item,secret}:{item:Automation;secret?:string}){
 const t=useT();const [notice,setNotice]=useState("");const base=API||window.location.origin;const endpoint=`${base}/api/v1/hooks/${item.id}`;
 const [copying, setCopying] = useState<"endpoint" | "secret" | null>(null);
 async function copy(field: "endpoint" | "secret", value: string) {
  if (copying) return;
  setCopying(field); setNotice("");
  try { await navigator.clipboard.writeText(value); setNotice("已复制"); }
  catch { setNotice("复制失败，请手动复制。"); }
  finally { setCopying(null); }
 }
 const example=`curl -X POST '${endpoint}' \\\n  -H "Authorization: Bearer $LESTER_WEBHOOK_SECRET" \\\n  -H 'X-Lester-Event-ID: issue-123-created' \\\n  -H 'Content-Type: application/json' \\\n  -d '{"issue":123}'`;
 return <section className="automation-webhook"><h3>{t("Webhook 接收地址")}</h3><code>{endpoint}</code><ContentButton type="button" disabled={!!copying} isLoading={copying === "endpoint"} loadingLabel={t("复制中…")} onClick={()=>void copy("endpoint", endpoint)}><Copy size={14}/>{t("复制地址")}</ContentButton>
  {secret?<><p>{t("密钥仅本次显示，请保存到发送方的密钥配置中。")}</p><code className="automation-secret">{secret}</code><ContentButton type="button" disabled={!!copying} isLoading={copying === "secret"} loadingLabel={t("复制中…")} onClick={()=>void copy("secret", secret)}>{t("复制密钥")}</ContentButton></>:null}
  <p>{t("发送 JSON 对象，并提供 Bearer 密钥和唯一事件 ID。同一事件 ID 重发不会启动第二次任务。")}</p><CodeBlock code={example} title={t("复制示例")} language="bash" hasLanguageLabel={false} width="100%" />{notice?<Banner status="info" role="status" title={t(notice)} />:null}
 </section>;
}

function TriggerHistory({id,revision}:{id:string;revision:number}){
 const t=useT(),{locale}=useI18n(),router=useRouter();const [items,setItems]=useState<AutomationDelivery[]|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 const [reading, setReading] = useState<"refresh" | "retry" | null>(null);
 function refresh(source: "refresh" | "retry") {
  setReading(source);
  setAttempt(value => value + 1);
 }
 useEffect(()=>{let pending=false;const controller=new AbortController();const load=async()=>{if(pending||document.hidden)return;pending=true;try{const result=await automations.history(id,controller.signal);if(!controller.signal.aborted){setItems(result.deliveries);setError(false);}}catch{if(!controller.signal.aborted)setError(true);}finally{pending=false;if(!controller.signal.aborted)setReading(null);}};void load();const timer=setInterval(load,10000);document.addEventListener("visibilitychange",load);return()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",load);};},[id,attempt,revision]);
 const states:Record<string,string>={pending:"等待触发",dispatching:"正在创建任务",accepted:"已进入会话",failed:"触发失败",unknown:"触发结果待确认",skipped:"已跳过",cancelled:"已取消",running:"正在工作",cancelling:"正在停止",completed:"已完成",cancelled_run:"已停止",failed_run:"需要检查"};
 const codes:Record<string,string>={paused:"自动任务已暂停，未开始的触发已取消。",deleted:"自动任务已删除。",busy:"上一任务或后台命令仍在运行，本次定时触发已跳过。",receipt_unknown:"未找到已确认的执行回执，请检查会话；系统不会自动重试。",authorization_changed:"账户或工作区权限已变化，未启动执行。"};
 return <section className="automation-history" aria-label={t("触发记录")}><header><h3>{t("最近 20 次触发")}</h3><ContentButton type="button" aria-label={t("刷新触发记录")} disabled={!!reading || (!items && !error)} isLoading={reading === "refresh"} loadingLabel={t("正在加载…")} onClick={()=>refresh("refresh")}><RefreshCw size={14}/></ContentButton></header>
  {error?<Banner status="error" role="alert" title={t("触发记录加载失败")} endContent={<ActionButton label={t("重试")} variant="ghost" type="button" isLoading={reading === "retry"} loadingLabel={t("正在加载…")} isDisabled={!!reading} onClick={()=>refresh("retry")} />} />:null}
  {!items&&!error?<LoadingStatus label={t("正在加载…")} />:null}{items?.length===0&&!error?<p>{t("尚无触发记录")}</p>:null}
  {items?.map(item=><article key={item.id}><div><strong>{t(states[item.state==="accepted"&&item.run_status?(item.run_status==="failed"?"failed_run":item.run_status==="cancelled"?"cancelled_run":item.run_status):item.state]||"状态尚未确认")}</strong><span>{t(item.source==="schedule"?"定时触发":item.source==="webhook"?"Webhook 触发":"手动触发")} · {new Intl.DateTimeFormat(locale,{dateStyle:"short",timeStyle:"short"}).format(new Date(item.created_at))}</span>{item.error_code?<p>{t(codes[item.error_code]||"状态尚未确认")}</p>:null}</div>{item.has_conversation?<ContentButton type="button" onClick={()=>router.push(`/app/c/${item.conversation_id}`)}>{t("打开会话")}</ContentButton>:null}</article>)}
 </section>;
}
