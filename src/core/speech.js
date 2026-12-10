// הקראה בקול בעברית (אם יש במכשיר קול עברי)
export function hebrewVoice(){
  try{ return (window.speechSynthesis?.getVoices() || []).find(v => /^(he|iw)/i.test(v.lang)) || null; }catch(e){ return null; }
}
export function say(text, rate = .9){
  try{
    const s = window.speechSynthesis, v = hebrewVoice(); if (!s || !v) return false;
    s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'he-IL'; u.voice = v; u.rate = rate; s.speak(u);
    return true;
  }catch(e){ return false; }
}
// הקולות נטענים באיחור בחלק מהדפדפנים
export function onVoices(fn){ try{ window.speechSynthesis?.addEventListener('voiceschanged', fn); }catch(e){} }
