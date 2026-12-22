const STORE='worrySeedsV1';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
let seeds=[];let filter='all';let currentSeed=null;let recorder=null;let chunks=[];let timer=null;let seconds=0;let pendingAudio=null;let recordingRequested=false;

const COPY={
  'zh-CN':{
    _title:'烦恼种子',appName:'烦恼种子',appTagline:'把烦恼种下，让自己慢慢长大',navAbout:'关于',
    heroTitle:'说出此刻的烦恼',heroSub:'让情绪落地，也让改变开始生长。',recordHint:'最长 60 秒，松开后可编辑文字',
    statusAria:'种子状态',tabAll:'我的种子',tabGrowing:'正在生长',tabReview:'需要回访',tabFruited:'已经结果',
    writeBtn:'文字记录',emptyTitle:'还没有种子',emptySub:'说出一件正在困扰你的事，先让它被看见。',
    edKicker:'种下一颗种子',edTitle:'整理这份烦恼',closeAria:'关闭',lblName:'给它一个名字',phName:'例如：关于工作的不确定',
    lblBody:'此刻发生了什么',phBody:'录音转写或补充你的想法',lblWeight:'烦恼程度',w1:'轻微',w2:'持续',w3:'强烈',
    lblTag:'标签',lblReview:'下次回访',btnPlant:'种下这颗种子',lblProgress:'这段时间有什么变化',
    phProgress:'记录行动、变化、总结，无法解决也可以继续生长',btnKeep:'继续生长',btnResolve:'已经解决，结出果实',
    locale:'zh-CN',holdRecord:'按住录音',recording:s=>`正在录音 ${s}/60 秒`,recorded:s=>`录音 ${s} 秒`,
    noRecord:'当前浏览器不支持录音，请使用文字记录',noMic:'没有获得麦克风权限，可改用文字记录',
    needTitle:'请补充种子的名字和内容',planted:'种子已经种下',needProgress:'先写下这次的变化',
    ringAdded:'新的变化已经长进年轮',fruitedToast:'这颗种子已经结出果实',migrated:n=>`已安全迁移 ${n} 条旧记录`,
    oldSeed:'一颗旧种子',plantedLog:'种下这颗种子。',doneAt:'完成于',nextReview:'下次回访',
    stages:{fruited:'已经结果',rich:'枝叶渐丰',leaf:'长出新叶',sprout:'刚刚发芽'},
    tabs:{all:'我的种子',growing:'正在生长',review:'需要回访',fruited:'已经结果'},
    tags:['工作','感情','家庭','学习','人际关系','健康','其他'],
    days:[['1','1 天后'],['7','7 天后'],['30','30 天后'],['90','90 天后'],['365','1 年后']]
  },
  'zh-TW':{
    _title:'煩惱種子',appName:'煩惱種子',appTagline:'把煩惱種下，讓自己慢慢長大',navAbout:'關於',
    heroTitle:'說出此刻的煩惱',heroSub:'讓情緒落地，也讓改變開始生長。',recordHint:'最長 60 秒，鬆開後可編輯文字',
    statusAria:'種子狀態',tabAll:'我的種子',tabGrowing:'正在生長',tabReview:'需要回訪',tabFruited:'已經結果',
    writeBtn:'文字記錄',emptyTitle:'還沒有種子',emptySub:'說出一件正在困擾你的事，先讓它被看見。',
    edKicker:'種下一顆種子',edTitle:'整理這份煩惱',closeAria:'關閉',lblName:'給它一個名字',phName:'例如：關於工作的不確定',
    lblBody:'此刻發生了什麼',phBody:'錄音轉寫或補充你的想法',lblWeight:'煩惱程度',w1:'輕微',w2:'持續',w3:'強烈',
    lblTag:'標籤',lblReview:'下次回訪',btnPlant:'種下這顆種子',lblProgress:'這段時間有什麼變化',
    phProgress:'記錄行動、變化、總結，還沒解決也可以繼續生長',btnKeep:'繼續生長',btnResolve:'已經解決，結出果實',
    locale:'zh-TW',holdRecord:'按住錄音',recording:s=>`正在錄音 ${s}/60 秒`,recorded:s=>`錄音 ${s} 秒`,
    noRecord:'目前瀏覽器不支援錄音，請改用文字記錄',noMic:'未取得麥克風權限，可改用文字記錄',
    needTitle:'請填寫種子的名稱和內容',planted:'種子已經種下',needProgress:'先寫下這次的變化',
    ringAdded:'新的變化已經長進年輪',fruitedToast:'這顆種子已經結出果實',migrated:n=>`已安全遷移 ${n} 筆舊紀錄`,
    oldSeed:'一顆舊種子',plantedLog:'種下這顆種子。',doneAt:'完成於',nextReview:'下次回訪',
    stages:{fruited:'已經結果',rich:'枝葉漸豐',leaf:'長出新葉',sprout:'剛剛發芽'},
    tabs:{all:'我的種子',growing:'正在生長',review:'需要回訪',fruited:'已經結果'},
    tags:['工作','感情','家庭','學習','人際關係','健康','其他'],
    days:[['1','1 天後'],['7','7 天後'],['30','30 天後'],['90','90 天後'],['365','1 年後']]
  },
  en:{
    _title:'WorrySeed',appName:'WorrySeed',appTagline:'Bury a worry, and let time work on it',navAbout:'About',
    heroTitle:"Speak what's on your mind",heroSub:'Set it down in the soil and let change take root.',recordHint:'Up to 60 seconds; release to edit your note',
    statusAria:'Seed status',tabAll:'All Seeds',tabGrowing:'Growing',tabReview:'Check In',tabFruited:'Fruited',
    writeBtn:'Write Note',emptyTitle:'No seeds yet',emptySub:'Name one thing weighing on you—just let it be heard first.',
    edKicker:'Plant a seed',edTitle:'Put words to it',closeAria:'Close',lblName:'Give it a name',phName:'e.g., Uncertainty about work',
    lblBody:"What's happening right now",phBody:"Write down what's on your mind",lblWeight:'Weight',w1:'Light',w2:'Lingering',w3:'Heavy',
    lblTag:'Tag',lblReview:'Check back in',btnPlant:'Plant this seed',lblProgress:'What has shifted since then',
    phProgress:'Note any steps, shifts, or thoughts—even unfinished things can keep growing',btnKeep:'Keep growing',btnResolve:'Resolved — bear fruit',
    locale:'en-US',holdRecord:'Hold to record',recording:s=>`Recording ${s}/60s`,recorded:s=>`${s}s audio`,
    noRecord:'Recording is not supported in this browser; please write a note instead',noMic:'Microphone permission unavailable; you can write a note instead',
    needTitle:'Please add both a name and a note for this seed',planted:'Seed planted',needProgress:'Write down what shifted first',
    ringAdded:'Added a new growth ring',fruitedToast:'This seed has borne fruit',migrated:n=>`Safely migrated ${n} previous entries`,
    oldSeed:'An earlier seed',plantedLog:'Planted this seed.',doneAt:'Resolved',nextReview:'Next check-in',
    stages:{fruited:'Fruited',rich:'Full leaves',leaf:'New leaf',sprout:'Just sprouted'},
    tabs:{all:'All Seeds',growing:'Growing',review:'Check In',fruited:'Fruited'},
    tags:['Work','Relationships','Family','Study','Social','Health','Other'],
    days:[['1','In 1 day'],['7','In 7 days'],['30','In 30 days'],['90','In 90 days'],['365','In 1 year']]
  },
  ja:{
    _title:'WorrySeed',appName:'WorrySeed',appTagline:'悩みを土に埋めて、時間に預ける',navAbout:'概要',
    heroTitle:'いま気になっていることを話す',heroSub:'気持ちをそっと置いて、変化が根づくのを待ちます。',recordHint:'最大60秒。指を離すと文章を編集できます',
    statusAria:'種の状態',tabAll:'すべての種',tabGrowing:'育ち中',tabReview:'振り返り時期',tabFruited:'実った種',
    writeBtn:'文字で書く',emptyTitle:'まだ種はありません',emptySub:'気になっていることをひとつだけ、声か文字で置いてみてください。',
    edKicker:'種を植える',edTitle:'この悩みを書き留める',closeAria:'閉じる',lblName:'名前をつける',phName:'例：仕事の先行きについて',
    lblBody:'いま起きていること',phBody:'思いついたことをそのまま書く',lblWeight:'重さ',w1:'軽い',w2:'続く',w3:'重い',
    lblTag:'タグ',lblReview:'次の振り返り',btnPlant:'この種を植える',lblProgress:'あれから何か変わりましたか',
    phProgress:'小さな変化や気づきをメモ。未解決のまま育て続けても構いません',btnKeep:'育て続ける',btnResolve:'解決した・実りにする',
    locale:'ja-JP',holdRecord:'長押しで録音',recording:s=>`録音中 ${s}/60秒`,recorded:s=>`録音 ${s}秒`,
    noRecord:'このブラウザは録音に非対応です。文字入力をお使いください',noMic:'マイク権限がないため、文字で記録できます',
    needTitle:'種の名前と内容を入力してください',planted:'種を植えました',needProgress:'今回の変化をひと言書いてください',
    ringAdded:'新しい年輪が加わりました',fruitedToast:'この種が実りました',migrated:n=>`${n} 件の旧記録を移行しました`,
    oldSeed:'昔の種',plantedLog:'この種を植えました。',doneAt:'実った日',nextReview:'次の振り返り',
    stages:{fruited:'実った',rich:'葉が茂る',leaf:'新しい葉',sprout:'芽が出たばかり'},
    tabs:{all:'すべての種',growing:'育ち中',review:'振り返り時期',fruited:'実った種'},
    tags:['仕事','恋愛','家族','学び','人間関係','健康','その他'],
    days:[['1','1日後'],['7','7日後'],['30','30日後'],['90','90日後'],['365','1年後']]
  },
  ko:{
    _title:'WorrySeed',appName:'WorrySeed',appTagline:'고민을 흙에 묻고 시간에 맡기세요',navAbout:'소개',
    heroTitle:'지금의 고민을 말해 보세요',heroSub:'마음을 내려놓고 변화가 뿌리내리게 두세요.',recordHint:'최대 60초, 손을 떼면 글로 다듬을 수 있습니다',
    statusAria:'씨앗 상태',tabAll:'내 씨앗',tabGrowing:'자라는 중',tabReview:'다시 볼 때',tabFruited:'열매 맺음',
    writeBtn:'글로 쓰기',emptyTitle:'아직 씨앗이 없습니다',emptySub:'지금 마음을 무겁게 하는 일 하나를 먼저 꺼내 보세요.',
    edKicker:'씨앗 심기',edTitle:'이 고민 정리하기',closeAria:'닫기',lblName:'이름 붙이기',phName:'예: 일에 대한 불확실함',
    lblBody:'지금 어떤 일이 있나요',phBody:'떠오르는 생각을 그대로 적어 보세요',lblWeight:'무게',w1:'가벼움',w2:'계속됨',w3:'무거움',
    lblTag:'태그',lblReview:'다음 확인',btnPlant:'이 씨앗 심기',lblProgress:'그동안 어떤 변화가 있었나요',
    phProgress:'작은 시도나 생각을 적어 두세요. 아직 해결되지 않아도 계속 자랄 수 있습니다',btnKeep:'계속 키우기',btnResolve:'해결됨 · 열매 맺기',
    locale:'ko-KR',holdRecord:'길게 눌러 녹음',recording:s=>`녹음 중 ${s}/60초`,recorded:s=>`녹음 ${s}초`,
    noRecord:'이 브라우저는 녹음을 지원하지 않습니다. 글로 기록해 주세요',noMic:'마이크 권한이 없어 글쓰기로 대신할 수 있습니다',
    needTitle:'씨앗 이름과 내용을 입력해 주세요',planted:'씨앗을 심었습니다',needProgress:'이번 변화를 먼저 적어 주세요',
    ringAdded:'새로운 나이테가 생겼습니다',fruitedToast:'이 씨앗이 열매를 맺었습니다',migrated:n=>`이전 기록 ${n}건을 안전하게 옮겼습니다`,
    oldSeed:'이전 씨앗',plantedLog:'이 씨앗을 심었습니다.',doneAt:'완료일',nextReview:'다음 확인',
    stages:{fruited:'열매 맺음',rich:'잎이 무성함',leaf:'새 잎이 남',sprout:'막 싹이 틈'},
    tabs:{all:'내 씨앗',growing:'자라는 중',review:'다시 볼 때',fruited:'열매 맺음'},
    tags:['일','관계','가족','공부','대인관계','건강','기타'],
    days:[['1','1일 후'],['7','7일 후'],['30','30일 후'],['90','90일 후'],['365','1년 후']]
  }
};
window.FOXLAOY_I18N = COPY;

function lang(){return COPY[document.documentElement.dataset.lang]?document.documentElement.dataset.lang:'en'}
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
