// שכבת הנתונים: התחברות, משפחה ותפקיד, ילדים, תוצאות, מטבעות, חנות ותור אופליין (Supabase).
// המסכים נמצאים ב-family-ui.js; כאן אין עיצוב, רק נתונים.
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { clean } from './core/ui.js';
import { store } from './core/store.js';
import { AppSettings } from './app-settings.js';

const msg = e => (e && (e.message || e.error_description)) || 'משהו השתבש. נסו שוב בעוד רגע.';

export const Cloud = {
  sb: null, user: null, member: null, isAdmin: false,
  kids: [], items: [], owned: {}, bests: {}, tasks: [], limits: {}, daily: {}, places: {},
  flushing: false, claiming: false, fresh: false, handlers: {},

  // ---------- התחברות ----------
  init(handlers){
    this.handlers = handlers;
    // אחרי חזרה מ-Google הכתובת מכילה קוד התחברות: זו התחברות טרייה של הורה
    this.fresh = /access_token|[?&]code=/.test(location.hash + location.search);
    try{
      this.sb = window.__kgTestClient || createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, detectSessionInUrl: true } });
    }catch(e){ handlers.offline?.(); return; }
    AppSettings.load(this.sb);
    const start = this.fresh ? 'pending' : this.quickStart();
    this.sb.auth.onAuthStateChange((ev, session) => setTimeout(() => this.onSession(ev, session), 0));
    window.addEventListener('online', () => this.flush());
    return start;
  },
  // כניסה מיידית: אם במכשיר שמור חיבור ומשפחה, מציגים מיד מהזיכרון ומאמתים מול השרת ברקע
  quickStart(){
    try{
      const ref = new URL(SUPABASE_URL).hostname.split('.')[0];
      const raw = window.__kgTestClient ? window.__kgTestToken : localStorage.getItem(`sb-${ref}-auth-token`);
      if (!raw) return 'none';
      const uid = JSON.parse(raw)?.user?.id;
      const m = uid && store.get('kgMember_' + uid, null);
      if (!m) return 'pending';
      this.user = { id: uid }; this.member = m; this.isAdmin = !!store.get('kgAdmin_' + uid, false);
      this.loadCache(); this.quick = true;
      return 'ready';
    }catch(e){ return 'none'; }
  },
  async onSession(ev, session){
    if (this.claiming) return;            // באמצע כניסת ילד: מטפלים בזה ב-kidLogin
    const u = session ? session.user : null;
    if (!u){ const had = !!this.user; this.user = null; this.member = null; this.isAdmin = false; this.handlers.signedOut?.(had ? null : 'start'); return; }
    if (this.quick && this.user && this.user.id === u.id){ this.quick = false; this.user = u; return this.resolveMember(true); }
    this.quick = false;
    if (this.user && this.user.id === u.id && this.member) return; // רענון טוקן
    this.user = u;
    await this.resolveMember();
  },
  async resolveMember(silent = false){
    const before = this.member;
    const { data, error } = await this.sb.rpc('my_membership');
    if (error){
      const cached = store.get('kgMember_' + this.user.id, null);
      if (cached){ this.member = cached; this.loadCache(); if (!silent) this.handlers.ready?.(false); return; }
      this.handlers.offline?.(); return;
    }
    const m = (data && data[0]) || null;
    if (!m){
      if (this.user.is_anonymous){ await this.sb.auth.signOut(); this.user = null; this.handlers.signedOut?.('kidRemoved'); }
      else this.handlers.noFamily?.();
      return;
    }
    this.member = { ...m, family_name: clean(m.family_name) };
    if (m.role === 'parent'){ const a = await this.sb.rpc('is_app_admin'); this.isAdmin = !a.error && a.data === true; }
    else this.isAdmin = false;
    store.set('kgMember_' + this.user.id, this.member);
    store.set('kgAdmin_' + this.user.id, this.isAdmin);
    this.loadCache();
    const fresh = this.fresh; this.fresh = false;
    // כבר הוצג מהזיכרון: מחליפים מסך רק אם משהו מהותי השתנה (תפקיד, ילד, משפחה)
    const same = silent && before && before.family_id === m.family_id && before.role === m.role && before.kid_id === m.kid_id;
    if (same) this.handlers.updated?.(true); else this.handlers.ready?.(fresh);
    await this.flush();
    await this.load();
  },
  get isParent(){ return this.member?.role === 'parent'; },
  get isKidDevice(){ return this.member?.role === 'kid'; },

  async signIn(){
    const redirectTo = location.origin + location.pathname;
    // select_account: גוגל תמיד שואל באיזה חשבון להתחבר (כדי שאפשר יהיה להחליף חשבון)
    const { error } = await this.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, queryParams: { prompt: 'select_account' } } });
    return error ? msg(error) : null;
  },
  async signOut(){
    if (this.isKidDevice) await this.sb.rpc('leave_family_as_kid');
    await this.sb.auth.signOut();
    this.user = null; this.member = null; this.isAdmin = false;
  },

  // ---------- משפחה ----------
  async createFamily(name){
    const { error } = await this.sb.rpc('create_family', { fname: name });
    if (error) return msg(error);
    await this.resolveMember(); return null;
  },
  async joinFamily(code){
    const { error } = await this.sb.rpc('join_family', { invite: code });
    if (error) return msg(error);
    await this.resolveMember(); return null;
  },
  async invite(){
    const { data, error } = await this.sb.rpc('create_parent_invite');
    return error ? { error: msg(error) } : { code: data };
  },
  async verifyPin(pin){
    const { data, error } = await this.sb.rpc('verify_parent_pin', { pin });
    if (error) return msg(error);
    return data ? null : 'הקוד לא נכון';
  },
  async setPin(newPin, oldPin){
    const { error } = await this.sb.rpc('set_parent_pin', { new_pin: newPin, old_pin: oldPin || null });
    if (error) return msg(error);
    this.member.has_parent_pin = true; store.set('kgMember_' + this.user.id, this.member);
    return null;
  },

  // ---------- כניסת ילד ממכשיר משלו ----------
  async familyKids(code){
    const { data, error } = await this.sb.rpc('family_kids_by_code', { fcode: code });
    if (error) return { error: msg(error) };
    if (!data.length) return { error: 'לא מצאנו משפחה עם הקוד הזה' };
    return { kids: data.map(k => ({ ...k, name: clean(k.name) })) };
  },
  async kidLogin(code, kidId, pass){
    this.claiming = true;
    try{
      const { error: e1 } = await this.sb.auth.signInAnonymously();
      if (e1) return msg(e1);
      const { error } = await this.sb.rpc('kid_claim', { fcode: code, k: kidId, pass: pass || '' });
      if (error){ await this.sb.auth.signOut(); return msg(error); }
      const { data } = await this.sb.auth.getUser();
      this.user = data.user;
    } finally { this.claiming = false; }
    await this.resolveMember();
    return null;
  },

  // ---------- טעינה ----------
  cacheKey(){ return 'kgFamily_' + this.member.family_id; },
  loadCache(){
    const c = store.get(this.cacheKey(), null);
    if (c){ this.kids = c.kids || []; this.bests = c.bests || {}; this.items = c.items || []; this.owned = c.owned || {}; this.tasks = c.tasks || []; this.limits = c.limits || {}; this.daily = c.daily || {}; this.places = c.places || {}; }
  },
  saveCache(){ if (this.member) store.set(this.cacheKey(), { kids: this.kids, bests: this.bests, items: this.items, owned: this.owned, tasks: this.tasks, limits: this.limits, daily: this.daily, places: this.places }); },
  async load(){
    try{
      const [k, st, bs, w, it, own] = await Promise.all([
        this.sb.from('kids').select('id,name,color,avatar,has_password,created_at').order('created_at'),
        this.sb.from('kid_stats').select('id,total,games'),
        this.sb.from('kid_bests').select('kid_id,maze_size,best'),
        this.sb.from('kid_wallet').select('kid_id,coins'),
        this.sb.from('shop_items').select('id,category,name,icon,style,price,sort,active,requires').order('sort'),
        this.sb.from('kid_items').select('kid_id,item_id')
      ]);
      const err = k.error || st.error || bs.error || w.error || it.error || own.error;
      if (err) throw err;
      const stat = Object.fromEntries(st.data.map(x => [x.id, x]));
      const coins = Object.fromEntries(w.data.map(x => [x.kid_id, x.coins]));
      const pending = this.queue();
      this.kids = k.data.map(x => {
        const extra = pending.filter(q => q.kid_id === x.id);
        return { id: x.id, name: clean(x.name), color: x.color, avatar: x.avatar || {}, has_password: x.has_password, coins: coins[x.id] || 0,
          total: (stat[x.id]?.total || 0) + extra.reduce((a, q) => a + q.points, 0),
          games: (stat[x.id]?.games || 0) + extra.filter(q => q.mode === 'solve' || q.mode === 'ready').length };
      });
      this.bests = {};
      bs.data.forEach(b => { (this.bests[b.kid_id] = this.bests[b.kid_id] || {})[b.maze_size] = b.best; });
      this.items = it.data;
      this.owned = {};
      own.data.forEach(o => (this.owned[o.kid_id] = this.owned[o.kid_id] || []).push(o.item_id));
      await this.loadExtras();
      this.saveCache();
      this.handlers.updated?.(true);
    }catch(e){
      this.handlers.updated?.(false);
    }
  },
  // משימות והגבלות זמן (אם הטבלאות עוד לא קיימות בשרת, פשוט אין)
  async loadExtras(){
    try{
      const [t, l, gb, dy] = await Promise.all([
        this.sb.from('kid_task_status').select('id,kid_id,game,goal,target,reward,repeat,note,created_at,progress,done').order('created_at'),
        this.sb.from('kid_limits').select('kid_id,daily_minutes,session_minutes,break_minutes'),
        this.sb.from('kid_game_bests').select('kid_id,game,best_key,best'),
        this.sb.from('kid_daily').select('kid_id,streak,played_today,games_today,daily_done')
      ]);
      if (!t.error) this.tasks = t.data;
      if (!l.error) this.limits = Object.fromEntries(l.data.map(x => [x.kid_id, x]));
      // שיאים של כל המשחקים (חוץ מהמבוך, שיש לו תצוגה משלו)
      if (!gb.error) gb.data.forEach(b => { const m = (this.bests[b.kid_id] = this.bests[b.kid_id] || {}), key = `${b.game}:${b.best_key}`; m[key] = Math.max(m[key] || 0, b.best); });
      if (!dy.error) this.daily = Object.fromEntries(dy.data.map(x => [x.kid_id, x]));
    }catch(e){}
  },
  tasksOf(kidId){ return this.tasks.filter(t => t.kid_id === kidId); },
  hasLimits(kidId){ const l = this.limits[kidId]; return !!(l && (l.daily_minutes || l.session_minutes)); },
  kid(id){ return this.kids.find(k => k.id === id); },
  // ילד מהמשפחה או ממשפחה חברה
  anyKid(id){ return this.kid(id) || this.friends.kids.find(k => k.id === id); },
  familyName(fid){ return this.friends.families.find(f => f.id === fid)?.name || ''; },
  owns(kidId, itemId){ return (this.owned[kidId] || this.friends.owned[kidId] || []).includes(itemId); },

  // ---------- פעולות הורים ----------
  async addKid(name, color){
    const { data, error } = await this.sb.from('kids').insert({ name: clean(name), color }).select('id,name,color,avatar,has_password').single();
    if (error) return msg(error);
    this.kids.push({ ...data, name: clean(data.name), avatar: data.avatar || {}, total: 0, games: 0, coins: 0 });
    this.saveCache(); return null;
  },
  async renameKid(k, name){
    const { error } = await this.sb.from('kids').update({ name: clean(name) }).eq('id', k.id);
    if (error) return msg(error);
    k.name = clean(name); this.saveCache(); return null;
  },
  async removeKid(k){
    const { error } = await this.sb.from('kids').delete().eq('id', k.id);
    if (error) return msg(error);
    this.kids = this.kids.filter(x => x.id !== k.id); this.saveCache(); return null;
  },
  async setKidPassword(k, pass){
    const { error } = await this.sb.rpc('set_kid_password', { k: k.id, pass: pass || '' });
    if (error) return msg(error);
    k.has_password = !!pass; this.saveCache(); return null;
  },
  async adjust(k, points, coins, why){
    const { error } = await this.sb.rpc('parent_adjust', { k: k.id, points_delta: points, coins_delta: coins, why: why || null });
    if (error) return msg(error);
    await this.load(); return null;
  },

  // ---------- משימות וזמן ----------
  async addTask(k, t){
    const { error } = await this.sb.rpc('add_kid_task', { k: k.id, g: t.game, gl: t.goal, tgt: t.target, rew: t.reward, rep: t.repeat, nt: t.note || null });
    if (error) return msg(error);
    await this.loadExtras(); this.saveCache(); return null;
  },
  async deleteTask(id){
    const { error } = await this.sb.rpc('delete_kid_task', { task: id });
    if (error) return msg(error);
    this.tasks = this.tasks.filter(t => t.id !== id); this.saveCache(); return null;
  },
  async setLimits(k, daily, sess, brk){
    const { error } = await this.sb.rpc('set_kid_limits', { k: k.id, daily, sess, brk });
    if (error) return msg(error);
    this.limits[k.id] = { kid_id: k.id, daily_minutes: daily, session_minutes: sess, break_minutes: brk }; this.saveCache(); return null;
  },
  async giveTime(k, minutes){
    const { data, error } = await this.sb.rpc('give_play_time', { k: k.id, minutes });
    return error ? { error: msg(error) } : { status: data };
  },
  // מצב הזמן של ילד. בלי חיבור: לא חוסמים (null)
  async playStatus(kidId){
    if (!this.hasLimits(kidId)) return null;
    try{ const { data, error } = await this.sb.rpc('play_status', { k: kidId }); return error ? null : data; }catch(e){ return null; }
  },
  async playTick(kidId, secs){
    try{ const { data, error } = await this.sb.rpc('play_tick', { k: kidId, seconds_played: secs }); return error ? null : data; }catch(e){ return null; }
  },

  // ---------- ילדים ----------
  async checkKidPassword(k, pass){
    const { data, error } = await this.sb.rpc('check_kid_password', { k: k.id, pass });
    if (error) return msg(error);
    return data ? null : 'הסיסמה לא נכונה';
  },
  async buy(k, item){
    const { data, error } = await this.sb.rpc('buy_item', { k: k.id, item: item.id });
    if (error) return msg(error);
    k.coins = data; (this.owned[k.id] = this.owned[k.id] || []).push(item.id);
    this.saveCache(); return null;
  },
  async setBase(k, base){
    const { data, error } = await this.sb.rpc('set_avatar_base', { k: k.id, b: base });
    if (error) return msg(error);
    k.avatar = data || {}; this.saveCache(); return null;
  },
  async setLook(k, look){
    const { data, error } = await this.sb.rpc('set_avatar_look', { k: k.id, lk: look });
    if (error) return msg(error);
    k.avatar = data || {}; this.saveCache(); this.handlers.updated?.(true); return null;
  },
  // העולם האישי
  async loadPlaces(){
    try{
      const { data, error } = await this.sb.from('kid_place').select('kid_id,layout');
      if (!error){ this.places = Object.fromEntries(data.map(p => [p.kid_id, p.layout || {}])); this.saveCache(); }
    }catch(e){}
  },
  placeOf(kidId){ return this.places[kidId] || this.friends.places[kidId] || null; },
  // משפחות חברות: הילדים, מה יש להם והסידור של העולם שלהם (רק מה שצריך לביקור)
  friends: { families: [], kids: [], owned: {}, places: {}, locked: [] },
  async loadFriends(){
    try{
      const { data, error } = await this.sb.rpc('friend_world');
      if (!error && data) this.friends = { families: data.families || [], kids: (data.kids || []).map(k => ({ ...k, name: clean(k.name), avatar: k.avatar || {} })), owned: data.owned || {}, places: data.places || {}, locked: data.locked || [] };
    }catch(e){}
  },
  isLocked(kidId){ return this.gateCodes.has(kidId) || this.friends.locked.includes(kidId); },
  async friendCode(){
    const { data, error } = await this.sb.rpc('create_friend_code');
    return error ? { error: msg(error) } : { code: data };
  },
  async addFriend(code){
    const { data, error } = await this.sb.rpc('add_friend_family', { code });
    if (error) return { error: msg(error) };
    await this.loadFriends(); return { name: data };
  },
  async removeFriend(fid){
    const { error } = await this.sb.rpc('remove_friend_family', { fid });
    if (error) return msg(error);
    await this.loadFriends(); return null;
  },
  // ערוץ חי של המשפחה (Supabase Realtime): מי נמצא איפה בעולמות, בזמן אמת.
  // מבקרים ממשפחה חברה מצטרפים לערוץ של המשפחה שבעולם שלה הם נמצאים
  live: {
    ch: null, fam: null, cbs: new Set(),
    join(cb, famId){
      const C = Cloud; this.cbs.clear(); this.cbs.add(cb);
      const fam = famId || C.member?.family_id; if (!fam || !C.sb?.channel) return;
      if (this.ch && this.fam === fam) return;
      try{ this.ch?.unsubscribe(); }catch(e){}
      this.fam = fam;
      this.ch = C.sb.channel('fam-' + fam, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'pose' }, ({ payload }) => this.cbs.forEach(f => f(payload)))
        .subscribe();
    },
    send(msg){ try{ this.ch?.send({ type: 'broadcast', event: 'pose', payload: msg }); }catch(e){} }
  },
  // העיר: ערוץ אחד לכל המשפחות
  city: {
    ch: null, cb: null, world: 'main',   // world: באיזו עיר אני (העיר הישנה או עיר העתיד). רואים רק מי שבאותה עיר
    join(cb){
      this.cb = cb; if (this.ch || !Cloud.sb?.channel) return;
      try{ this.ch = Cloud.sb.channel('city-1', { config: { broadcast: { self: false } } }).on('broadcast', { event: 'c' }, ({ payload }) => { if ((payload?.w || 'main') === this.world) this.cb?.(payload); }).subscribe(); }catch(e){}
    },
    send(m){ try{ this.ch?.send({ type: 'broadcast', event: 'c', payload: { ...m, w: this.world } }); }catch(e){} },
    leave(){ try{ this.ch?.unsubscribe(); }catch(e){} this.ch = null; this.cb = null; }
  },
  async jobDone(k, job){
    try{
      const { data, error } = await this.sb.rpc('city_job_done', { k: k.id, job });
      if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins;
      this.saveCache(); return data || { paid: 0 };
    }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // משימת אי המטמון
  async questGet(k){ try{ const { data } = await this.sb.rpc('quest_get', { k: k.id }); return data || { step: 0 }; }catch(e){ return { step: 0 }; } },
  async questStep(k, to, answer = null){
    try{ const { data, error } = await this.sb.rpc('quest_step', { k: k.id, to_step: to, answer }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; }
  },
  async claimTreasure(k){
    try{ const { data, error } = await this.sb.rpc('claim_treasure', { k: k.id }); if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins; this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // המשימות של עיר העתיד (4 משימות, מנגנון אחד)
  async futGet(k){ try{ const { data } = await this.sb.rpc('fut_get', { k: k.id }); return data || { m: {} }; }catch(e){ return { m: {} }; } },
  async futStep(k, m, to, answer = null){ try{ const { data, error } = await this.sb.rpc('fut_step', { k: k.id, mi: m, to_step: to, answer }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; } },
  async futClaim(k, m){
    try{ const { data, error } = await this.sb.rpc('fut_claim', { k: k.id, mi: m }); if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins;
      if (data?.gift && !this.owns(k.id, data.gift)) (this.owned[k.id] = this.owned[k.id] || []).push(data.gift);
      this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // המשימות של המערב הפרוע (מנגנון אחד)
  async westGet(k){ try{ const { data } = await this.sb.rpc('west_get', { k: k.id }); return data || { m: {} }; }catch(e){ return { m: {} }; } },
  async westStart(k, m){ try{ const { data, error } = await this.sb.rpc('west_start', { k: k.id, mi: m }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; } },
  async westClaim(k, m){
    try{ const { data, error } = await this.sb.rpc('west_claim', { k: k.id, mi: m }); if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins;
      this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // המשימה הרביעית (הלונה פארק)
  async lunaGet(k){ try{ const { data } = await this.sb.rpc('luna_get', { k: k.id }); return data || { step: 0 }; }catch(e){ return { step: 0 }; } },
  async lunaStep(k, to){ try{ const { data, error } = await this.sb.rpc('luna_step', { k: k.id, to_step: to }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; } },
  async lunaClaim(k){
    try{ const { data, error } = await this.sb.rpc('luna_claim', { k: k.id }); if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins; this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // המשימה השלישית (הכתר)
  async heistGet(k){ try{ const { data } = await this.sb.rpc('heist_get', { k: k.id }); return data || { step: 0 }; }catch(e){ return { step: 0 }; } },
  async heistStep(k, to){ try{ const { data, error } = await this.sb.rpc('heist_step', { k: k.id, to_step: to }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; } },
  async heistClaim(k){
    try{ const { data, error } = await this.sb.rpc('heist_claim', { k: k.id }); if (error) return { error: msg(error) };
      if (data?.gift){ (this.owned[k.id] = this.owned[k.id] || []).push(data.gift); }
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins; this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // המשימה של בִּיפּ
  async missionGet(k){ try{ const { data } = await this.sb.rpc('mission_get', { k: k.id }); return data || { step: 0 }; }catch(e){ return { step: 0 }; } },
  async missionStep(k, to, answer = null){
    try{ const { data, error } = await this.sb.rpc('mission_step', { k: k.id, to_step: to, answer }); return error ? { ok: false, error: msg(error) } : data; }catch(e){ return { ok: false, error: 'אין חיבור לאינטרנט' }; }
  },
  async missionClaim(k){
    try{ const { data, error } = await this.sb.rpc('mission_claim', { k: k.id }); if (error) return { error: msg(error) };
      if (data?.coins !== undefined && data.coins !== null) k.coins = data.coins; this.saveCache(); return data; }catch(e){ return { error: 'אין חיבור לאינטרנט' }; }
  },
  // שערים בין העולמות: למי יש קוד, בדיקת קוד, וקביעת קוד
  gateCodes: new Set(),
  async loadGates(){
    try{ const { data, error } = await this.sb.rpc('gates_with_code'); if (!error) this.gateCodes = new Set((data || []).map(x => typeof x === 'string' ? x : x.gates_with_code)); }catch(e){}
  },
  async openGate(target, code){
    try{ const { data, error } = await this.sb.rpc('open_gate', { target, code }); return !error && data === true; }catch(e){ return false; }
  },
  async setGateCode(k, code){
    const { error } = await this.sb.rpc('set_gate_code', { k: k.id, code });
    if (error) return msg(error);
    if (code) this.gateCodes.add(k.id); else this.gateCodes.delete(k.id); return null;
  },
  async savePlace(k, layout){
    const { error } = await this.sb.rpc('save_place', { k: k.id, lay: layout });
    if (error) return msg(error);
    this.places[k.id] = JSON.parse(JSON.stringify(layout)); this.saveCache(); return null;
  },
  async week(){
    const { data, error } = await this.sb.rpc('family_week');
    return error ? { error: msg(error) } : { data: data || {} };
  },
  async equip(k, cat, itemId){
    const { data, error } = await this.sb.rpc('equip_item', { k: k.id, cat, item: itemId });
    if (error) return msg(error);
    k.avatar = data || {}; this.saveCache(); return null;
  },

  // ---------- תוצאות: נשמרות קודם במכשיר, כך ששום נקודה לא הולכת לאיבוד ----------
  queue(){ return this.user ? store.get('kgQueue_' + this.user.id, []) : []; },
  setQueue(q){ store.set('kgQueue_' + this.user.id, q); },
  record(entry){
    if (!this.user) return;
    const q = this.queue(); q.push(entry); this.setQueue(q);
    const k = this.kid(entry.kid_id);
    if (k){ k.total += entry.points; if (entry.mode === 'solve' || entry.mode === 'ready') k.games++; this.saveCache(); }
    this.flush();
  },
  async flush(){
    if (!this.sb || !this.user || !this.member || this.flushing) return;
    const q = this.queue(); if (!q.length) return;
    this.flushing = true;
    let sent = false;
    try{
      const known = new Set(this.kids.map(k => k.id));
      const batch = q.slice(0, 200);
      let { error } = await this.sb.from('results').insert(batch);
      // שרת שעוד לא מכיר את עמודת השיא: שולחים בלעדיה
      if (error && /best_key/.test(error.message || '')) ({ error } = await this.sb.from('results').insert(batch.map(({ best_key, ...x }) => x)));
      if (!error){ this.setQueue(this.queue().slice(batch.length)); sent = true; }
      else if (error.code === '23503' || error.code === '42501'){
        // תוצאות של ילד שנמחק בינתיים או שאין הרשאה אליו: מוותרים עליהן
        this.setQueue(this.queue().filter(x => known.has(x.kid_id) && (this.isParent || x.kid_id === this.member.kid_id)));
      }
    }catch(e){}
    this.flushing = false;
    if (sent){
      const before = Object.fromEntries(this.kids.map(k => [k.id, k.coins || 0]));
      const doneBefore = new Set(this.tasks.filter(t => t.done).map(t => t.id));
      await this.refreshWallet();
      await this.loadExtras(); this.saveCache();
      const coins = {};
      this.kids.forEach(k => { const d = (k.coins || 0) - (before[k.id] ?? (k.coins || 0)); if (d > 0) coins[k.id] = d; });
      const tasks = this.tasks.filter(t => t.done && !doneBefore.has(t.id));
      if (Object.keys(coins).length || tasks.length) this.handlers.reward?.({ coins, tasks });
    }
    this.handlers.updated?.(true);
    if (this.queue().length && navigator.onLine) setTimeout(() => this.flush(), 15000);
  },
  async refreshWallet(){
    try{
      const { data, error } = await this.sb.from('kid_wallet').select('kid_id,coins');
      if (error) return;
      data.forEach(w => { const k = this.kid(w.kid_id); if (k) k.coins = w.coins; });
      this.saveCache();
    }catch(e){}
  },
  best(kidId, key){ return (this.bests[kidId] || {})[key] || 0; },
  setBest(kidId, key, pts){ (this.bests[kidId] = this.bests[kidId] || {})[key] = pts; this.saveCache(); },

  // היסטוריה: תוצאות משחקים + תנועות מטבעות שלא קשורות למשחק (קניות, עריכות הורים)
  async history(kidId){
    let r = this.sb.from('results').select('id,created_at,game,mode,points,maze_size,solved,kid_id,note').order('created_at', { ascending: false }).limit(100);
    let c = this.sb.from('coin_ledger').select('result_id,amount,reason,note,kid_id,created_at').order('created_at', { ascending: false }).limit(300);
    if (kidId){ r = r.eq('kid_id', kidId); c = c.eq('kid_id', kidId); }
    const [res, led] = await Promise.all([r, c]);
    if (res.error) return { error: 'אין חיבור כרגע, נסו שוב כשיהיה אינטרנט.' };
    const ledger = led.data || [];
    const coinsFor = Object.fromEntries(ledger.filter(x => x.result_id).map(x => [x.result_id, x.amount]));
    const rows = res.data.map(x => ({ ...x, coins: coinsFor[x.id] || 0, kind: 'result' }))
      .concat(ledger.filter(x => !x.result_id).map(x => ({ ...x, kind: 'coins' })));
    rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return { rows: rows.slice(0, 120) };
  }
};
