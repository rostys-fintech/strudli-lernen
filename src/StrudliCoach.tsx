import {useMemo,useState,type CSSProperties} from "react";
import {ArrowRight,Lightbulb,PenLine,RotateCcw,Sparkles,Volume2} from "lucide-react";
import type {UILang} from "./i18n";
import {COACH_SCENARIOS,coachScenario,type CoachScenario} from "../api/_lib/coach-scenarios.js";
import {offlineCheck,recordAttempt,nextScenario,topicScores,a2Unlocked,validHistory,type CoachHistory,type CoachReason,type CoachResult} from "./coachEngine";
import {coachFeedback,type CoachFeedback} from "./strudliApi";
import {loadJSON} from "./review";
import "./strudli-coach.css";

export const COACH_KEY="strudli-coach-v1";
const TOPIC:Record<string,{uk:string;en:string;emoji:string}>={
 office:{uk:"Установи",en:"Offices",emoji:"🏛️"},health:{uk:"Здоров’я",en:"Health",emoji:"🩺"},housing:{uk:"Житло",en:"Housing",emoji:"🏠"},
 transport:{uk:"Транспорт",en:"Transport",emoji:"🚆"},shopping:{uk:"Покупки",en:"Shopping",emoji:"🛍️"},work:{uk:"Робота",en:"Work",emoji:"🤝"},
 social:{uk:"Сім’я",en:"Family",emoji:"🧸"},problems:{uk:"Допомога",en:"Help",emoji:"🆘"},conversation:{uk:"Розмова",en:"Small talk",emoji:"💬"},
};
const REASON:Record<CoachReason,{uk:string;en:string}>={
 start:{uk:"Почнімо з простої ситуації A1.",en:"Let’s start with an easy A1 situation."},
 new:{uk:"Нова ситуація для тебе.",en:"A new situation for you."},
 retry:{uk:"Тут минулого разу були помилки — спробуймо ще раз.",en:"You had mistakes here last time — let’s try again."},
 "weak-topic":{uk:"Обрано з теми, де в тебе поки найнижчий результат.",en:"Picked from your weakest topic so far."},
 review:{uk:"Повторення: ти вже добре впорався(-лася) з цим.",en:"Review: you already did well here."},
 "level-up":{uk:"Відкрито рівень A2 — трохи складніше!",en:"A2 unlocked — a little harder!"},
};
type Shown={kind:"ai";data:CoachFeedback}|{kind:"offline";data:CoachResult;why:string};

