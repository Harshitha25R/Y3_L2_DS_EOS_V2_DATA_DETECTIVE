"use strict";
/* Data Detective. Questions live in questions.js. */
const POINTS={"Recall/Understand":4,"Application":6,"HOTS":10};
const TOTAL=QUESTIONS.length;                              // 18
const ILMS=ILM_NAMES.length;                               // 6 ILMs of 3 questions
const ILM_OF=QUESTIONS.map((q,i)=>q.ilm?ILM_NAMES.indexOf(q.ilm):Math.floor(i/3));
const PER_MILESTONE=6;
const ARRANGE="Arrange/Sequence";

const $=id=>document.getElementById(id);
const stage=$("stage"),nextBtn=$("nextBtn");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const plain=t=>String(t).replace(/^\s*[A-C][).]\s+/i,"");  // options show no A, B, C
const answeredIn=(k,done)=>ILM_OF.slice(0,done).filter(x=>x===k).length;
let screen="intro",index=0,answers=[],order=[],sound=false,readTimer=null;

const READ_MS=[8000,8000,8000,8000,8000,8000,8000,8000,8000,8000,8000,8000,5000,8000,8000,8000,8000,8000];   // reading time per question, measured from the original
const LOOSE_MATCH=false;   // the original matches the answer text exactly

const boardEl=$("board"),pad=$("pad");
const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const CASES=["The Right Question","The Missing Riders","The Hidden Pattern","The Future Clue","The Tough Choice","The Final Investigation"];
const TOPIC=["Framing data problems","Data quality, errors and bias","Reading patterns in data","From trends to forecasts","Data-driven choices","An end-to-end investigation"];
const REWARDS=["Rookie Detective","Detective","Inspector","Chief Data Detective"];

/* ---------- Case board: 6 case files, 3 clue spots each ---------- */
const CASE_AT=k=>({x:34+(k%2)*432,y:108+Math.floor(k/2)*240});
const CLUE_AT=(k,j)=>{const c=CASE_AT(k);return {x:c.x+22+j*128,y:c.y+110};};
const PIN=(q)=>{const c=CLUE_AT(ILM_OF[q],q%3);return [c.x+56,c.y+12];};

