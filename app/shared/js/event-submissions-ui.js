import * as D from './data.js';
import {$,$$,esc,icon,safeImg,sheet,closeSheet,busy,toast,errText,compressImage,onSheetClose} from './ui.js';
import {EVENT_CATEGORIES,categoryLabel} from './event-categories.js';
import {eventCover,feskumFloorMapAvailable} from './event-catalog.js';

// Ready-to-fill outline for "About the event" (Admin editor and student submissions). Lines that start with one of
// these labels render as labelled sections in the event detail; anything else stays a paragraph. Stored as plain text.
export const EVENT_ABOUT_SECTIONS=['What’s on','Who it’s for','What to bring','How to join'];
const SECTION_RE=new RegExp(`^(${EVENT_ABOUT_SECTIONS.map(s=>s.replace('’',"['’]")).join('|')})\\s*:\\s*(.*)$`,'i');
const sectionLabel=(raw)=>EVENT_ABOUT_SECTIONS.find(s=>s.toLowerCase()===raw.replace("'",'’').toLowerCase())||raw;
// Organisers paste text from Instagram/WhatsApp: "*bold*" markers and "* " / "- " / "•" bullets. Render bullets as a
// list and drop the markers, so the about section reads as text, not markup.
const BULLET_RE=/^[*\-•·]\s+/;
const tidy=(t)=>t.replace(/\*{1,2}([^*]+?)\*{1,2}/g,'$1').replace(/^\*+|\*+$/g,'').trim();
const linesHTML=(lines)=>{let out='',list=[];const flush=()=>{if(list.length){out+=`<ul class="oz-evd-list">${list.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>`;list=[];}};
  let para=[];const flushP=()=>{if(para.length){out+=`<p>${para.map(esc).join('<br>')}</p>`;para=[];}};
  for(const raw of lines){if(BULLET_RE.test(raw)){flushP();const t=tidy(raw.replace(BULLET_RE,''));if(t)list.push(t);}else{flush();const t=tidy(raw);if(t)para.push(t);}}
  flushP();flush();return out;};
export function eventAboutHTML(text,{heading=true}={}){
  const blocks=[];let cur=null;
  for(const line of String(text||'').split(/\r?\n/)){
    const t=line.trim(),m=tidy(t).match(SECTION_RE);
    if(m){cur={label:sectionLabel(m[1]),lines:m[2]?[m[2]]:[]};blocks.push(cur);continue;}
    if(!t){if(cur&&!cur.label)cur=null;continue;}
    if(!cur){cur={label:'',lines:[]};blocks.push(cur);}
    cur.lines.push(t);
  }
  const filled=blocks.filter(b=>b.lines.some(l=>tidy(l.replace(BULLET_RE,''))));if(!filled.length)return '';
  const head=heading&&!filled[0].label?'<h3 class="oz-evd-about-title">About this event</h3>':'';
  return `<div class="oz-evd-about">${head}${filled.map(b=>b.label?`<section class="oz-evd-sec"><h3>${esc(b.label)}</h3><div class="oz-evd-copy" data-no-i18n>${linesHTML(b.lines)}</div></section>`:`<div class="oz-evd-copy oz-evd-text event-proposal-description" data-no-i18n>${linesHTML(b.lines)}</div>`).join('')}</div>`;
}
/** Section chips that add the outline to the "About the event" box, one label per line. */
export function aboutStartersHTML(){return `<div class="oz-evd-starters" role="group" aria-label="Add a section">${EVENT_ABOUT_SECTIONS.map(s=>`<button type="button" class="oz-chip" data-about-section="${esc(s)}">+ ${esc(s)}</button>`).join('')}</div>`;}
export function mountAboutStarters(root,textarea){
  $$('[data-about-section]',root).forEach(b=>{b.onclick=()=>{
    const label=b.dataset.aboutSection,v=textarea.value;
    const has=v.split(/\r?\n/).some(l=>{const m=l.trim().match(SECTION_RE);return m&&sectionLabel(m[1])===label;});
    if(!has){textarea.value=(v+(v&&!v.endsWith('\n')?'\n':'')+label+': ').slice(0,Number(textarea.maxLength)>0?textarea.maxLength:1500);textarea.dispatchEvent(new Event('input',{bubbles:true}));}
    b.setAttribute('aria-pressed','true');textarea.focus();textarea.setSelectionRange(textarea.value.length,textarea.value.length);
  };});
}
/** One event detail layout (photo → tags → title → info rows → about → photos → fine → actions), for posters and saved events.
 *  rows: [icon, text, noTranslate, secondLine] (Mobbin: Locals, OKX, Swiggy, BFF — date with the time under it, then venue). */
