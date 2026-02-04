export function fmtInt(v){
  const n = Number(v);
  if (v===null||v===undefined||!Number.isFinite(n)) return "—";
  return Math.round(n).toLocaleString();
}

export function fmt1(v,d=1){
  const n = Number(v);
  if (v===null||v===undefined||!Number.isFinite(n)) return "—";
  return n.toFixed(d);
}

export function fmtPct(v){
  const n = Number(v);
  if (v===null||v===undefined||!Number.isFinite(n)) return "—";
  return (n*100).toFixed(1) + "%";
}

export function fmtPctPlain(v){
  const n = Number(v);
  if (v===null||v===undefined||v==="") return "—";
  if (!Number.isFinite(n)) return "—";
  return (Math.round(n*1000)/10).toFixed(1) + "%";
}

// Goals are stored as decimals (e.g., 0.30) but should display as percentages (e.g., 30%).
export function fmtGoal(v){
  const n = Number(v);
  if (v===null || v===undefined || v==="" || !Number.isFinite(n)) return "—";
  const pct = n * 100;
  const s = pct.toFixed(1).replace(/\.0$/, "");
  return s + "%";
}

export function safe(s){
  return String(s ?? "").replace(/[&<>"]/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"
  }[ch]));
}

export function mean(arr){
  const xs=(arr||[]).map(Number).filter(n=>Number.isFinite(n));
  if(!xs.length) return null;
  return xs.reduce((a,b)=>a+b,0)/xs.length;
}
