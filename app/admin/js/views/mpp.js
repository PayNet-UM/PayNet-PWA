import { learningPlan, unspentPointExposure } from '../points-policy.js';
import { pointsPageRender } from '../points-guide.js';
import {adminDealsRender,adminDealsMount,bindAdminDealEditors} from '../deal-admin.js';
import {eventAdminRender,eventAdminMount} from '../event-admin.js';
// Admin dashboard: verification, approvals, PayNet lists, reconciliation, rewards and budget, KPIs, settings.
import * as D from '../data.js';
import * as L from '../live-deals.js';
import { hepGlyph, hepHeading, hepMetric, hepEmpty, hepEmblem, hepShortcut } from '../hep-ui.js';
import { ozIcon } from '../oz-icons.js';
import { safeImg, $, $$, esc, icon, rm, n, toast, sheet, closeSheet, confirmSheet, busy, errText, fmtDate, fmtDateTime, timeAgo,
  downloadCSV, downloadBlob, loadExcel, parseCSV, barChart, initials } from '../ui.js';
import { langToggleHTML, tr, getLang } from '../i18n.js';
import { STALL_TYPES, STALL_QUESTIONS, stallLabel, stallAnalysis, stallResponseRows, stallResponseRowsV1, stallAnalysisRows, isCurrentStallSurvey } from '../stall-survey.js';
import { shopPinMap, hasPin, googleMapsPinUrl } from '../map.js';
import { siteUrls } from '../firebase-config.js';
import { dashboardRender, dashboardMount } from './dashboard.js';
import { initiativesRender, initiativesMount } from './initiatives.js';

