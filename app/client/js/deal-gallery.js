import * as D from './data.js';
import {$,$$,esc,n,sheet,errText} from './ui.js';
import {claimId} from './live-deals.js';
import {hasPin,directionsUrl} from './map.js';
import {ozButton} from './oz-ui.js';
import {ozIcon} from './oz-icons.js';
// Live-deal poster gallery (PR #60), composed from +Onz components. Hooks (data-gallery-deal, data-deal-details,
// data-deal-filter, #checkout-deals, #deal-gallery-count) are kept for the deal flow and its browser tests.
// A deal already claimed today reads "Claimed today" (from the points ledger, as on Home and the map), never "Live now".
const claimedToday=(app,deal,now)=>(app.ledger||[]).some(entry=>entry.type==='liveDeal'&&entry.id==='liveDeal_'+claimId(deal.id,app.ctx.uid,D.dayKey(now)));
const art=(deal,full=false)=>D.dealPosterImage(deal)?`<img class="deal-gallery-image${full?' is-full':''}" src="${esc(D.dealPosterImage(deal))}" alt="${esc(deal.title)}" loading="lazy">`:`<span class="deal-gallery-generated" aria-hidden="true">${ozIcon('stall')}</span>`;
const statusTag=(status)=>{const live=status==='Available';return `<span class="oz-deal-pill deal-gallery-status ${live?'is-live':status==='Claimed today'?'is-claimed':'is-later'}">${esc(live?'Live now':status)}</span>`;};
export function dealGalleryCardsHTML(rows,app){return rows.map(({deal,merchant,status})=>{
 const live=status==='Available',pts=Number(app.rules.liveDealPoints??10);
 return `<article class="deal-gallery-card${live?' is-live':''}" data-gallery-deal="${esc(deal.id)}">
  <button type="button" class="deal-gallery-art" data-deal-details="${esc(deal.id)}" aria-label="${esc(deal.title)}">${art(deal)}${statusTag(status)}</button>
  <div class="deal-gallery-copy">
   <p class="deal-gallery-shop" data-no-i18n>${esc(merchant.name)}</p><h3 data-no-i18n>${esc(deal.title)}</h3>
   ${deal.benefit&&deal.benefit!==deal.title?`<p class="deal-gallery-benefit" data-no-i18n>${esc(deal.benefit)}</p>`:''}
   <p class="deal-gallery-meta">${ozIcon('clock')}<span>${D.hhmm(deal.startMin)}–${D.hhmm(deal.endMin)} MYT</span></p>
   <div class="deal-gallery-foot">${pts>0?`<span class="oz-tag oz-tag-points">+${n(pts)} pts</span>`:''}${live?ozButton('Scan to claim',{href:'#/claim-deal/'+deal.id,size:'sm',cls:'deal-gallery-claim'}):''}</div>
   <div class="deal-gallery-links">${ozButton('View shop',{href:'#/merchant/'+merchant.id,kind:'ghost',size:'sm'})}${hasPin(merchant)?ozButton('Directions',{href:directionsUrl(merchant),kind:'ghost',size:'sm',iconName:'navigation',attr:{target:'_blank',rel:'noopener'}}):''}</div>
  </div></article>`;
 }).join('');}
