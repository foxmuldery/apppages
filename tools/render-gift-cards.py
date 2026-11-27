from pathlib import Path
import json,html,base64,sys
R=Path(__file__).resolve().parents[1]
def attr(x):return html.escape(x,quote=True)
def data(rel):return 'data:image/webp;base64,'+base64.b64encode((R/'assets/foxlaoy'/rel).read_bytes()).decode()
words={
'memo':('VOICE NOTES','把灵感录下来','录音、离线转写，把灵感收进卡片。','#1d4392','#ecdab0','#f7e8c5'),
'light':('FLASH METER','先算灯，再按快门','单灯功率和三灯离机闪，都在这一个计算器里。','#704413','#e8ab4b','#f8e9cf'),
'stars':('WEB CLIPPINGS','收藏网页里的好句','把网页里的句子存成卡片，下次想找时不用再翻浏览记录。','#514a86','#c9b9e5','#eee5f8'),
'story':('STORY CARDS','把故事拆成场次','用卡片记剧情、排场次，也可以把顺序打散重来。','#8d3847','#c88391','#f6e1e1'),
'photo':('PHOTO BORDERS','给照片加边框','用相框、留白和不同版式，给照片一个好看的边。','#3a5a37','#a6b18b','#e8eddc'),
'seed':('WORRY SEED','把烦恼种起来','给心里放不下的事找个地方，留一份只给自己看的记录。','#8a4536','#e9b29a','#f8e6d8'),
'cat':('DESK BREAKS','让猫提醒你休息','在 Mac 上提醒你起身走走，别在桌前一坐就是半天。','#27546a','#789ca6','#e3edef')
}
items=json.loads((R/'data/foxlaoy-tools.json').read_text())
cards=[];templates=[]
for i,t in enumerate(items,1):
 key=t['id']; e,short,long,ink,color,wash=words[key]; title=attr(t['title']); n=f'{i:02}'
 href=attr(t['url'] if t['url'].startswith('https://') else 'https://apps.foxlaoy.com/'+t['url'])
 picture=data(('illustrations/' if key in ['memo','light'] else 'gift/')+key+'.webp')
 shots=[]
 for j,(pic,desc) in enumerate(t['frames']):
  shots.append(f'<figure data-slide="{j}" {"hidden" if j else ""}><img src="{data("frames/"+pic)}" alt="{attr(desc)}"><figcaption>{attr(desc)}</figcaption></figure>')
 controls=''.join(f'<button type="button" data-shot="{j}" aria-pressed="{str(j==0).lower()}">{attr(desc)}</button>' for j,(_,desc) in enumerate(t['frames'])) if len(shots)>1 else ''
 cards.append(f'''<li class="card" data-category="{attr(t['category'])}" data-search="{attr(' '.join([t['title'],e,short,t['category'],*t.get('keywords',[])]))}" style="--tone:{ink};--print:{color};--wash:{wash}">
 <article><button type="button" data-unseal="{key}" class="front" aria-label="翻到{title}礼物卡背面">
   <span class="eyebrow"><span>{e}</span><span class="edition-no">No. {n}</span></span>
   <span class="print"><img src="{picture}" alt="" width="540" height="540" {"loading=lazy" if i>4 else ""}></span>
   <span class="card-type">{attr(t['category'])}</span><strong>{title}</strong><span class="purpose">{short}</span>
   <span class="unseal">翻到背面 <span class="turn-mark" aria-hidden="true">⤾</span></span>
 </button><a class="quick" href="{href}" aria-label="直接打开{title}">打开工具 <span aria-hidden="true">↗</span></a></article>
 </li>''')
 templates.append(f'''<template id="back-{key}">
 <p class="detail-serial"><span>卡片背面</span> No. {n} · {e}</p><span class="back-stamp" aria-hidden="true">FOX<br>LABS</span>
 <h2 id="detail-title">{title}</h2><p class="detail-copy">{long}</p>
 <p class="proof-label">工具界面</p><div class="screens">{''.join(shots)}</div>
 <div class="screen-choice">{controls}</div>
 <a class="primary" href="{href}">打开工具 <span aria-hidden="true">↗</span></a>
 </template>''')
