export const PREF_KEY='eai.acoustic-lab.ui.v1';
export const DEFAULTS=Object.freeze({large:false,snapM:.05});
export function readSettings(){try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'null');return {large:p?.large===true,snapM:[.05,.1,.25,.5].includes(p?.snapM)?p.snapM:DEFAULTS.snapM};}catch{return {...DEFAULTS};}}
export function saveSettings(p){const clean={large:p.large===true,snapM:[.05,.1,.25,.5].includes(p.snapM)?p.snapM:DEFAULTS.snapM};try{localStorage.setItem(PREF_KEY,JSON.stringify(clean));}catch{}return clean;}