export const defaultRoute = 'overview';
const toMs = D.toMs;
// Grouped navigation (Square, Stripe and AirOps on Mobbin): the two home pages first, then the work that waits on the
// team, then programme content, then reports. Activity log and Settings are pinned to the bottom with the account.
const NAV_GROUPS = [
  [null, [['overview', 'Overview', 'layout-dashboard'], ['dashboard', 'Dashboard', 'chart-column']]],
  ['To review', [['merchants', 'Merchants', 'store'], ['approvals', 'Approvals', 'list-checks'], ['feedback', 'Feedback', 'mail'], ['closures', 'Account closures', 'trash-2']]],
  ['Programme', [['deals', 'Live deals', 'badge-percent'], ['campaigns', 'Campus events', 'calendar'], ['rewards', 'Rewards and budget', 'gift'], ['vouchers', 'Voucher program', 'ticket'], ['initiatives', 'Initiatives', 'target'], ['people', 'Students', 'users']]],
  ['Reports', [['paynet', 'PayNet list', 'send'], ['recon', 'Activity check', 'search'], ['kpis', 'Money check results', 'piggy-bank'], ['stall-survey', 'Merchant assessment', 'star']]],
];
const NAV_FOOT = [['activity', 'Activity log', 'history'], ['settings', 'Settings', 'settings']];
const NAV = [...NAV_GROUPS.flatMap(([, items]) => items), ...NAV_FOOT];
const navLink = ([k, l, ic]) => `<a href="#/${k}" data-nav="${k}">${hepGlyph(ic)}<span>${l}</span><span class="count hidden" data-count="${k}"></span></a>`;
const monthLabel = (m) => new Date(m + '-01T00:00:00+08:00').toLocaleDateString('en-MY', { month: 'long', year: 'numeric' });
const lastMonths = (k = 6) => Array.from({ length: k }, (_, i) => { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); return D.monthKey(d.getTime() + 86400000 * 2); });
let month = D.monthKey();
const monthPicker = () => `<select id="month" aria-label="Reporting month" style="width:auto;min-height:40px">${lastMonths().map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthLabel(m)}</option>`).join('')}</select>`;
const bindMonth = (root, app) => { const s = $('#month', root); if (s) s.onchange = () => { month = s.value; app.render(); }; };

// Shell (Figma Admin 1136:64484 / Mobile admin 1137:65876 + menu 1137:67223). Web: light 240px sidebar with filled
// icons and counts, a 64px header with the breadcrumb and the account. Phones: a top bar with Menu, which opens the
// same navigation as a full page. Hooks kept: #mpp-rail, #menu, #mpp-out, #as-user, [data-nav], [data-count].
export async function renderShell(app, route) {
  if (!$('#mpp-rail')) {
    $('#root').innerHTML = `<div class="oz-admin"><aside class="oz-arail" id="mpp-rail">
        <header class="oz-arail-head"><a class="oz-abrand" href="#/overview"><b>+Onz Admin</b><small>Campus workspace</small></a>
          <button type="button" class="oz-amenu" id="menu" aria-label="Menu" aria-expanded="false" aria-controls="hep-navigation">${ozIcon('s:menu')}</button></header>
        <div class="oz-arail-body"><p class="oz-arail-title">Admin menu</p>
          <nav id="hep-navigation" class="oz-anav" aria-label="Admin">${NAV_GROUPS.map(([title, items]) => `<div class="oz-anav-group">${title ? `<p class="oz-anav-title">${title}</p>` : ''}${items.map(navLink).join('')}</div>`).join('')}
            <div class="oz-anav-group oz-anav-foot">${NAV_FOOT.map(navLink).join('')}</div></nav>
          <div class="oz-awho"><span class="oz-awho-avatar" aria-hidden="true">${ozIcon('shield')}</span><div class="oz-awho-id"><strong>Admin team</strong><small data-no-i18n title="${esc(app.user.email)}">${esc(app.user.email)}</small></div>
            <button type="button" class="oz-awho-out" id="mpp-out" aria-label="Sign out" title="Sign out">${ozIcon('logout')}</button>
            ${app.profile ? `<a class="oz-link oz-awho-app" id="as-user" href="${esc(siteUrls.client)}">Open my ${esc(app.profile.role)} app</a>` : ''}</div></div></aside>
      <div class="oz-amain"><header class="oz-atop"><p class="oz-acrumb"><span>Campus workspace</span> / <b data-crumb></b></p><a class="oz-gear oz-atop-gear" href="#/settings" aria-label="Settings" title="Settings">${ozIcon('settings')}</a></header>
        <main class="view" id="view"></main></div></div>`;
    const setOpen = (open) => { $('#mpp-rail').classList.toggle('open', open); document.body.classList.toggle('oz-amenu-open', open); $('#menu').setAttribute('aria-expanded', String(open)); const b = $('#menu'); b.setAttribute('aria-label', open ? 'Close menu' : 'Menu'); b.innerHTML = ozIcon(open ? 's:close' : 's:menu'); };
    $('#menu').onclick = () => setOpen(!$('#mpp-rail').classList.contains('open'));
    app._setMenu = setOpen;
    $('#mpp-out').onclick = () => app.backend.sdk.signOut(app.backend.auth);
    if (app.addDemoRibbon) app.addDemoRibbon();
  }
  app._setMenu?.(false);
  const label = NAV.find(([k]) => k === route)?.[1] || 'Overview';
  $('[data-crumb]').textContent = label;
  $$('[data-nav]').forEach((a) => { const active = a.dataset.nav === route; a.classList.toggle('on', active); if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  refreshCounts(app);
}
async function refreshCounts(app) {
  try {
    const [m, c, w, x, fb, events, va] = await Promise.all([D.listMerchantsAll(app.ctx), D.pendingMissionClaims(app.ctx), D.pendingWelfareRequests(app.ctx), D.listClosures(app.ctx).catch(() => []),
      D.listFeedback(app.ctx).catch(() => []), D.listEventSubmissions(app.ctx).catch(() => []), D.listVoucherApplications(app.ctx).catch(() => [])]);
    const set = (k, v) => { const el = $(`[data-count=${k}]`); if (el) { el.textContent = v; el.classList.toggle('hidden', !v); } };
    set('merchants', m.filter((x) => x.status === 'pending').length); set('approvals', c.length + w.length);
    set('closures', x.filter((r) => !r.seen || r.status === 'open').length);
    set('feedback', fb.filter((f) => f.status === 'new').length);
    set('campaigns', events.length);
    set('vouchers', va.filter((a) => a.status === 'pending').length);
  } catch { /* not initialised yet */ }
}

// ------------------------------------------------------------- overview
async function overviewRender(app) {
  if (!(await D.programmeReady(app.ctx)) || !(await D.rulesUpToDate(app.ctx))) { await D.initProgramme(app.ctx); app.rules = await D.getRules(app.ctx); }
  const [users, merchants, welfare, league, deals, requests] = await Promise.all([D.listUsers(app.ctx), D.listMerchantsAll(app.ctx),
    app.backend.sdk.getDoc(app.backend.sdk.doc(app.ctx.db, 'stats', 'welfare')), app.backend.sdk.getDoc(app.backend.sdk.doc(app.ctx.db, 'stats', 'league')), D.approvedDeals(app.ctx), D.pendingWelfareRequests(app.ctx)]);
  const liveDeals = await D.dealOverview(app.ctx, deals, merchants);app._hepOverviewDeals=liveDeals;
  const students = users.filter((u) => u.role === 'student');
  const verified = merchants.filter((m) => m.status === 'verified');
  const pending = merchants.filter((m) => m.status === 'pending');
  const ready = verified.filter((m) => D.merchantReadinessCurrent(m, app.rules)).length;
  const readiness = verified.length ? Math.round(ready / verified.length * 100) : 0;
  const today = Number(D.dayKey().slice(-2));
  const ranked = Object.entries((league.exists() && league.data().colleges) || {}).filter(([, points]) => points > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en', { numeric: true })).slice(0, 6);
  const live = liveDeals.filter((row) => row.status === 'Available').length;
  const daysLeft = today <= 20 && month === D.monthKey() ? 20 - today : null;
  const leagueMax = ranked[0]?.[1] || 1;
  return `${hepHeading('Programme overview', 'Students, merchants and campus opportunities.', '', `
      <a class="oz-btn oz-btn-secondary oz-btn-sm" href="#/approvals"><span>Welfare requests</span>${requests.length ? `<b class="oz-acount">${n(requests.length)}</b>` : ''}</a>
      <a class="oz-btn oz-btn-secondary oz-btn-sm" href="#/paynet"><span>PayNet list</span></a>
      <a class="oz-btn oz-btn-secondary oz-btn-sm" href="#/campaigns"><span>Campus events</span></a>
      <a class="oz-btn oz-btn-primary oz-btn-sm" href="#/merchants"><span>Merchant reviews</span>${pending.length ? `<b class="oz-acount">${n(pending.length)}</b>` : ''}</a>`)}
    <div class="oz-astats stats hep-overview-stats">
      ${hepMetric('Students enrolled', n(students.length))}
      ${hepMetric('Cashless-ready merchants', n(ready))}
      ${hepMetric('Verified merchants', n(verified.length), '', '', `${n(pending.length)} <span>waiting for review</span>`)}
      ${hepMetric('Welfare fund', `${n(welfare.exists() ? welfare.data().points : 0)} <span class="oz-astat-unit">pts</span>`, '', '', 'Available')}
    </div>
    <div class="oz-agrid hep-overview-grid">
      <section class="oz-acard"><div class="oz-acard-head"><h2>This month</h2><label class="oz-aperiod hep-period"><span class="sr">Reporting month</span>${monthPicker()}</label></div>
        <div class="oz-alist">
          <div class="oz-aline">${hepGlyph('events')}<span><b>PayNet list due on the 20th</b><small>${daysLeft !== null ? `${n(daysLeft)} <span>days left this month</span>` : 'Export Lampiran 1 from PayNet list.'}</small></span></div>
          <div class="oz-aline">${hepGlyph('shield')}<span><b>${verified.length ? readiness + '%' : '–'} <span>staff ready</span></b><small>${n(ready)} / ${n(verified.length)} <span>verified merchants ready</span></small></span>
            <span class="oz-abar" role="progressbar" aria-label="Merchant readiness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${readiness}"><i style="width:${readiness}%"></i></span></div>
        </div></section>
      <section class="oz-acard"><div class="oz-acard-head"><h2>Live deals</h2><a class="oz-link" href="#/deals">Manage deals</a></div>
        <p class="oz-anote"><span class="num">${n(live)}</span> <span>live now</span> · <span class="num">${n(deals.length)}</span> <span>published by merchants</span></p>
        <div class="oz-alist">${liveDeals.map(({ deal: d, merchant: m, status }) => `<div class="oz-aline ${status === 'Available' ? 'is-live' : ''}">
          <span><b>${esc(d.title)}</b><small><span data-no-i18n>${esc(m?.name || d.merchantName)}</span> · ${D.hhmm(d.startMin)}–${D.hhmm(d.endMin)} MYT · ${m?.seats ? `${m.occupied}/${m.seats} seats taken` : 'Seat count not set'}</small></span>
          <span class="oz-tag oz-tag-${status === 'Available' ? 'success' : 'lilac'}">${esc(status === 'Available' ? 'Live now' : status)}</span>
          <button type="button" class="oz-btn oz-btn-ghost oz-btn-sm" data-admin-edit-deal="${esc(d.id)}"><span>Edit</span></button></div>`).join('') || hepEmpty('No published deals yet.', 'badge-percent')}</div></section>
      <section class="oz-acard"><div class="oz-acard-head"><h2>KK League</h2><a class="oz-link" href="#/dashboard">Dashboard</a></div>
        <div class="oz-alist">${ranked.map(([k, v], i) => `<div class="oz-aline oz-aleague"><span class="oz-arank">${i + 1}</span><span><b data-no-i18n>${esc(D.COLLEGES.find(([c]) => c === k)?.[1] || k)}</b><span class="oz-abar"><i style="width:${Math.round(v / leagueMax * 100)}%"></i></span></span><small class="num">${n(v)} pts</small></div>`).join('') || hepEmpty('No college points yet.', 'trophy')}</div>
        <p class="oz-anote">Total points earned</p></section>
    </div>`;
}
function setupHTML() {
  return `<div class="page-title"><h1>Set up the programme</h1><p>This creates the points rules, reward catalogue, leaderboard and welfare counters in your Firebase project. Run it once.</p></div>
    <div class="card pad-lg stack"><label class="field">Student email domains<input id="domains" value="siswa.um.edu.my, um.edu.my, gmail.com"><small>Only these domains can sign up as students. Keep gmail.com if students sign in with Google; each matric number can only register once.</small></label>
      <button class="btn primary" id="init">Set up +Onz</button></div>`;
}
function overviewMount(root, app) {
  bindAdminDealEditors(root,app,app._hepOverviewDeals||[]);
  bindMonth(root, app);
  if ($('#init', root)) $('#init', root).onclick = (e) => busy(e.currentTarget, async () => {
    try { await D.initProgramme(app.ctx, { studentDomains: $('#domains', root).value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean) }); toast('Programme set up.'); app.rules = await D.getRules(app.ctx); app.render(); }
    catch (err) { toast(errText(err), true); }
  });
}

// ------------------------------------------------------------- merchants
let mFilter = 'pending';
async function merchantsRender(app) {
  const all = await D.listMerchantsAll(app.ctx); app._m = all;
  const counts = (s) => all.filter((m) => s === 'all' || m.status === s).length;
  const rows = all.filter((m) => mFilter === 'all' || m.status === mFilter).sort((a, b) => (toMs(b.submittedAt) || 0) - (toMs(a.submittedAt) || 0));
  return `${hepHeading('Merchants', 'Verify that each DuitNow QR belongs to the business before it goes on PayNet’s list. Event stalls expire after their end date.', 'store')}
    <div class="chips">${[['pending', 'To review'], ['verified', 'Verified'], ['rejected', 'Needs changes'], ['suspended', 'Suspended'], ['all', 'All']].map(([k, l]) => `<button data-f="${k}" class="${k === mFilter ? 'on' : ''}">${l} (${counts(k)})</button>`).join('')}</div>
    <div class="card"><div class="table-wrap"><table class="data"><thead><tr><th>Business</th><th>Category</th><th>Location</th><th>Sent</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map((m) => `<tr><td><b>${esc(m.name)}</b><br><span class="faint">${esc(m.type)}</span></td><td>${esc(m.segment)}${m.eventEnd ? `<br><span class="faint">ends ${esc(m.eventEnd)}</span>` : ''}</td><td>${esc(m.location)}</td><td>${fmtDate(m.submittedAt)}</td>
        <td>${m.status === 'verified' ? '<span class="badge ok">Verified</span>' : m.status === 'pending' ? '<span class="badge warn">To review</span>' : `<span class="badge bad">${esc(m.status)}</span>`}${D.merchantReadinessCurrent(m, app.rules) ? ` <span class="badge ok">Staff ready</span>` : ''}</td>
        <td class="r"><button class="btn small ${m.status === 'pending' ? 'primary' : ''}" data-review="${esc(m.id)}">${m.status === 'pending' ? 'Review' : 'Open'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="faint">Nothing here.</td></tr>'}
    </tbody></table></div></div>`;
}
function merchantsMount(root, app) {
  $$('[data-f]', root).forEach((b) => { b.onclick = () => { mFilter = b.dataset.f; app.render(); }; });
  $$('[data-review]', root).forEach((b) => {
    b.onclick = async () => {
      const m = app._m.find((x) => x.id === b.dataset.review); const p = await D.getMerchantPrivate(app.ctx, m.id).catch(() => ({}));
      const el = sheet(`<div class="row" style="gap:12px">${safeImg(m.logo) ? `<img class="logo big" src="${safeImg(m.logo)}" alt="${esc(m.name)} logo">` : '<span class="badge bad">No logo</span>'}<div><h2>${esc(m.name)}</h2><p class="muted">${esc(m.type)} · ${esc(m.segment)} · ${esc(m.location)}</p></div></div>
        <div class="cols two" style="margin-top:14px"><div>${p && safeImg(p.qrImage) ? `<a href="${safeImg(p.qrImage)}" target="_blank" rel="noopener"><img class="qr-large" src="${safeImg(p.qrImage)}" alt="Uploaded DuitNow QR for ${esc(m.name)}"></a>` : '<div class="card empty">No QR image uploaded</div>'}</div>
          <table class="data"><tbody><tr><td class="faint">Account name on QR</td><td><b>${esc(p?.accountName || '—')}</b></td></tr><tr><td class="faint">Phone</td><td>${esc(p?.phone || '—')}</td></tr>
            <tr><td class="faint">Ambassador</td><td>${esc(p?.ambassadorId || '—')}</td></tr><tr><td class="faint">Zone</td><td>${esc(m.zone || '—')}</td></tr>
            ${m.eventName ? `<tr><td class="faint">Event</td><td>${esc(m.eventName)} (ends ${esc(m.eventEnd || '?')})</td></tr>` : ''}
            <tr><td class="faint">Map pin</td><td>${hasPin(m) ? `<a href="${googleMapsPinUrl(m)}" target="_blank" rel="noopener">${m.lat.toFixed(5)}, ${m.lng.toFixed(5)}</a>` : '<span class="badge warn">No pin yet</span>'}</td></tr>
            <tr><td class="faint">Sent</td><td>${fmtDateTime(m.submittedAt)}</td></tr>${m.reviewedBy ? `<tr><td class="faint">Last review</td><td>${esc(m.reviewedBy)}, ${fmtDate(m.reviewedAt)}</td></tr>` : ''}</tbody></table></div>
        ${hasPin(m) ? `<div id="rv-map" class="mmap small" style="margin-top:14px;border-radius:14px" aria-label="Where ${esc(m.name)} placed its shop"></div>` : ''}
        <form id="rv" class="stack" style="margin-top:16px">
          ${['The account name on the QR matches the business', 'The map pin is at the shop (on campus or within 100 m of a UM gate)', 'The QR image is clear enough for PayNet'].map((c) => `<label class="check"><input type="checkbox" name="c"> ${c}</label>`).join('')}
          <label class="field">Note to the merchant<input name="note" value="${esc(m.reviewNote || '')}" placeholder="Required if you ask for changes"></label>
          <div class="row end">${m.status !== 'suspended' && m.status === 'verified' ? '<button type="button" class="btn warn" data-s="suspended">Suspend</button>' : ''}
            <button type="button" class="btn" data-s="rejected">Ask for changes</button><button type="button" class="btn go" data-s="verified">Verify merchant</button></div></form>`, { wide: true });
      if (hasPin(m)) shopPinMap($('#rv-map', el), m).catch(() => {});
      $$('[data-s]', el).forEach((x) => {
        x.onclick = () => {
          const f = $('#rv', el); const s = x.dataset.s;
          if (s === 'verified' && $$('[name=c]', f).some((c) => !c.checked)) return toast('Tick all three checks before verifying.', true);
          if (s !== 'verified' && !f.note.value.trim()) return toast('Add a note so the merchant knows what to fix.', true);
          busy(x, async () => { try { await D.reviewMerchant(app.ctx, m.id, s, f.note.value.trim(), m.name); closeSheet(); toast(s === 'verified' ? `${m.name} verified.` : 'Status updated.'); app.render(); } catch (err) { toast(errText(err), true); } });
        };
      });
    };
  });
}

