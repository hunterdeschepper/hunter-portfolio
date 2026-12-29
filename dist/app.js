"use strict";
const $=s=>document.querySelector(s);
const grid=$('#projects'), count=$('#result-count'), more=$('#more-projects');
const pd=$('#project-dialog'), md=$('#media-dialog'), detail=$('#project-detail');
let projects=[], filter='All', limit=6, selected=null, currentMedia=[], mi=0, zoom=1, previousUrl=null, rendering=false;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local=s=>safe(s);
const posterOf=m=>m.poster||m.src;
const coverOf=p=>p.media[p.coverMediaIndex]||p.media[0];
function label(m){return m.type==='video'?'Watch video':m.animation?'View animation':'Enlarge image'}

const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
const fineHover=window.matchMedia('(hover: hover) and (pointer: fine)');
const previewControllers=new Map();
let filterSettings={}, featureTimer=null, featurePaused=false;
const featured=$('#featured-project');
const motion=m=>!!(m?.animation||m?.hoverSrc||m?.videoSrc);
const observers=new IntersectionObserver(entries=>{
 for(const e of entries){const c=previewControllers.get(e.target);if(c){c.visible=e.isIntersecting;c.sync()}}
},{threshold:.45});
function cancelHoverPreview(){for(const c of previewControllers.values())c.stop()}
function clearPreview(root){
 for(const [el,c] of previewControllers){if(root.contains(el)){c.dispose();previewControllers.delete(el)}}
}
function attachHoverPreview(button,m,{auto=false}={}){
 if(!motion(m))return;
 const img=button.querySelector('img'),initial=img.getAttribute('src');
 let video=null,active=false,hover=false;
 const c={visible:false,auto,stop(){
  if(!active)return;active=false;
  if(m.animation)img.src=initial;
  if(video){video.pause();video.removeAttribute('src');video.load();video.remove();video=null}
 },start(){
  if(active||reduceMotion.matches||document.hidden)return;
  active=true;
  if(m.animation)img.src=m.animation;
  else {video=document.createElement('video');video.className='hover-preview';video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;video.preload='none';video.setAttribute('aria-hidden','true');video.setAttribute('muted','');video.src=m.hoverSrc||m.videoSrc;video.addEventListener('playing',()=>video?.classList.add('is-playing'));button.insertBefore(video,button.lastElementChild);video.play().catch(()=>c.stop())}
 },sync(){
  const modalBlocked=md.open||pd.open&&!pd.contains(button);
  if(!modalBlocked&&!document.hidden&&!reduceMotion.matches&&((auto&&c.visible&&!featurePaused)||(!auto&&((fineHover.matches&&hover)||(!fineHover.matches&&c.visible)))))c.start();else c.stop()
 },dispose(){c.stop();observers.unobserve(button)}};
 previewControllers.set(button,c);
 observers.observe(button);
 button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hover=true;c.sync()}});
 button.addEventListener('pointerleave',()=>{hover=false;c.sync()});
}
function syncPreviews(){for(const c of previewControllers.values())c.sync()}
document.addEventListener('visibilitychange',syncPreviews);
reduceMotion.addEventListener('change',syncPreviews);
fineHover.addEventListener('change',syncPreviews);
function badges(p){return p.commissioned?'<span class="project-badge">Commissioned work</span>':''}
let toolRegistry={};
function projectTools(p){return (p.toolIds||[]).map(id=>toolRegistry[id]).filter(Boolean).concat(p.tools||[])}
function slideMarkup(p,i,{auto=false}={}){
 const m=p.media[i],isVideo=m.type==='video',showProject=p.id==='moodqueue'||!isVideo;
 return `<div class="project-media-box" data-carousel="${safe(p.id)}" data-index="${i}" data-auto="${auto}">
 <button class="project-visual" style="--shot-bg:${safe(p.background)}" type="button" data-project="${safe(p.id)}" data-media-index="${i}" aria-label="Explore ${safe(p.title)}: ${safe(m.alt)}"><img src="${local(i===(p.coverMediaIndex||0)?p.coverPoster||posterOf(m):posterOf(m))}" alt="${safe(i===(p.coverMediaIndex||0)?p.coverAlt||m.alt:m.alt)}" loading="lazy"><span class="visual-cta">${showProject?'View project':'Video'} <span aria-hidden="true">${showProject?'＋':'▶'}</span></span></button>
 ${p.status==='coming-soon'?'<span class="youtube-coming">Coming soon to <img src="media/youtube-white.webp" alt="YouTube"></span>':''}
 ${p.media.length>1?`<button class="slide-arrow prev" data-slide="-1" type="button" aria-label="Previous preview of ${safe(p.title)}">‹</button><button class="slide-arrow next" data-slide="1" type="button" aria-label="Next preview of ${safe(p.title)}">›</button><span class="slide-count" aria-live="polite">${i+1} / ${p.media.length}</span>`:''}</div>`
}
function attachBox(box,p){attachHoverPreview(box.querySelector('.project-visual'),p.media[Number(box.dataset.index)],{auto:box.dataset.auto==='true'||p.media[Number(box.dataset.index)].autoplayPreview===true})}
function stepBox(box,step){
 const p=projects.find(x=>x.id===box.dataset.carousel);if(!p)return;
 const index=(Number(box.dataset.index)+step+p.media.length)%p.media.length;
 const isAuto=box.dataset.auto==='true';clearPreview(box);
 const wrapper=document.createElement('div');wrapper.innerHTML=slideMarkup(p,index,{auto:isAuto});
 const next=wrapper.firstElementChild;box.replaceWith(next);attachBox(next,p);
}
function render(){
 clearInterval(featureTimer);clearPreview(grid);clearPreview(featured);featurePaused=false;
 const settings=filterSettings[filter]||{},order=settings.order||[];
 const items=projects.filter(p=>filter==='All'||p.categories.includes(filter)).sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):999)-(order.includes(b.id)?order.indexOf(b.id):999));
 const pick=items.find(p=>p.id===settings.featuredId);
 if(pick){featured.innerHTML=`<article class="featured-card" style="--feature-bg:${safe(settings.theme||'#372748')}">
 <div class="featured-copy"><p class="featured-kicker">In the spotlight</p><div class="project-badges">${badges(pick)}</div><h3>${safe(pick.title)}</h3><p>${safe(pick.blurb)}</p><button class="button feature-open" data-project="${safe(pick.id)}" type="button">View project <span aria-hidden="true">→</span></button></div>
 <div class="feature-media">${slideMarkup(pick,pick.coverMediaIndex||0,{auto:true})}${(pick.media.length>1||motion(coverOf(pick)))?'<button type="button" class="feature-pause" aria-pressed="false" aria-label="Pause featured preview">Ⅱ</button>':''}</div></article>`;
 attachBox(featured.querySelector('[data-carousel]'),pick);
 const pause=featured.querySelector('.feature-pause');if(pause)pause.onclick=()=>{featurePaused=!featurePaused;pause.textContent=featurePaused?'▶':'Ⅱ';pause.setAttribute('aria-pressed',String(featurePaused));pause.setAttribute('aria-label',featurePaused?'Play featured preview':'Pause featured preview');syncPreviews()};
 if(pick.media.length>1)featureTimer=setInterval(()=>{const box=featured.querySelector('[data-carousel]');const r=box?.getBoundingClientRect();if(!featurePaused&&!reduceMotion.matches&&!document.hidden&&!pd.open&&!md.open&&r&&r.top<innerHeight&&r.bottom>0&&!motion(pick.media[Number(box.dataset.index)]))stepBox(box,1)},4300)
 }else featured.innerHTML='';
 const remaining=items.filter(p=>p!==pick);const visible=remaining.slice(0,limit);
 grid.innerHTML=visible.map(p=>`<article class="project-card">${slideMarkup(p,p.coverMediaIndex||0)}<div class="project-meta"><span>${safe(p.categories[0])}</span><span>${safe(p.year)}</span></div><div class="project-badges">${badges(p)}</div><h3 class="project-title"><button type="button" data-project="${safe(p.id)}">${safe(p.title)}</button></h3><p class="project-blurb">${safe(p.blurb)}</p></article>`).join('');
 grid.querySelectorAll('[data-carousel]').forEach((b,i)=>attachBox(b,visible[i]));
 count.textContent=`Showing ${visible.length+(pick?1:0)} of ${items.length} projects`;
 more.hidden=remaining.length<=limit;
}
let detailIndex=0;
function renderComparison(m,stage){
 const c=m.comparison;
 const shell=document.createElement('div');shell.className='compare-shell';
 shell.innerHTML=`<div class="compare-stage">
  <figure class="compare-card"><figcaption>1909 original</figcaption><img src="${local(c.original)}" alt="${safe(c.originalAlt)}"></figure>
  <figure class="compare-card"><figcaption>New concept</figcaption><img src="${local(m.src)}" alt="${safe(c.customAlt||m.alt)}"></figure>
 </div>`;
 stage.append(shell);
}

