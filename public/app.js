import { fits, suggestions, highlightOverlap, preferenceChanges } from './preferences.js';
import { nextPoster } from './posters.js';
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
let state, catalog = new Map(), languages, cinemas, modelInfo, credentials, busy = false, view = 'discover', network = [], toastTimer;
const storageKey = 'moviematch-session-v1';
const icon = (name, size = 20) => {
  const paths = {
    heart: '<path d="M20.8 8.6c0 4.2-8.8 9.4-8.8 9.4S3.2 12.8 3.2 8.6a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    spark: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z"/>',
    user: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v2"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    undo: '<path d="m10 5-6 6 6 6M4 11h10a5 5 0 0 1 0 10"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    link: '<path d="m10 13 4-4M8 16l-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0M13 17a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-2 2" transform="translate(2 1) scale(.82)"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    menu: '<path d="M5 6h14M5 12h14M5 18h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
};
const escape = value => String(value).replace(/[&<>"']/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]));
const movieById = id => catalog.get(id);
const selectedMovie = () => state.ready ? null : movieById(state.deck.find(id => !state.votes[id]));
const length = runtime => `${Math.floor(runtime / 60)}h ${runtime % 60}m`;
const movieMeta = movie => [movie.year, languages[movie.language], movie.cinema, movie.runtime ? length(movie.runtime) : null, movie.genres.slice(0, 2).join(' / ')].filter(Boolean);
const ratingText = movie => movie.ratingCount ? `${movie.ratingMean.toFixed(1)} / 5 · ${movie.ratingCount.toLocaleString()} ratings` : null;
const activeToken = () => credentials?.tokens[credentials.active];
const profileSlot = slot => storageKey + '-profile-' + slot;
function persist() {
  localStorage.setItem(storageKey, JSON.stringify(credentials));
  const localPair = credentials.tokens[0] && credentials.tokens[1];
  localStorage.setItem(profileSlot(0), Object.values(credentials.tokens)[0]);
  if (localPair) localStorage.setItem(profileSlot(1), credentials.tokens[1]);
}
function previousToken(slot) {
  return localStorage.getItem(profileSlot(slot));
}
async function request(path, data, authenticated = true, token = activeToken()) {
  const response = await fetch(path, { method: data === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', ...(authenticated && token ? { Authorization: 'Bearer ' + token } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data) });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Something went wrong.'), { status: response.status });
  return result;
}
function roomPath(action = '') { return '/api/rooms/' + credentials.code + (action ? '/' + action : ''); }
function notify(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 3500);
}
let draftQueue = Promise.resolve();
function shareDraft(form) {
  const choices = preferences(form);

  const token = activeToken();
  draftQueue = draftQueue.then(async () => {
    if (token !== activeToken()) return;
    try { await request(roomPath('draft'), choices); }
    catch (error) { if (error.status !== 409) notify('Could not share your latest choices.'); }
  });
}
function update(next) {
  if (next.capacity && state?.code===next.code && state.index===next.index && !busy &&
      !next.preferencesReady && !state.preferencesReady && next.preferences===null && state.preferences===null &&
      app.querySelector('.group-form')) {
    if (JSON.stringify(state.members)!==JSON.stringify(next.members) || state.conflictCount!==next.conflictCount ||
        JSON.stringify(state.names)!==JSON.stringify(next.names)) {
      state=next;
      app.querySelector('.group-roster').outerHTML=groupRoster();
      groupCounts(app.querySelector('.group-form'));
    }
    return;
  }
  // Keep focus and unsaved edits when the other player changes a checkbox.
  const currentForm = app.querySelector('.seeds');
  if (currentForm && state?.code === next.code && state.index === next.index &&
      !next.preferencesReady && !busy && state.conflictCount === next.conflictCount &&
      state.connected === next.connected && JSON.stringify(state.names) === JSON.stringify(next.names) &&
      JSON.stringify(state.filters) === JSON.stringify(next.filters)) {
    const changed = JSON.stringify([state.partnerFilters,state.partnerGenres,state.partnerDraft,state.partnerBaseline]) !==
      JSON.stringify([next.partnerFilters,next.partnerGenres,next.partnerDraft,next.partnerBaseline]);
    state = next;
    if (changed) refreshPreview(currentForm);
    return;
  }
  if (JSON.stringify(state) !== JSON.stringify(next)) {
    if ((next.continuous && next.ready && !state?.ready) || (next.selected && state?.selected !== next.selected)) view = 'matches';
    const pending = state?.selected === next.selected && state?.index === next.index
      ? document.querySelector('.stars input:checked')?.value : null;
    const keep = currentForm && state?.code === next.code && state.index === next.index && state.preferences === null &&
      next.preferences === null && !next.preferencesReady ? preferences(currentForm) : null;
    state = next;
    render();
    if (keep) {
      const form = app.querySelector('.seeds');
      for (const input of form.querySelectorAll('input')) {
        input.checked = input.type === 'radio' ? keep.languageMode === input.value : keep[input.name].includes(input.value);
      }
      refreshChoices(form);
    }
    const radio = pending && document.querySelector(`.stars input[value="${pending}"]`);
    if (radio) radio.checked = true;
  }
}
async function task(callback) {
  if (busy) return;
  busy = true;
  const alert = dialog.querySelector('[role="alert"]');
  if (alert) alert.textContent = '';
  try { await callback(); } catch (error) {
    if (dialog.open && alert?.isConnected) alert.textContent = error.message;
    else notify(error.message);
  } finally { busy = false; }
}
async function createRoom(name = 'Player 1', capacity, strategy) {
  const result = await request('/api/rooms', { name, capacity, strategy, previousToken: previousToken(0) }, false);
  credentials = { code: result.state.code, tokens: { 0: result.token }, active: 0 };
  persist();
  history.replaceState({}, '', '/');
  view = 'discover';
  update(result.state);
  dialog.close();
  window.scrollTo(0,0);
}
async function joinRoom(code, name) {
  if (!/^[a-f0-9]{6}$/i.test(code)) {
    try { code = new URL(code).searchParams.get('room')?.trim().toUpperCase(); } catch { code = ''; }
  }
  if (!/^[a-f0-9]{6}$/i.test(code)) throw new Error('Enter a six-character room code or paste an invite link.');
  code = code.toUpperCase();
  if (code === state?.code) throw new Error('You’re already in this room. Use the shared-device option to add another person.');
  const result = await request('/api/rooms/' + code + '/join', { name, previousToken: previousToken(0) }, false);
  const slot=result.state.index;
  credentials = { code: result.state.code, tokens: { [slot]: result.token }, active: slot };
  persist();
  history.replaceState({}, '', '/');
  dialog.close();
  view = 'discover';
  update(result.state);
  window.scrollTo(0,0);
}
async function switchPlayer(returning = true) {
  await draftQueue;
  if (!credentials.tokens[1]) {
    const result = await request(roomPath('local'), { previousToken: returning ? previousToken(1) : null });
    credentials.tokens[1] = result.token;
  }
  credentials.active = credentials.active === 0 ? 1 : 0;
  persist();
  view = state.selected ? 'matches' : 'discover';
  update(await request(roomPath()));
}
// Image errors don't bubble. Capture them even when cards are replaced by polling.
app.addEventListener('error', event => {
  const img = event.target;
  if (!img.matches?.('img[data-poster-id]')) return;
  const replacement = nextPoster(catalog.get(img.dataset.posterId), img.src);
  if (replacement) img.src = replacement;
  else img.remove();
}, true);

function art(movie) {
  if (!movie.title) return `<div class="art" style="--art-x:${movie.art % 4 * 100 / 3}%;--art-y:${Math.floor(movie.art / 4) * 50}%"></div>`;
  return `<div class="art poster-art"><span aria-hidden="true">${icon('film',32)}${escape(movie.title)}<small>${movie.year || ''}</small></span>${movie.poster ? `<img data-poster-id="${escape(movie.id)}" src="${escape(movie.poster)}" alt="" draggable="false" loading="eager" onload="this.classList.add('complete')">` : ''}</div>`;
}
function movieDetails(movie) {
  return `<section class="panel detail-panel"><div class="eyebrow">THE DETAILS</div><h2>About the movie</h2>
    ${movie.description ? `<p>${escape(movie.description)}</p>` : `<p>${movie.year ? 'Released in ' + movie.year + '.' : 'Release year unavailable.'} Movie information from ${movie.movieLensId ? 'MovieLens' : 'TMDB'}.</p>`}
    ${ratingText(movie) ? `<div class="movie-rating"><span>★</span><strong>${movie.ratingMean.toFixed(1)} / 5</strong><span>${movie.ratingCount.toLocaleString()} ratings</span></div>` : ''}
    <div class="detail-separator"></div>
    ${movie.director ? `<div class="detail-heading">DIRECTED BY</div><div class="detail-value">${escape(movie.director)}</div>` : ''}
    <div class="detail-heading">GENRES</div><div class="tag-list">${movie.genres.length ? movie.genres.map(genre => `<span>${escape(genre)}</span>`).join('') : '<span>Unavailable</span>'}</div>
    ${movie.moods.length ? `<div class="detail-heading">THE VIBE</div><div class="tag-list vibe-tags">${movie.moods.map(mood => `<span>${escape(mood)}</span>`).join('')}</div>` : movie.tags?.length ? `<div class="detail-heading">COMMUNITY TAGS</div><div class="tag-list vibe-tags">${movie.tags.map(tag => `<span>${escape(tag)}</span>`).join('')}</div>` : ''}
    ${movie.movieLensId ? `<a class="text-button detail-link" href="https://movielens.org/movies/${movie.movieLensId}" target="_blank" rel="noreferrer">View on MovieLens ${icon('arrow',15)}</a>` : ''}
  </section>`;
}
function swipeStatus() {
  if (!state.preferencesReady && !state.ready && !state.capacity) return '';
  if (state.ready) return state.continuous ? '' :
    '<div class="swipe-status">Previous results saved <button class="outline" data-action="room-menu">Start unlimited swiping</button></div>';
  const message = state.preferencesReady
    ? state.counts.map((n,i)=>escape(state.names[i])+' · '+n).join(' &nbsp; / &nbsp; ')
    : 'Confirm together, then swipe at the same time on separate devices.';
  return '<div class="swipe-status"><strong>∞ Unlimited swipes</strong><span>'+message+'</span><button class="outline" data-action="invite">Share room</button></div>';
}
function header() {
  return `<header class="topbar"><div class="top-inner">
    <a class="brand" href="#" data-action="discover" aria-label="MovieMatch home"><span class="brand-symbol">${icon('film',24)}<span>${icon('heart',12)}</span></span><span>movie<span class="accent">match</span><span class="brand-dot">.</span></span></a>
    <nav aria-label="Main navigation"><button class="nav-item ${view === 'discover' ? 'active' : ''}" data-action="discover" aria-label="Discover">${icon('film',18)}<span>Discover</span></button><button class="nav-item ${view === 'matches' ? 'active' : ''}" data-action="matches" aria-label="Matches">${icon('heart',18)}<span>Matches</span>${state.ready ? `<span class="nav-count">${state.results.matches.length}</span>` : ''}</button></nav>
    <div class="room-actions"><button class="outline" data-action="room-menu">Rooms</button>
    <button class="outline invite-button" data-action="invite" aria-label="Invite partner">${icon('link',17)} <span>Invite partner</span></button></div>
  </div></header>${swipeStatus()}`;
}
function partnerChanges() {
  return preferenceChanges(state.partnerBaseline, state.partnerFilters, state.partnerGenres);
}
function markChanges(form) {
  form.querySelectorAll('.change-mark').forEach(mark => mark.remove());
  const changes = partnerChanges();
  if (!changes.length) return;
  for (const input of form.querySelectorAll('input')) {
    const change = changes.find(c => c.key === input.name && c.value === input.value);
    if (!change) continue;
    const mark = document.createElement('span');
    mark.className = 'change-mark ' + change.kind;
    mark.textContent = {added:'+ Added',removed:'− Removed',changed:'Changed'}[change.kind];
    mark.setAttribute('aria-label', 'Partner ' + change.kind);
    input.parentElement.append(mark);
  }
}
function refreshPreview(form) {
  form.querySelector('.live-preview').innerHTML = partnerSummary();
  markChanges(form);
  if (form.querySelector('.preference-tips')) refreshChoices(form);
  else highlightOverlap(form, state.partnerFilters, state.partnerGenres);
}
function partnerSummary() {
  const partner = state.partnerFilters;
  const name = escape(state.names[1-state.index]);
  if (!partner) return `<p class="profile">Choices from ${name} will appear here as they select them.</p>`;
  const list = values => values.map(escape).join(', ') || 'Any';
  const mode = partner.languageMode === 'preferred' ? 'preferred' : 'required';
  const changes = partnerChanges();
  const summary = changes.map(({key,value,kind,from}) => {
    const label = key === 'languages' ? languages[value] : value;
    const description = kind === 'changed' ? `Language mode · ${from} → ${value}`
      : (kind === 'added' ? '+ Added ' : '− Removed ') + label;
    return `<li class="${kind}">${escape(description)}</li>`;
  }).join('');
  return `<section class="partner-summary"><strong>${name} · ${state.partnerDraft ? 'Selecting now' : 'Confirmed'}</strong>
    ${summary ? `<div class="change-summary">Changes since last confirmation<ul>${summary}</ul></div>` : ''}
    <dl><div><dt>Languages${partner.languages.length ? ' · ' + mode : ''}</dt><dd>${list(partner.languages.map(code => languages[code]))}</dd></div>
    <div><dt>Film industries</dt><dd>${list(partner.cinemas)}</dd></div>
    </dl></section>`;
}
function groupDialog(local=false) {
  modal(local?'Add a player':'Group movie night',`<form id="group-form">
    <label class="form-label" for="group-name">${local?'Player name':'Your name'}</label>
    <input id="group-name" name="name" required maxlength="24" placeholder="Name">
    ${local?'':`<label class="form-label" for="capacity">People including you</label>
      <select id="capacity" name="capacity">${Array.from({length:8},(_,i)=>`<option>${i+3}</option>`).join('')}</select>
      <label class="form-label" for="strategy">How should we balance tastes?</label>
      <select id="strategy" name="strategy">
        <option value="combined">Nash + long-term fairness</option>
        <option value="blend">Nash + frequent-viewer ratings</option>
        <option value="hybrid">Nash + SASRec + calibration</option>
        <option value="sasrec">Nash + SASRec</option>
        <option value="calibrated">Nash + personalized calibration</option>
        <option value="equitable">Neural attention + fairness</option>
        <option value="attention">Neural attention</option>
        <option value="nash">Nash social welfare</option>
        <option value="tracking">Original ranking + long-term fairness</option>
        <option value="fair">Original ranking</option>
      </select>
      <p>SASRec uses recent choices in order. Calibration adjusts for past rating errors.</p>
      <p>Neural attention learns how to weigh each person's prediction for each film. The fairness objective rewards picks enjoyed by people who liked fewer past choices.</p>
      <p>Invite friends by link or take turns on this device. Everyone needs to confirm before swiping.</p>`}
    <button class="primary full">${local?'Add and switch':'Create group'}</button></form>`);
}

function groupRoster() {
  const nights=state.nights+Number(!!state.feedback?.ratings);
  const rows=state.members.map((member,i)=>{
    const f=member.filters;
    const details=f ? [...f.languages.map(c=>languages[c]),...f.cinemas].map(escape).join(', ') || 'Open to anything' : '';
    const status=state.preferencesReady ? state.counts[i]+' swipes' : member.confirmed?'Confirmed':'Choosing';
    const change=credentials.tokens[i] && i!==state.index;
    return `<li><strong>${escape(state.names[i])}${i===state.index?' · You':''}</strong> · ${status}
      ${change?`<button type="button" class="outline" data-action="seat" data-slot="${i}">Switch</button>`:''}
      ${nights && state.groupLikes?`<small>Liked ${state.groupLikes[i]} of ${nights} picks with this group</small>`:''}
      ${details?`<small>${details}${f.languages.length?' · '+(f.languageMode==='preferred'?'Languages preferred':'Languages required'):''}</small>`:''}</li>`;
  }).join('');
  return `<aside class="panel group-roster"><div class="eyebrow accent">GROUP · ${state.code}</div>
    <h2>${state.names.length} of ${state.capacity} joined</h2><ul>${rows}</ul>
    ${state.feedback?.ratings?'<button class="primary" data-action="again">Next night with this group</button>':''}
    ${state.connected?'':'<button class="outline" data-action="invite">Invite friends</button> <button class="outline" data-action="group-local">Add on this device</button>'}
    ${state.conflictCount!=null?`<p role="alert">Only ${state.conflictCount} shared films. Reopen choices and broaden required languages or industries.</p>`:''}
    ${!state.preferencesReady && state.canEditPreferences?'<button class="outline" data-action="edit-preferences">Edit preferences</button>':''}
    <button class="subtle-button" data-action="group">New group</button>
    <button class="subtle-button" data-action="new">Two-person mode</button></aside>`;
}

function groupCounts(form) {
  const own=preferences(form);
  const others=state.members.filter((_,i)=>i!==state.index);
  for(const input of form.querySelectorAll('input[type=checkbox]')) {
    const matches=others.filter(p=>(input.name==='genres'?p.genres:p.filters?.[input.name])?.includes(input.value));
    const count=matches.length+Number(input.checked);
    const label=input.parentElement;
    label.classList.toggle('shared-choice',input.checked && matches.length>0);
    label.classList.toggle('partner-choice',!input.checked && matches.length>0);
    const badge=label.querySelector('.shared-mark');
    badge.textContent=count ? count+'/'+state.capacity : '';
    badge.style.display=count?'inline':'none';
    label.querySelector('.partner-mark').hidden=true;
  }
  const mine=[...catalog.values()].filter(m=>fits(m,own));
  const common=mine.filter(m=>others.every(p=>fits(m,p.filters))).length;
  const error=mine.length<17?'Broaden your choices to include at least 17 films.':'';
  form.querySelector('output').textContent=error || common.toLocaleString()+' shared films'+(common<17?' · Try preferred languages or fewer restrictions.':'');
  form.querySelector('.primary').disabled=!!error;
}

function groupPicks() {
  const feedback=state.feedback;
  const picked=state.selected && movieById(state.selected);
  const rating=!picked?'':`<section class="panel rating-panel"><h2>${escape(picked.title)}</h2>
    ${feedback.ratings ? `<p>${feedback.ratings.map((r,i)=>escape(state.names[i])+' '+r+'/5').join(' · ')}</p><strong>${feedback.ratings.filter(r=>r>=4).length} of ${state.capacity} liked it</strong>`
    :feedback.submitted?'Rating saved. Waiting for the group.':`<p>${escape(state.names[state.index])}, rate the movie after watching.</p>
      <form class="stars">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="rating" value="${n}" required><span>${n} ★</span></label>`).join('')}<button class="primary">Submit rating</button></form>`}</section>`;
  return `<section class="group-picks"><h2>Five picks for everyone</h2>${state.stop ? '<p>'+stopMessage()+'</p>' : ''}
    <p>${['attention','equitable'].includes(state.strategy)?'Neural attention weighs each person’s prediction using the group’s tastes and rating history.':
      ['combined','nash','hybrid','calibrated','sasrec','blend'].includes(state.strategy)?'Nash social welfare uses the geometric mean of individual predictions to penalize low scores.':'Group fit gives 65% weight to average enjoyment and 35% to the lowest prediction.'}
    ${state.strategy==='blend'?'Each prediction blends personal taste with ratings from frequent MovieLens viewers.':''}
    ${state.strategy==='equitable'?'Training gave extra credit for reaching people who liked fewer past picks.':''}
    ${['combined','tracking','hybrid','calibrated','sasrec','blend'].includes(state.strategy)?'People who liked fewer previous picks get more weight.':''} Language preferences and variety also guide the list.</p>
    ${rating}<div class="results-grid">${state.results.map(({id,score},i)=>{
      const movie=movieById(id);
      return `<article class="result-card">${art(movie)}<div class="result-overlay"></div>
        <div class="result-badge">${score}/100 group fit</div><div class="result-information">
        <h3>${escape(movie.title)}</h3><p>${movieMeta(movie).map(escape).join(' · ')}</p>
        <button class="${i?'outline':'primary'}" data-action="choose" data-movie="${escape(id)}" ${feedback?.locked?'disabled':''}>${id===state.selected?'Picked for tonight':'Watch this'}</button></div></article>`;
    }).join('')}</div></section>`;
}

function renderGroup() {
  const name=escape(state.names[state.index]);
  const top=`<header class="topbar"><div class="top-inner"><strong>MovieMatch · Group</strong><div class="room-actions"><button class="outline" data-action="room-menu">Rooms</button><button class="outline" data-action="invite">Room ${state.code}</button></div></div></header>${swipeStatus()}`;
  if (state.preferencesReady && !state.ready && selectedMovie()) {
    view='discover';
    app.innerHTML=top+discover();
    attachSwipe();
    return;
  }
  const labels=values=>Object.fromEntries(values.map(v=>[v,v]));
  const setup=`<form class="panel seeds group-form">
    <p>Your group sees your selections live. Counts show how many people chose each option. Leave both sections blank for a mix. We’ll learn your taste from swipes.</p>
    ${preferenceGroup('languages','Languages','Original audio',languages)}
    <div class="choices"><label><input type="radio" name="languageMode" value="required" checked>Required</label><label><input type="radio" name="languageMode" value="preferred">Preferred</label></div>
    ${preferenceGroup('cinemas','Film industries','All required filters must overlap.',labels(cinemas))}
    <div class="setup-actions"><button class="primary">Confirm &amp; swipe</button><button type="reset" class="outline">Clear</button><output></output></div></form>`;
  const waiting=state.preferencesReady?'Your swipes are in. Waiting for everyone else.':'Choices saved. Waiting for everyone to confirm.';
  app.innerHTML=top+`<main class="shell setup"><div class="intro"><h1>${name} · <em>${state.ready?'Group picks':state.preferencesReady?'Round complete':'Movie night'}</em></h1></div>
    <div class="group-layout">${groupRoster()}${state.ready?groupPicks():state.preferences===null?setup:
      `<section class="panel"><p>${waiting}</p>${state.preferencesReady?'<button class="outline" data-action="undo">Undo last swipe</button>':''}</section>`}</div></main>`;
  const form=app.querySelector('.group-form');
  if (form) {
    if (state.draft) {
      const saved={...state.draft.filters,genres:state.draft.genres};
      for(const input of form.querySelectorAll('input')) input.checked=input.type==='radio'?input.value===saved.languageMode:saved[input.name].includes(input.value);
    }
    groupCounts(form);
  }
}

function progress() {
  if (state.capacity) return groupRoster();
  const rows = state.names.map((name, index) => {
    const isCurrent = index === state.index;
    const count = state.counts[index];
    return `<div class="player-row"><div class="avatar avatar-${index}">${escape(name[0].toUpperCase())}</div><div class="player-data"><div class="player-name">${escape(name)} ${isCurrent ? '<span class="you-label">YOU</span>' : ''}</div><div class="player-status">${count === state.total ? 'Finished' : index === 1 && !state.connected ? 'Waiting to join' : count + ' swipes'}</div></div>${count === state.total ? '<span class="completed">✓</span>' : ''}</div>
    <div class="progress-line"><span style="width:${100 * count / state.total}%"></span></div>`;
  }).join('');
  return `<aside class="room-sidebar"><section class="panel room-panel"><div class="eyebrow"><span class="live-dot"></span> MOVIE NIGHT</div><div class="room-heading"><h2>Your room</h2><button class="icon-button" data-action="room-menu" aria-label="Room settings">${icon('menu',18)}</button></div>
    <p class="profile">${state.personalNights || 0} rated nights &middot; ${state.nights || 0} together</p><div class="room-code"><span>ROOM CODE</span><button data-action="invite">${state.code} ${icon('copy',15)}</button></div><div class="room-divider"></div>${rows}
    ${credentials.tokens[0] && (credentials.tokens[1] || !state.connected) ? `<button class="switch-button" data-action="switch">${icon('users',17)} ${credentials.tokens[1] ? 'Switch player' : 'Play on this device'}</button>` : ''}
    ${partnerSummary()}
    <button class="subtle-button" data-action="rename">Edit your name</button>
    <button class="subtle-button" data-action="group">Group mode · 3–10 people</button>
    <button class="subtle-button" data-action="new">New night &amp; preferences</button>
    </section><section class="panel tip-panel"><div class="tip-icon">${icon('spark',22)}</div><h3>Two tastes, one pick.</h3><p>Swipe on movies you’d watch. We'll find the overlap and recommend something you'll both enjoy.</p><button class="text-button" data-action="how">How it works ${icon('arrow',15)}</button></section></aside>`;
}
function preferenceGroup(name, question, hint, options) {
  const choices = Object.entries(options).map(([code, label]) =>
    `<label><input type="checkbox" name="${name}" value="${escape(code)}">${escape(label)}<span class="shared-mark">✓ Both</span><span class="partner-mark">Partner</span></label>`);
  return `<fieldset><legend>${question}</legend><p>${hint}</p>
    <div class="choices">${choices.join('')}</div></fieldset>`;
}

function discover() {
  if (!state.preferencesReady) {
    const conflict = state.conflictCount != null;
    const waiting = state.preferences !== null && !conflict;
    const local = credentials.tokens[0] && credentials.tokens[1];
    const labels = values => Object.fromEntries(values.map(value => [value, value]));
    return `<main class="shell setup screening"><div class="intro"><div>
      <div class="filmstrip" aria-hidden="true">${[1,6,9].map(artIndex=>art({art:artIndex})).join('')}</div>
      <div class="eyebrow accent">${escape(state.names[state.index])} &middot; MOVIE NIGHT</div>
      <h1>What should we <em>watch?</em></h1>
      <p role="status">${waiting ? 'Your choices are saved. Waiting for ' + escape(state.names[1-state.index]) + ' to confirm before swiping.' : state.reconfirm ? 'Preferences reopened. Review your choices and confirm again. Both players must confirm before swiping.' : 'Pick your preferences or leave them open. Once you both confirm, swipe together on separate devices.'}</p>
      <button class="ticket" data-action="invite"><span>Room code<strong>${state.code}</strong></span><span>${icon('link',17)} Share room</span></button>
      <div class="room-tools"><button class="outline" data-action="new">Create room</button><button class="outline" data-action="join">Join with code</button><button class="text-button" data-action="group">Start a group of 3–10 ${icon('arrow',16)}</button></div>
      </div></div>
      <form class="panel seeds">
      ${conflict ? `<div role="alert"><strong>${state.conflictCount === 0 ? 'No shared movies yet' : 'Only ' + state.conflictCount + ' shared movies'}</strong>
        <p>You need 12 movies to start. Both sets of choices are saved. Either of you can add a language, choose Preferred, or broaden the film industries. Confirm your changes to continue.</p>
        ${local ? '<button type="button" class="outline" data-action="switch">Pass device to ' + escape(state.names[1-state.index]) + '</button>' : ''}
        </div>` : ''}
      ${waiting ? `<div class="setup-actions">
        ${state.canEditPreferences ? '<button type="button" class="outline" data-action="edit-preferences">Edit preferences</button>' : ''}
        ${local || !state.connected ? '<button type="button" class="primary" data-action="switch">Pass device to ' + escape(state.names[1-state.index]) + '</button>' : ''}
        ${!state.connected ? '<button type="button" class="outline" data-action="invite">Invite partner</button>' : ''}
        <span role="status">1 of 2 confirmed</span></div>` : ''}
      ${local && !waiting && !conflict ? '<div class="setup-actions"><button type="button" class="outline" data-action="switch">Pass device to ' + escape(state.names[1-state.index]) + '</button></div>' : ''}
      <div class="live-preview" aria-live="polite">${partnerSummary()}</div>
      <p>Your partner sees your choices live. <strong class="shared-count" role="status"></strong></p>
      <p class="choice-key"><span class="accent">● You</span><span class="partner-key">● Partner</span><span class="shared-count-key">● Both</span></p>
      ${waiting ? '' : '<div class="preference-tips" aria-live="polite"></div>'}
      ${preferenceGroup('languages', 'Languages', 'Choose the original audio. Dubbed versions may vary.', languages)}
      <fieldset><legend>Language flexibility</legend>
      <p>Leave languages blank to allow all. Film industry selections always apply.</p>
      <div class="choices">
        <label><input type="radio" name="languageMode" value="required" checked>Required · Only selected languages</label>
        <label><input type="radio" name="languageMode" value="preferred">Preferred · Favor these, allow others</label>
      </div></fieldset>
      ${preferenceGroup('cinemas', 'Film industries', 'These choices apply alongside your languages.', labels(cinemas))}
      ${waiting ? '' : `<div class="setup-actions confirm-bar"><button class="primary">Confirm preferences ${icon('arrow',17)}</button>
      <button type="reset" class="outline">Clear choices</button><output aria-live="polite"></output></div>`}</form>
      </main>`;
  }
  const movie = selectedMovie();
  const count = state.counts[state.index];
  const watched = Object.values(state.votes).filter(vote => vote === 'watched').length;
  const likes = Object.values(state.votes).filter(vote => vote === 'like').length;
  if (!movie) return `<main class="shell"><div class="intro"><div><div class="eyebrow accent">THE MOVIE NIGHT EXPERIENCE</div><h1>You're all caught up<span class="accent">.</span></h1><p>Good taste takes teamwork.</p></div></div><div class="layout">${progress()}<section class="panel end-card"><div class="end-icon">${icon('heart',56)}</div><h2>${state.ready ? 'It’s a match made for movie night!' : 'Your swipes are in!'}</h2><p>${state.ready ? 'We’ve combined your preferences. Your best picks are waiting.' : 'You’ve seen the available cards. Your partner can keep swiping.'}</p>
    <button class="primary" data-action="${state.ready ? 'matches' : credentials.tokens[1] || !state.connected ? 'switch' : 'invite'}">${state.ready ? 'Reveal our matches' : credentials.tokens[1] || !state.connected ? 'Pass to partner' : 'Invite partner'} ${icon('arrow',18)}</button><button class="subtle-button" data-action="undo" ${state.feedback?.locked ? "disabled" : ""}>Undo last swipe</button></section><aside class="right-sidebar"><section class="panel session-panel"><h2>Round summary</h2><div class="summary-stat"><span>${icon('heart')} Liked</span><strong>${likes}</strong></div><div class="summary-stat"><span>${icon('close')} Passed</span><strong>${count - likes - watched}</strong></div><div class="summary-stat"><span>Already watched</span><strong>${watched}</strong></div></section></aside></div></main>`;
  return `<main class="shell"><div class="intro"><div><div class="eyebrow accent"><span class="short-line"></span> YOUR NEXT MOVIE NIGHT</div><h1>Find your next <em>favorite.</em></h1><p>Once everyone has at least three swipes and one like, a shared like or a score of 70+ opens your picks. More cards appear as needed.</p></div><div class="intro-right"><span class="round-label"><span class="live-dot"></span> Adaptive swipes</span><span>From ${catalog.size.toLocaleString()} titles</span></div></div>
    <div class="layout">${progress()}
    <section class="deck-section" aria-label="Movie swipe deck">
      ${state.canEditPreferences ? '<button type="button" class="outline" data-action="edit-preferences">← Back to preferences</button>' : ''}
      <div class="deck-header"><span><strong>${count + 1}</strong> <span class="muted">· current swipe</span></span><span class="muted">Swipe at your own pace</span></div>
      <div class="card-stack"><div class="card-behind back-two"></div><div class="card-behind back-one"></div><article id="movie-card" class="movie-card" tabindex="0" aria-label="${escape(movie.title)}, swipe left to pass or right to like.">${art(movie)}<div class="card-shade"></div><div class="card-top"><span class="genre-badge">${escape(movie.genres[0] || 'Movie')}</span>${movie.year ? `<span class="year-badge">${movie.year}</span>` : ''}</div><div class="card-content"><div class="movie-kicker">${movie.poster ? 'NOW DISCOVERING' : 'MOVIELENS · ILLUSTRATIVE ART'}</div><h2>${escape(movie.title)}</h2><div class="card-meta">${movieMeta(movie).map(escape).join('<span>·</span>')}</div></div><div class="swipe-stamp" aria-hidden="true"></div></article></div>
      <div class="swipe-controls"><div class="action-unit"><button class="swipe-button pass" data-action="pass" aria-label="Pass on movie">${icon('close',32)}</button><span>Pass <kbd>←</kbd></span></div><div class="action-unit undo-unit"><button class="swipe-button undo" data-action="undo" ${count ? '' : 'disabled'} aria-label="Undo previous swipe">${icon('undo',22)}</button><span>Undo</span></div><div class="action-unit"><button class="swipe-button like" data-action="like" aria-label="Like movie">${icon('heart',32)}</button><span>Like <kbd>→</kbd></span></div></div>
      <button class="outline watched" data-action="watched">Already watched</button>${state.continuous && state.counts.every(n=>n>=3) ? '<button class="outline full" data-action="finish">Show best picks now</button>' : ''}<div class="swipe-hint">Swipe the card or use the arrow keys</div>
    </section>
    <aside class="right-sidebar">${movieDetails(movie)}<section class="panel session-panel"><h2>Your swipes</h2><p class="profile">${state.favorites.map(escape).join(' &middot; ') || 'Learning your taste...'}</p><div class="summary-stat"><span class="liked-label">${icon('heart',17)} Liked</span><strong>${likes}</strong></div><div class="summary-stat"><span class="passed-label">${icon('close',17)} Passed</span><strong>${count - likes - watched}</strong></div><div class="summary-stat"><span>Already watched</span><strong>${watched}</strong></div></section></aside>
    </div></main>`;
}
function resultCard(result, index) {
  const movie = result.movie;
  return `<article class="result-card">${art(movie)}<div class="result-overlay"></div><div class="result-badge">${result.mutual ? icon('heart',16) + ' Mutual like' : icon('spark',16) + ' ' + result.score + '/100 group fit'}</div><div class="result-information"><span class="result-meta">${movieMeta(movie).map(escape).join(' · ')}</span><h3>${escape(movie.title)}</h3>${ratingText(movie) ? `<span class="result-rating">★ ${movie.ratingMean.toFixed(1)} · ${movie.ratingCount.toLocaleString()} ratings</span>` : ''}<p>${escape(result.exploration ? 'A less frequently rated film to explore together.' : result.reason)}</p>${result.mutual ? '' : `<details><summary>How we scored it</summary>${result.individual.map((value, i) => `<div>${escape(state.names[i])} &middot; ${Math.round(value * 100)}/100</div>`).join('')}<p>A model trained on paired MovieLens ratings combines both scores with community ratings. A direct like counts as 100.</p></details>`}<button class="${index === 0 ? 'primary' : 'outline'} choose-button" data-action="choose" ${state.feedback?.locked ? "disabled" : ""} data-movie="${movie.id}">${state.selected === movie.id ? icon('check',17) + ' Picked for tonight' : 'Watch this ' + icon('arrow',17)}</button></div></article>`;
}
function ratingPanel() {
  const { feedback, selected, index, names } = state;
  const title = escape(movieById(selected).title);
  if (!feedback) return `<p>Pick a movie below to start rating. Previous pick was ${title}.</p>`;
  const forecast = Math.round(100 * feedback.forecast);
  let content;
  if (feedback.ratings) {
    const [a, b] = feedback.ratings;
    content = `<p>${escape(names[0])} &middot; ${a}/5 &nbsp; ${escape(names[1])} &middot; ${b}/5</p>
      <strong>Average ${(a + b) / 2}/5 &middot; ${Math.min(a, b) >= 4 ? 'Both liked it' : 'Below the shared 4-star target'}</strong>
      <p>Saved to your individual and shared profiles.</p>`;
  } else if (feedback.submitted) {
    content = `<p>Rating saved. Waiting for ${escape(names[1 - index])}.</p>
      ${credentials.tokens[0] && credentials.tokens[1] ? '<button class="primary" data-action="switch">Pass to partner</button>' : ''}`;
  } else {
    content = `<p>${escape(names[index])}, how did you like it? Both ratings appear once you both submit.</p>
      <form class="stars">${[1,2,3,4,5].map(n => `<label><input required type="radio" name="rating" value="${n}"><span>${n} &#9733;</span></label>`).join('')}
      <button class="primary">Submit rating</button></form>
      <p>Submitting locks tonight's pick. Both ratings update your individual and shared profiles for future nights.</p>`;
  }
  return `<section class="panel rating-panel"><h2>${title}</h2><p>Predicted group fit before watching &middot; ${forecast}/100</p>${content}</section>`;
}