// done: questions answered. scores: show points on each case (report).
function drawBoard(done,scores,fresh){
  let html=`<div class="board-title">Case board</div>`,tops="";
  CASES.forEach((name,k)=>{
    const c=CASE_AT(k),closed=answeredIn(k,done)===3,live=screen==="question"&&ILM_OF[index]===k;
    let clues="";
    for(let j=0;j<3;j++){
      const q=k*3+j,p=CLUE_AT(k,j);
      const cls=q<done?`found${fresh&&q===done-1?" fresh":""}`:`empty${live&&q===index?" now":""}`;
      clues+=`<div class="clue ${cls}" style="left:${p.x-c.x}px;top:110px">${q<done?`Clue<br>${q+1}`:""}</div>`;
    }
    const stamp=scores?`<div class="stamp">${scores[k].p}/${scores[k].max}<small>points</small></div>`
      :closed?`<div class="stamp${fresh&&done===k*3+3?" fresh":""}">CLOSED</div>`:"";
    html+=`<div class="case${live?" now":""}" style="left:${c.x}px;top:${c.y}px"><span class="no">CASE ${k+1}</span>${clues}</div>`;
    // titles and stamps sit above the red string, so it never crosses their text
    tops+=`<div class="case-top" style="left:${c.x}px;top:${c.y}px"><h2>${esc(name)}</h2><p class="sub">${esc(TOPIC[k])}</p>${stamp}</div>`;
  });
  // red string joins every clue found so far, in order
  const pins=Array.from({length:done},(_,q)=>PIN(q));
  let d="";
  pins.forEach(([x,y],n)=>{
    if(!n){d+=`M${x} ${y}`;return;}
    const [px,py]=pins[n-1];
    d+=` Q${(px+x)/2} ${Math.max(py,y)+36} ${x} ${y}`;            // a gentle sag between pins
  });
  html+=`<svg class="strings" viewBox="0 0 900 860" aria-hidden="true"><path id="string" d="${d}"/>${pins.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9"/>`).join("")}</svg>`+tops;
  boardEl.innerHTML=html;
  boardEl.setAttribute("aria-label",`Case board: ${done} of ${TOTAL} clues pinned.`);
  const path=$("string");
  if(fresh&&!still&&done>1&&path.getTotalLength){                // draw the newest stretch of string
    const all=path.getTotalLength(),cut=pathLengthTo(done-1);
    path.style.strokeDasharray=`${all} ${all}`;
    path.animate([{strokeDashoffset:all-cut},{strokeDashoffset:0}],{duration:700,easing:"ease-out"});
  }
}
function pathLengthTo(n){                                        // length of the string up to pin n
  const p=document.createElementNS("http://www.w3.org/2000/svg","path");
  p.setAttribute("d",$("string").getAttribute("d").split(" Q").slice(0,n).join(" Q"));
  $("string").parentNode.appendChild(p);
  const l=p.getTotalLength();p.remove();return l;
}

/* ---------- Drawings ---------- */
const LENS=`<svg class="lens" id="lens" viewBox="0 0 120 120" aria-hidden="true"><circle cx="50" cy="50" r="36" fill="#ffffff55" stroke="#1f1a33" stroke-width="10"/><path d="M76 76l32 32" stroke="#1f1a33" stroke-width="16" stroke-linecap="round"/><path d="M34 40q6-12 18-14" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>`;
const CLIP=`<svg class="clip" viewBox="0 0 34 56" aria-hidden="true"><path d="M10 50V12q0-8 7-8t7 8v34q0 5-4 5t-4-5V16" fill="none" stroke="#7c8497" stroke-width="4" stroke-linecap="round"/></svg>`;
const PRIZE=[
  `<circle cx="96" cy="84" r="56" fill="#cfeaf5" stroke="#3a2f4f" stroke-width="14"/><path d="M136 124l46 46" stroke="#7a4e27" stroke-width="24" stroke-linecap="round"/><path d="M66 70q10-22 32-26" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`,
  `<rect x="44" y="22" width="120" height="156" rx="10" fill="#d62839"/><rect x="58" y="22" width="106" height="156" rx="6" fill="#fffaf0"/>${[0,1,2,3,4].map(i=>`<path d="M74 ${56+i*24}h74" stroke="#cbd6e6" stroke-width="6" stroke-linecap="round"/>`).join("")}<path d="M74 56h46" stroke="#1f1a33" stroke-width="6" stroke-linecap="round"/><path d="M150 40l30 104-10 6-30-104Z" fill="#ffcf5c"/><path d="M170 150l10-6 2 22Z" fill="#1f1a33"/>${[0,1,2,3,4,5].map(i=>`<circle cx="44" cy="${38+i*26}" r="6" fill="#3a2f4f"/>`).join("")}`,
  `<path d="M24 136q76-34 152 0" fill="#8a6a46"/><path d="M40 132q4-78 60-82 56 4 60 82Z" fill="#a37d52"/><path d="M40 132q60-22 120 0" fill="none" stroke="#5c4127" stroke-width="12"/><path d="M100 50l-6 82M70 64l14 66M130 64l-14 66" stroke="#8a6a46" stroke-width="5"/><path d="M84 52q16-18 32 0" fill="#5c4127"/><path d="M28 140q-12 14 0 22l30-14Z" fill="#a37d52"/><path d="M172 140q12 14 0 22l-30-14Z" fill="#a37d52"/>`,
  `<path d="M30 60q4-34 70-34t70 34Z" fill="#a37d52"/><path d="M22 64h156" stroke="#5c4127" stroke-width="12" stroke-linecap="round"/><circle cx="84" cy="122" r="40" fill="#cfeaf5" stroke="#3a2f4f" stroke-width="12"/><path d="M112 150l40 36" stroke="#7a4e27" stroke-width="20" stroke-linecap="round"/><path d="M64 110q8-16 24-18" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><g fill="#ffcf5c"><path d="M168 96l5 12 13 2-10 9 3 13-11-7-11 7 3-13-10-9 13-2Z"/><path d="M30 106l4 8 9 2-7 6 2 9-8-5-8 5 2-9-7-6 9-2Z"/></g>`
].map(d=>`<svg viewBox="0 0 200 200" aria-hidden="true">${d}</svg>`);

/* ---------- Screens ---------- */
function say(html){pad.className="pad";pad.innerHTML=`<div class="paper say">${html}</div>`;}
const closedCases=done=>CASES.filter((_,k)=>answeredIn(k,done)===3);
const list=a=>a.length>1?a.slice(0,-1).join(", ")+" and "+a[a.length-1]:a[0]||"";

function intro(){
  show("intro","","Start assessment");
  drawBoard(0);
  say(`<p class="sub">End of Skill assessment, about 20 minutes</p>
    <h1>Data Detective</h1>
    <p>Six data cases are waiting on the board. Each case has three clues to find.</p>
    <p>Read each question carefully, pick your lead, and pin the clue. Close all six cases to finish the investigation.</p>`);
}
function question(){
  const q=QUESTIONS[index],k=ILM_OF[index];
  show("question",`ILM ${k+1}`,"Next");
  drawBoard(index,null,index>0);
  pad.className="pad";
  pad.innerHTML=`<div class="paper"><div class="meta"><span>Case ${k+1}: ${esc(CASES[k])}</span><span>Question ${index+1} of ${TOTAL}</span></div>
      <div class="qwrap"><div class="qtext" id="qtext" tabindex="-1">${esc(q.question)}</div>${LENS}</div></div>
    <div class="status" id="status"><i></i>Examining the evidence</div>
    <div class="options" role="radiogroup" aria-labelledby="qtext">${order[index].map(o=>
      `<button class="option" role="radio" aria-checked="false" disabled>${CLIP}<span class="ink" aria-hidden="true"></span><span class="text">${esc(plain(o.text))}</span></button>`).join("")}</div>`;
  const time=openAfterReading(()=>{$("status").innerHTML="<i></i>Pick your lead";$("lens").remove();});
  const lens=$("lens"),w=$("qtext").offsetWidth;
  if(!still)lens.animate([{left:"0px"},{left:w+"px"}],{duration:Math.min(time,2600),iterations:Math.ceil(time/2600),direction:"alternate",easing:"ease-in-out"});
  else lens.style.display="none";
}
function milestone(n){
  const done=n*PER_MILESTONE,closed=closedCases(done);
  show("milestone",`Milestone ${n} of 3`,"Continue");
  drawBoard(done,null,true);
  say(`<p class="sub">Milestone ${n} of 3</p>
    <h1>${n===3?"Fantastic!":"Well done!"}</h1>
    <p>You’ve completed ${done} questions.</p>
    <p>${n===3?"Every clue is pinned and all six cases are closed. Great investigating!":`Cases closed: ${esc(list(closed))}.`}</p>`);
}
function confirmScreen(){
  show("confirm","Final submission","Confirm submit");
  drawBoard(TOTAL);
  say(`<p class="sub">Assessment complete</p>
    <h1>Ready to submit?</h1>
    <p>You have answered all 18 questions. Once submitted, your answers are locked and cannot be changed.</p>
    <p>Your result summary will be displayed after submission.</p>`);
}
function report(){
  const s=score();
  show("report","Result report","End");
  drawBoard(TOTAL,s.ilm);
  pad.className="pad result";
  pad.innerHTML=`<h1>You scored ${s.pct.toFixed(1)}%</h1>
    <div class="card prize"><div class="award">${PRIZE[s.reward-1]}<div><strong>${REWARDS[s.reward-1]}</strong><span>Detective rank ${s.reward} of 4</span></div></div>
      <div class="points"><strong>${s.points}/${s.max}</strong><span>Rank points</span></div></div>
    <div class="card levels"><h2>Results by thinking level</h2>${levelBars(s)}</div>`;
}
function end(){
  show("end","","");
  drawBoard(TOTAL);
  say(`<h1>Thank you!</h1><p>Case closed! You have completed your Data Science assessment. Keep asking questions and following the evidence.</p>`);
}

/* ================= Assessment engine =================
   Answer checking, shuffle seed, reading times and reward limits match the original package. */
function fit(){                               // fixed 1920 x 1080 stage, scaled to fit the window
  const s=Math.min(innerWidth/1920,innerHeight/1080);
  stage.style.transform=`translate(-50%,-50%) scale(${s})`;
}
function setSound(on){
  sound=on;
  $("soundBtn").textContent=`Sound: ${on?"On":"Off"}`;
  $("soundBtn").setAttribute("aria-pressed",on);
  const b=$("bgm");
  if(!on){b.pause();return;}
  b.volume=.16;
  const p=b.play();
  if(p)p.catch(()=>{if(sound)setSound(false);});
}
function show(name,label,button){
  clearTimeout(readTimer);
  screen=name;
  stage.dataset.screen=name;
  $("ilmIndicator").textContent=label;
  nextBtn.hidden=!button;
  nextBtn.textContent=button;
  nextBtn.disabled=false;
}
function shuffle(list,seed){
  const a=list.slice();
  let x=(seed>>>0)||123456789;
  for(let i=a.length-1;i>0;i--){x=(1664525*x+1013904223)>>>0;const j=x%(i+1);[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function start(){
  index=0;
  answers=Array(TOTAL).fill(null);
  order=QUESTIONS.map((q,i)=>q.type===ARRANGE?q.options.map((text,original)=>({text,original})):shuffle(q.options.map((text,original)=>({text,original})),(i+1)*997+q.question.length));
  setSound(true);
  question();
}
// Wires up the options that question() has just drawn, and opens them after the reading time.
// Steps to arrange have no option buttons: the layout opens them in onOpen.
function openAfterReading(onOpen){
  const list=[...document.querySelectorAll(".option")],time=READ_MS[index];
  nextBtn.disabled=true;
  list.forEach((b,i)=>{b.onclick=()=>choose(i);});
  $("qtext").focus({preventScroll:true});
  readTimer=setTimeout(()=>{list.forEach(b=>{b.disabled=false;});onOpen();},time);
  return time;
}
function choose(i){
  const list=[...document.querySelectorAll(".option")];
  if(screen!=="question"||!list[i]||list[i].disabled)return;
  answers[index]=order[index][i].original;
  list.forEach((b,n)=>{b.classList.toggle("selected",n===i);b.setAttribute("aria-checked",n===i);});
  nextBtn.disabled=false;
}
const tidy=s=>String(s??"").trim().replace(/[.\s]+$/g,"");
function isRight(q,i){
  const a=answers[i];
  if(q.type===ARRANGE)return Array.isArray(a)&&a.map(n=>q.options[n]).join("\n")===q.answer;  // the whole order must match
  if(q.correctIndex!==undefined)return a===q.correctIndex;
  return LOOSE_MATCH?tidy(q.options[a])===tidy(q.answer):q.options[a]===q.answer;
}
function score(){
  const level={},ilm=ILM_NAMES.map(()=>({p:0,max:0}));
  Object.keys(POINTS).forEach(k=>{level[k]={p:0,max:0};});
  let points=0,correct=0,max=0;
  QUESTIONS.forEach((q,i)=>{
    const v=POINTS[q.thinking],k=ILM_OF[i];
    max+=v;level[q.thinking].max+=v;ilm[k].max+=v;
    if(!isRight(q,i))return;
    points+=v;correct++;level[q.thinking].p+=v;ilm[k].p+=v;
  });
  const pct=Math.round(points/max*1000)/10;
  return {level,ilm,points,correct,max,pct,reward:pct>=85?4:pct>=70?3:pct>=50?2:1};
}
function levelBars(s){
  return Object.entries(s.level).map(([k,v])=>
    `<div class="bar"><span>${esc(k)}</span><em>${v.p}/${v.max}</em><i><b style="width:${v.max?v.p/v.max*100:0}%"></b></i></div>`).join("");
}
function next(){
  if(nextBtn.disabled||nextBtn.hidden)return;
  if(screen==="intro")start();
  else if(screen==="question"){
    index++;
    if(index%PER_MILESTONE===0)milestone(index/PER_MILESTONE);else question();
  }
  else if(screen==="milestone"){if(index>=TOTAL)confirmScreen();else question();}
  else if(screen==="confirm"){setSound(false);report();}
  else if(screen==="report"){end();$("helpBtn").disabled=true;$("soundBtn").disabled=true;}
}
function help(open){
  $("overlay").hidden=!open;
  (open?$("closeDialog"):$("helpBtn")).focus();
}
nextBtn.onclick=next;
$("helpBtn").onclick=()=>help(true);
$("closeDialog").onclick=()=>help(false);
$("soundBtn").onclick=()=>setSound(!sound);
addEventListener("keydown",e=>{
  if(!$("overlay").hidden){
    if(e.key==="Escape")help(false);
    if(e.key==="Tab")e.preventDefault();
    return;
  }
  const pick={1:0,2:1,3:2}[e.key];
  if(pick!==undefined&&!e.ctrlKey&&!e.metaKey&&!e.altKey)choose(pick);
  else if(e.key==="Enter"&&!e.repeat&&!(e.target.closest&&e.target.closest("button"))){e.preventDefault();next();}
});
addEventListener("resize",fit);
fit();
intro();
