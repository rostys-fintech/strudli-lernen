/** Strudli Coach engine: offline answer check and adaptive choice of the next situation.
 * Pure functions (no DOM, no network) so they run in the app and in `npm run check:coach`.
 * The AI checker (api/strudli-coach.js) gives richer feedback; this engine is the always-available
 * fallback and also decides WHICH situation the learner should practise next. */
import type {CoachScenario,CoachCategory} from "../api/_lib/coach-scenarios.js";

export type CoachVerdict="great"|"ok"|"retry";
export type CoachIssue={kind:"missing"|"capital"|"punctuation"|"short"|"register"|"polite";text:{uk:string;en:string};example?:string};
export type CoachResult={score:number;parts:{language:null;task:number;polite:number};verdict:CoachVerdict;matched:number;total:number;issues:CoachIssue[];better:string;source:"offline"};
export type CoachAttempt={attempts:number;best:number;last:number;lastAt:string};
export type CoachHistory={v:1;items:Record<string,CoachAttempt>;recent:string[]};
export type CoachReason="start"|"new"|"retry"|"weak-topic"|"review"|"level-up";

export const EMPTY_HISTORY:CoachHistory={v:1,items:{},recent:[]};

/** Lower-case, umlauts folded (ä→a, ß→ss), punctuation removed, single spaces. */
export function normalize(text:string){
 return " "+text.toLowerCase().normalize("NFC").replace(/ä/g,"a").replace(/ö/g,"o").replace(/ü/g,"u").replace(/ß/g,"ss")
  .replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim()+" ";
}
/** A stem counts when a word starts with it, or (for long stems) when it sits inside a compound word. */
export function hasStem(norm:string,stem:string){
 const s=normalize(stem).trim();
 if(!s)return false;
 if(norm.includes(" "+s))return true;
 return s.length>=6&&norm.includes(s);
}
/** The word of a model answer that shows an idea, e.g. "Termin" for the stem group ["termin"]. */
export function exampleWord(scenario:CoachScenario,group:string[]){
 for(const model of scenario.models){
  for(const word of model.split(/[\s,.!?]+/)){
   const n=normalize(word);
   if(group.some(stem=>hasStem(n,stem)))return word;
  }
 }
 return group[0];
}
const FORMAL=/\b(Sie|Ihnen|Ihr|Ihre)\b/;
const INFORMAL=/\b(du|dir|dich|dein|deine)\b/i;
const POLITE=/\b(bitte|danke|entschuldigung|guten (tag|morgen|abend)|hallo|leider|gern|gerne|könnten|können sie|hätte gern)\b/i;

export function offlineCheck(answer:string,scenario:CoachScenario):CoachResult{
 const raw=answer.replace(/\s+/g," ").trim();
 const norm=normalize(raw);
 const issues:CoachIssue[]=[];
 let matched=0;
 for(const group of scenario.keywords){
  if(group.some(stem=>hasStem(norm,stem)))matched++;
  else{const w=exampleWord(scenario,group);issues.push({kind:"missing",example:w,text:{uk:`Ще не вистачає важливої думки. Підказка: «${w}».`,en:`An important idea is still missing. Hint: “${w}”.`}})}
 }
 const total=scenario.keywords.length;
 let score=Math.round(70*matched/Math.max(1,total));
 const words=raw.split(" ").filter(Boolean);
 if(/^[A-ZÄÖÜ]/.test(raw))score+=5;else issues.push({kind:"capital",text:{uk:"Речення в німецькій починається з великої літери.",en:"A German sentence starts with a capital letter."}});
 if(/[.!?]$/.test(raw))score+=5;else issues.push({kind:"punctuation",text:{uk:"Постав крапку або знак питання в кінці.",en:"End the sentence with a full stop or a question mark."}});
 if(words.length>=4)score+=5;else issues.push({kind:"short",text:{uk:"Спробуй відповісти повним реченням (щонайменше 4 слова).",en:"Try a full sentence (at least 4 words)."}});
 if(POLITE.test(raw))score+=5;else issues.push({kind:"polite",text:{uk:"Додай ввічливе слово: «bitte», «Guten Tag» або «leider».",en:"Add a polite word: “bitte”, “Guten Tag” or “leider”."}});
 const formalSituation=FORMAL.test(scenario.prompt);
 if(formalSituation&&INFORMAL.test(raw))issues.push({kind:"register",text:{uk:"Тут до тебе звертаються на «Sie». Відповідай теж на «Sie», а не на «du».",en:"You were addressed with “Sie”. Answer with “Sie” too, not “du”."}});
 else score+=10;
 score=Math.max(0,Math.min(100,score));
 if(matched===0)score=Math.min(score,30);
 const verdict:CoachVerdict=score>=80?"great":score>=55?"ok":"retry";
 const politeOk=POLITE.test(raw)&&!(formalSituation&&INFORMAL.test(raw));
 const parts={language:null,task:Math.round(100*matched/Math.max(1,total)),polite:politeOk?100:(POLITE.test(raw)||!(formalSituation&&INFORMAL.test(raw))?50:0)};
 return {score,parts,verdict,matched,total,issues,better:scenario.models[0],source:"offline"};
}

