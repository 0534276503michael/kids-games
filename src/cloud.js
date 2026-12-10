// חשבונות משפחה: התחברות, ילדים, תוצאות, ארנק מטבעות ותור אופליין (Supabase)
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { $, COLORS, MAXP, clean, show, ask, el } from './core/ui.js';
import { store } from './core/store.js';
import { beep } from './core/fx.js';

const MODE_LABEL = { build: '🔨 בנה מבוך', solve: '🏃 פתר מבוך שבנו לו', ready: '🗺️ מבוך מוכן', bonus: '⚡ בונוס מהירות', play: '🎮 שיחק' };

export const Cloud = {
  sb: null, user: null, kids: [], bests: {}, sel: new Set(), newColor: COLORS[0], flushing: false,
  handlers: {},

  init(handlers){
    this.handlers = handlers;
    try{
      // בבדיקות אוטומטיות מזריקים לקוח מדומה
      this.sb = window.__kgTestClient || createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
    }catch(e){
      $('btn-google').style.display = 'none';
      $('login-note').textContent = 'אין חיבור לאינטרנט, אפשר לשחק בלי חשבון';
      return;
    }
    this.sb.auth.onAuthStateChange((ev, session) => setTimeout(() => this.onSession(session), 0));
    window.addEventListener('online', () => this.flush());
    this.bindUI();
  },
  onSession(session){
    const u = session ? session.user : null;
    if (u){ if (!this.user || this.user.id !== u.id){ this.user = u; this.enter(); } }
    else if (this.user){ this.user = null; this.handlers.signedOut?.(); }
  },
  async signIn(){
    const redirectTo = location.origin + location.pathname;
    const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) $('login-note').textContent = 'ההתחברות לא הצליחה: ' + error.message;
  },
  async signOut(){
    const ok = await ask({ title: 'לצאת מהחשבון?', text: 'הנקודות והמטבעות שמורים, ותראו אותם כשתתחברו שוב.', ok: 'יציאה' });
    if (!ok) return;
    await this.sb.auth.signOut(); this.user = null; this.handlers.signedOut?.();
  },
  bindUI(){
    $('btn-logout').onclick = () => this.signOut();
    $('btn-addkid').onclick = () => this.addKid();
    $('new-kid').addEventListener('keydown', e => { if (e.key === 'Enter') this.addKid(); });
    $('btn-hist').onclick = () => this.history();
    $('btn-hist-back').onclick = () => this.showFamily();
    $('btn-play').onclick = () => {
      const players = this.kids.filter(k => this.sel.has(k.id)).map(k => ({ id: k.id, name: k.name, color: k.color, score: 0 }));
      if (players.length){ beep(700); this.handlers.play?.(players); }
    };
  },

  cacheKey(){ return 'kgFamily_' + this.user.id; },
  async enter(){
    const meta = this.user.user_metadata || {};
    const first = clean((meta.full_name || meta.name || this.user.email || '').split(/[ @]/)[0]);
    $('fam-title').textContent = `👨‍👩‍👧 המשפחה של ${first}`;
    const cached = store.get(this.cacheKey(), null);
    if (cached){ this.kids = cached.kids || []; this.bests = cached.bests || {}; }
    this.showFamily();
    await this.flush();
    await this.load();
  },
  showFamily(){ this.renderFamily(); show('s-family'); },

  async load(){
    try{
      const [k, st, bs, w] = await Promise.all([
        this.sb.from('kids').select('id,name,color,created_at').order('created_at'),
        this.sb.from('kid_stats').select('id,total,games'),
        this.sb.from('kid_bests').select('kid_id,maze_size,best'),
        this.sb.from('kid_wallet').select('kid_id,coins')
      ]);
      const err = k.error || st.error || bs.error || w.error;
      if (err) throw err;
      const stat = Object.fromEntries(st.data.map(x => [x.id, x]));
      const coins = Object.fromEntries(w.data.map(x => [x.kid_id, x.coins]));
      const pending = this.queue();
      this.kids = k.data.map(x => {
        const extra = pending.filter(q => q.kid_id === x.id);
        return { id: x.id, name: clean(x.name), color: x.color, coins: coins[x.id] || 0,
          total: (stat[x.id]?.total || 0) + extra.reduce((a, q) => a + q.points, 0),
          games: (stat[x.id]?.games || 0) + extra.filter(q => q.mode !== 'build' && q.mode !== 'bonus').length };
      });
      this.bests = {};
      bs.data.forEach(b => { (this.bests[b.kid_id] = this.bests[b.kid_id] || {})[b.maze_size] = b.best; });
      this.saveCache(); this.renderFamily();
      this.handlers.updated?.();
      if ($('sync-note').textContent.startsWith('📴')) $('sync-note').textContent = '';
    }catch(e){
      $('sync-note').textContent = '📴 אין חיבור כרגע. מוצגים הנתונים האחרונים שנשמרו במכשיר.';
    }
  },
  saveCache(){ if (this.user) store.set(this.cacheKey(), { kids: this.kids, bests: this.bests }); },
  kid(id){ return this.kids.find(k => k.id === id); },

  renderFamily(){
    const box = $('kids'); box.innerHTML = '';
    this.sel = new Set([...this.sel].filter(id => this.kids.some(k => k.id === id)));
    this.kids.forEach(k => {
      const on = this.sel.has(k.id);
      const bests = this.bests[k.id] || {}, top = Object.keys(bests).map(Number).sort((a, b) => b - a)[0];
      const stat = `⭐ ${k.total} נקודות\n🪙 ${k.coins || 0} מטבעות\n🎮 ${k.games} משחקים` + (top ? `\n🏅 שיא מבוך ${top}×${top}: ${bests[top]}` : '');
      const card = el('div', { class: 'kid' + (on ? ' sel' : '') },
        el('div', { class: 'kname' }, k.name),
        el('div', { class: 'kstat' }, stat),
        el('div', { class: 'kact' },
          el('button', { class: 'ghost', title: 'שינוי שם', 'aria-label': 'שינוי שם', onclick: e => { e.stopPropagation(); this.rename(k); } }, '✏️'),
          el('button', { class: 'ghost', title: 'מחיקה', 'aria-label': 'מחיקה', onclick: e => { e.stopPropagation(); this.remove(k); } }, '🗑️')),
        el('div', { class: 'tick' }, on ? '✔️' : ''));
      card.style.setProperty('--c', k.color);
      card.onclick = () => {
        if (this.sel.has(k.id)) this.sel.delete(k.id);
        else if (this.sel.size >= MAXP){ beep(150, .1, 'sawtooth'); return; }
        else this.sel.add(k.id);
        beep(600); this.renderFamily();
      };
      box.appendChild(card);
    });
    $('kids-empty').textContent = this.kids.length ? '' : 'עוד אין ילדים. הוסיפו את הילד הראשון כאן למטה 👇';
    $('btn-play').disabled = !this.sel.size;
    $('btn-play').textContent = this.sel.size > 1 ? `🌍 לעולם המשחקים (${this.sel.size})` : '🌍 לעולם המשחקים';
    const used = new Set(this.kids.map(k => k.color));
    if (used.has(this.newColor)) this.newColor = COLORS.find(c => !used.has(c)) || COLORS[this.kids.length % COLORS.length];
    const cp = $('color-pick'); cp.innerHTML = '';
    COLORS.forEach(c => cp.appendChild(el('button', { class: 'cdot' + (c === this.newColor ? ' sel' : ''), style: { background: c }, 'aria-label': 'צבע',
      onclick: () => { this.newColor = c; this.renderFamily(); } })));
    const q = this.queue().length;
    if (q) $('sync-note').textContent = `⏳ ${q} תוצאות ממתינות לסנכרון, יישלחו כשיהיה אינטרנט`;
    else if ($('sync-note').textContent.startsWith('⏳')) $('sync-note').textContent = '';
  },
  async addKid(){
    const name = clean($('new-kid').value);
    if (!name){ $('new-kid').focus(); return; }
    $('btn-addkid').disabled = true;
    const { data, error } = await this.sb.from('kids').insert({ name, color: this.newColor }).select('id,name,color').single();
    $('btn-addkid').disabled = false;
    if (error){ await ask({ title: 'לא הצלחנו להוסיף', text: 'צריך חיבור לאינטרנט כדי להוסיף ילד. נסו שוב בעוד רגע.' }); return; }
    this.kids.push({ id: data.id, name: clean(data.name), color: data.color, total: 0, games: 0, coins: 0 });
    this.sel.add(data.id); $('new-kid').value = ''; beep(800);
    this.saveCache(); this.renderFamily();
  },
  async rename(k){
    const v = await ask({ title: 'שינוי שם', input: k.name, ok: 'שמירה' });
    const name = clean(v); if (!name || name === k.name) return;
    const { error } = await this.sb.from('kids').update({ name }).eq('id', k.id);
    if (error){ await ask({ title: 'השינוי לא נשמר', text: 'בדקו את החיבור לאינטרנט ונסו שוב.' }); return; }
    k.name = name; this.saveCache(); this.renderFamily();
  },
  async remove(k){
    const ok = await ask({ title: `למחוק את ${k.name}?`, text: `כל ${k.total} הנקודות, ${k.coins || 0} המטבעות, השיאים וההיסטוריה של ${k.name} יימחקו, ואי אפשר לשחזר אותם.`, ok: 'מחיקה' });
    if (!ok) return;
    const { error } = await this.sb.from('kids').delete().eq('id', k.id);
    if (error){ await ask({ title: 'המחיקה לא הצליחה', text: 'בדקו את החיבור לאינטרנט ונסו שוב.' }); return; }
    this.kids = this.kids.filter(x => x.id !== k.id); this.sel.delete(k.id);
    this.saveCache(); this.renderFamily();
  },

  // תור התוצאות נשמר במכשיר, כך ששום נקודה לא הולכת לאיבוד גם בלי אינטרנט.
  // את המטבעות מחשב השרת כשהתוצאה מגיעה אליו.
  queue(){ return this.user ? store.get('kgQueue_' + this.user.id, []) : []; },
  setQueue(q){ store.set('kgQueue_' + this.user.id, q); },
  record(entry){
    if (!this.user) return;
    const q = this.queue(); q.push(entry); this.setQueue(q);
    const k = this.kid(entry.kid_id);
    if (k){ k.total += entry.points; if (entry.mode !== 'build' && entry.mode !== 'bonus') k.games++; this.saveCache(); }
    this.flush();
  },
  async flush(){
    if (!this.sb || !this.user || this.flushing) return;
    const q = this.queue(); if (!q.length) return;
    this.flushing = true;
    let sent = false;
    try{
      const known = new Set(this.kids.map(k => k.id));
      const batch = q.slice(0, 200);
      const { error } = await this.sb.from('results').insert(batch);
      if (!error){ this.setQueue(this.queue().slice(batch.length)); sent = true; }
      else if (error.code === '23503' || error.code === '42501'){
        // תוצאות של ילד שנמחק בינתיים: מוותרים עליהן
        this.setQueue(this.queue().filter(x => known.has(x.kid_id)));
      }
    }catch(e){}
    this.flushing = false;
    if (sent) await this.refreshWallet();
    if ($('s-family').classList.contains('active')) this.renderFamily();
    if (this.queue().length && navigator.onLine) setTimeout(() => this.flush(), 15000);
  },
  async refreshWallet(){
    try{
      const { data, error } = await this.sb.from('kid_wallet').select('kid_id,coins');
      if (error) return;
      data.forEach(w => { const k = this.kid(w.kid_id); if (k) k.coins = w.coins; });
      this.saveCache(); this.handlers.updated?.();
    }catch(e){}
  },
  best(kidId, key){ return (this.bests[kidId] || {})[key] || 0; },
  setBest(kidId, key, pts){ (this.bests[kidId] = this.bests[kidId] || {})[key] = pts; this.saveCache(); },

  async history(){
    const box = $('hist'); box.textContent = 'טוען…'; show('s-history');
    const [r, c] = await Promise.all([
      this.sb.from('results').select('id,created_at,game,mode,points,maze_size,solved,kid_id').order('created_at', { ascending: false }).limit(100),
      this.sb.from('coin_ledger').select('result_id,amount').not('result_id', 'is', null).order('created_at', { ascending: false }).limit(200)
    ]);
    box.innerHTML = '';
    if (r.error){ box.textContent = 'אין חיבור כרגע, נסו שוב כשיהיה אינטרנט.'; return; }
    if (!r.data.length){ box.textContent = 'עוד לא שיחקו. זה הזמן להתחיל! 🚀'; return; }
    const coinsFor = Object.fromEntries((c.data || []).map(x => [x.result_id, x.amount]));
    const fmt = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
    r.data.forEach(x => {
      const k = this.kid(x.kid_id) || { name: '?', color: '#fff' };
      const what = (MODE_LABEL[x.mode] || x.mode) + (x.solved === true ? ' ✔️' : x.solved === false ? ' ✖️' : '');
      const where = x.maze_size ? ` · מבוך ${x.maze_size}×${x.maze_size}` : '';
      const coin = coinsFor[x.id] ? ` · 🪙 +${coinsFor[x.id]}` : '';
      box.appendChild(el('div', { class: 'hrow' },
        el('div', {}, el('b', { style: { color: k.color } }, k.name), ' · ' + what),
        el('div', { class: 'hp' }, '+' + x.points),
        el('div', { class: 'hm' }, fmt.format(new Date(x.created_at)) + where + coin)));
    });
  }
};