page=r'''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>小工具 · Foxlaoy Labs</title><link rel="canonical" href="https://apps.foxlaoy.com/"><meta name="description" content="七件为拍照、写戏和日常做的小工具，一件一张礼物卡。">
<style>
:root{--paper:#f4eddd;--ivory:#fbf6ea;--ink:#24251f;--blue:#1c4298;--rule:#968b73;--mono:ui-monospace,SFMono-Regular,Consolas,monospace}
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 system-ui,"PingFang SC",sans-serif}
a{color:inherit} button,input{font:inherit;color:inherit}button{cursor:pointer}
:focus-visible{outline:2px solid var(--blue);outline-offset:3px}
.wrap{max-width:1280px;width:calc(100% - 104px);margin:auto}
.mast{display:flex;align-items:center;justify-content:space-between;min-height:69px;border-bottom:1px solid var(--rule);gap:8px}
.brand{text-decoration:none;color:var(--ink);font-size:1.25rem;letter-spacing:-.065em;font-weight:900}
.brand i{font-style:normal;color:var(--blue)}.mast-about{font:600 .65rem var(--mono);letter-spacing:.13em}
.intro{display:flex;align-items:end;justify-content:space-between;gap:25px;padding:46px 0 26px}
.intro h1{font-size:clamp(2.65rem,6vw,5.3rem);letter-spacing:-.095em;line-height:.95;margin:5px 0 12px;font-weight:850}
.intro p{margin:0;color:#504c40}.rubric{font:650 .78rem var(--mono);color:var(--blue);letter-spacing:.16em}
.tools{margin-bottom:18px;display:flex;flex-wrap:wrap;align-items:center;gap:12px;justify-content:space-between;border-top:1px solid var(--rule);padding-top:13px}
.filters{display:flex;flex-wrap:wrap;gap:4px}.filters button{border:1px solid transparent;background:none;border-radius:3px;min-height:44px;padding:0 13px;font-size:.86rem}
.filters button[aria-pressed=true]{border-color:#242e48;background:#233c78;color:white}.filters button:hover:not([aria-pressed=true]){background:#e6ddc7}
.search{height:44px;display:flex;align-items:center;gap:8px;border:1px solid #a79b82;background:#fff8e9;padding:0 10px;color:#454133}
.search input{border:0;min-width:0;width:11em;background:none}.search input:focus{outline:0}.search:focus-within{outline:2px solid var(--blue)}
.catalog{list-style:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:17px;margin:0;padding:0}
.card{min-width:0}.card article{height:100%;display:flex;flex-direction:column;border:1px solid var(--tone);background:var(--wash);box-shadow:3px 4px 0 color-mix(in srgb,var(--tone) 21%,transparent);border-radius:5px;transition:translate .18s ease}
.card article:hover{translate:0 -3px}.front{display:flex;flex-direction:column;align-items:stretch;text-align:left;border:0;border-radius:inherit;padding:10px 10px 0;min-width:0;background:transparent;flex:1}
.eyebrow{font:650 .63rem/1.1 var(--mono);display:flex;justify-content:space-between;align-items:center;gap:6px;color:#faf3e9;background:var(--tone);padding:8px 7px;letter-spacing:.075em;min-height:34px}
.eyebrow span:last-child{white-space:nowrap}.print{position:relative;display:block;height:clamp(146px,16vw,210px);overflow:hidden;background:var(--print);box-shadow:inset 0 0 0 1px #23150b23}
.print img{width:100%;height:100%;display:block;object-fit:cover;object-position:center 55%}
.card-type{color:var(--tone);font-size:.68rem;font-weight:720;letter-spacing:.13em;margin:10px 3px 1px}
.front strong{display:block;font-size:clamp(1.02rem,1.85vw,1.57rem);line-height:1.15;letter-spacing:-.055em;margin:0 3px 4px;font-weight:820}
.purpose{font-size:.82rem;margin:0 3px 8px;color:#50463d;line-height:1.38}
.unseal{display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:.79rem;border-top:1px dashed var(--tone);margin-top:auto;color:var(--tone);min-height:44px;padding:0 3px;font-weight:730}
.quick{display:flex;align-items:center;justify-content:space-between;min-height:44px;margin:0 10px;padding:0 3px;border-top:1px solid #30292128;text-decoration:none;font-size:.76rem;color:var(--tone)}.quick:hover{text-decoration:underline}
.empty{color:#673727;margin:24px 0}.foot{border-top:1px solid var(--rule);margin-top:36px;min-height:75px;display:flex;align-items:center;justify-content:space-between;font-size:.78rem}.foot a{text-underline-offset:3px}
dialog{width:min(640px,calc(100% - 24px));max-height:calc(100% - 30px);padding:18px 24px 24px;border:1px solid #685f4d;background:var(--ivory);box-shadow:5px 6px 0 #26241680;border-radius:5px}
dialog::backdrop{background:#262019a8}.close{float:right;width:44px;height:44px;border:1px solid #b5a589;background:none;border-radius:50%;font-size:1.3rem}
.detail-serial{font:700 .75rem var(--mono);letter-spacing:.1em;color:var(--blue);margin:9px 52px 7px 0}
dialog h2{font-size:clamp(1.6rem,6vw,2.4rem);line-height:1.1;letter-spacing:-.06em;margin:6px 0 9px}.detail-copy{color:#4e4539;margin:0 0 14px}
figure{margin:0;padding:10px;background:#e7ddc8;text-align:center}figure img{display:block;margin:0 auto;width:100%;height:auto;max-height:min(41vh,380px);object-fit:contain}figcaption{font-size:.76rem;margin-top:4px}
.screen-choice{display:flex;gap:9px}.screen-choice button{min-height:44px;border:0;background:none;padding:0 2px}.screen-choice button[aria-pressed=true]{box-shadow:inset 0 -2px var(--blue);color:var(--blue)}
.primary{display:inline-flex;align-items:center;gap:12px;min-height:44px;padding:0 12px;background:var(--blue);color:white;text-decoration:none;margin-top:12px}
@media(max-width:920px){.wrap{width:calc(100% - 52px)}.catalog{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:640px){.wrap{width:calc(100% - 30px)}.mast{min-height:56px}.intro{display:block;padding:29px 0 18px}.intro p{font-size:.88rem}.tools{gap:4px;margin-bottom:12px}.filters button{padding-inline:9px}.search{width:100%}.search input{width:100%}.catalog{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.print{height:clamp(106px,33vw,175px)}.front{padding:6px 6px 0}.eyebrow{font-size:.53rem;letter-spacing:0;padding:6px 4px;min-height:30px}.purpose{font-size:.73rem}.quick{margin-inline:6px}.foot{margin-top:25px}.card article{box-shadow:2px 2px 0 color-mix(in srgb,var(--tone) 21%,transparent)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important}}

/* Paper stock, ink and a die-cut ticket stub, without putting texture over type. */
:root{--paper:#eee5d1;--fiber:url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.66' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.23'/%3E%3C/svg%3E")}
body{background-image:var(--fiber),radial-gradient(ellipse at 20% 0,#f8efdc 0,#eee5d1 75%);background-size:150px 150px,auto}
.catalog{perspective:1400px;gap:18px 20px}
.card{--paper-edge:color-mix(in srgb,var(--wash) 70%,#fffdf3);--score:color-mix(in srgb,var(--tone) 60%,var(--wash))}
.card article{position:relative;background-color:var(--wash);background-image:var(--fiber),linear-gradient(155deg,#fffdf363 0,transparent 35%,#3322100a 100%);background-size:143px 143px,auto;border:1px solid var(--score);border-radius:10px;box-shadow:0 1px 0 #ffffffaa inset,0 -1px 0 #614b392b inset,1px 2px 0 var(--paper-edge),1px 3px 0 #77675365,2px 4px 0 var(--paper-edge),2px 5px 0 #796a5460,3px 7px 5px #3724131f;transition:transform .18s ease,box-shadow .18s ease}
.card article::before{content:"";position:absolute;inset:5px;border:1px solid color-mix(in srgb,var(--tone) 22%,transparent);border-radius:6px;pointer-events:none}
.front{padding:12px 12px 0}
.eyebrow{border:1px solid color-mix(in srgb,var(--tone) 86%,black);border-bottom:0;border-radius:3px 3px 0 0;box-shadow:inset 0 1px #fff4e934;background-color:var(--tone);background-image:var(--fiber);background-size:105px 105px}
.eyebrow .edition-no{padding-left:7px;border-left:1px solid #fff5cc6e;text-shadow:0 1px #1d130990;letter-spacing:.035em}
.print{border:1px solid var(--score);border-top:0;border-radius:0 0 3px 3px}
.print::after{content:"";position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 1px #fffdd65e,inset 0 1px 3px #28200c25}
.card-type{width:max-content;border-bottom:1px solid var(--score);margin-top:10px;padding-bottom:2px;text-shadow:0 1px #ffffffb0}
.front strong{margin-top:5px;text-shadow:0 1px #fffaf09c}
.unseal{margin-inline:-12px;padding-inline:15px;position:relative;border-top:1px dashed var(--score)}
.unseal::before,.unseal::after{content:"";position:absolute;top:-5px;width:8px;height:8px;border:1px solid var(--score);border-radius:50%;background:#f0e8d5;z-index:1}
.unseal::before{left:-5px;clip-path:inset(0 0 0 45%)}.unseal::after{right:-5px;clip-path:inset(0 45% 0 0)}
.turn-mark{font-size:1.25rem;font-weight:550}
.quick{position:relative;margin:0 12px 5px;border-top:1px solid color-mix(in srgb,var(--tone) 26%,transparent)}
@media(hover:hover) and (pointer:fine){.card article:hover{translate:0;transform:translateY(-4px) rotate(-.45deg);box-shadow:0 1px 0 #fff9 inset,1px 3px 0 var(--paper-edge),2px 4px 0 #7f70596b,4px 10px 15px #3d2d1e2e}}
dialog{--tone:#294988;--wash:#faf1db;background-color:var(--wash);background-image:var(--fiber),linear-gradient(155deg,#fff7e260,transparent);background-size:140px 140px,auto;border:1px solid var(--tone);border-radius:9px;box-shadow:2px 3px 0 #f4e5be,2px 4px 0 #8c7761,5px 7px 0 #e4d0a9,10px 24px 42px #1d171c55}
dialog[open]{animation:turn-over .24s cubic-bezier(.17,.72,.28,1) both}
@keyframes turn-over{from{transform:perspective(1100px) rotateY(-32deg) translateY(10px) scale(.965);opacity:1}to{transform:none;opacity:1}}
dialog .close{position:relative;z-index:2;border-color:var(--tone);color:var(--tone);box-shadow:0 1px #fff8e9 inset;background:#fffaf1bd}
#detail{position:relative;border:1px solid color-mix(in srgb,var(--tone) 29%,transparent);border-radius:5px;padding:12px 16px 14px}
.detail-serial{display:flex;align-items:center;flex-wrap:wrap;gap:6px;color:var(--tone);font-size:.65rem;margin:0 88px 10px 0}
.detail-serial span{border:1px solid var(--tone);border-radius:2px;padding:3px 6px;font-family:system-ui,sans-serif;letter-spacing:.07em}
.back-stamp{position:absolute;top:49px;right:14px;width:39px;height:40px;display:grid;place-content:center;text-align:center;font:800 .58rem/.92 var(--mono);letter-spacing:.06em;color:var(--tone);border:3px dotted var(--tone);opacity:.75;transform:rotate(7deg);pointer-events:none}
dialog h2,.detail-copy{padding-right:44px}
.proof-label{margin:13px 0 5px;font-size:.67rem;color:var(--tone);border-top:1px dashed var(--tone);padding-top:6px;font-weight:650;letter-spacing:.1em}
dialog figure{border:1px solid color-mix(in srgb,var(--tone) 29%,transparent);background:#fff8e592}
.primary{background:var(--tone)}
@media(max-width:640px){.catalog{gap:11px 10px}.front{padding:7px 7px 0}.unseal{margin-inline:-7px;padding-inline:10px}.quick{margin-inline:7px}.card article{border-radius:8px}.card article::before{inset:3px}.eyebrow .edition-no{padding-left:3px}dialog{padding:11px 12px 15px}#detail{padding:9px 12px 12px}.back-stamp{right:9px;top:55px}}
@media(prefers-reduced-motion:reduce){dialog[open]{animation:none}.card article:hover{transform:none}}

</style></head><body>
<header class="mast wrap"><a class="brand" href="./">FOXLAOY <i>LABS</i></a><a class="mast-about" href="./about.html">关于</a></header>
<main class="wrap"><div class="intro"><div><span class="rubric">THE GIFT SHOP · VOL. 01</span><h1>小工具</h1><p>拍照、写戏、记事。点开一张，看看里面是什么。</p></div></div>
<div class="tools"><div class="filters" role="group" aria-label="按用途筛选">
__FILTERS__
</div><label class="search"><span aria-hidden="true">⌕</span><input id="search" type="search" placeholder="搜工具或用途" aria-label="搜工具或用途"></label></div>
<ul class="catalog">__CARDS__</ul><p class="empty" role="status" hidden>没找到相符的礼物卡。</p>
</main><footer class="foot wrap"><span>FOXLAOY LABS · 老袁的工具集</span><a href="https://t.me/foxlaoytool">更新频道 ↗</a></footer>
<dialog aria-labelledby="detail-title"><form method="dialog"><button class="close" aria-label="翻回正面" autofocus>×</button></form><div id="detail"></div></dialog>
__TEMPLATES__
<script>
const qs=(s,p=document)=>p.querySelector(s), all=(s,p=document)=>Array.from(p.querySelectorAll(s));
const search=qs('#search'), cats=all('[data-filter]'), cards=all('.card'), dlg=qs('dialog'), detail=qs('#detail');let cat='',active=null;
function normalize(x){return x.normalize('NFKC').toLowerCase().trim()}
function update(){
 const terms=normalize(search.value).split(/\s+/).filter(Boolean);
 let visible=0;
 for(const c of cards){c.hidden=!!((cat&&cat!==c.dataset.category)||terms.some(x=>!normalize(c.dataset.search).includes(x)));if(!c.hidden)visible++}
 qs('.empty').hidden=visible!==0;
}
cats.forEach(b=>b.addEventListener('click',()=>{cat=b.dataset.filter;cats.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));update()}));search.addEventListener('input',update);
all('[data-unseal]').forEach(b=>b.addEventListener('click',()=>{
 active=b;
 const card=b.closest('.card');
 dlg.style.setProperty('--tone',card.style.getPropertyValue('--tone'));
 dlg.style.setProperty('--wash',card.style.getPropertyValue('--wash'));
 detail.replaceChildren(qs('#back-'+b.dataset.unseal).content.cloneNode(true));
 const shots=all('[data-shot]',detail), slides=all('[data-slide]',detail);
 shots.forEach(x=>x.addEventListener('click',()=>{shots.forEach(y=>y.setAttribute('aria-pressed',String(y===x)));slides.forEach(s=>s.hidden=s.dataset.slide!==x.dataset.shot)}));
 dlg.showModal();qs('.close',dlg).focus();
}));
dlg.addEventListener('close',()=>{active?.focus({preventScroll:true});active=null;detail.replaceChildren()});
</script></body></html>'''
f='<button type="button" data-filter="" aria-pressed="true">全部</button>'+''.join(f'<button type="button" data-filter="{attr(c)}" aria-pressed="false">{attr(c)}</button>' for c in dict.fromkeys(t['category'] for t in items))
page=page.replace('__FILTERS__',f).replace('__CARDS__','\n'.join(cards)).replace('__TEMPLATES__','\n'.join(templates))
Path(sys.argv[1] if len(sys.argv)>1 else R/'gift-cards.html').write_text(page)
