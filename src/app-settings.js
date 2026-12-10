// הגדרות לכל האפליקציה (נשמרות ב-Supabase, טבלת app_settings): משחקים כבויים והודעה לכל המשתמשים.
// כולם קוראים אותן, גם אורחים. רק מפתח משנה (באזור המפתח).
import { $ } from './core/ui.js';
import { store } from './core/store.js';

export const PROD_HOST = 'kids-games-nine-kappa.vercel.app';
export const TEST_URL = 'https://kids-games-git-test-michael-1855.vercel.app/';
export const PROD_URL = 'https://' + PROD_HOST + '/';
export const isTestEnv = () => location.hostname !== PROD_HOST && location.hostname.endsWith('.vercel.app');

export const AppSettings = {
  disabled: [], announcement: {},
  listeners: [],

  async load(sb){
    const cached = store.get('kgAppSettings', null);
    if (cached) this.apply(cached);
    if (!sb) return;
    try{
      const { data, error } = await sb.from('app_settings').select('key,value');
      if (error) return;
      const v = Object.fromEntries(data.map(r => [r.key, r.value]));
      store.set('kgAppSettings', v);
      this.apply(v);
    }catch(e){}
  },
  apply(v){
    this.disabled = (v.games && Array.isArray(v.games.disabled)) ? v.games.disabled : [];
    this.announcement = v.announcement || {};
    this.renderBanner();
    this.listeners.forEach(f => f());
  },
  onChange(f){ this.listeners.push(f); },
  isDisabled(id){ return this.disabled.includes(id); },

  renderBanner(){
    const text = (this.announcement.text || '').trim();
    const dismissed = store.get('kgAnnounceDismissed', '');
    $('announce').hidden = !text || dismissed === text;
    $('announce-text').textContent = text;
    $('announce-x').onclick = () => { store.set('kgAnnounceDismissed', text); $('announce').hidden = true; };
    $('env-banner').hidden = !isTestEnv();
  }
};