function renderDetailStage(clicked=false){
 const p=selected,m=p.media[detailIndex],stage=$('#detail-stage');if(!stage)return;
 stage.innerHTML='';
 if(m.comparison){renderComparison(m,stage)}else if(m.type==='video'&&m.videoSrc&&m.playWithSound){
  const v=document.createElement('video');v.controls=true;v.playsInline=true;v.preload='metadata';v.poster=posterOf(m);v.src=m.videoSrc;v.setAttribute('aria-label',m.alt);stage.append(v);if(clicked)v.play().catch(()=>{});
 }else{
  const b=document.createElement('button');b.type='button';b.className='large-media-button';b.dataset.media=detailIndex;b.setAttribute('aria-label',label(m)+': '+m.alt);b.innerHTML=`<img src="${local((clicked||m.playOnClick)&&m.animation&&!reduceMotion.matches?m.animation:posterOf(m))}" alt="${safe(m.alt)}"><span>${safe(m.previewLabel||label(m))} ${m.type==='video'?'▶':'＋'}</span>`;stage.append(b);
 }
 if(m.previewLabel){const tag=document.createElement('span');tag.className='preview-tag';tag.textContent=m.previewLabel;stage.append(tag)}
 $('#detail-position').textContent=`${detailIndex+1} / ${p.media.length} · ${m.title||m.alt}`;
 $('#detail-prev').disabled=detailIndex===0;$('#detail-next').disabled=detailIndex===p.media.length-1;
}
function openProject(id,{url=true,index,clicked=false}={}){
 const p=projects.find(x=>x.id===id);if(!p)return;
 cancelHoverPreview();clearPreview(detail);
 selected=p;detailIndex=clicked&&p.id==='moodqueue'&&(!index||index===0)?1:(index??p.coverMediaIndex??0);$('#dialog-category').textContent=p.categories.join(' / ')+' · '+p.year+(p.commissioned?' · Commissioned work':'');
 detail.innerHTML=`<article class="detail-body"><div class="project-badges">${badges(p)}</div><h2 id="project-title">${safe(p.title)}</h2><p class="detail-intro">${safe(p.blurb)}</p>
 <div id="detail-stage" class="detail-stage"></div><div class="detail-stage-nav"><button id="detail-prev" type="button" aria-label="Previous project media">‹</button><span id="detail-position" aria-live="polite"></span><button id="detail-next" type="button" aria-label="Next project media">›</button><button type="button" class="fullsize-button" data-fullsize>Full size ＋</button></div>
 ${p.audio?`<div class="audio-player"><h3>Listen · ${safe(p.audio.title)}</h3><audio id="project-audio" controls preload="metadata" src="${local(p.audio.src)}"></audio><p>Audio starts when you open this project. Use the player to pause.</p></div>`:''}
 ${p.lyrics?`<details class="lyrics"><summary>Read the lyrics</summary><p>${safe(p.lyrics)}</p></details>`:''}
 <div class="detail-columns"><div><h3>The idea</h3><p>${safe(p.story)}</p></div><div><h3>My role</h3><p>${safe(p.role)}</p></div></div>
 ${projectTools(p).length?`<section class="project-tools"><h3>Tools used</h3><div class="tool-list">${projectTools(p).map(t=>`<a href="${safe(t.url)}" target="_blank" rel="noopener noreferrer" class="tool-chip ${t.logo?'with-logo':''}" title="${safe(t.name)}" aria-label="${safe(t.name)} (opens in a new tab)">${t.logo?`<img src="${safe(t.logo)}" alt="${safe(t.name)}">`:`<span>${safe(t.name)}</span>`}</a>`).join('')}</div></section>`:''}
 ${p.media.length>1?`<h3 class="gallery-title">Project media</h3><div class="detail-gallery ${p.id==='ama'?'ama-series':''}">${p.media.map((m,i)=>`<button type="button" data-detail-index="${i}" aria-label="${label(m)}: ${safe(m.alt)}"><img src="${local(posterOf(m))}" alt="${safe(m.alt)}"><span>${safe(m.title||label(m))}${m.type==='video'?' · ▶':''}</span></button>`).join('')}</div>`:''}
 <div class="detail-links">${p.links.map(l=>`<a href="${safe(l.url)}" target="_blank" rel="noopener noreferrer">${safe(l.label)} <span class="sr-only">(opens in new tab)</span></a>`).join('')}</div><div class="detail-share"><span role="status" id="copy-status"></span><button class="text-link" type="button" id="copy-link" aria-label="Copy project link"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/></svg>Copy link</button></div></article>`;
 detail.querySelectorAll('[data-detail-index]').forEach((b,i)=>attachHoverPreview(b,p.media[i]));
 if(!pd.open){previousUrl=location.href;pd.showModal();pd.scrollTop=0}
 renderDetailStage(clicked);
 if(p.audio?.autoplayOnExpand&&clicked)$('#project-audio').play().catch(()=>{});
 $('#detail-prev').onclick=()=>{if(detailIndex>0){detailIndex--;renderDetailStage(true)}};
 $('#detail-next').onclick=()=>{if(detailIndex<p.media.length-1){detailIndex++;renderDetailStage(true)}};
 if(url){const u=new URL(location.href);u.searchParams.set('project',id);history.replaceState(null,'',u)}
 $('#copy-link').addEventListener('click',async()=>{try{let u=new URL(location.href);u.searchParams.set('project',id);u.hash='';await navigator.clipboard.writeText(u.href);$('#copy-status').textContent='Link copied.'}catch{$('#copy-status').textContent='Copy the URL from your browser address bar.'}});
}
function openMedia(items,index=0,title='Project media',clicked=false){
 cancelHoverPreview();
 currentMedia=items;mi=index;zoom=1;$('#media-title').textContent=title; if(!md.open)md.showModal();renderMedia(clicked);
}
function fitImage(){
 if(!md.open)return;
 const stage=$('#media-stage'), comparison=stage.querySelector('.compare-shell');
 if(comparison){comparison.style.width=Math.max(1,stage.clientWidth*zoom)+'px';comparison.style.height=Math.max(1,stage.clientHeight*zoom)+'px';comparison.style.setProperty('--pair-zoom',zoom);return}
 const wrap=stage.querySelector('.image-zoom'), img=wrap?.querySelector('img');if(!img||!img.naturalWidth)return;
 const w=Math.max(stage.clientWidth-24,1),h=Math.max(stage.clientHeight-24,1),fit=Math.min(w/img.naturalWidth,h/img.naturalHeight);
 const iw=Math.round(img.naturalWidth*fit*zoom),ih=Math.round(img.naturalHeight*fit*zoom);
 img.style.width=iw+'px';img.style.height=ih+'px';wrap.style.width=Math.max(iw,w)+'px';wrap.style.height=Math.max(ih,h)+'px';
}
function updateZoom(){const m=currentMedia[mi];const enabled=m.type==='image';$('#zoom-in').disabled=!enabled||zoom>=4;$('#zoom-out').disabled=!enabled||zoom<=.75;$('#zoom-reset').disabled=!enabled;$('#zoom-reset').textContent=enabled?Math.round(zoom*100)+'%':'Fit';fitImage()}
function renderMedia(clicked=false){
 const m=currentMedia[mi], stage=$('#media-stage'), desc=$('#media-description');zoom=1;
 const playNow=clicked&&(m.playOnClick===true||m.playWithSound===true)&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 stage.innerHTML='';
 if(m.comparison){renderComparison(m,stage)}else if(m.type==='video'&&m.videoSrc){
  const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.poster=posterOf(m);video.src=m.videoSrc;video.setAttribute('aria-label',m.alt);stage.append(video);if(playNow)video.play().catch(()=>{});
 }else if(m.type==='video'){
  const iframe=document.createElement('iframe');iframe.src=m.embed;iframe.title=m.alt;iframe.allow='fullscreen';iframe.allowFullscreen=true;iframe.setAttribute('referrerpolicy','strict-origin-when-cross-origin');stage.append(iframe);
 }else{
  const wrap=document.createElement('div');wrap.className='image-zoom';const img=document.createElement('img');img.alt=m.alt;img.onload=fitImage;img.src=playNow&&m.animation?m.animation:(m.animation?posterOf(m):m.src);wrap.append(img);stage.append(wrap);
 }
 desc.innerHTML=`<span>${safe(m.alt)}</span>${m.type==='video'&&m.external?'<a target="_blank" rel="noopener noreferrer" href="'+safe(m.external)+'">Open original video (new tab)</a>':m.animation?'<button type="button" id="play-animation" aria-pressed="'+String(playNow)+'">'+(playNow?'Pause animation':'Play animation')+'</button>':''}`;
 if(m.animation)$('#play-animation').addEventListener('click',()=>{const b=$('#play-animation'), img=stage.querySelector('img'), playing=b.getAttribute('aria-pressed')==='true';b.setAttribute('aria-pressed',String(!playing));b.textContent=playing?'Play animation':'Pause animation';img.src=playing?posterOf(m):m.animation});
 $('#media-position').textContent=`${mi+1} of ${currentMedia.length}`;$('#previous-media').disabled=mi===0;$('#next-media').disabled=mi===currentMedia.length-1;$('#media-nav').hidden=currentMedia.length<2;stage.scrollTo(0,0);updateZoom();
}
function moveMedia(step){const next=mi+step;if(next>=0&&next<currentMedia.length){mi=next;renderMedia(true);}}
function changeZoom(f){const stage=$('#media-stage');const x=(stage.scrollLeft+stage.clientWidth/2)/Math.max(stage.scrollWidth,1),y=(stage.scrollTop+stage.clientHeight/2)/Math.max(stage.scrollHeight,1);zoom=Math.min(4,Math.max(.75,Math.round(f*100)/100));updateZoom();stage.scrollLeft=x*stage.scrollWidth-stage.clientWidth/2;stage.scrollTop=y*stage.scrollHeight-stage.clientHeight/2;}
document.addEventListener('click',e=>{
 const slide=e.target.closest('[data-slide]');if(slide){const old=slide.closest('[data-carousel]');const parent=old.parentElement;stepBox(old,Number(slide.dataset.slide));parent.querySelector('[data-slide="'+slide.dataset.slide+'"]')?.focus();return}
 const p=e.target.closest('[data-project]');if(p){openProject(p.dataset.project,{index:p.dataset.mediaIndex===undefined?undefined:Number(p.dataset.mediaIndex),clicked:true});return}
 const index=e.target.closest('[data-detail-index]');if(index&&selected){detailIndex=Number(index.dataset.detailIndex);renderDetailStage(true);$('#detail-stage').scrollIntoView({block:'center'});return}
 const full=e.target.closest('[data-fullsize]');if(full&&selected){$('#detail-stage video')?.pause();openMedia(selected.media,detailIndex,selected.title,true);return}
 const m=e.target.closest('[data-media]');if(m&&selected){$('#detail-stage video')?.pause();openMedia(selected.media,Number(m.dataset.media),selected.title,true);return}
 const closer=e.target.closest('[data-close]');if(closer)document.getElementById(closer.dataset.close).close();
});
document.querySelectorAll('.filter').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;limit=6;document.querySelectorAll('.filter').forEach(x=>{const a=x===b;x.classList.toggle('active',a);x.setAttribute('aria-pressed',a)});render()}));
more.addEventListener('click',()=>{limit+=6;render()});
$('#zoom-in').addEventListener('click',()=>changeZoom(zoom+.25));$('#zoom-out').addEventListener('click',()=>changeZoom(zoom-.25));$('#zoom-reset').addEventListener('click',()=>changeZoom(1));$('#previous-media').addEventListener('click',()=>moveMedia(-1));$('#next-media').addEventListener('click',()=>moveMedia(1));
$('#media-fullscreen').addEventListener('click',async()=>{
 if(document.fullscreenElement){await document.exitFullscreen();return}
 if(md.classList.contains('maximized')){md.classList.remove('maximized');$('#media-fullscreen').textContent='Full screen';return}
 try{if($('.media-shell').requestFullscreen){await $('.media-shell').requestFullscreen();return}}catch{}
 md.classList.add('maximized');$('#media-fullscreen').textContent='Exit full screen';requestAnimationFrame(fitImage);
});
document.addEventListener('fullscreenchange',()=>{$('#media-fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';fitImage()});
md.addEventListener('keydown',e=>{if(e.target.closest('iframe,input'))return;if(e.key==='ArrowLeft'&&zoom===1&&e.target!==$('#media-stage'))moveMedia(-1);if(e.key==='ArrowRight'&&zoom===1&&e.target!==$('#media-stage'))moveMedia(1);});
md.addEventListener('close',()=>{md.classList.remove('maximized');$('#media-fullscreen').textContent='Full screen';if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});$('#media-stage').innerHTML='';syncPreviews();if(!pd.open)document.body.style.overflow='';});
pd.addEventListener('close',()=>{cancelHoverPreview();let u=new URL(location.href);u.searchParams.delete('project');history.replaceState(null,'',u);clearPreview(detail);detail.querySelectorAll('audio,video').forEach(v=>v.pause());detail.innerHTML='';selected=null;syncPreviews();if(!md.open)document.body.style.overflow='';});
for(const d of [pd,md]){d.addEventListener('click',e=>{if(e.target===d)d.close()});}
$('#show-portrait').addEventListener('click',()=>openMedia([{type:'image',src:'media/hero-portrait.png',alt:'Portrait of Hunter Deschepper'}],0,'Hunter Deschepper'));
window.addEventListener('resize',fitImage);new ResizeObserver(()=>fitImage()).observe($('#media-stage'));
fetch('content.json').then(r=>{if(!r.ok)throw new Error('Unable to load');return r.json()}).then(data=>{projects=data.projects;toolRegistry=data.toolRegistry||{};filterSettings=data.filterSettings||{};render();if(['#work','#impact','#about','#recommendations','#contact'].includes(location.hash))requestAnimationFrame(()=>document.getElementById(location.hash.substring(1))?.scrollIntoView({behavior:'instant'}));const id=new URL(location.href).searchParams.get('project');if(id)openProject(id,{url:false})}).catch(()=>{grid.innerHTML='<p>Projects could not be loaded. <a href="https://www.hunter-deschepper.media/">View the original portfolio</a>.</p>'});