// ------------------------------------------------------------- approvals
async function approvalsRender(app) {
  const [claims, requests, welfare] = await Promise.all([D.pendingMissionClaims(app.ctx), D.pendingWelfareRequests(app.ctx), D.getWelfareFund(app.ctx)]);
  app._ap = { claims, requests };
  const empty = (t) => hepEmpty(t);
  return `${hepHeading('Approvals', 'Review welfare requests and archived mission claims. Merchants publish live deals directly.', 'list-checks')}
    <div class="hep-review-grid"><section class="card pad-lg hep-welfare-review"><div class="row between"><h2>Welfare requests <span>(${requests.length})</span></h2><span class="badge">${n(welfare?.points || 0)} <span>points available</span></span></div>
      <div class="list">${requests.map((request) => `<article class="item hep-welfare-request"><span class="tile-icon">${icon('hand-heart')}</span><div class="grow"><h3>${esc(request.name)}</h3><p>${esc(request.college)} · ${fmtDate(request.createdAt)}</p><p class="hep-welfare-reason" data-no-i18n>${esc(request.reason)}</p></div>
      <strong class="hep-welfare-amount">${n(request.amount)} <small>pts</small></strong><div class="row"><button class="btn small warn" data-welfare="${esc(request.id)}" data-ok="0">Decline</button><button class="btn small go" data-welfare="${esc(request.id)}" data-ok="1" ${(welfare?.points || 0) < request.amount ? 'disabled title="Not enough points in the fund"' : ''}>Approve</button></div></article>`).join('') || empty('No welfare requests waiting.')}</div></section>
    <section class="card pad-lg"><h2>Archived mission claims (${claims.length})</h2><p class="faint">Historical claims only. New attendance missions are paused.</p><div class="list" style="margin-top:6px">${claims.map((c) => `<div class="item"><span class="avatar" style="width:32px;height:32px">${esc(initials(c.name))}</span><div class="grow"><h3>${esc(c.name)}: ${esc(c.title)}</h3><p>Week of ${esc(c.week)} · progress ${c.progress} · +${c.bonus} points</p></div>
      <button class="btn small" data-claim="${esc(c.id)}" data-ok="0">Reject</button><button class="btn small go" data-claim="${esc(c.id)}" data-ok="1">Approve</button></div>`).join('') || empty('No claims waiting.')}</div></section></div>`;
}
function approvalsMount(root, app) {


  $$('[data-claim]', root).forEach((b) => { b.onclick = () => busy(b, async () => { try { await D.reviewMissionClaim(app.ctx, app._ap.claims.find((c) => c.id === b.dataset.claim), b.dataset.ok === '1'); toast('Claim reviewed.'); app.render(); } catch (e) { toast(errText(e), true); } }); });
  $$('[data-welfare]', root).forEach((button) => { button.onclick = () => {
    const request = app._ap.requests.find((item) => item.id === button.dataset.welfare), approve = button.dataset.ok === '1';
    const el = sheet(`<h2>${approve ? 'Approve welfare request' : 'Decline welfare request'}</h2><p class="muted">${esc(request.name)} · ${n(request.amount)} <span>pts</span></p>
      <p class="hep-welfare-reason" data-no-i18n>${esc(request.reason)}</p>${approve ? '<p class="faint">Points move from the welfare pool to the student’s balance. They do not count towards levels or leagues.</p>' : ''}
      <form id="welfare-review-form" class="stack" style="margin-top:14px"><label class="field">Response to student<textarea name="response" rows="3" maxlength="500" ${approve ? '' : 'required minlength="3"'}></textarea></label>
      <button class="btn ${approve ? 'go' : 'warn'} block" type="submit">${approve ? 'Approve and transfer points' : 'Decline request'}</button></form>`);
    $('#welfare-review-form', el).onsubmit = (event) => {
      event.preventDefault(); busy($('button[type=submit]', el), async () => {
        try { await D.reviewWelfareRequest(app.ctx, request.id, approve, event.target.response.value); closeSheet(); toast(approve ? 'Points transferred.' : 'Request declined.'); app.render(); }
        catch (error) { toast(errText(error), true); }
      });
    };
  }; });
}

// ------------------------------------------------------------- PayNet list (Lampiran 1 and 2)
async function paynetRender(app) {
  const all = await D.listMerchantsAll(app.ctx);
  const monthEnd = `${month}-31`;
  const listed = all.filter((m) => m.status === 'verified' || (m.status === 'suspended')).filter((m) => !m.eventEnd || m.eventEnd >= `${month}-01`);
  const priv = await Promise.all(listed.map((m) => D.getMerchantPrivate(app.ctx, m.id).catch(() => null)));
  app._pn = listed.map((m, i) => ({ ...m, priv: priv[i] || {} }));
  const manual = (await D.listManualVolumes(app.ctx)).filter((r) => r.month === month);
  return `${hepHeading('PayNet merchant list', 'PayNet counts DuitNow QR transactions only for merchants on this list. Send updates by the 20th of each month.', 'file-spreadsheet', monthPicker())}
    <section class="card pad-lg"><div class="row between"><h2>Lampiran 1: DuitNow QR merchants (${app._pn.length})</h2><div class="row"><button class="btn small" id="csv1">${icon('download')} CSV</button><button class="btn small primary" id="xlsx1">${icon('file-spreadsheet')} Excel with QR images</button></div></div>
      <div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>No.</th><th>Merchant name / name on QR</th><th>Account name</th><th>Location / type</th><th>Category</th><th>QR</th><th>Remark</th></tr></thead><tbody>
      ${app._pn.map((m, i) => `<tr><td>${i + 1}</td><td><b>${esc(m.name)}</b></td><td>${esc(m.priv.accountName || '')}</td><td>${esc(m.location)} / ${esc(m.type)}</td><td>${esc(m.segment)}</td>
        <td>${safeImg(m.priv.qrImage) ? `<img class="qr-thumb" src="${safeImg(m.priv.qrImage)}" alt="QR for ${esc(m.name)}">` : '<span class="badge bad">Missing</span>'}</td><td>${remarkFor(m)}</td></tr>`).join('') || '<tr><td colspan="7" class="faint">No verified merchants yet.</td></tr>'}</tbody></table></div></section>
    <section class="card pad-lg" style="margin-top:16px"><div class="row between"><h2>Lampiran 2: volumes PayNet can’t see</h2><div class="row"><button class="btn small" id="add2">${icon('plus')} Add row</button><button class="btn small" id="xlsx2">${icon('file-spreadsheet')} Excel</button></div></div>
      <p class="faint">Card terminals, self-service laundry, vending machines. Get the monthly transaction count from the operator.</p>
      <div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Merchant</th><th>Location / type</th><th>Payment method</th><th>Provider</th><th class="r">Transactions</th><th></th></tr></thead><tbody>
      ${manual.map((r) => `<tr><td>${esc(r.name)}</td><td>${esc(r.location)}</td><td>${esc(r.method)}</td><td>${esc(r.provider)}</td><td class="r num">${n(r.volume)}</td><td class="r"><button class="btn small ghost" data-del2="${esc(r.id)}">${icon('trash-2')}</button></td></tr>`).join('') || '<tr><td colspan="6" class="faint">No rows for this month.</td></tr>'}</tbody></table></div></section>`;
}
function remarkFor(m) {
  if (m.status === 'suspended') return 'Not in service';
  const sent = toMs(m.reviewedAt) || toMs(m.submittedAt);
  if (sent && D.monthKey(sent) === month) return 'New merchant';
  if (m.eventEnd) return `Event stall until ${m.eventEnd}`;
  return '';
}
function paynetMount(root, app) {
  bindMonth(root, app);
  const rows = () => app._pn.map((m, i) => [i + 1, m.name, m.priv.accountName || '', `${m.location} / ${m.type}`, m.segment, m.priv.qrImage ? 'See image' : 'MISSING', remarkFor(m)]);
  $('#csv1', root).onclick = () => downloadCSV(`Lampiran1-UM-${month}.csv`, [['No.', 'Merchant name / name on the QR', 'Merchant account name', 'Location / type of business', 'Category', 'DuitNow QR (QR code image)', 'Remark'], ...rows()]);
  $('#xlsx1', root).onclick = (e) => busy(e.currentTarget, async () => {
    try {
      const ExcelJS = await loadExcel(); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Lampiran 1');
      const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      ws.addRow(['No.', 'MERCHANT NAME/NAME ON THE QR', 'MERCHANT ACCOUNT NAME', 'LOCATION/TYPE OF BUSINESS', 'CATEGORY', 'DuitNow QR (QR Code Image)', 'REMARK', ...months]);
      ws.getRow(1).font = { bold: true }; ws.getRow(1).alignment = { wrapText: true, vertical: 'middle', horizontal: 'center' };
      ws.getCell('F1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF48FB1' } };
      [6, 32, 30, 30, 26, 22, 24].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
      app._pn.forEach((m, i) => {
        const r = ws.addRow(rows()[i].map((v, j) => (j === 5 ? '' : v))); r.height = 120; r.alignment = { vertical: 'middle', wrapText: true };
        if (safeImg(m.priv.qrImage)) {
          const id = wb.addImage({ base64: m.priv.qrImage, extension: m.priv.qrImage.startsWith('data:image/png') ? 'png' : 'jpeg' });
          ws.addImage(id, { tl: { col: 5.1, row: i + 1.05 }, ext: { width: 140, height: 150 } });
        }
      });
      downloadBlob(`Lampiran1-UM-${month}.xlsx`, new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('Lampiran 1 downloaded.');
    } catch (err) { toast('Excel export failed: ' + err.message, true); }
  });
  $('#xlsx2', root).onclick = (e) => busy(e.currentTarget, async () => {
    const manual = (await D.listManualVolumes(app.ctx)).filter((r) => r.month === month);
    const ExcelJS = await loadExcel(); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Lampiran 2');
    ws.addRow(['No.', 'MERCHANT NAME', 'LOCATION / TYPE OF BUSINESS', 'PAYMENT METHOD', 'PAYMENT SERVICE PROVIDER', monthLabel(month)]); ws.getRow(1).font = { bold: true };
    manual.forEach((r, i) => ws.addRow([i + 1, r.name, r.location, r.method, r.provider, r.volume]));
    [6, 30, 30, 20, 26, 18].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    downloadBlob(`Lampiran2-UM-${month}.xlsx`, new Blob([await wb.xlsx.writeBuffer()]));
  });
  $('#add2', root).onclick = () => {
    const el = sheet(`<h2>Add a Lampiran 2 row</h2><form id="l2" class="stack" style="margin-top:12px"><label class="field">Merchant name<input name="name" required></label>
      <label class="field">Location / type of business<input name="location" required placeholder="e.g. KK3 / self-service laundry"></label>
      <div class="grid-2"><label class="field">Payment method<input name="method" required placeholder="Card, QR code"></label><label class="field">Payment service provider<input name="provider" required placeholder="e.g. Kiplepay"></label></div>
      <label class="field">Transactions in ${monthLabel(month)}<input name="volume" type="number" min="0" step="1" required></label><button class="btn primary">Save row</button></form>`);
    $('#l2', el).onsubmit = (e) => { e.preventDefault(); const f = e.target; busy($('button', el), async () => { await D.saveManualVolume(app.ctx, null, { name: f.name.value, location: f.location.value, method: f.method.value, provider: f.provider.value, volume: Math.floor(+f.volume.value), month }); closeSheet(); app.render(); }); };
  };
  $$('[data-del2]', root).forEach((b) => { b.onclick = async () => { if (await confirmSheet('Delete this row?', 'It will be removed from this month’s Lampiran 2.', 'Delete', true)) { await D.deleteManualVolume(app.ctx, b.dataset.del2); app.render(); } }; });
}