export function eventDetailLayout({cover='',coverLink=false,title,tags=[],rows=[],about='',photos='',fine='',actions=''}){
  const img=cover?(coverLink?`<a class="oz-evd-cover oz-poster-full" href="${esc(cover)}" target="_blank" rel="noopener" aria-label="Open full-size poster: ${esc(title)}"><img src="${esc(cover)}" alt="${esc(title)} — full event poster"></a>`:`<div class="oz-evd-cover"><img class="event-proposal-poster" src="${esc(cover)}" alt="${esc(title)}"></div>`):'';
  return `${img}<div class="oz-evd-body">${tags.length?`<div class="oz-evd-tags">${tags.join('')}</div>`:''}<h2 class="oz-evd-title" data-no-i18n>${esc(title)}</h2>
    ${rows.length?`<ul class="oz-evd-info">${rows.map(([ic,text,raw,sub])=>`<li><span class="oz-evd-ic" aria-hidden="true">${icon(ic)}</span><span class="oz-evd-info-text"><span${raw?' data-no-i18n':''}>${esc(text)}</span>${sub?`<small data-no-i18n>${esc(sub)}</small>`:''}</span></li>`).join('')}</ul>`:''}
    ${about}${photos}${fine?`<p class="oz-evd-fine">${esc(fine)}</p>`:''}${actions?`<div class="oz-evd-actions event-detail-actions">${actions}</div>`:''}</div>`;
}
// "2026-12-18" → "Fri, 18 Dec 2026"; a range in one month → "18 – 20 Dec 2026". Anything unparseable is shown as stored.
const isoDay=(v)=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null;};
function eventDateText(start,end){
  const a=isoDay(start),b=isoDay(end);if(!a)return start+(end&&end!==start?' – '+end:'');
  const f=(d,o)=>d.toLocaleDateString('en-GB',o);
  if(!b||end===start)return f(a,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  if(a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth())return `${a.getDate()} – ${f(b,{day:'numeric',month:'short',year:'numeric'})}`;
  return `${f(a,{day:'numeric',month:'short'})} – ${f(b,{day:'numeric',month:'short',year:'numeric'})}`;
}
export function eventDetailsHTML(event,{assetBase='',actions=false}={}){
  const cover=eventCover(event,assetBase),photos=(Array.isArray(event.photos)?event.photos:[]).filter(image=>safeImg(image));
  const ended=event.status==='Past event'||event.archive;
  const when=event.start?eventDateText(event.start,event.end):(event.when||'Date to be announced');
  const rows=[['calendar',when,!!(event.start||(event.when&&event.when!=='Date to be announced')),event.time||''],
    ['map-pin',event.location||'Venue to be announced',!!event.location],...(event.organiser?[['users',event.organiser,true]]:[])];
  const btns=actions?`${event.sourcePosterPage&&feskumFloorMapAvailable()?`<a class="oz-btn oz-btn-primary oz-btn-md" href="#/feskum" data-close><span>Explore stalls</span></a>`:''}<a class="oz-btn oz-btn-ghost oz-btn-md" href="#/contact/events" data-close><span>Ask about this event</span></a>`:'';
  return `<div class="event-proposal-details oz-evd">${eventDetailLayout({cover,title:event.name,
    tags:[...(ended?[`<span class="oz-tag oz-tag-lilac">${event.status==='Past event'?'Ended':'Archived'}</span>`]:[]),`<span class="oz-tag oz-tag-peach">${categoryLabel(event.category)}</span>`],
    rows,about:eventAboutHTML(event.description),
    photos:photos.length?`<div class="event-photo-grid">${photos.map((image,i)=>`<img src="${safeImg(image)}" alt="${esc(event.name)} — ${i+1}" loading="lazy">`).join('')}</div>`:'',
    actions:btns})}</div>`;
}
export function openEventSubmission(app){
  const el=sheet(`<div class="event-form-heading"><span>${icon('megaphone')}</span><div><h2>Submit an event</h2><p>HEP reviews it. Approved events appear in the gallery.</p></div></div>
    <form id="event-submission-form" class="stack">
      <label class="field">Event name<input name="name" required maxlength="120"></label>
      <label class="field">Category<select name="category" required><option value="">Choose a category</option>${EVENT_CATEGORIES.map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <div class="grid-2"><label class="field">Starts<input name="start" type="date" required></label><label class="field">Ends<input name="end" type="date" required></label></div>
      <label class="field">Time (optional)<input name="time" maxlength="80" placeholder="e.g. 10 am – 4 pm"></label>
      <label class="field">Venue<input name="location" required maxlength="160"></label>
      <label class="field">Organiser<input name="organiser" required maxlength="120"></label>
      <label class="field">Contact email<input name="contactEmail" type="email" required maxlength="254" value="${esc(app.user?.email||app.profile?.email||'')}"><small>Only you and HEP can see this.</small></label>
      <label class="field">About the event<textarea name="description" rows="5" required maxlength="1500" placeholder="What’s on: …"></textarea></label>${aboutStartersHTML()}
      <label class="field">Poster (optional)<input name="poster" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG or WebP. Up to 10 MB.</small></label>
      <img id="event-poster-preview" class="event-proposal-poster" alt="Poster preview" hidden>
      <p id="event-form-error" role="alert" class="event-form-error" hidden></p>
      <button type="submit" class="btn primary block">${icon('send')} Submit for approval</button>
    </form>`,{wide:true});
  const form=$('#event-submission-form',el),error=$('#event-form-error',el),preview=$('#event-poster-preview',el);
  mountAboutStarters(el,form.elements.description);
  let previewUrl;
  onSheetClose(()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);});
  form.elements.start.onchange=()=>{form.elements.end.min=form.elements.start.value;if(!form.elements.end.value)form.elements.end.value=form.elements.start.value;};
  form.elements.poster.onchange=()=>{
    if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;preview.hidden=true;
    const file=form.elements.poster.files[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){form.elements.poster.value='';error.textContent='Choose a JPG, PNG or WebP poster under 10 MB.';error.hidden=false;return;}
    error.hidden=true;previewUrl=URL.createObjectURL(file);preview.src=previewUrl;preview.hidden=false;
  };
  let submitted=false,saving=false,closed=false;
  onSheetClose(()=>{closed=true;});
  form.onsubmit=e=>{e.preventDefault();if(submitted||saving)return;saving=true;
    busy($('button[type=submit]',form),async()=>{
      error.hidden=true;
      try{
        const input=Object.fromEntries(new FormData(form)),file=form.elements.poster.files[0];
        try{input.posterImage=file?await compressImage(file,1200,.82):'';}catch{throw new Error('We couldn’t read this poster. Try a JPG, PNG or WebP image.');}
        await D.submitEvent(app.ctx,input);submitted=true;
        if(closed){toast('Event submitted');return;}
        const done=sheet(`<div class="event-submission-success"><span>${icon('circle-check')}</span><h2>Event submitted</h2><p>Waiting for HEP approval. Once approved, it appears in the gallery automatically.</p><button class="btn primary block" type="button" id="view-my-events">My submissions</button><button class="btn block" type="button" data-close>Back to events</button></div>`);
        $('#view-my-events',done).onclick=()=>openMyEventSubmissions(app);
      }catch(err){if(!closed){error.textContent=errText(err);error.hidden=false;}}finally{saving=false;}
    });
  };
}
const statusLabel=s=>s==='approved'?'Approved':s==='rejected'?'Not approved':'Pending review';
export function openMyEventSubmissions(app){
  let stop;
  const el=sheet(`<h2>My submissions</h2><div class="event-submission-list" id="my-event-submissions" aria-live="polite"><p>Loading submissions…</p></div>`,{wide:true,onClose:()=>stop?.()});
  stop=D.watchEventSubmissions(app.ctx,true,items=>{
    if(!el.isConnected)return;
    $('#my-event-submissions',el).innerHTML=items.sort((a,b)=>(D.toMs(b.submittedAt)||0)-(D.toMs(a.submittedAt)||0)).map(item=>`<article class="event-submission-item"><div><h3 data-no-i18n>${esc(item.name)}</h3><span class="event-review-status ${item.status}">${statusLabel(item.status)}</span></div><p data-no-i18n>${esc(item.start)} · ${esc(item.location)}</p>${item.response?`<p class="event-review-response" data-no-i18n>${esc(item.response)}</p>`:''}${item.status==='approved'?`<a class="btn small" href="#/events" data-close>View event gallery ${icon('arrow-right')}</a>`:''}</article>`).join('')||`<p>No submissions yet.</p>`;
  },err=>{$('#my-event-submissions',el).textContent=errText(err);});
}
export function eventReviewQueueHTML(){
  return `<section class="event-review-queue" aria-labelledby="event-review-heading"><div class="event-review-heading"><h2 id="event-review-heading">Student events</h2><span class="badge" id="event-review-count" role="status">Pending review</span></div><div id="event-review-list" class="event-submission-list" aria-live="polite"><p>Loading submissions…</p></div></section>`;
}
export function mountEventReviewQueue(root,app){
  let items=[];
  const list=$('#event-review-list',root),count=$('#event-review-count',root);
  const stop=D.watchEventSubmissions(app.ctx,false,rows=>{
    items=rows.sort((a,b)=>(D.toMs(a.submittedAt)||0)-(D.toMs(b.submittedAt)||0));
    count.textContent=String(items.length);
    list.innerHTML=items.map(item=>`<article class="event-submission-item"><div><h3 data-no-i18n>${esc(item.name)}</h3><span class="event-review-status pending">Pending review</span></div><p data-no-i18n>${esc(item.start)} · ${esc(item.location)}</p><button class="btn small primary" type="button" data-review-event="${esc(item.id)}">Review event ${icon('arrow-right')}</button></article>`).join('')||`<p>No events waiting for review.</p>`;
  },err=>{list.textContent=errText(err);});
  const handler=e=>{
    const button=e.target.closest('[data-review-event]');if(!button)return;
    const item=items.find(v=>v.id===button.dataset.reviewEvent);if(!item)return;
    const el=sheet(`${eventDetailsHTML(item)}<p class="event-private-contact"><b>Contact email</b><span data-no-i18n>${esc(item.contactEmail)}</span></p>
      <form id="event-review-form" class="stack"><label class="field">Response to student<textarea name="response" rows="2" maxlength="500"></textarea><small>Add a reason if you decline.</small></label><p class="event-form-error" role="alert" hidden></p><div class="event-review-actions"><button class="btn warn" type="submit" name="decision" value="reject">Decline</button><button class="btn primary" type="submit" name="decision" value="approve">${icon('circle-check')} Approve & publish</button></div></form>`,{wide:true});
    let saving=false;
    $('#event-review-form',el).onsubmit=e=>{e.preventDefault();if(saving)return;const approve=e.submitter?.value==='approve',form=e.target,error=$('.event-form-error',form);
      saving=true;error.hidden=true;const otherButtons=$$('button',form).filter(b=>b!==e.submitter);otherButtons.forEach(b=>b.disabled=true);
      busy(e.submitter,async()=>{try{await D.reviewEvent(app.ctx,item.id,approve,form.elements.response.value);closeSheet();toast(approve?'Event published.':'Event declined.');app.render();}catch(err){error.textContent=errText(err);error.hidden=false;}finally{saving=false;otherButtons.forEach(b=>b.disabled=false);}});
    };
  };
  list.addEventListener('click',handler);return()=>{stop();list.removeEventListener('click',handler);};
}
