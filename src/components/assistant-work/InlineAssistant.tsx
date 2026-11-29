"use client";
import {useState,useRef,useEffect,useId} from "react";
import {useRouter,usePathname} from "next/navigation";
import {useAuth} from "@/components/auth/AuthProvider";
import {requireVerifiedBrowserUser,authHeaders} from "@/lib/auth-guards";
import {HOME_BRIEF_KEY,HOME_BRIEF_MODES,homeBriefDestination} from "@/lib/home-brief";
import {useWorkspaceLanguage} from "./useWorkspaceLanguage";
import styles from "./InlineAssistant.module.css";
type Message={role:"user"|"assistant";content:string};
const copy={
 en:["Crelavo AI Assistant","What would you like to create?","Send","Thinking…","Start a new chat","Open Studio with brief","Sign in with a verified account to chat.","The assistant could not reply. Please try again.","Daily chat allowance reached. Try again tomorrow.","Chat is separate from paid production. First release: 10 messages per account per UTC day, shared service limit 100.","Try an idea","Your message","Assistant","You","Review or edit the brief before opening Studio."],
 tr:["Crelavo AI Asistanı","Ne oluşturmak istersiniz?","Gönder","Yanıt hazırlanıyor…","Yeni sohbet","Taslakla Studio’yu aç","Sohbet için doğrulanmış hesabınızla giriş yapın.","Asistan yanıt veremedi. Lütfen tekrar deneyin.","Günlük sohbet sınırına ulaşıldı. Yarın tekrar deneyin.","Sohbet ücretli üretimden ayrıdır. İlk sürüm: UTC gününde hesap başına 10 mesaj, toplam servis sınırı 100.","Bir fikir deneyin","Mesajınız","Asistan","Siz","Studio’yu açmadan önce taslağı inceleyin veya düzenleyin."],
 de:["Crelavo KI-Assistent","Was möchten Sie erstellen?","Senden","Antwort wird erstellt…","Neuer Chat","Briefing im Studio öffnen","Melden Sie sich mit einem bestätigten Konto an.","Keine Antwort verfügbar. Erneut versuchen.","Tageslimit erreicht. Morgen erneut versuchen.","Chat ist von bezahlter Produktion getrennt. Startlimit: 10 Nachrichten pro Konto und UTC-Tag, insgesamt 100.","Idee ausprobieren","Ihre Nachricht","Assistent","Sie","Prüfen Sie das Briefing vor dem Öffnen."],
 fr:["Assistant IA Crelavo","Que souhaitez-vous créer ?","Envoyer","Réponse en cours…","Nouvelle conversation","Ouvrir le brief dans Studio","Connectez-vous avec un compte vérifié.","Réponse indisponible. Réessayez.","Limite quotidienne atteinte. Réessayez demain.","La conversation est distincte de la production payante. Limite initiale : 10 messages par compte et jour UTC, 100 au total.","Essayer une idée","Votre message","Assistant","Vous","Vérifiez ou modifiez le brief avant d’ouvrir Studio."],
 zh:["Crelavo AI 助手","您想创作什么？","发送","正在回答…","新对话","在工作室打开方案","请登录已验证账户。","助手无法回答，请重试。","已达每日对话上限，请明天重试。","对话与付费制作分开。初始额度：每账户每天（UTC）10条消息，服务总计100条。","尝试一个创意","您的消息","助手","您","打开工作室前请检查或修改方案。"],
 es:["Asistente IA Crelavo","¿Qué quieres crear?","Enviar","Preparando respuesta…","Nuevo chat","Abrir brief en Studio","Inicia sesión con una cuenta verificada.","No se pudo responder. Inténtalo otra vez.","Límite diario alcanzado. Vuelve mañana.","Chat separado de la producción de pago. Límite inicial: 10 mensajes por cuenta y día UTC, 100 en total.","Prueba una idea","Tu mensaje","Asistente","Tú","Revisa o edita el brief antes de abrir Studio."],
 ar:["مساعد Crelavo","ماذا تريد إنشاءه؟","إرسال","جارٍ إعداد الرد…","محادثة جديدة","افتح المسودة في الاستوديو","سجل الدخول بحساب موثق.","تعذر الرد. حاول مجددًا.","بلغت الحد اليومي. حاول غدًا.","الدردشة منفصلة عن الإنتاج المدفوع. الحد الأولي 10 رسائل للحساب في اليوم UTC و100 إجمالًا.","جرب فكرة","رسالتك","المساعد","أنت","راجع المسودة قبل فتح الاستوديو."]
} as const;
export function InlineAssistant(props:{category?:string;modelId?:string;modelName?:string;locale?:string;home?:boolean}){
 const auth=useAuth();return <AssistantSession key={(auth.user?.id??"guest")+":"+(props.modelId??"home")} owner={auth.user?.id??""} {...props}/>;
}
function AssistantSession({category="video",modelId,modelName,locale,home=false,owner}:{category?:string;modelId?:string;modelName?:string;locale?:string;home?:boolean;owner:string}){
 const auth=useAuth(),router=useRouter(),pathname=usePathname(),{language}=useWorkspaceLanguage(),lang=(locale||language) as keyof typeof copy,c=copy[lang]??copy.en;
 const uid=useId(),[mode,setMode]=useState(category),[prompt,setPrompt]=useState(""),[messages,setMessages]=useState<Message[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[brief,setBrief]=useState<string|null>(null);
 const lock=useRef(false),abort=useRef<AbortController|null>(null),alive=useRef(true),log=useRef<HTMLDivElement>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;abort.current?.abort()}},[]);
 useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[messages,busy]);
 const selected=HOME_BRIEF_MODES.find(m=>m.id===mode)??HOME_BRIEF_MODES[0];
 async function send(){
  const value=prompt.trim();if(!value||lock.current)return;
  if(auth.loading)return;
  if(!owner){setError(c[6]);auth.openAuth("login",{next:pathname==="/"?"/?assistant=1":pathname});return;}
  lock.current=true;setBusy(true);setError("");const controller=new AbortController();abort.current=controller;const timer=setTimeout(()=>controller.abort(),35000);
  try{const session=await requireVerifiedBrowserUser();if(!session.ok||session.user.id!==owner){if(alive.current)setError(c[6]);return}
   if(controller.signal.aborted)return;
   const history=messages.slice(-6).map(m=>({...m,content:m.content.slice(0,900)}));
   const res=await fetch("/api/assistant/chat",{method:"POST",headers:authHeaders(session.accessToken),signal:controller.signal,cache:"no-store",body:JSON.stringify({requestId:crypto.randomUUID(),category:mode,...(modelId?{modelId}:{}),language:copy[lang]?lang:"en",message:value,history})});
   const data=await res.json();if(!alive.current||controller.signal.aborted)return;
   if(!res.ok||!data.ok||typeof data.reply!=="string"){setError(data.code==="daily_limit"?c[8]:data.code==="sign_in"?c[6]:c[7]);return}
   setMessages(m=>[...m,{role:"user",content:value},{role:"assistant",content:data.reply}].slice(-20) as Message[]);setPrompt("");setBrief(null);
  }catch{if(alive.current)setError(c[7])}finally{clearTimeout(timer);lock.current=false;if(alive.current)setBusy(false);}
 }
 function openBrief(){
  if(lock.current||!brief?.trim())return;
  const text=(modelName?"Planning only. Requested model preference: "+modelName+". Verify availability and price before production. ":"")+brief.trim();
  try{sessionStorage.setItem(HOME_BRIEF_KEY,JSON.stringify({category:mode,prompt:text.slice(0,2000),created:Date.now()}));router.push(homeBriefDestination(mode))}catch{setError(c[7])}
 }
 const reset=()=>{setMessages([]);setPrompt("");setBrief(null);setError("")};
 return <div className={styles.root}><div className={styles.head}><div><strong>{c[0]}</strong>{modelName&&<small>{modelName}</small>}</div><button type="button" className="cr-action" disabled={busy} onClick={reset}>{c[4]}</button></div>
 {home&&<div className={styles.choices} role="group" aria-label="Production category">{HOME_BRIEF_MODES.map(m=><button type="button" key={m.id} disabled={busy} aria-pressed={mode===m.id} onClick={()=>{setMode(m.id);reset()}}>{m.label}</button>)}</div>}
 {messages.length>0&&<div className={styles.log} ref={log} role="log" aria-live="polite">{messages.map((m,i)=><div key={i} className={m.role==="user"?styles.user:styles.assistant}><small>{m.role==="user"?c[13]:c[12]}</small><div>{m.content}</div></div>)}</div>}
 <form onSubmit={e=>{e.preventDefault();void send()}} aria-busy={busy}><label htmlFor={home?"home-brief":uid}>{c[1]}</label><textarea id={home?"home-brief":uid} value={prompt} maxLength={1500} rows={3} readOnly={busy} placeholder={home?selected.placeholder:c[11]} onChange={e=>{setPrompt(e.target.value);setError("")}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send()}}}/><div className={styles.actions}><button className="cr-action" type="button" disabled={busy} onClick={()=>setPrompt(home?selected.placeholder:((lang==="tr"?"Bu model için yaratıcı bir proje öner: ":"Suggest a creative project for ")+(modelName??selected.label)))}>{c[10]}</button><button type="submit" className="cr-action cr-action-primary" disabled={busy||!prompt.trim()||auth.loading}>{busy?c[3]:c[2]}</button></div></form>
 {busy&&<p role="status">{c[3]}</p>}{error&&<p role="alert">{error}</p>}
 {(messages.length>0||prompt.trim())&&<button type="button" className="cr-action" disabled={busy} onClick={()=>setBrief([ ...messages.filter(m=>m.role==="user").map(m=>m.content),prompt.trim()].filter(Boolean).join("\n").slice(0,1750))}>{c[5]}</button>}
 {brief!==null&&<div className={styles.brief}><label>{c[14]}<textarea value={brief} onChange={e=>setBrief(e.target.value)} rows={4} maxLength={1750}/></label><button type="button" className="cr-action cr-action-primary" disabled={busy||!brief.trim()} onClick={openBrief}>{c[5]} →</button></div>}
 <p className={styles.note}>{c[9]}</p></div>
}