/** Three small meters: German itself, doing the task, politeness. Grammar is "not checked" in offline mode. */
function CoachParts({parts,en}:{parts?:{language:number|null;task:number;polite:number};en:boolean}){
 if(!parts)return null;
 const rows:[string,number|null][]=[[en?"Grammar & vocabulary":"Граматика і лексика",parts.language],[en?"Task completion":"Виконання завдання",parts.task],[en?"Politeness & naturalness":"Ввічливість і природність",parts.polite]];
 return <ul className="coachParts" aria-label={en?"Score parts":"Складові оцінки"}>{rows.map(([label,v])=><li key={label}><span>{label}</span>{v===null?<em>{en?"not checked offline":"офлайн не перевіряється"}</em>:<><i className={v>=80?"good":v>=55?"mid":"low"} style={{width:Math.max(4,v)+"%"}}/><b>{v}</b></>}</li>)}</ul>;
}
/** Strudli Coach: write your own German answer to a real situation; the AI tutor checks it and explains in your language. */
export default function StrudliCoach({language,onSpeak}:{language:UILang;onSpeak:(text:string)=>void}){
 const en=language==="en";
 const [history,setHistory]=useState<CoachHistory>(()=>validHistory(loadJSON<unknown>(COACH_KEY,null)));
 const first=useMemo(()=>nextScenario(history,COACH_SCENARIOS),[]);// eslint-disable-line react-hooks/exhaustive-deps
 const [current,setCurrent]=useState<{scenario:CoachScenario;reason:CoachReason}>(first);
 const [text,setText]=useState("");
 const [hints,setHints]=useState(false);
 const [state,setState]=useState<"idle"|"loading"|"done">("idle");
 const [shown,setShown]=useState<Shown|null>(null);
 const s=current.scenario;
 const topics=topicScores(history,COACH_SCENARIOS);
 const practised=Object.keys(history.items).filter(id=>coachScenario(id)).length;
 function save(h:CoachHistory){setHistory(h);try{localStorage.setItem(COACH_KEY,JSON.stringify(h))}catch{/* private mode: keep in memory */}}
 async function check(){
  const answer=text.replace(/\s+/g," ").trim();
  if(answer.length<2||state==="loading")return;
  setText(answer);setState("loading");setShown(null);
  const r=await coachFeedback(s.id,answer,en?"en":"uk");
  let score:number;
  if(r.ok){setShown({kind:"ai",data:r.feedback});score=r.feedback.score}
  else{const local=offlineCheck(answer,s);setShown({kind:"offline",data:local,why:r.error});score=local.score}
  save(recordAttempt(history,s.id,score));
  setState("done");
 }
 function next(){setCurrent(nextScenario(history,COACH_SCENARIOS));setText("");setShown(null);setHints(false);setState("idle")}
 function retry(){setShown(null);setState("idle")}
 const score=shown?(shown.kind==="ai"?shown.data.score:shown.data.score):0;
 const verdict=shown?(shown.kind==="ai"?shown.data.verdict:shown.data.verdict):"ok";
 const verdictText={great:en?"Great answer!":"Чудова відповідь!",ok:en?"Understandable — a few fixes":"Зрозуміло — є що виправити",retry:en?"Let’s try once more":"Спробуймо ще раз"}[verdict];
 return <section className="strudliAsk strudliCoach" aria-label="Strudli Coach">
  <header className="strudliAskHead">
   <img src="/strudli/strudli-storybook-hero.webp" alt="" aria-hidden="true"/>
   <div><span className="strudliAskTag"><Sparkles size={14}/> {en?"AI COACH":"AI-ТРЕНЕР"}</span>
    <h1>Strudli Coach</h1>
    <p>{en?"Real situations in Germany. Write your own answer in German — Strudli checks it and explains every fix in English.":"Реальні ситуації в Німеччині. Напиши свою відповідь німецькою — Strudli перевірить і пояснить кожне виправлення українською."}</p>
   </div>
  </header>
  <div className="coachProgress" aria-label={en?"Your coach progress":"Твій прогрес у тренері"}>
   <div className="coachProgressHead"><strong>{practised}/{COACH_SCENARIOS.length} {en?"situations practised":"ситуацій пройдено"}</strong><span className={"coachLevel"+(a2Unlocked(history,COACH_SCENARIOS)?" open":"")}>{a2Unlocked(history,COACH_SCENARIOS)?(en?"A1 + A2 open":"A1 + A2 відкрито"):(en?"A2 opens after 3 good A1 answers":"A2 відкриється після 3 добрих відповідей A1")}</span></div>
   <div className="coachTopics">{Object.entries(TOPIC).filter(([id])=>topics[id as keyof typeof topics]).map(([id,t])=>{const v=topics[id as keyof typeof topics]!;const avg=v.n?Math.round(v.sum/v.n):0;return <span key={id} className={"coachTopic"+(id===s.category?" now":"")} title={(en?t.en:t.uk)+": "+(v.n?avg+"/100":(en?"not started":"ще не почато"))}><b aria-hidden="true">{t.emoji}</b><i style={{width:Math.max(6,avg)+"%"}} className={v.n?(avg>=80?"good":avg>=55?"mid":"low"):""}/></span>})}</div>
  </div>
  <article className="coachScene">
   <p className="coachReason">{REASON[current.reason][language]}</p>
   <div className="coachPlace"><span aria-hidden="true">{s.emoji}</span><div><small>{TOPIC[s.category]?.[language]} · {s.level}</small><strong>{s.place[language]}</strong></div></div>
   <div className="coachBubble"><p lang="de">{s.prompt}</p><button type="button" className="strudliAskSecondary" onClick={()=>onSpeak(s.prompt)} aria-label={en?"Hear the German sentence":"Прослухати німецьке речення"}><Volume2 size={18}/></button></div>
   <p className="coachTask"><PenLine size={17} aria-hidden="true"/>{s.task[language]}</p>
   <button type="button" className="coachHintToggle" aria-expanded={hints} onClick={()=>setHints(v=>!v)}><Lightbulb size={16}/>{hints?(en?"Hide words":"Сховати слова"):(en?"Show helpful words":"Показати корисні слова")}</button>
   {hints&&<ul className="coachHints">{s.hints.map(h=><li key={h.de}><b lang="de">{h.de}</b> — {h[language]}</li>)}</ul>}
  </article>
  <div className="strudliAskBox">
   <label htmlFor="strudli-coach-input">{en?"Your answer in German":"Твоя відповідь німецькою"}</label>
   <textarea id="strudli-coach-input" lang="de" maxLength={280} rows={3} value={text} disabled={state==="loading"} placeholder="z. B. Guten Tag, ich …" onChange={e=>{setText(e.target.value);if(state==="done"){setState("idle");setShown(null)}}} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();void check()}}}/>
   <div className="strudliAskActions">
    <button type="button" className="strudliAskGo" disabled={text.trim().length<2||state==="loading"} onClick={()=>void check()}><Sparkles size={18}/>{state==="loading"?(en?"Strudli is checking…":"Strudli перевіряє…"):(en?"Check my answer":"Перевірити відповідь")}</button>
    {text&&<button type="button" className="strudliAskSecondary" onClick={()=>onSpeak(text)} aria-label={en?"Hear my answer":"Прослухати мою відповідь"}><Volume2 size={18}/></button>}
   </div>
  </div>
  {state==="loading"&&<div className="strudliExplainCard strudliThinking" role="status"><p className="strudliExplainLabel"><img src="/strudli/strudli-storybook-hero.webp" alt="" aria-hidden="true"/>{en?"Strudli is reading your answer":"Strudli читає твою відповідь"}<span className="strudliDots">…</span></p></div>}
  {state==="done"&&shown&&<div className={"strudliExplainCard coachResult coachResult--"+verdict} aria-live="polite">
   <p className="strudliExplainLabel"><img src="/strudli/strudli-storybook-hero.webp" alt="" aria-hidden="true"/>{verdictText}<span>{shown.kind==="ai"?"AI":(en?"OFFLINE CHECK":"ОФЛАЙН-ПЕРЕВІРКА")}</span></p>
   <div className="coachScore" style={{"--coach-score":score} as CSSProperties} role="img" aria-label={(en?"Score ":"Бали ")+score+"/100"}><b>{score}</b><small>/100</small></div>
   <CoachParts parts={shown.data.parts} en={en}/>
   {shown.kind==="ai"?<>
    {shown.data.taskNote&&shown.data.parts&&shown.data.parts.task<80&&<p className="coachTaskNote"><PenLine size={15} aria-hidden="true"/>{shown.data.taskNote}</p>}
    {shown.data.praise&&<p className="coachPraise">{shown.data.praise}</p>}
    {shown.data.corrected&&shown.data.corrected!==text&&<div className="coachLine"><small>{en?"Your answer, corrected":"Твоя відповідь з виправленнями"}</small><p lang="de">{shown.data.corrected}</p></div>}
    {shown.data.issues.length>0&&<ul className="coachIssues">{shown.data.issues.map((i,k)=><li key={k}>{i.wrong&&<s lang="de">{i.wrong}</s>}{i.right&&<b lang="de">{i.right}</b>}<span>{i.why}</span></li>)}</ul>}
    <div className="coachLine coachBetter"><small>{en?"How a native speaker might say it":"Як сказав би носій мови"}</small><p lang="de">{shown.data.better}</p><button type="button" className="strudliAskSecondary" onClick={()=>onSpeak(shown.data.better)} aria-label={en?"Hear it":"Прослухати"}><Volume2 size={18}/></button></div>
    {shown.data.tip&&<p className="coachTip"><Lightbulb size={15} aria-hidden="true"/>{shown.data.tip}</p>}
    <small className="strudliExplainNote">{en?"Strudli can make mistakes. The score is a learning aid, not an exam result.":"Strudli може помилятися. Бали — це підказка для навчання, а не екзаменаційна оцінка."}</small>
   </>:<>
    <p className="coachPraise">{shown.data.matched}/{shown.data.total} {en?"key ideas found.":"ключових думок знайдено."}</p>
    {shown.data.issues.length>0&&<ul className="coachIssues coachIssues--plain">{shown.data.issues.slice(0,4).map((i,k)=><li key={k}><span>{i.text[language]}</span></li>)}</ul>}
    <div className="coachLine coachBetter"><small>{en?"A good answer":"Приклад доброї відповіді"}</small><p lang="de">{shown.data.better}</p><button type="button" className="strudliAskSecondary" onClick={()=>onSpeak(shown.data.better)} aria-label={en?"Hear it":"Прослухати"}><Volume2 size={18}/></button></div>
    <small className="strudliExplainNote">{shown.why==="too_many_requests"?(en?"The AI coach is resting (hourly limit). This is the app’s own offline check of key ideas and form.":"AI-тренер відпочиває (ліміт на годину). Це власна офлайн-перевірка застосунку: ключові думки та форма."):(en?"The AI coach is not reachable right now. This is the app’s own offline check of key ideas and form — grammar is not checked.":"AI-тренер зараз недоступний. Це власна офлайн-перевірка застосунку: ключові думки та форма, без перевірки граматики.")}</small>
   </>}
   <div className="coachNext">
    <button type="button" className="strudliAskSecondary coachRetry" onClick={retry}><RotateCcw size={17}/>{en?"Improve my answer":"Покращити відповідь"}</button>
    <button type="button" className="strudliAskGo" onClick={next}>{en?"Next situation":"Наступна ситуація"}<ArrowRight size={18}/></button>
   </div>
  </div>}
 </section>;
}