export function liveDealGalleryRender(app){
 const back=`<a class="oz-help-back" href="#/explore">${ozIcon('s:chevron-left')}<span>Explore</span></a>`;
 if(!['overview','merchantTools','dealsAndPay'].every(key=>D.featureOn(app.rules,key)))return `<div class="live-deal-gallery-page">${back}<h1 class="deal-gallery-title">Live deals</h1><p class="deal-gallery-lede">Live deals are currently unavailable.</p></div>`;
 return `<div class="live-deal-gallery-page">${back}
  <header class="deal-gallery-hero"><h1 class="deal-gallery-title">Live deals</h1><p class="deal-gallery-lede">Scan the merchant’s QR to claim.</p></header>
  <section id="directory-deals" aria-label="Browse live deals">
   <div class="deal-gallery-heading"><div class="deal-gallery-filter" role="group" aria-label="Filter live deals"><button type="button" data-deal-filter="all" aria-pressed="true">All deals</button><button type="button" data-deal-filter="live" aria-pressed="false">Live now</button></div><span id="deal-gallery-count" role="status" aria-live="polite"></span></div>
   <div id="checkout-deals" class="deal-gallery-grid"><p class="oz-deal-message" role="status">Finding café deals…</p></div>
  </section></div>`;
}
export function liveDealGalleryMount(root,app){
 const grid=$('#checkout-deals',root);if(!grid)return null;document.title='Live deals · +Onz Student';
 let deals=[],shops=[],selected='all',rows=[],disposed=false,loadedDeals=false,loadedShops=false,rendered='',lastCount=null;
 const draw=()=>{
  if(disposed||!loadedDeals||!loadedShops)return;
  const byId=new Map(shops.map(shop=>[shop.id,shop]));
  rows=deals.filter(deal=>!deal.removed&&deal.enabled&&byId.has(deal.merchantId)).map(deal=>({deal,merchant:byId.get(deal.merchantId),status:claimedToday(app,deal,D.clock(app.ctx))?'Claimed today':D.dealStatus(deal,byId.get(deal.merchantId),null,D.clock(app.ctx))})).sort((a,b)=>Number(b.status==='Available')-Number(a.status==='Available')||a.deal.title.localeCompare(b.deal.title));
  const shown=rows.filter(row=>selected!=='live'||row.status==='Available');
  const html=dealGalleryCardsHTML(shown,app)||`<div class="deal-gallery-empty">${ozIcon('stall')}<h2>No live deals right now.</h2><p>Check back for your next campus perk.</p></div>`;
  if(html!==rendered){rendered=html;grid.innerHTML=html;}
  if(lastCount!==shown.length){lastCount=shown.length;$('#deal-gallery-count',root).innerHTML=`${n(shown.length)} <span>${shown.length===1?'deal':'deals'}</span>`;}
  $$('[data-deal-filter]',root).forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.dealFilter===selected)));
 };
 const error=err=>{if(!disposed){grid.innerHTML=`<div class="deal-gallery-empty" role="alert">${ozIcon('info')}<p>${esc(errText(err))}</p></div>`;}};
 const {sdk,db}=app.ctx;
 const stopDeals=sdk.onSnapshot(sdk.query(sdk.collection(db,'deals'),sdk.where('status','in',['approved','published'])),snapshot=>{deals=snapshot.docs.map(doc=>({id:doc.id,...doc.data()}));loadedDeals=true;draw();},error);
 const stopShops=sdk.onSnapshot(sdk.query(sdk.collection(db,'merchants'),sdk.where('status','==','verified')),snapshot=>{shops=snapshot.docs.map(doc=>({id:doc.id,...doc.data()}));loadedShops=true;draw();},error);
 const timer=setInterval(draw,15000);
 const click=event=>{
  const filter=event.target.closest('[data-deal-filter]');if(filter){selected=filter.dataset.dealFilter;draw();return;}
  const poster=event.target.closest('[data-deal-details]');if(!poster)return;
  const row=rows.find(row=>row.deal.id===poster.dataset.dealDetails);if(!row)return;
  const {deal,merchant,status}=row;
  sheet(`<div class="deal-gallery-details">${art(deal,true)}${statusTag(status)}<h2 data-no-i18n>${esc(deal.title)}</h2>
   ${deal.benefit&&deal.benefit!==deal.title?`<p data-no-i18n>${esc(deal.benefit)}</p>`:''}
   <p class="deal-gallery-meta">${ozIcon('stall')}<span data-no-i18n>${esc(merchant.name)}${merchant.location?' · '+esc(merchant.location):''}</span></p>
   <p class="deal-gallery-meta">${ozIcon('clock')}<span>${D.hhmm(deal.startMin)}–${D.hhmm(deal.endMin)} MYT</span></p>
   <div class="deal-detail-actions">${status==='Available'?ozButton('Scan to claim',{href:'#/claim-deal/'+deal.id,block:true,attr:{'data-close':''}}):''}${ozButton('View shop',{href:'#/merchant/'+merchant.id,kind:'secondary',block:true,attr:{'data-close':''}})}</div></div>`,{wide:true});
 };
 root.addEventListener('click',click);
 return()=>{disposed=true;clearInterval(timer);stopDeals();stopShops();root.removeEventListener('click',click);};
}