// ------------------------------------------------------------- activity check: check-ins vs PayNet counts, unusual patterns
async function reconRender(app) {
  const [counts, merchants, allClaims] = await Promise.all([D.paynetCounts(app.ctx, month), D.listMerchantsAll(app.ctx), L.listDealClaims(app.ctx)]);
  const claims = allClaims.filter((c) => c.day?.startsWith(month));
  app._rc = { merchants, counts };
  return `${hepHeading('Activity check', 'Imported PayNet transaction counts.', 'scale', monthPicker())}
    <section class="card pad-lg"><div class="row between"><h2>PayNet transactions</h2><div class="row"><button class="btn small" id="imp">${icon('upload')} Import PayNet CSV</button><button class="btn small" id="exp">${icon('download')} Export</button></div></div>
    <div class="table-wrap"><table class="data"><thead><tr><th>Merchant</th><th class="r">PayNet transactions</th></tr></thead><tbody>${merchants.filter((m) => m.status === 'verified').map((m) => { const row = counts.find((r) => r.merchantId === m.id); return `<tr><td>${esc(m.name)}</td><td class="r num">${row ? n(row.count) : '—'}</td></tr>`; }).join('')}</tbody></table></div></section>
    <section class="card pad-lg section"><h2>Live-deal QR activity</h2><p class="faint">QR claims and applied discounts are separate from PayNet transaction counts.</p><div class="stats" style="margin-top:16px"><div class="stat"><div class="k">Deal claims</div><div class="v">${n(claims.length)}</div></div><div class="stat"><div class="k">Discounts applied</div><div class="v">${n(claims.filter((c) => c.status === 'applied').length)}</div></div></div><div class="table-wrap"><table class="data"><thead><tr><th>Student</th><th>Live deal</th><th>Merchant</th><th>Status</th></tr></thead><tbody>${claims.slice().sort((a,b) => toMs(b.createdAt)-toMs(a.createdAt)).slice(0,100).map((c) => `<tr><td>${esc(c.studentName)}</td><td>${esc(c.title)}</td><td>${esc(merchants.find((m) => m.id === c.merchantId)?.name || c.merchantId)}</td><td>${c.status === 'applied' ? 'Discount applied' : L.claimExpired(c) ? 'Expired' : 'Claim confirmed'}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function reconMount(root, app) {
  bindMonth(root, app);
  $('#exp', root).onclick = () => downloadCSV(`PayNet-UM-${month}.csv`, [['Merchant', 'Transactions'], ...app._rc.counts.map((r) => [r.merchantName, r.count])]);
  $('#imp', root).onclick = () => {
    const el = sheet(`<h2>Import PayNet counts</h2><p class="muted">For ${monthLabel(month)}. A CSV with merchant name in the first column and transaction count in the second.</p>
      <input type="file" id="f" accept=".csv,text/csv" style="margin-top:12px"><div id="pv" style="margin-top:12px"></div>`);
    $('#f', el).onchange = async (e) => {
      const rows = parseCSV(await e.target.files[0].text());
      const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
      const matched = rows.map((r) => ({ name: r[0], count: parseInt(String(r[1]).replace(/[^\d]/g, ''), 10), m: app._rc.merchants.find((m) => norm(m.name) === norm(r[0])) })).filter((r) => Number.isFinite(r.count));
      $('#pv', el).innerHTML = `<table class="data"><tbody>${matched.map((r) => `<tr><td>${esc(r.name)}</td><td class="r">${n(r.count)}</td><td>${r.m ? '<span class="badge ok">Matched</span>' : '<span class="badge bad">No match</span>'}</td></tr>`).join('')}</tbody></table>
        <button class="btn primary block" id="save" style="margin-top:12px">Save ${matched.filter((r) => r.m).length} matched rows</button>`;
      $('#save', el).onclick = (ev) => busy(ev.currentTarget, async () => { await D.savePaynetCounts(app.ctx, month, matched.filter((r) => r.m).map((r) => ({ merchantId: r.m.id, merchantName: r.m.name, count: r.count }))); closeSheet(); toast('PayNet counts saved.'); app.render(); });
    };
  };
}

// ------------------------------------------------------------- rewards and budget
async function rewardsRender(app) {
  const [rewards, vouchers, budget, merchants, camps, users, welfare] = await Promise.all([D.listRewards(app.ctx), D.listVouchers(app.ctx), D.getConfig(app.ctx, 'budget'), D.listMerchantsAll(app.ctx), D.listCampaigns(app.ctx), D.listUsers(app.ctx), D.getWelfareFund(app.ctx)]);
  app._rw = { rewards, vouchers, merchants };
  const open=vouchers.filter(v=>v.status==='issued'&&!D.voucherExpired(v,D.clock(app.ctx)));
  const exposure=unspentPointExposure(users,welfare?.points||0);
  const alloc = budget?.allocationCents || 0; const committed = open.reduce((s, v) => s + (v.valueCents || 0), 0);
  const spent = vouchers.filter((v) => v.status === 'used').reduce((s, v) => s + (v.valueCents || 0), 0);
  const campBudget = camps.reduce((s, c) => s + (c.budgetCents || 0), 0);
  const voucherCount = (status) => { const count = status==='issued'?open.length:vouchers.filter((v) => v.status === status).length; return `${count} voucher${count === 1 ? '' : 's'}`; };
  return `${hepHeading('Rewards and budget', 'Vouchers are paid from the activation fund. Track what’s promised (issued, not yet used) and what’s paid out.', 'gift')}
    <div class="stats">
      ${hepMetric('Activation fund', rm(alloc), 'wallet', 'violet', `<button class="btn small ghost" id="alloc">${icon('pencil')} Edit</button>`)}
      ${hepMetric('Promised', rm(committed), 'ticket', 'peach', `${voucherCount('issued')} not yet used`)}
      ${hepMetric('Paid out', rm(spent), 'badge-check', 'sky', `${voucherCount('used')} used`)}
      ${hepMetric('Left to commit', `<span${alloc - committed - spent - campBudget < 0 ? ' style="color:var(--red)"' : ''}>${rm(alloc - committed - spent - campBudget)}</span>`, 'gift', 'lime', `after ${rm(campBudget)} set aside for campaigns`)}
    </div>
    <div class="hep-budget-track"><div class="row between"><span>Activation fund allocation</span><span class="hep-budget-legend"><span>Promised</span><span>Paid out</span><span>Campaigns</span></span></div><div class="hep-budget-meter" role="img" aria-label="Activation fund allocation">${[committed, spent, campBudget].map((v) => `<i style="width:${Math.max(0, v) / Math.max(1, alloc, committed + spent + campBudget) * 100}%"></i>`).join('')}</div></div>
    <section class="points-budget-scenario"><div><span class="points-eyebrow">Unspent-point scenario</span><h2>${rm(exposure.referenceCents)} <small>at default voucher prices</small></h2><p><b>${n(exposure.studentPoints)}</b> <span>student points</span> + <b>${n(exposure.welfarePoints)}</b> <span>pooled welfare points</span></p><p>This is a planning estimate at 1 point per sen, assuming enough reward stock. It is not paid out or committed; each reward can use a different rate.</p></div><a class="btn small" href="#/points">${icon('info')} Points guide</a></section>
    <section class="card pad-lg" style="margin-top:16px"><div class="row between"><h2>Reward catalogue</h2><button class="btn small primary" id="new-rw">${icon('plus')} New reward</button></div>
      <p class="faint">Default pricing is 100 points per RM1 of voucher value. Each reward has its own price; this is not a fixed cash exchange rate.</p>
      <div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th>Reward</th><th>Redeem at</th><th class="r">Points</th><th class="r">Value</th><th class="r">Issued / stock</th><th>Status</th><th></th></tr></thead><tbody>
      ${rewards.map((r) => `<tr><td><b>${esc(r.title)}</b></td><td>the Admin team</td><td class="r num">${n(r.cost)}</td><td class="r num">${rm(r.valueCents)}</td><td class="r num">${n(r.issued || 0)} / ${n(r.stock)}</td>
        <td>${r.active ? '<span class="badge ok">On</span>' : '<span class="badge grey">Off</span>'}</td><td class="r"><button class="btn small" data-rw="${esc(r.id)}">Edit</button></td></tr>`).join('')}</tbody></table></div></section>
    <section class="card pad-lg" style="margin-top:16px"><div class="row between"><h2>Vouchers to hand out at the Admin team counter (${open.length})</h2><form id="vfind" class="row" style="flex-wrap:nowrap"><input name="code" placeholder="Voucher code" style="min-height:38px;width:160px"><button class="btn small">Find</button></form></div>
      <p class="faint">Only the Admin team fulfils reward vouchers. Mark each voucher used after honouring it. Expired unused vouchers are excluded from promised value.</p>
      <div class="list" style="margin-top:6px">${open.map((v) => `<div class="item"><div class="grow"><h3>${esc(v.title)} · ${esc(v.code)}</h3><p>${esc(v.studentName)} · issued ${fmtDate(v.createdAt)}</p></div><button class="btn small go" data-use="${esc(v.id)}">Mark used</button></div>`).join('') || '<p class="faint" style="padding:10px 0">None waiting.</p>'}</div></section>`;
}
function rewardsMount(root, app) {
  $('#alloc', root).onclick = async () => {
    const b = await D.getConfig(app.ctx, 'budget');
    const el = sheet(`<h2>Activation fund</h2><form id="af" class="stack" style="margin-top:12px"><label class="field">Amount for rewards (RM)<input name="v" type="number" min="0" step="1" required value="${(b?.allocationCents || 0) / 100}"><small>PDC 5.0 allows up to RM20,000 per university.</small></label><button class="btn primary">Save</button></form>`);
    $('#af', el).onsubmit = (e) => { e.preventDefault(); busy($('button', el), async () => { await D.saveConfig(app.ctx, 'budget', { allocationCents: Math.round(+e.target.v.value * 100) }); closeSheet(); app.render(); }); };
  };
  const edit = (r) => {
    const el = sheet(`<h2>${r ? 'Edit reward' : 'New reward'}</h2><form id="rf" class="stack" style="margin-top:12px">
      <label class="field">Title<input name="title" required value="${esc(r?.title || '')}" placeholder="e.g. RM5 campus reward"></label>
      <p class="notice">Redeem with the Admin team</p><p class="faint">Set points needed and voucher value independently. The default guide is 1 point per sen.</p><input type="hidden" name="merchantId" value="">
      <div class="grid-2"><label class="field">Points needed<input name="cost" type="number" min="1" step="1" required value="${r?.cost || 500}"></label><label class="field">Value (RM)<input name="value" type="number" min="0" step="0.5" required value="${(r?.valueCents || 500) / 100}"></label></div>
      <div class="grid-2"><label class="field">Stock<input name="stock" type="number" min="${r?.issued || 0}" step="1" required value="${r?.stock || 100}"></label><label class="field">Valid for (days)<input name="validDays" type="number" min="1" required value="${r?.validDays || 30}"></label></div>
      <label class="check"><input type="checkbox" name="active" ${!r || r.active ? 'checked' : ''}> Students can swap points for this</label><button class="btn primary">Save reward</button></form>`);
    $('#rf', el).onsubmit = (e) => {
      e.preventDefault(); const f = e.target;
      const id = r ? r.id : f.title.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 30) + '-' + Math.random().toString(36).slice(2, 6);
      busy($('button', el), async () => {
        try { await D.saveReward(app.ctx, id, { title: f.title.value.trim(), merchantId: '', cost: Math.floor(+f.cost.value), valueCents: Math.round(+f.value.value * 100), stock: Math.floor(+f.stock.value), validDays: Math.floor(+f.validDays.value), active: f.active.checked, ...(r ? {} : { issued: 0, lastVoucher: '', icon: 'wallet' }) }); closeSheet(); app.render(); }
        catch (err) { toast(errText(err), true); }
      });
    };
  };
  $('#new-rw', root).onclick = () => edit(null);
  $$('[data-rw]', root).forEach((b) => { b.onclick = () => edit(app._rw.rewards.find((r) => r.id === b.dataset.rw)); });
  $$('[data-use]', root).forEach((b) => { b.onclick = () => busy(b, async () => { try { await D.useVoucher(app.ctx, b.dataset.use); toast('Voucher marked used.'); app.render(); } catch (err) { toast(D.voucherExpired(app._rw?.vouchers?.find((x) => x.id === b.dataset.use) || {}) ? 'This voucher has expired.' : errText(err), true); } }); });
  $('#vfind', root).onsubmit = async (e) => {
    e.preventDefault(); const v = await D.findVoucher(app.ctx, e.target.code.value, true).catch(() => null);
    if (!v) return toast('No voucher with that code.', true);
    const el = sheet(`<h2>${esc(v.title)}</h2><p class="muted">${esc(v.studentName)} · code ${esc(v.code)} · ${v.status === 'used' ? `used ${fmtDate(v.usedAt)}` : v.status === 'cancelled' ? 'cancelled' : 'not used yet'}</p>${v.status === 'issued' && D.voucherExpired(v) ? '<p class="notice warn" style="margin-top:14px">This voucher has expired.</p>' : v.status === 'issued' ? '<button class="btn go block" id="u" style="margin-top:14px">Mark used</button>' : ''}`);
    if ($('#u', el)) $('#u', el).onclick = (ev) => busy(ev.currentTarget, async () => { try { await D.useVoucher(app.ctx, v.id); closeSheet(); app.render(); } catch (err) { toast(errText(err), true); } });
  };
}

