const STORE='worrySeedsV1';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
let seeds=[];let filter='all';let currentSeed=null;let recorder=null;let chunks=[];let timer=null;let seconds=0;let pendingAudio=null;let recordingRequested=false;

const COPY={
  zh:{
    locale:'zh-CN',
    holdRecord:'按住录音',
    recording:s=>`正在录音 ${s}/60 秒`,
    recorded:s=>`录音 ${s} 秒`,
    noRecord:'当前浏览器不支持录音，请使用文字记录',
    noMic:'没有获得麦克风权限，可改用文字记录',
    needTitle:'请补充种子的名字和内容',
    planted:'种子已经种下',
    needProgress:'先写下这次的变化',
    ringAdded:'新的变化已经长进年轮',
    fruitedToast:'这颗种子已经结出果实',
    migrated:n=>`已安全迁移 ${n} 条旧记录`,
    oldSeed:'一颗旧种子',
    plantedLog:'种下这颗种子。',
    doneAt:'完成于',
    nextReview:'下次回访',
    stages:{fruited:'已经结果',rich:'枝叶渐丰',leaf:'长出新叶',sprout:'刚刚发芽'},
    tabs:{all:'我的种子',growing:'正在生长',review:'需要回访',fruited:'已经结果'},
    tags:['工作','感情','家庭','学习','人际关系','健康','其他'],
    days:[['1','1 天后'],['7','7 天后'],['30','30 天后'],['90','90 天后'],['365','1 年后']]
  },
  en:{
    locale:'en-US',
    holdRecord:'Hold to record',
    recording:s=>`Recording ${s}/60s`,
    recorded:s=>`${s}s audio`,
    noRecord:'Recording is not supported in this browser; please write a note instead',
    noMic:'Microphone permission unavailable; you can write a note instead',
    needTitle:'Please add both a name and a note for this seed',
    planted:'Seed planted',
    needProgress:'Write down what shifted first',
    ringAdded:'Added a new growth ring',
    fruitedToast:'This seed has borne fruit',
    migrated:n=>`Safely migrated ${n} previous entries`,
    oldSeed:'An earlier seed',
    plantedLog:'Planted this seed.',
    doneAt:'Resolved',
    nextReview:'Next check-in',
    stages:{fruited:'Fruited',rich:'Full leaves',leaf:'New leaf',sprout:'Just sprouted'},
    tabs:{all:'All Seeds',growing:'Growing',review:'Check In',fruited:'Fruited'},
    tags:['Work','Relationships','Family','Study','Social','Health','Other'],
    days:[['1','In 1 day'],['7','In 7 days'],['30','In 30 days'],['90','In 90 days'],['365','In 1 year']]
  }
};

function lang(){return document.documentElement.dataset.lang==='zh'?'zh':'en'}
function t(){return COPY[lang()]}
function uid(){return `${Date.now()}-${Math.random().toString(36).slice(2,8)}`}
function addDays(n){const d=new Date();d.setDate(d.getDate()+Number(n));return d.toISOString()}
function fmt(iso){return new Intl.DateTimeFormat(t().locale,{month:'short',day:'numeric'}).format(new Date(iso))}
function stage(seed){
  const s=t().stages;
  if(seed.status==='fruited')return[s.fruited,'♧'];
  const logs=seed.growthLogs?.length||0;
  if(logs>=3)return[s.rich,'♧'];
  if(logs>=1)return[s.leaf,'⌁'];
  return[s.sprout,'⌁'];
}

function syncSelects(){
  const c=t();
  const tagEl=$('#seedTag'), daysEl=$('#reviewDays');
  const prevTagIdx=tagEl.selectedIndex>=0?tagEl.selectedIndex:0;
  const prevDaysVal=daysEl.value||'7';
  tagEl.innerHTML=c.tags.map(v=>`<option value="${v}">${v}</option>`).join('');
  tagEl.selectedIndex=Math.min(prevTagIdx,c.tags.length-1);
  daysEl.innerHTML=c.days.map(([v,lbl])=>`<option value="${v}">${lbl}</option>`).join('');
  daysEl.value=prevDaysVal;
  if(!recorder||recorder.state==='inactive')$('#recordLabel').textContent=c.holdRecord;
  $('#seed-list-title').textContent=c.tabs[filter]||c.tabs.all;
}