/** Records an attempt (best score kept, the last 4 situations remembered). */
export function recordAttempt(history:CoachHistory,id:string,score:number,at=new Date().toISOString()):CoachHistory{
 const old=history.items[id];
 const item:CoachAttempt={attempts:(old?.attempts||0)+1,best:Math.max(old?.best||0,score),last:score,lastAt:at};
 return {v:1,items:{...history.items,[id]:item},recent:[id,...history.recent.filter(x=>x!==id)].slice(0,4)};
}
export function topicScores(history:CoachHistory,scenarios:CoachScenario[]){
 const by:Partial<Record<CoachCategory,{sum:number;n:number;total:number}>>={};
 for(const s of scenarios){const t=by[s.category]||(by[s.category]={sum:0,n:0,total:0});t.total++;const h=history.items[s.id];if(h){t.sum+=h.best;t.n++}}
 return by;
}
/** A2 opens once three A1 situations reach 75 points. */
export function a2Unlocked(history:CoachHistory,scenarios:CoachScenario[]){
 return scenarios.filter(s=>s.level==="A1"&&(history.items[s.id]?.best||0)>=75).length>=3;
}
/** Chooses the next situation: weak, unfinished situations first; new ones from the weakest topic; mastered ones rarely. */
export function nextScenario(history:CoachHistory,scenarios:CoachScenario[]):{scenario:CoachScenario;reason:CoachReason}{
 const open=a2Unlocked(history,scenarios);
 const attempted=Object.keys(history.items).length;
 if(!attempted){const first=scenarios.find(s=>s.level==="A1")||scenarios[0];return {scenario:first,reason:"start"}}
 const topics=topicScores(history,scenarios);
 const topicAvg=(c:CoachCategory)=>{const t=topics[c];return t&&t.n?t.sum/t.n:null};
 let best:{scenario:CoachScenario;reason:CoachReason;p:number}|null=null;
 for(const [index,s] of scenarios.entries()){
  if(s.level==="A2"&&!open)continue;
  if(history.recent.slice(0,3).includes(s.id))continue;
  const h=history.items[s.id];
  const avg=topicAvg(s.category);
  let p:number,reason:CoachReason;
  if(h&&h.best<80){p=90-h.best/2;reason="retry"}
  else if(!h){
   if(avg!==null&&avg<70){p=70+(70-avg)/2;reason="weak-topic"}
   else if(s.level==="A2"&&!scenarios.some(x=>x.level==="A2"&&history.items[x.id])){p=68;reason="level-up"}
   else{p=60;reason="new"}
  }
  else{p=15-h.attempts;reason="review"}
  p-=index*0.01; // stable order for equal priority
  if(!best||p>best.p)best={scenario:s,reason,p};
 }
 if(best)return {scenario:best.scenario,reason:best.reason};
 // Everything was seen in the last three turns (tiny pools): repeat the weakest.
 const weakest=[...scenarios].filter(s=>s.level==="A1"||open).sort((a,b)=>(history.items[a.id]?.best||0)-(history.items[b.id]?.best||0))[0];
 return {scenario:weakest,reason:"review"};
}
export function validHistory(value:unknown):CoachHistory{
 if(!value||typeof value!=="object")return EMPTY_HISTORY;
 const v=value as Partial<CoachHistory>;
 if(v.v!==1||!v.items||typeof v.items!=="object"||!Array.isArray(v.recent))return EMPTY_HISTORY;
 const items:Record<string,CoachAttempt>={};
 for(const [id,it] of Object.entries(v.items)){
  if(!it||typeof it!=="object")continue;
  const a=it as Partial<CoachAttempt>;
  const n=(x:unknown,max:number)=>typeof x==="number"&&Number.isFinite(x)?Math.max(0,Math.min(max,Math.round(x))):0;
  items[id.slice(0,60)]={attempts:n(a.attempts,100000),best:n(a.best,100),last:n(a.last,100),lastAt:typeof a.lastAt==="string"?a.lastAt.slice(0,30):""};
 }
 return {v:1,items,recent:v.recent.filter((x):x is string=>typeof x==="string").slice(0,4)};
}