// ------------------------------------------------------------- campaigns
const campaignsRender=eventAdminRender;
const campaignsMount=eventAdminMount;

// ------------------------------------------------------------- money check results
// The KPIs moved to the Dashboard (with targets and trends), so this page keeps only the money check results.
async function kpisRender(app) {
  const [users, surveys] = await Promise.all([D.listUsers(app.ctx), D.listSurveys(app.ctx)]);
  app._sv = { surveys, users };
  const sStu = surveys.filter((x) => x.role === 'student'); const avgK = sStu.length ? Math.round(sStu.reduce((a, x) => a + x.knowledge, 0) / sStu.length) : 0;
  const grades = ['A', 'B', 'C', 'D'].map((g) => [g, sStu.filter((x) => x.grade === g).length, surveys.filter((x) => x.role === 'merchant' && x.grade === g).length]);
  return `${hepHeading('Money check results', 'How students and merchants did on the money check. Programme KPIs, targets and trends are on the Dashboard.', 'piggy-bank')}
    <div class="stats" style="margin-bottom:22px">${hepMetric('Students who did the money check', n(sStu.length), 'users', 'violet')}${hepMetric('Average knowledge score', sStu.length ? avgK + '%' : '—', 'graduation-cap', 'lime')}</div>
    <section class="card pad-lg"><div class="row between"><h2>Results by grade</h2><button class="btn small" id="scsv">${icon('download')} Export responses</button></div>
      <div class="table-wrap"><table class="data" style="margin-top:10px"><thead><tr><th>Grade</th><th class="r">Students</th><th class="r">Merchants</th><th>Suggested support</th></tr></thead><tbody>
      ${grades.map(([g, st, m]) => `<tr><td><b>${g}</b></td><td class="r num">${st}</td><td class="r num">${m}</td><td class="faint">${{ A: 'Ready; promote missions and deals', B: 'Targeted tips', C: 'Lessons and ambassador support', D: 'Assisted onboarding' }[g]}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function kpisMount(root, app) {
  $('#scsv', root).onclick = () => downloadCSV('Money-check-responses.csv', [['Role', 'Name', 'Grade', 'Score', 'Knowledge', 'Digital', 'Completed'],
    ...app._sv.surveys.map((x) => [x.role, app._sv.users.find((u) => u.id === x.id)?.name || '', x.grade, x.score, x.knowledge, x.digital, x.at ? new Date(toMs(x.at)).toISOString() : ''])]);
}

// ------------------------------------------------------------- merchant assessment, the "stall survey" (app/shared/js/stall-survey.js)
async function stallSurveyData(app) {
  const [surveys, merchants] = await Promise.all([D.listStallSurveys(app.ctx), D.listMerchantsAll(app.ctx)]);
  return surveys.map((s) => { const m = merchants.find((x) => x.id === s.id);
    return { ...s, at: toMs(s.at) || 0, merchantName: m?.name || '(account closed)', merchantStatus: m?.status || '' }; })
    .sort((a, b) => b.at - a.at);
}
const hbars = (rows) => `<ul class="ss-hbars">${rows.map((r) => `<li><span data-no-i18n>${esc(r.label)}</span><span class="num">${n(r.count)} · ${r.pct}%</span><span class="bar"><i style="width:${r.pct}%"></i></span></li>`).join('')}</ul>`;
async function stallSurveyAdminRender(app) {
  const all = await stallSurveyData(app);
  const rows = all.filter(isCurrentStallSurvey); const older = all.filter((r) => !isCurrentStallSurvey(r));
  app._ss = rows; app._ssOld = older;
  const lang = getLang() === 'ms' ? 'ms' : 'en'; const a = stallAnalysis(rows, lang);
  const head = hepHeading('Merchant assessment', 'The +Onz Merchant Assessment (digital and financial readiness), answered by merchants after sending their shop details.', 'target',
    all.length ? `<div class="row"><button class="btn small" id="ss-xlsx">${icon('file-spreadsheet')} Export to Excel</button><button class="btn small" id="ss-csv">${icon('download')} Responses CSV</button><button class="btn small" id="ss-acsv">${icon('download')} Analysis CSV</button></div>` : '');
  const olderNote = older.length ? `<p class="notice" style="margin-bottom:12px">${icon('info')} <span>${n(older.length)} ${older.length === 1 ? 'merchant' : 'merchants'} answered the earlier stall survey and will be asked the new questions. Their old answers are in the Excel export (Earlier version sheet).</span></p>` : '';
  if (!rows.length) return head + olderNote + hepEmpty('No merchant assessments yet. Merchants are asked to fill it in right after they send their shop details.', 'target');
  const label = (x, id) => { const q = STALL_QUESTIONS.find((y) => y.id === id); return x[id] === 'other' ? x[id + 'Other'] || '' : x[id] ? stallLabel(q, x[id], lang) : '—'; };
  const yes = (v) => (v === true ? `${icon('check')} Yes` : 'No');
  return `${head}${olderNote}
    <div class="stats" style="margin-bottom:6px">${hepMetric('Responses', n(a.total), 'target', 'violet')}${hepMetric('Take Business QR or card', a.headline.qrReady + '%', 'qr-code', 'lime')}${hepMetric('No business bank account', a.headline.noBizAccount + '%', 'landmark', 'sky', 'Personal account, opening one or not sure')}${hepMetric('Interested in financing', a.headline.financing + '%', 'wallet', 'peach')}${hepMetric('Partner introductions OK', a.headline.partners + '%', 'handshake', 'violet', `Contact OK: ${a.headline.contact}%`)}</div>
    <div class="ss-admin-grid">
      <section class="card pad-lg"><h2>Stall types</h2><p class="faint">From the most digital way each stall takes payment.</p>${hbars(a.types)}</section>
      ${a.questions.map((q) => `<section class="card pad-lg"><h2 data-no-i18n>${q.n}. ${esc(q.title)}</h2><p class="faint">${n(q.answered)} answered${q.type === 'multi' ? ' · could pick more than one' : ''}</p>${hbars(q.rows.length > 10 ? q.rows.filter((r) => r.count) : q.rows)}
        ${q.others.length ? `<p class="faint ss-others" data-no-i18n><b>${lang === 'ms' ? 'Lain-lain' : 'Other'}:</b> ${esc(q.others.join(' · '))}</p>` : ''}</section>`).join('')}
    </div>
    <section class="card" style="margin-top:16px"><div class="row between" style="padding:12px 16px"><h2 style="margin:0">All responses (${n(rows.length)})</h2></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Business</th><th>Owner</th><th>Stall type</th><th>Location</th><th>Business account</th><th>Financing</th><th>Listing</th><th>Contact OK</th><th>Partners OK</th><th>WhatsApp</th><th>Submitted</th></tr></thead><tbody>
      ${rows.map((r) => { const x = r.answers || {};
        return `<tr><td data-no-i18n>${esc(x.name || r.merchantName)}${x.name && x.name !== r.merchantName ? `<br><span class="faint">${esc(r.merchantName)}</span>` : ''}</td><td data-no-i18n>${esc(x.ownerName || '')}</td>
          <td data-no-i18n>${esc(STALL_TYPES[r.stallType]?.[lang] || '')}</td><td data-no-i18n>${esc(label(x, 'location'))}</td><td data-no-i18n>${esc(label(x, 'bizAccount'))}</td>
          <td data-no-i18n>${esc(label(x, 'financing'))}</td><td data-no-i18n>${esc(label(x, 'listing'))}</td><td>${yes(x.consentContact)}</td><td>${yes(x.consentPartners)}</td>
          <td data-no-i18n>${x.whatsapp ? `<a href="https://wa.me/${esc(x.whatsapp.replace(/\D/g, '').replace(/^0/, '60'))}" target="_blank" rel="noopener">${esc(x.whatsapp)}</a>` : '—'}</td><td>${r.at ? fmtDate(r.at) : ''}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
}
function stallSurveyAdminMount(root, app) {
  if (!$('#ss-csv', root)) return;
  const stamp = new Date().toISOString().slice(0, 10);
  $('#ss-csv', root).onclick = () => downloadCSV(`Merchant-assessment-responses-${stamp}.csv`, stallResponseRows(app._ss));
  $('#ss-acsv', root).onclick = () => downloadCSV(`Merchant-assessment-analysis-${stamp}.csv`, stallAnalysisRows(stallAnalysis(app._ss)));
  $('#ss-xlsx', root).onclick = (e) => busy(e.currentTarget, async () => {
    try {
      const ExcelJS = await loadExcel(); const wb = new ExcelJS.Workbook();
      const add = (name, data, widths) => { const ws = wb.addWorksheet(name); data.forEach((r) => ws.addRow(r)); ws.getRow(1).font = { bold: true };
        ws.columns.forEach((c, i) => { c.width = widths[i] ?? widths[widths.length - 1]; }); return ws; };
      const resp = add('Responses', stallResponseRows(app._ss), [18, 26, 14, 14, 16, 24]); resp.views = [{ state: 'frozen', xSplit: 2, ySplit: 1 }];
      const an = add('Analysis', stallAnalysisRows(stallAnalysis(app._ss)), [58, 14, 18]);
      an.eachRow((row) => { if (row.cellCount >= 3 && typeof row.getCell(2).value === 'string' && !/^\d/.test(row.getCell(2).value)) row.font = { bold: true }; });
      if (app._ssOld?.length) add('Earlier version', stallResponseRowsV1(app._ssOld), [18, 26, 14, 14, 16, 24]);
      downloadBlob(`Merchant-assessment-${stamp}.xlsx`, new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('Merchant assessment exported.');
    } catch (err) { toast(errText(err), true); }
  });
}

// ------------------------------------------------------------- feedback (students' questions and comments)
let fbFilter = 'new';
const FB_STATUS = { new: 'New', replied: 'Replied', done: 'Done' };
const FB_ICONS = { question: 'info', idea: 'lightbulb', problem: 'circle-alert', other: 'mail' };
async function feedbackRender(app) {
  const all = await D.listFeedback(app.ctx); app._fb = all;
  const count = (k) => (k === 'all' ? all.length : all.filter((f) => f.status === k).length);
  const shown = fbFilter === 'all' ? all : all.filter((f) => f.status === fbFilter);
  return `${hepHeading('Feedback', 'Questions and comments from students. Your replies show in their app; they aren’t emailed.', 'mail')}
    <div class="chips" role="group" aria-label="Show">${[['new', 'New'], ['replied', 'Replied'], ['done', 'Done'], ['all', 'All']].map(([k, l]) =>
      `<button type="button" data-fbf="${k}" class="${fbFilter === k ? 'on' : ''}" aria-pressed="${fbFilter === k}">${l} <span data-no-i18n>(${count(k)})</span></button>`).join('')}</div>
    <div class="list hep-fb-list">${shown.map((f) => `<article class="card pad-lg hep-fb is-${esc(f.status)}">
      <div class="row between"><div class="row" style="gap:8px"><span class="badge">${icon(FB_ICONS[f.topic] || 'mail')}${esc(D.feedbackTopic(f.topic))}</span><span class="faint">${fmtDateTime(f.createdAt)}</span></div>
        <span class="hep-fb-status is-${esc(f.status)}">${esc(FB_STATUS[f.status] || 'New')}</span></div>
      <p class="hep-fb-msg" data-no-i18n>${esc(f.message)}</p>
      <p class="faint"><b data-no-i18n>${esc(f.name)}</b> · <span data-no-i18n>${esc(f.college || '—')}</span> · <a data-no-i18n href="mailto:${esc(f.email)}?subject=${encodeURIComponent('Your +Onz feedback')}">${esc(f.email)}</a></p>
      ${f.reply ? `<div class="hep-fb-reply"><b>Your reply</b> <span class="faint" data-no-i18n>${esc(f.repliedBy || '')} · ${fmtDateTime(f.repliedAt)}</span><p data-no-i18n>${esc(f.reply)}</p></div>` : ''}
      <div class="row" style="gap:8px;margin-top:10px"><button class="btn small primary" data-fbr="${esc(f.id)}">${f.reply ? 'Edit reply' : 'Reply'}</button>
        ${f.status === 'new' ? `<button class="btn small" data-fbd="${esc(f.id)}">Mark as done</button>` : ''}</div></article>`).join('')
      || `<div class="card empty">${icon('mail')}<p>${fbFilter === 'new' ? 'No new feedback. You’re all caught up.' : 'Nothing here yet.'}</p></div>`}</div>`;
}
function feedbackMount(root, app) {
  $$('[data-fbf]', root).forEach((b) => { b.onclick = () => { fbFilter = b.dataset.fbf; app.render(); }; });
  $$('[data-fbd]', root).forEach((b) => { b.onclick = () => busy(b, async () => { try { await D.markFeedbackDone(app.ctx, b.dataset.fbd); toast('Marked as done.'); app.render(); } catch (err) { toast(errText(err), true); } }); });
  $$('[data-fbr]', root).forEach((b) => {
    b.onclick = () => {
      const f = app._fb.find((x) => x.id === b.dataset.fbr);
      const el = sheet(`<h2>Reply to ${esc(f.name)}</h2><p class="muted hep-fb-quote" data-no-i18n>${esc(f.message)}</p>
        <form id="fbr" class="stack" style="margin-top:12px"><label class="field">Your reply<textarea name="reply" rows="5" required minlength="2" maxlength="1000">${esc(f.reply || '')}</textarea>
          <small>The student sees this under their message in the +Onz app.</small></label><button class="btn primary">Send reply</button></form>`);
      $('#fbr', el).onsubmit = (e) => { e.preventDefault();
        busy($('button', el), async () => { try { await D.replyFeedback(app.ctx, f.id, e.target.reply.value); closeSheet(); toast('Reply sent.'); app.render(); } catch (err) { toast(errText(err), true); } }); };
    };
  });
}

// ------------------------------------------------------------- voucher program (merchant applications)
let vaFilter = 'pending';
async function vouchersRender(app) {
  const all = await D.listVoucherApplications(app.ctx); app._va = all;
  const count = (k) => (k === 'all' ? all.length : all.filter((a) => a.status === k).length);
  const shown = vaFilter === 'all' ? all : all.filter((a) => a.status === vaFilter);
  return `${hepHeading('Voucher program', 'Merchants who want to offer a voucher that students can swap points for. Approving only records your decision. Agree the details with the merchant first, then add the voucher in Rewards and budget.', 'ticket')}
    <div class="chips" role="group" aria-label="Show">${[['pending', 'Waiting'], ['approved', 'Approved'], ['declined', 'Declined'], ['all', 'All']].map(([k, l]) =>
      `<button type="button" data-vaf="${k}" class="${vaFilter === k ? 'on' : ''}" aria-pressed="${vaFilter === k}">${l} <span data-no-i18n>(${count(k)})</span></button>`).join('')}</div>
    <div class="list hep-fb-list">${shown.map((a) => `<article class="card pad-lg hep-fb hep-va is-${esc(a.status)}">
      <div class="row between"><div class="row" style="gap:8px"><b data-no-i18n>${esc(a.merchantName || 'Merchant')}</b><span class="faint">${fmtDateTime(a.submittedAt)}</span></div>
        <span class="badge ${a.status === 'approved' ? 'ok' : a.status === 'declined' ? 'bad' : 'warn'}">${a.status === 'approved' ? 'Approved' : a.status === 'declined' ? 'Declined' : 'Waiting'}</span></div>
      <p class="hep-fb-msg" data-no-i18n>${esc(a.offer)}</p>
      <p><span>Value</span> <b>${rm(a.valueCents)}</b> · <b data-no-i18n>${n(a.perMonth)}</b> <span>a month</span></p>
      ${a.conditions ? `<p class="faint"><span>Conditions:</span> <span data-no-i18n>${esc(a.conditions)}</span></p>` : ''}
      <p class="faint"><span data-no-i18n>${esc(a.contactName)}</span> · <a data-no-i18n href="tel:${esc(String(a.contactPhone || '').replace(/[^+0-9]/g, ''))}">${esc(a.contactPhone)}</a></p>
      ${a.reviewNote ? `<div class="hep-fb-reply"><b>Your note</b> <span class="faint" data-no-i18n>${esc(a.reviewedBy || '')} · ${fmtDateTime(a.reviewedAt)}</span><p data-no-i18n>${esc(a.reviewNote)}</p></div>` : ''}
      ${a.status === 'pending' ? `<div class="row" style="gap:8px;margin-top:10px"><button class="btn small go" data-va="${esc(a.id)}" data-st="approved">${icon('check')} Approve</button>
        <button class="btn small" data-va="${esc(a.id)}" data-st="declined">${icon('x')} Decline</button></div>` : ''}</article>`).join('')
      || `<div class="card empty">${icon('ticket')}<p>${vaFilter === 'pending' ? 'No applications waiting.' : 'Nothing here yet.'}</p></div>`}</div>`;
}
function vouchersMount(root, app) {
  $$('[data-vaf]', root).forEach((b) => { b.onclick = () => { vaFilter = b.dataset.vaf; app.render(); }; });
  $$('[data-va]', root).forEach((b) => {
    b.onclick = () => {
      const a = app._va.find((x) => x.id === b.dataset.va), approve = b.dataset.st === 'approved';
      const el = sheet(`<h2>${approve ? 'Approve' : 'Decline'} <span data-no-i18n>${esc(a.merchantName)}</span></h2><p class="muted hep-fb-quote" data-no-i18n>${esc(a.offer)}</p>
        <form id="vaf" class="stack" style="margin-top:12px"><label class="field">Note to the merchant (optional)<textarea name="note" rows="4" maxlength="500" placeholder="${approve ? 'e.g. We’ll call you this week to agree the details.' : 'e.g. We’re not adding new vouchers this semester.'}"></textarea>
          <small>The merchant sees this on their Promote your shop page.</small></label><button class="btn ${approve ? 'go' : 'primary'}">${approve ? 'Approve application' : 'Decline application'}</button></form>`);
      $('#vaf', el).onsubmit = (e) => { e.preventDefault();
        busy($('button', el), async () => { try { await D.reviewVoucherApplication(app.ctx, a.id, b.dataset.st, e.target.note.value); closeSheet(); toast(approve ? 'Application approved.' : 'Application declined.'); app.render(); } catch (err) { toast(errText(err), true); } }); };
    };
  });
}

// ------------------------------------------------------------- students (people)
let peopleQ = '';
async function peopleRender(app) {
  const [all, referrals] = await Promise.all([D.listUsers(app.ctx), D.listReferrals(app.ctx).catch(() => [])]);
  const users = all.filter((u) => u.role === 'student').sort((a, b) => (b.points || 0) - (a.points || 0)); app._pp = users;
  // Top referrers: every friend who joined with the student's code, and how many of them have since qualified.
  const counts = new Map();
  for (const r of referrals) if (r.inviterUid) {
    const c = counts.get(r.inviterUid) || { joined: 0, qualified: 0 };
    c.joined += 1; if (r.qualified) c.qualified += 1; counts.set(r.inviterUid, c);
  }
  const byId = new Map(users.map((u) => [u.id, u]));
  const top = [...counts].filter(([uid]) => byId.has(uid)).map(([uid, c]) => ({ u: byId.get(uid), ...c }))
    .sort((a, b) => b.joined - a.joined || b.qualified - a.qualified || a.u.name.localeCompare(b.u.name)).slice(0, 10);
  const referrersCard = `<section class="card pad-lg" style="margin-bottom:16px"><h2>Top referrers</h2><p class="muted">Students whose referral codes were used most. Qualified friends have gone on to earn points.</p>
    ${top.length ? `<div class="table-wrap" style="margin-top:10px"><table class="data"><thead><tr><th class="r">#</th><th>Student</th><th>Username</th><th>College</th><th class="r">Friends joined</th><th class="r">Qualified</th><th></th></tr></thead><tbody>
    ${top.map((t, i) => `<tr><td class="r num">${i + 1}</td><td><b data-no-i18n>${esc(t.u.name)}</b><br><span class="faint" data-no-i18n>${esc(t.u.email)} · ${esc(t.u.matric || '')}</span></td>
      <td data-no-i18n>${t.u.username ? '@' + esc(t.u.username) : '<span class="faint">—</span>'}</td><td>${esc(t.u.college || '')}</td>
      <td class="r num">${n(t.joined)}</td><td class="r num">${n(t.qualified)}</td><td class="r"><button class="btn small ghost" data-find="${esc(t.u.email || t.u.name)}">Find in list</button></td></tr>`).join('')}
    </tbody></table></div>` : '<p class="faint" style="margin-top:8px">No one has joined with a referral code yet.</p>'}</section>`;
  return `${hepHeading('Students', `${users.length} signed up. Adjust points to correct mistakes; every change is recorded with your note.`, 'users')}
    ${referrersCard}
    <input type="search" id="pq" placeholder="Search name, @username, email or matric" value="${esc(peopleQ)}"><div class="card" style="margin-top:12px"><div class="table-wrap"><table class="data"><thead><tr><th>Student</th><th>College</th><th class="r">Points</th><th>Joined</th><th></th></tr></thead><tbody id="pt"></tbody></table></div></div>
    <section class="card pad-lg" style="margin-top:16px"><h2>Matric number claimed by the wrong person?</h2><p class="muted">Check their student ID first, then release the number so the real student can sign up. Block the other account if needed.</p><form id="rel" class="row" style="margin-top:10px;gap:8px"><input name="m" required minlength="5" placeholder="Matric number" aria-label="Matric number to release"><button class="btn small">Release</button></form></section>`;
}
function peopleMount(root, app) {
  const draw = () => {
    const q = peopleQ.trim().toLowerCase();
    $('#pt', root).innerHTML = app._pp.filter((u) => `${u.name} ${u.email} ${(u.linkedEmails || []).join(' ')} ${u.matric} ${u.username ? '@' + u.username : ''}`.toLowerCase().includes(q)).slice(0, 200).map((u) => `<tr><td><b>${esc(u.name)}</b>${u.username ? ` <span class="faint" data-no-i18n>@${esc(u.username)}</span>` : ''}<br><span class="faint">${esc(u.email)} · ${esc(u.matric || '')}</span>${(u.linkedEmails || []).filter((e) => e !== u.email).length ? `<br><span class="faint">Also signs in with ${esc((u.linkedEmails || []).filter((e) => e !== u.email).join(', '))}</span>` : ''}</td>
      <td>${esc(u.college)}</td><td class="r num">${n(u.points)}</td><td>${fmtDate(u.createdAt)}</td><td class="r"><button class="btn small" data-adj="${esc(u.id)}">Adjust</button> <button class="btn small ghost" data-col="${esc(u.id)}">Change college or faculty</button> <button class="btn small ghost" data-block="${esc(u.id)}">${u.disabled ? 'Unblock' : 'Block'}</button> <button class="btn small warn" data-del="${esc(u.id)}">Delete account</button>${u.disabled ? ' <span class="badge bad">Blocked</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="faint">No students match.</td></tr>';
    // HEP deletes a student's account (e.g. a duplicate made with the wrong email). The rules check the typed matric number.
    $$('[data-del]', root).forEach((b) => {
      b.onclick = () => {
        const u = app._pp.find((x) => x.id === b.dataset.del);
        const el = sheet(`<h2>Delete ${esc(u.name)}’s account?</h2>
          <p class="muted">This deletes their profile, points, friends and sign-in, cancels unused vouchers, and frees their matric number. Records the Admin team needs are kept without their name. This can’t be undone.</p>
          <form id="dla" class="stack" style="margin-top:12px"><label class="field">Type their matric number to confirm<input name="m" required autocomplete="off" placeholder="${esc(u.matric || '')}"></label>
          <button class="btn warn block">Delete account</button></form>`);
        $('#dla', el).onsubmit = (e) => { e.preventDefault();
          const typed = D.normMatric(e.target.m.value);
          if (!u.matric || typed !== u.matric) return toast('That matric number doesn’t match this student.', true);
          busy($('button', el), () => runDeletion(app, { uid: u.id, role: 'student', confirm: typed }));
        };
      };
    });
    $$('[data-block]', root).forEach((b) => {
      b.onclick = () => {
        const u = app._pp.find((x) => x.id === b.dataset.block); const next = !u.disabled;
        if (next && !confirm(tr(`Block ${u.name}? They won't be able to earn or redeem until you unblock them.`))) return;
        busy(b, async () => { try { await D.setBlocked(app.ctx, u.id, next); toast(next ? 'Student blocked.' : 'Student unblocked.'); app.render(); } catch (err) { toast(errText(err), true); } });
      };
    });
    // Students can't change their college or faculty themselves (they decide where their KK League and Faculty League
    // points go). The Admin team corrects mistakes here, with a reason saved in the Activity log.
    $$('[data-col]', root).forEach((b) => {
      b.onclick = () => {
        const u = app._pp.find((x) => x.id === b.dataset.col);
        const el = sheet(`<h2>Change college or faculty for ${esc(u.name)}</h2><p class="muted">Now: ${esc(D.collegeName(u.college))}, ${esc(u.faculty || 'no faculty')}. Students can’t change these themselves. Their league points move automatically.</p>
          <form id="cc" class="stack" style="margin-top:12px"><label class="field">College<select name="college" required>${D.COLLEGES.map(([k, v]) => `<option value="${k}" ${k === u.college ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
          <label class="field">Faculty<select name="faculty">${u.faculty ? '' : '<option value="" selected>No faculty</option>'}${D.FACULTIES.map((f) => `<option value="${esc(f)}" ${f === u.faculty ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
          <label class="field">Reason (saved in the Activity log)<input name="reason" required minlength="3" maxlength="200" placeholder="e.g. Picked the wrong college at sign-up"></label><button class="btn primary">Save changes</button></form>`);
        $('#cc', el).onsubmit = (e) => { e.preventDefault(); const f = e.target;
          const college = f.college.value !== u.college ? f.college.value : ''; const faculty = f.faculty.value && f.faculty.value !== u.faculty ? f.faculty.value : '';
          if (!college && !faculty) return toast('Nothing has changed.', true);
          busy($('button', el), async () => {
            try {
              if (college) await D.setCollege(app.ctx, u.id, college, f.reason.value);
              if (faculty) await D.setFaculty(app.ctx, u.id, faculty, f.reason.value);
              closeSheet(); toast(college && faculty ? 'College and faculty changed.' : college ? 'College changed.' : 'Faculty changed.'); app.render();
            } catch (err) { toast(errText(err), true); }
          }); };
      };
    });
    $$('[data-adj]', root).forEach((b) => {
      b.onclick = () => {
        const u = app._pp.find((x) => x.id === b.dataset.adj);
        const el = sheet(`<h2>Adjust points for ${esc(u.name)}</h2><p class="muted">Current balance ${n(u.points)}. Use a minus sign to remove points.</p><p class="faint">Positive awards count for levels and leagues; welfare support must be approved from the pooled fund.</p><form id="aj" class="stack" style="margin-top:12px">
          <label class="field">Points (+ or −)<input name="d" type="number" step="1" required></label><label class="field">Reason (the student sees this)<input name="note" required minlength="3" placeholder="e.g. Bazaar prize, or duplicate purchase removed"></label><button class="btn primary">Save adjustment</button></form>`);
        $('#aj', el).onsubmit = (e) => { e.preventDefault(); const d = Math.trunc(+e.target.d.value); if (!d) return; if (u.points + d < 0) return toast('That would make the balance negative.', true);
          busy($('button', el), async () => { try { await D.adjustPoints(app.ctx, u.id, d, e.target.note.value.trim()); closeSheet(); toast('Points adjusted.'); app.render(); } catch (err) { toast(errText(err), true); } }); };
      };
    });
  };
  $('#pq', root).oninput = (e) => { peopleQ = e.target.value; draw(); }; draw();
  // "Find in list" on a top referrer filters the student list to them, for points and account actions.
  $$('[data-find]', root).forEach((b) => { b.onclick = () => { const s = $('#pq', root); s.value = peopleQ = b.dataset.find; draw(); s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
  $('#rel', root).onsubmit = (e) => { e.preventDefault(); const m = e.target.m.value.trim(); if (!confirm(tr(`Release matric number ${m}?`))) return; busy($('button', e.target), async () => { try { await D.releaseMatric(app.ctx, m); e.target.reset(); toast('Matric number released.'); } catch (err) { toast(errText(err), true); } }); };
}

// Sends HEP's deletion request and waits for the server to finish it.
async function runDeletion(app, req) {
  try {
    const id = await D.requestAccountDeletion(app.ctx, req);
    const res = await D.waitForDeletion(app.ctx, id);
    if (res.status === 'error') return toast(res.message || 'The account couldn’t be deleted.', true);
    closeSheet();
    if (res.status === 'slow') toast('The deletion is taking longer than usual. Check Account closures in a minute.', true);
    else toast(res.warning || 'Account deleted.', !!res.warning);
    app.render();
  } catch (err) { toast(errText(err), true); }
}

// ------------------------------------------------------------- account closures
// Students who deleted their account (anonymous) and businesses asking the Admin team to close theirs, with their reasons.
async function closuresRender(app) {
  const rows = await D.listClosures(app.ctx); app._cl = rows;
  const counts = {}; rows.forEach((r) => (r.reasons || []).forEach((k) => { counts[k] = (counts[k] || 0) + 1; }));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const open = rows.filter((r) => r.status === 'open');
  const chips = (r) => `<div class="closure-reasons">${(r.reasons || []).map((k) => `<span class="badge">${esc(D.closeReasonLabel(k))}</span>`).join('')}</div>`;
  const row = (r) => `<tr><td>${fmtDateTime(r.createdAt)}${r.seen ? '' : ' <span class="badge warn">New</span>'}</td>
    <td>${r.kind === 'request' ? `<b>${esc(r.businessName || r.name || 'Business')}</b><br><span class="faint">${esc(r.name || '')} · ${esc(r.email || '')}</span>`
    : `<b>Student account deleted</b><br><span class="faint">${esc(r.college || 'No college')}${r.faculty ? ' · ' + esc(r.faculty) : ''} · ${n(r.points || 0)} points lost</span>`}</td>
    <td>${r.byAdmin ? `<span class="faint">Deleted by the Admin team (${esc(r.byAdmin)})</span>` : ''}${chips(r)}${r.comment ? `<p class="faint" style="margin:6px 0 0">“${esc(r.comment)}”</p>` : ''}</td>
    <td class="r">${r.kind !== 'request' ? '<span class="badge ok">Deleted</span>' : r.status === 'open'
    ? `<button class="btn small warn" data-del-shop="${esc(r.id)}">Delete account</button> <button class="btn small ghost" data-done="${esc(r.id)}">Mark as closed</button>` : `<span class="badge ok">Closed</span><br><span class="faint">${esc(r.handledBy || '')}</span>`}</td></tr>`;
  return `${hepHeading('Account closures', 'Students delete their own account from the app; their personal data is removed straight away and this list shows only their college and reasons. Businesses send a request: settle their vouchers and remove them from the PayNet list, then delete the account here. Use Mark as closed only if the account is already gone.', 'trash-2')}
    ${open.length ? `<div class="notice warn" style="margin-bottom:16px">${open.length} business closing ${open.length === 1 ? 'request is' : 'requests are'} waiting.</div>` : ''}
    ${top.length ? `<section class="card pad-lg" style="margin-bottom:16px"><h2>Why people leave</h2><table class="data" style="margin-top:10px"><tbody>
      ${top.map(([k, c]) => `<tr><td>${esc(D.closeReasonLabel(k))}</td><td class="r num">${c}</td></tr>`).join('')}</tbody></table></section>` : ''}
    <div class="card"><div class="row between" style="padding:12px 16px"><h2 style="margin:0">All closures (${rows.length})</h2>${rows.length ? `<button class="btn small" id="clcsv">${icon('download')} Export</button>` : ''}</div>
      <div class="table-wrap"><table class="data"><thead><tr><th>When</th><th>Account</th><th>Reasons</th><th></th></tr></thead><tbody>
      ${rows.map(row).join('') || '<tr><td colspan="4" class="faint">No one has closed an account yet.</td></tr>'}</tbody></table></div></div>`;
}
function closuresMount(root, app) {
  const unseen = app._cl.filter((r) => !r.seen).map((r) => r.id);
  D.markClosuresSeen(app.ctx, unseen).then(() => refreshCounts(app)).catch(() => {});
  $$('[data-del-shop]', root).forEach((b) => {
    b.onclick = () => {
      const r = app._cl.find((x) => x.id === b.dataset.delShop);
      const el = sheet(`<h2>Delete ${esc(r.businessName || r.name || 'this business')}’s account?</h2>
        <p class="muted">This deletes the business profile, its listing, deals and sign-in, and marks the request closed. Vouchers, claims and visits stay in the records. This can’t be undone.</p>
        <form id="dls" class="stack" style="margin-top:12px">
          <label class="check"><input type="checkbox" name="v" required> Their vouchers are settled</label>
          <label class="check"><input type="checkbox" name="p" required> They’re removed from the PayNet list</label>
          <button class="btn warn block">Delete account</button></form>`);
      $('#dls', el).onsubmit = (e) => { e.preventDefault();
        busy($('button', el), () => runDeletion(app, { uid: r.uid, role: 'merchant', label: r.businessName || r.name || '' }));
      };
    };
  });
  $$('[data-done]', root).forEach((b) => {
    b.onclick = () => busy(b, async () => { try { await D.markClosureDone(app.ctx, b.dataset.done); toast('Marked as closed.'); app.render(); } catch (err) { toast(errText(err), true); } });
  });
  if ($('#clcsv', root)) $('#clcsv', root).onclick = () => downloadCSV('Account-closures.csv', [['Date', 'Type', 'College', 'Business', 'Reasons', 'Comment', 'Status'],
    ...app._cl.map((r) => [r.createdAt ? new Date(toMs(r.createdAt)).toISOString() : '', r.kind === 'request' ? 'Business request' : r.byAdmin ? 'Deleted by Admin team' : 'Student deleted', r.college || '',
      r.businessName || '', (r.reasons || []).map(D.closeReasonLabel).join('; '), r.comment || '', r.kind === 'request' ? r.status : 'deleted'])]);
}

// ------------------------------------------------------------- activity log (who changed what; entries can't be edited)
const STUDENT_ACTIONS = new Set(['block', 'unblock', 'adjust-points', 'welfare-review', 'change-college', 'change-faculty']);
async function activityRender(app) {
  const [rows, users] = await Promise.all([D.listAdminLog(app.ctx), D.listUsers(app.ctx)]);
  const names = new Map(users.map((u) => [u.id, u.name]));
  // Student entries store the account ID; show today's name, or "Deleted account" once the student has gone.
  const target = (r) => STUDENT_ACTIONS.has(r.action) ? (names.get(r.target) || 'Deleted account') : (r.target || '');
  return `${hepHeading('Activity log', 'Who changed what on this dashboard, newest first. Entries can’t be edited or deleted.', 'shield-check')}
    <div class="card"><div class="table-wrap"><table class="data"><thead><tr><th>When</th><th>Admin</th><th>Change</th><th>Applies to</th><th>Details</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${fmtDateTime(r.at)}</td><td data-no-i18n>${esc(r.by)}</td><td>${esc(D.ADMIN_ACTIONS[r.action] || r.action)}</td>
      <td data-no-i18n>${esc(target(r))}</td><td data-no-i18n class="faint">${esc(r.summary || '')}</td></tr>`).join('')
      || '<tr><td colspan="5" class="faint">No changes recorded yet.</td></tr>'}</tbody></table></div></div>
    ${rows.length >= 200 ? '<p class="faint" style="margin-top:10px">Showing the newest 200 changes.</p>' : ''}`;
}

// ------------------------------------------------------------- settings
async function settingsRender(app) {
  if (!(await D.programmeReady(app.ctx)) || !(await D.rulesUpToDate(app.ctx))) await D.initProgramme(app.ctx);
  const [rules, access] = await Promise.all([D.getRules(app.ctx), D.getConfig(app.ctx, 'access')]);
  const field = (k, label, help, min = 0, max = 100000) => `<label class="field">${label}<input name="${k}" type="number" min="${min}" max="${max}" step="1" required value="${rules[k]}"><small>${help}</small></label>`;
  const list = (k) => esc((access?.[k] || []).join('\n'));
  return `${hepHeading('Settings', 'Changes apply to new activity only. Past points stay as they were.', 'settings')}<div class="hep-settings">
    <section class="card pad-lg oz-aset-row"><div><h2>Language</h2><p class="muted">The language of this dashboard on this device.</p></div>${langToggleHTML()}</section>
    <form id="features" class="card pad-lg stack" style="margin-bottom:16px"><h2>Features</h2>
      <p class="muted">Choose what students and merchants can use. Changes apply when people next open or refresh the app, and nothing is deleted.</p>
      <div class="hep-feature-grid">${D.FEATURES.map(([k, label, help]) => `<label class="check"><input type="checkbox" name="${k}" ${D.featureOn(rules, k) ? 'checked' : ''}> <span><b>${esc(label)}</b><br><span class="faint">${esc(help)}</span></span></label>`).join('')}</div>
      <button class="btn primary">Save features</button></form>
    <form id="readiness-update" class="card pad-lg stack" style="margin-bottom:16px"><h2>Merchant readiness updates</h2>
      <p class="muted">Publish a required update to bring Shop readiness back to merchant Home until it is reviewed and confirmed.</p>
      <label class="field">Update for merchants<textarea name="message" required minlength="10" maxlength="1000" rows="3" placeholder="What should merchants review or complete?">${esc(rules.merchantReadinessUpdate?.message || '')}</textarea></label>
      ${rules.merchantReadinessUpdate?.publishedAt ? `<p class="faint">Last published ${fmtDate(rules.merchantReadinessUpdate.publishedAt)}</p>` : ''}
      <button class="btn primary">${icon('megaphone')} Publish readiness update</button></form>
    <div class="points-admin-summary"><span>${icon('sparkles')}</span><div><b>${n(learningPlan(rules).total)} <span>one-time learning points</span></b><p>Learning bonuses are paid once. Streak bonuses repeat every 7 days.</p></div><a href="#/points">Points guide ${icon('arrow-right')}</a></div>
    <div class="cols two"><form id="rules" class="card pad-lg stack"><h2>Points rules</h2>
      <div class="grid-2">${field('surveyBonus', 'Money check bonus', 'Once per student')}${field('lessonBonus', 'Bonus per lesson', 'Once per lesson')}${field('liveDealPoints', 'Points per live-deal scan', 'Only when live deals are enabled. Once per student, per deal, per day.', 1, 1000)}${field('streakBonus', '7-day streak bonus', 'Awarded at 7, 14, 21 consecutive app days and so on.', 1, 1000)}</div>
      <button class="btn primary">Save rules</button></form>
    <form id="access" class="card pad-lg stack"><h2>Who can use the app</h2>
      <label class="field">Student email domains<textarea name="studentDomains">${list('studentDomains')}</textarea><small>One per line, e.g. siswa.um.edu.my</small></label>
      <label class="field">Testers allowed as students<textarea name="testerEmails">${list('testerEmails')}</textarea><small>Individual emails outside those domains, for the pilot team</small></label>
      <label class="field">Admin team members<textarea name="mppEmails">${list('mppEmails')}</textarea><small>They get full access to this dashboard after signing in with a verified email</small></label>
      <button class="btn primary">Save access</button></form></div></div>`;
}
function settingsMount(root, app) {
  overviewMount(root, app);
  if (!$('#rules', root)) return;
  $('#features', root).onsubmit = (e) => {
    e.preventDefault(); const f = e.target;
    busy($('button', f), async () => { try { await D.saveConfig(app.ctx, 'rules', { features: Object.fromEntries(D.FEATURES.map(([k]) => [k, f[k].checked])) }); toast('Features saved.'); app.rules = await D.getRules(app.ctx); app.render(); } catch (err) { toast(errText(err), true); } });
  };
  $('#rules', root).onsubmit = (e) => {
    e.preventDefault(); const f = e.target; const v = (k) => Math.floor(+f[k].value);
    busy($('button', f), async () => { try { await D.saveConfig(app.ctx, 'rules', { surveyBonus: v('surveyBonus'), lessonBonus: v('lessonBonus'), liveDealPoints: v('liveDealPoints'), streakBonus: v('streakBonus') }); app.rules = await D.getRules(app.ctx); toast('Rules saved.'); app.render(); } catch (err) { toast(errText(err), true); } });
  };
  $('#readiness-update', root).onsubmit = (e) => {
    e.preventDefault(); const form = e.target;
    busy($('button', form), async () => {
      try { await D.publishMerchantReadiness(app.ctx, form.message.value); app.rules = await D.getRules(app.ctx); toast('Readiness update published.'); app.render(); }
      catch (err) { toast(err.code ? errText(err) : err.message, true); }
    });
  };
  $('#access', root).onsubmit = (e) => {
    e.preventDefault(); const f = e.target; const lines = (k) => f[k].value.split(/[\s,]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
    busy($('button', f), async () => { try { await D.saveConfig(app.ctx, 'access', { studentDomains: lines('studentDomains'), testerEmails: lines('testerEmails'), mppEmails: lines('mppEmails') }); toast('Access saved.'); } catch (err) { toast(errText(err), true); } });
  };
}

export const routes = {
  points: { title:'Points guide',render:pointsPageRender },
  overview: { title: 'Overview', render: overviewRender, mount: overviewMount },
  dashboard: { title: 'Dashboard', render: dashboardRender, mount: dashboardMount, wide: true },
  initiatives: { title: 'Initiatives', render: initiativesRender, mount: initiativesMount, wide: true },
  merchants: { title: 'Merchants', render: merchantsRender, mount: merchantsMount },
  approvals: { title: 'Approvals', render: approvalsRender, mount: approvalsMount },
  paynet: { title: 'PayNet list', render: paynetRender, mount: paynetMount },
  recon: { title: 'Reconciliation', render: reconRender, mount: reconMount },
  rewards: { title: 'Rewards and budget', render: rewardsRender, mount: rewardsMount },
  deals: {title:'Live deals',render:adminDealsRender,mount:adminDealsMount,wide:true},
  campaigns: { title: 'Campus events', render: campaignsRender, mount: campaignsMount },
  kpis: { title: 'Money check results', render: kpisRender, mount: kpisMount },
  'stall-survey': { title: 'Merchant assessment', render: stallSurveyAdminRender, mount: stallSurveyAdminMount, wide: true },
  feedback: { title: 'Feedback', render: feedbackRender, mount: feedbackMount, wide: true },
  vouchers: { title: 'Voucher program', render: vouchersRender, mount: vouchersMount, wide: true },
  people: { title: 'Students', render: peopleRender, mount: peopleMount },
  closures: { title: 'Account closures', render: closuresRender, mount: closuresMount },
  activity: { title: 'Activity log', render: activityRender },
  settings: { title: 'Settings', render: settingsRender, mount: settingsMount },
};