function save(){localStorage.setItem(STORE,JSON.stringify(seeds));render()}
function load(){try{seeds=JSON.parse(localStorage.getItem(STORE)||'[]')}catch{seeds=[]}if(!seeds.length)migrateLegacy();syncSelects();render()}
function migrateLegacy(){const now=new Date().toISOString();let imported=[];try{const bottles=JSON.parse(localStorage.getItem('worryBottles')||'[]');imported.push(...bottles.map(b=>({id:`bottle-${b.id||uid()}`,title:b.title||t().oldSeed,content:b.content||'',tag:t().tags[6],intensity:b.intensity||2,createdAt:b.createdAt||now,nextReviewAt:b.sealUntil||now,status:b.status==='resolved'?'fruited':new Date(b.sealUntil||0)<=new Date()?'review':'growing',growthLogs:(b.reflections||[]).map(r=>({createdAt:r.date||now,text:r.content||String(r)})),legacySource:'worrybottle'})))}catch{}try{const worries=JSON.parse(localStorage.getItem('worries')||'[]');imported.push(...worries.map(w=>({id:`box-${w.id||uid()}`,title:(w.content||t().oldSeed).slice(0,28),content:w.content||'',tag:w.tags?.[0]||t().tags[6],intensity:w.emotion==='😫'?3:w.emotion==='😌'?1:2,createdAt:w.createTime||now,nextReviewAt:w.openTime||now,status:w.solved?'fruited':new Date(w.openTime||0)<=new Date()?'review':'growing',growthLogs:[],legacySource:'worrybox'})))}catch{}if(imported.length){seeds=imported;localStorage.setItem(STORE,JSON.stringify(seeds));toast(t().migrated(imported.length))}}
function render(){const c=t();const list=$('#seedList');const today=new Date();seeds.forEach(s=>{if(s.status==='growing'&&new Date(s.nextReviewAt)<=today)s.status='review'});const visible=filter==='all'?seeds:seeds.filter(s=>s.status===filter);list.innerHTML='';$('#emptyState').hidden=visible.length>0;visible.sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).forEach(seed=>{const [label,icon]=stage(seed);const card=document.createElement('article');card.className='seed-card';card.tabIndex=0;card.innerHTML=`<div class="stage-art" aria-hidden="true">${icon}</div><div><h3>${esc(seed.title)}</h3><p>${esc(seed.content).slice(0,72)}</p><div class="card-stage">${label}</div></div><div class="review-date">${seed.status==='fruited'?c.doneAt:c.nextReview}<br>${fmt(seed.status==='fruited'?seed.resolvedAt:seed.nextReviewAt)}</div>`;card.onclick=()=>openDetail(seed.id);card.onkeydown=e=>{if(e.key==='Enter')openDetail(seed.id)};list.append(card)});localStorage.setItem(STORE,JSON.stringify(seeds))}
function esc(v=''){const d=document.createElement('div');d.textContent=v;return d.innerHTML}
function toast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2300)}
function openEditor(){pendingAudio=null;$('#seedForm').reset();syncSelects();$('#audioPreview').hidden=true;$('#editorDialog').showModal()}
async function startRecording(){if(!navigator.mediaDevices?.getUserMedia){toast(t().noRecord);openEditor();return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});chunks=[];seconds=0;recorder=new MediaRecorder(stream);recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=()=>{stream.getTracks().forEach(tr=>tr.stop());pendingAudio=new Blob(chunks,{type:recorder.mimeType});const url=URL.createObjectURL(pendingAudio);$('#recordedAudio').src=url;$('#audioDuration').textContent=t().recorded(seconds);$('#audioPreview').hidden=false;$('#editorDialog').showModal()};recorder.start();$('#recordButton').classList.add('recording');timer=setInterval(()=>{seconds++;$('#recordLabel').textContent=t().recording(seconds);if(seconds>=60)stopRecording()},1000);if(!recordingRequested)stopRecording()}catch{toast(t().noMic)}}
function stopRecording(){if(!recorder||recorder.state==='inactive')return;clearInterval(timer);recorder.stop();$('#recordButton').classList.remove('recording');$('#recordLabel').textContent=t().holdRecord}
function openDetail(id){currentSeed=seeds.find(s=>s.id===id);if(!currentSeed)return;const [label]=stage(currentSeed);$('#detailStage').textContent=label;$('#detailTitle').textContent=currentSeed.title;$('#detailContent').textContent=currentSeed.content;$('#growthTimeline').innerHTML=`<div class="timeline-item"><time>${fmt(currentSeed.createdAt)}</time><p>${t().plantedLog}</p></div>${(currentSeed.growthLogs||[]).map(l=>`<div class="timeline-item"><time>${fmt(l.createdAt)}</time><p>${esc(l.text)}</p></div>`).join('')}`;$('#progressForm').hidden=currentSeed.status==='fruited';$('#detailDialog').showModal()}

