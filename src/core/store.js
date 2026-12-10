// שמירה במכשיר. בכמה דפדפנים localStorage חסום, אז כל קריאה עטופה
export const store = {
  get(k, def){ try{ const v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); }catch(e){ return def; } },
  set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
};