function stopMessage() {
  if(state.stop==='match') return 'We found a shared like or a ranked pick scoring at least 70.';
  if(state.stop==='requested') return 'Here are the best picks from your swipes so far.';
  if(state.stop==='exhausted') return 'No more shared cards are available with these filters.';
  return 'Two unique tastes. A movie night worth sharing.';
}
function matches() {
  if (!state.ready) return `<main class="shell"><div class="intro"><div><div class="eyebrow accent">YOUR SHARED PICKS</div><h1>Good things come in <em>pairs.</em></h1><p>Your matches will be revealed once both of you finish.</p></div></div><div class="layout">${progress()}<section class="panel end-card"><div class="end-icon">${icon('heart',56)}</div><h2>Let the swiping begin</h2><p>We’ll compare both of your movie tastes as soon as your room has completed the round.</p><button class="primary" data-action="discover">Keep swiping ${icon('arrow',18)}</button></section></div></main>`;
  const { matches, predictions, tastes } = state.results;
  return `<main class="shell results-shell"><div class="intro"><div><div class="eyebrow accent"><span class="short-line"></span> THE RESULTS ARE IN</div><h1>Meet your movie <em>match.</em></h1><p>${stopMessage()}</p></div><button class="outline" data-action="new">New movie night ${icon('plus',17)}</button></div>
    ${state.selected ? ratingPanel() : ''}
    <div class="results-layout">${progress()}<div class="results-content">
      <div class="results-heading"><h2>${icon('heart',22)} Mutual matches <span>${matches.length}</span></h2><p>Movies you both liked.</p></div>
      ${matches.length ? `<div class="results-grid">${matches.map(resultCard).join('')}</div>` : '<div class="panel empty-results">No direct matches this round. There may still be a great movie for both of you below.</div>'}
      <div class="results-heading predicted-heading"><h2>${icon('spark',22)} Picked for both of you</h2><p>Predicted group satisfaction combines both profiles and MovieLens ratings. Scores are estimates on a 100-point scale.</p></div>
      ${predictions.length ? `<div class="results-grid">${predictions.map(resultCard).join('')}</div>` : '<div class="panel empty-results">No extra predictions are available.</div>'}
      <section class="panel taste-panel"><h2>Your taste profiles</h2><div class="taste-grid">${tastes.map((taste,index) => `<div><h3>${escape(state.names[index])}</h3><div class="tag-list">${taste.length ? taste.map(feature=>`<span>${escape(feature)}</span>`).join('') : '<span>Still exploring</span>'}</div></div>`).join('')}</div></section>
    </div></div></main>`;
}
function render() {
  if (!state) return;
  if (state.capacity) return renderGroup();
  if (!state.preferencesReady) view = 'discover';
  app.innerHTML = header() + (view === 'matches' ? matches() : discover()) + `<footer><span>movie<span class="accent">match.</span> &nbsp; Made for movie nights.</span><span><a href="https://grouplens.org/datasets/movielens/" target="_blank" rel="noreferrer">MovieLens</a> · ${(modelInfo.neuralRatings || modelInfo.ratingCount).toLocaleString()} community ratings · ${catalog.size.toLocaleString()} titles</span></footer>`;
  if (!state.preferencesReady) {
    app.querySelectorAll('nav button').forEach(button => button.disabled = true);
    if (state.preferences !== null || state.draft) {
      const choices = { languages: [], cinemas: [], languageMode: 'required', ...(state.draft?.filters || state.filters), genres: state.draft?.genres || state.preferences };
      for (const input of app.querySelectorAll('.seeds input')) {
        input.checked = input.type === 'radio' ? choices.languageMode === input.value : choices[input.name].includes(input.value);
        input.disabled = state.preferences !== null && state.conflictCount == null;
      }
    }
    const form = app.querySelector('.seeds');
    markChanges(form);
    if (state.conflictCount != null || state.draft) refreshChoices(form);
    else highlightOverlap(form, state.partnerFilters, state.partnerGenres);
    return;
  }
  attachSwipe();
}
function modal(title, content) {
  dialog.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${title}</h2><button class="icon-button" data-action="dismiss" aria-label="Close">${icon('close')}</button></div>${content}`;
  dialog.insertAdjacentHTML('beforeend','<div class="dialog-error" role="alert"></div>');
  if (!dialog.open) dialog.showModal();
}
function invite(created = false) {
  const host = ['localhost','127.0.0.1','::1'].includes(location.hostname) && network.length ? network[0] + (location.port ? ':' + location.port : '') : location.host;
  const url = `${location.protocol}//${host}/?room=${state.code}`;
  const title = created ? 'Room created' : state.capacity ? 'Invite your group' : 'Invite your movie buddy';
  if (state.capacity) modal(title, `<p>Share this room code or link with your group.</p><div class="invite-code">${state.code}</div><input id="invite-url" readonly value="${escape(url)}"><button class="outline" data-action="copy">Copy link</button>`);
  else modal(title, `<p>Send this link to your partner to join on this server, or take turns on this device.</p><div class="invite-code">${state.code}</div><label class="form-label" for="invite-url">Room invite link</label><div class="copy-group"><input id="invite-url" value="${escape(url)}" readonly><button class="outline" data-action="copy">${icon('copy',18)} Copy</button></div>${!state.connected && credentials.active === 0 ? '<button class="primary full" data-action="switch">Play on this device</button>' : ''}`);
  if (created) dialog.insertAdjacentHTML('beforeend','<button class="outline full" data-action="dismiss">Continue to preferences</button>');
}
function joinDialog(code = '') {
  modal('Join a movie night', `<p>Open your host's invite link or enter the room code while using the same MovieMatch server.</p><form id="join-form"><label class="form-label" for="name">Your name</label><input id="name" name="name" placeholder="Your name" maxlength="24" required><label class="form-label" for="code">Room code or invite link</label><input id="code" name="code" value="${escape(code)}" placeholder="ABC123" maxlength="2048" required><button class="primary full" type="submit">Join room ${icon('arrow',18)}</button></form>`);
}
async function vote(value) {
  const movie = selectedMovie();
  if (state.preferences === null || !movie || view !== 'discover') return;
  await task(async () => {
    const card = document.querySelector('#movie-card');
    card?.classList.add(value === 'like' ? 'leaving-right' : 'leaving-left');
    try {
      const next = await request(roomPath('vote'), { movieId: movie.id, vote: value });
      await new Promise(resolve => setTimeout(resolve, 190));
      update(next);
    } catch (error) {
      card?.classList.remove('leaving-right', 'leaving-left');
      throw error;
    }
  });
}
function attachSwipe() {
  const card = document.querySelector('#movie-card');
  if (!card) return;
  let start = null;
  card.addEventListener('pointerdown', event => {
    if (busy || event.button !== 0) return;
    start = event.clientX;
    card.setPointerCapture(event.pointerId);
    card.classList.add('dragging');
  });
  card.addEventListener('pointermove', event => {
    if (start === null) return;
    const distance = event.clientX - start;
    card.style.transform = `translateX(${distance}px) rotate(${distance / 16}deg)`;
    const stamp = card.querySelector('.swipe-stamp');
    stamp.textContent = distance > 0 ? 'LIKE' : 'PASS';
    stamp.className = 'swipe-stamp ' + (distance > 0 ? 'stamp-like' : 'stamp-pass');
    stamp.style.opacity = Math.min(1, Math.abs(distance) / 100);
  });
  function finish(event, cancelled = false) {
    if (start === null) return;
    const distance = event.clientX - start;
    start = null;
    card.classList.remove('dragging');
    card.style.transform = '';
    card.querySelector('.swipe-stamp').style.opacity = 0;
    if (!cancelled && Math.abs(distance) > 85) vote(distance > 0 ? 'like' : 'pass');
  }
  card.addEventListener('pointerup', finish);
  card.addEventListener('pointercancel', event => finish(event, true));
}
function preferences(form) {
  const data = new FormData(form);
  return { genres: [], languageMode: data.get('languageMode'), languages: data.getAll('languages'), cinemas: data.getAll('cinemas') };
}
app.addEventListener('change', event => {
  const form = event.target.closest('.seeds');
  if (!form) return;
  shareDraft(form);
  refreshChoices(form);
});
function refreshChoices(form) {
  if (state.capacity) return groupCounts(form);
  highlightOverlap(form, state.partnerFilters, state.partnerGenres);
  const filters = preferences(form);
  const movies = [...catalog.values()];
  const own = movies.filter(movie => fits(movie, filters));
  const count = own.filter(movie => fits(movie, state.partnerFilters)).length;
  const tips = form.querySelector('.preference-tips');
  tips.replaceChildren();
  if (count < 12 && state.partnerFilters) {
    const options = suggestions(movies, filters, state.partnerFilters, languages);
    if (options.length) {
      tips.innerHTML = '<strong>Ways to reach 12 shared movies</strong><p>Try a change to your choices, then confirm when ready. Your partner’s choices stay the same.</p>';
      for (const option of options) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'outline';
        button.textContent = option.label + ' · ' + option.count.toLocaleString() + ' movies';
        button.onclick = () => {
          for (const input of form.querySelectorAll('input')) {
            const value = option.patch[input.name];
            if (value !== undefined) input.checked = input.type === 'radio' ? value === input.value : value.includes(input.value);
          }
          form.querySelector('input').dispatchEvent(new Event('change', { bubbles: true }));
          form.querySelector('.primary').focus();
        };
        tips.append(button);
      }
    }
  }
  const error = own.length < 12 ? 'Your choices need at least 12 films. Broaden your language or industry selection.' : '';
  const conflict = !error && count < 12;
  form.querySelector('output').textContent = error || (conflict
    ? count + ' shared films. See suggested changes above, or confirm so either of you can revise your choices.'
    : count.toLocaleString() + ' eligible films');
  const submit = form.querySelector('.primary');
  submit.disabled = Boolean(error);
  submit.firstChild.textContent = conflict ? 'Confirm and review together ' : 'Confirm & swipe ';
}
app.addEventListener('reset', event => {
  if (!event.target.matches('.seeds')) return;
  queueMicrotask(() => {
    shareDraft(event.target);
    refreshChoices(event.target);
  });
});
app.addEventListener('submit', event => {
  event.preventDefault();
  if (event.target.matches('.stars')) {
    const rating = Number(new FormData(event.target).get('rating'));
    const movieId = state.selected;
    return task(async () => update(await request(roomPath('rate'), { movieId, rating })));
  }
  if (state.preferences !== null && state.conflictCount == null) return;
  const choices = preferences(event.target);
  task(async () => {
    await draftQueue;
    update(await request(roomPath('preferences'), choices));
    window.scrollTo(0, 0);
  });
});
document.addEventListener('click', event => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  event.preventDefault();
  const action = target.dataset.action;

  if (action === 'finish') task(async()=>update(await request(roomPath('finish'),{})));
  else if (action === 'group') groupDialog();
  else if (action === 'again') task(async()=>{
    const tokens={};
    let next;
    for (const [slot,token] of Object.entries(credentials.tokens)) {
      const result=await request(roomPath('again'),{},true,token);
      tokens[slot]=result.token;
      if (Number(slot)===credentials.active) next=result.state;
    }
    credentials={...credentials,code:next.code,tokens};
    persist();
    view='discover';
    update(next);
    window.scrollTo(0,0);
  });
  else if (action === 'group-local') groupDialog(true);
  else if (action === 'seat') task(async()=>{
    await draftQueue;
    const slot=Number(target.dataset.slot);
    const next=await request(roomPath(),undefined, true,credentials.tokens[slot]);
    credentials.active=slot;
    persist();
    update(next);
    window.scrollTo(0,0);
  });
  else if (action === 'discover' || action === 'matches') { view = action; render(); }
  else if (['like', 'pass', 'watched'].includes(action)) vote(action);
  else if (action === 'invite') invite();
  else if (action === 'edit-preferences') task(async () => {
    update(await request(roomPath('edit'), {}));
    notify('Your choices are editable. Confirm again when ready.');
  });
  else if (action === 'dismiss') dialog.close();
  else if (action === 'join') joinDialog();
  else if (action === 'start') task(async () => {
    const label = target.textContent;
    target.disabled = true;
    target.textContent = 'Creating room…';
    try {
      await createRoom();
      invite(true);
    } finally {
      target.disabled = false;
      target.textContent = label;
    }
  });
  else if (action === 'switch' && !credentials.tokens[1] && previousToken(1)) {
    modal('Who is playing?', '<p>Use the last partner profile on this browser or start a fresh one for another person.</p><button class="primary full" data-action="return-partner">Returning partner</button><button class="outline full" data-action="fresh-partner">New partner</button>');
  } else if (['switch', 'fresh-partner', 'return-partner'].includes(action)) {
    task(async () => { dialog.close(); await switchPlayer(action !== 'fresh-partner'); });
  }
  else if (action === 'undo') task(async () => { update(await request(roomPath('undo'), {})); });
  else if (action === 'choose') task(async () => { update(await request(roomPath('choose'), { movieId: target.dataset.movie })); document.querySelector('.rating-panel')?.scrollIntoView({block: 'center'}); notify('Movie picked for tonight!'); });
  else if (action === 'copy') task(async () => {
    const input = document.querySelector('#invite-url');
    if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(input.value);
    else { input.select(); if (!document.execCommand('copy')) throw new Error('Select and copy the invite link.'); }
    notify('Invite link copied');
  });
  else if (action === 'room-menu') modal('Rooms', `<p>Current room · ${state.code}</p><button class="primary full" data-action="join">Join with code</button><button class="outline full" data-action="new">Create room · 2 people</button><button class="outline full" data-action="group">New group · 3–10 people</button><button class="outline full" data-action="invite">Invite to this room</button>`);
  else if (action === 'new') modal('Create a two-person room?', '<p>You’ll get a new room code to share. This replaces the current room on this device.</p><button class="primary full" data-action="start">Create and show code</button>');
  else if (action === 'rename') modal('Edit your name', `<form id="rename-form"><label class="form-label" for="new-name">Your name</label><input id="new-name" name="name" value="${escape(state.names[state.index])}" maxlength="24" required><button class="primary full" type="submit">Save name</button></form>`);
  else if (action === 'how') modal('How MovieMatch works', `<div class="how-list"><div><strong>1. Invite your partner</strong><p>Share a room or take turns on the same device.</p></div><div><strong>2. Swipe independently</strong><p>Like, pass or mark films watched. More cards appear as needed. Your partner only sees your progress.</p></div><div><strong>3. Find your match</strong><p>Mutual likes appear first, followed by predictions based on your swipes and patterns learned from ${(modelInfo.neuralRatings || modelInfo.ratingCount).toLocaleString()} ratings by real MovieLens users.</p></div></div>`);
});
dialog.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(event.target);
  if (event.target.id === 'group-form') task(async()=>{
    const name=values.get('name');
    if (values.has('capacity')) {
      await createRoom(name,Number(values.get('capacity')),values.get('strategy'));
      return invite(true);
    }
    else {
      await draftQueue;
      const result=await request(roomPath('join'),{name},false);
      credentials.tokens[result.state.index]=result.token;
      credentials.active=result.state.index;
      persist();
      update(result.state);
    }
    dialog.close();
  });
  if (event.target.id === 'join-form') task(() => joinRoom(values.get('code').trim(), values.get('name')));
  if (event.target.id === 'rename-form') task(async () => { update(await request(roomPath('name'), { name: values.get('name') })); dialog.close(); });
});
document.addEventListener('keydown', event => {
  if (dialog.open || !state || busy || event.repeat || event.target.matches('input,textarea,button')) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); vote(event.key === 'ArrowRight' ? 'like' : 'pass'); }
});
async function initialize() {
  try {
    const [data, addresses] = await Promise.all([request('/api/catalog', undefined, false), request('/api/network', undefined, false).catch(() => ({addresses:[]}))]);
    catalog = new Map(data.movies.map(movie => [movie.id, movie]));
    languages = data.languages;
    cinemas = data.cinemas;

    modelInfo = data.modelInfo;
    network = addresses.addresses;
    try { credentials = JSON.parse(localStorage.getItem(storageKey)); } catch { credentials = null; }
    if (credentials?.tokens?.[credentials.active]) persist();
    const invited = new URLSearchParams(location.search).get('room')?.toUpperCase();
    if (credentials?.code && (!invited || invited === credentials.code)) {
      try { update(await request(roomPath())); } catch (error) { if (![401,404].includes(error.status)) throw error; credentials = null; }
    }
    if (invited && (!state || invited !== credentials?.code)) {
      app.innerHTML = '<div class="loading"><p>Your partner invited you to MovieMatch.</p><button class="primary" data-action="join">Join with code</button><button class="outline" data-action="start">Start my own room</button></div>';
      joinDialog(invited);
    } else if (!state) await createRoom();
    let polling = false, lastPoll = 0;
    setInterval(async () => {
      if (polling || busy || !state || !credentials || (state.preferencesReady && !state.canEditPreferences && Date.now()-lastPoll < 1000)) return;
      polling = true;
      lastPoll = Date.now();
      try {
        const requestedToken = activeToken();
        const previous = state;
        const next = await request(roomPath());
        if (!busy && state === previous && requestedToken === activeToken() && (next.ready || !app.querySelector('.dragging'))) update(next);
      } catch { /* Keep the last valid view during a brief disconnect. */ }
      finally { polling = false; }
    }, 500);
  } catch (error) {
    app.innerHTML = `<div class="loading"><p>${escape(error.message)}</p><button class="primary" onclick="location.reload()">Try again</button></div>`;
  }
}
initialize();