$('#seedForm').addEventListener('submit',async e=>{e.preventDefault();const title=$('#seedTitle').value.trim();const content=$('#seedContent').value.trim();if(!title||!content){toast(t().needTitle);return}const seed={id:uid(),title,content,tag:$('#seedTag').value,intensity:Number(new FormData(e.target).get('intensity')),createdAt:new Date().toISOString(),nextReviewAt:addDays($('#reviewDays').value),status:'growing',growthLogs:[]};if(pendingAudio){seed.hasAudio=true;await putAudio(seed.id,pendingAudio)}seeds.push(seed);save();$('#editorDialog').close();toast(t().planted)});
$('#progressForm').addEventListener('submit',e=>{e.preventDefault();const text=$('#progressText').value.trim();if(!text)return toast(t().needProgress);currentSeed.growthLogs.push({createdAt:new Date().toISOString(),text});currentSeed.status='growing';currentSeed.nextReviewAt=addDays(7);$('#progressText').value='';save();$('#detailDialog').close();toast(t().ringAdded)});
$('#resolveButton').onclick=()=>{const text=$('#progressText').value.trim();if(text)currentSeed.growthLogs.push({createdAt:new Date().toISOString(),text});currentSeed.status='fruited';currentSeed.resolvedAt=new Date().toISOString();save();$('#detailDialog').close();toast(t().fruitedToast)};
$$('.status-tab').forEach(btn=>btn.onclick=()=>{$$('.status-tab').forEach(b=>b.classList.remove('active'));btn.classList.add('active');filter=btn.dataset.filter;$('#seed-list-title').textContent=t().tabs[filter]||t().tabs.all;render()});
$('#newTextSeed').onclick=openEditor;$('#closeEditor').onclick=()=>$('#editorDialog').close();$('#recordButton').addEventListener('pointerdown',e=>{e.preventDefault();recordingRequested=true;startRecording()});$('#recordButton').addEventListener('pointerup',()=>{recordingRequested=false;stopRecording()});$('#recordButton').addEventListener('pointercancel',()=>{recordingRequested=false;stopRecording()});$('[data-close-detail]').onclick=()=>$('#detailDialog').close();

window.addEventListener('foxlaoy:langchange',()=>{syncSelects();render();if($('#detailDialog').open&&currentSeed)openDetail(currentSeed.id)});

function putAudio(id,blob){return new Promise((resolve,reject)=>{const req=indexedDB.open('WorrySeedAudio',1);req.onupgradeneeded=()=>req.result.createObjectStore('audio');req.onerror=()=>reject(req.error);req.onsuccess=()=>{const tx=req.result.transaction('audio','readwrite');tx.objectStore('audio').put(blob,id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)}})}
load();
