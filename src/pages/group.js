
import { fmtInt, fmtPct, fmtPctPlain, fmtGoal, safe } from "../ui/format.js";
import { fmtGoal, ... } from "../ui/format.js?v=2";


/**
 * Group pages: one card per service category within a section (Maintenance, Fluids, Brakes, Tires).
 * Mirrors original behavior from the monolithic app.js, but isolated to this module.
 */
export function renderGroup({ DATA, appEl, key }) {
  const sections = Array.isArray(DATA?.sections) ? DATA.sections : [];
  const groups = {};
  for (const sec of sections) {
    const k = String(sec.name || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
    if (!k) continue;
    groups[k] = {
      label: String(sec.name || "").toUpperCase(),
      services: Array.isArray(sec.categories) ? sec.categories.slice() : [],
    };
  }
  const g = groups[key];
  if (!g) {
    appEl.innerHTML = `<div class="panel"><div class="phead"><div class="h2">Unknown page</div><div class="sub"><a href="#/">Back</a></div></div></div>`;
    return;
  }

  // read querystring from hash (so this module can be used without router changes)
  const hash = location.hash || "";
  const qs = hash.includes("?") ? hash.split("?")[1] : "";
  const params = new URLSearchParams(qs || "");
  let teamKey = params.get("team") || "all";
  let focus = params.get("focus") || "asr"; // asr | sold

  // helpers
  const techs = Array.isArray(DATA?.techs) ? DATA.techs : [];
  const services = g.services || [];

  function techInTeam(t) {
    if (teamKey === "all") return true;
    return String(t?.team || "").toUpperCase() === String(teamKey).toUpperCase();
  }

  function getGoal(cat, metric) {
    const v = getGoalRaw(cat, metric);
    return (v === null || v === undefined) ? null : v;
  }

  function techListFor(serviceAgg) {
    const rows = (serviceAgg.techRows || []).slice();
    rows.sort((a,b)=>{
      if (focus === "sold") return (b.closeTot || 0) - (a.closeTot || 0);
      return (b.reqTot || 0) - (a.reqTot || 0);
    });
    const total = rows.length;
    return rows.map((r, i)=>{
      const rank = i+1;
      const stat = focus==="sold"
        ? `SOLD ${fmtInt(r.sold)} • ${fmtPct(r.closeTot)}`
        : `ASR ${fmtInt(r.asr)} • ${fmtPctPlain(r.reqTot)}`;
      return `
        <a class="rankRowLink" href="#/tech/${encodeURIComponent(r.techId)}">
          <div class="rankRow">
            <div class="rk">${rank}</div>
            <div class="rkName">${safe(r.techName)}</div>
            <div class="rkStat">${stat}</div>
          </div>
        </a>
      `;
    }).join("");
  }

  // Build aggregated service cards
  const serviceAggs = services.map(serviceName=>{
    // For each tech, read category stats if present
    const techRows = [];
    let totalRos = 0, totalAsr = 0, totalSold = 0;
    for (const t of techs) {
      if (!techInTeam(t)) continue;
      const cat = (t?.cats || {})[serviceName];
      if(!cat) continue;
      const ro = Number(cat.ros) || 0;
      const asr = Number(cat.asr) || 0;
      const sold = Number(cat.sold) || 0;
      const reqTot = Number(cat.req_tot) || 0;     // decimal 0-1
      const closeTot = Number(cat.close_tot) || 0; // decimal 0-1
      techRows.push({
        techId: t.id,
        techName: t.name,
        team: t.team,
        ros: ro, asr, sold, reqTot, closeTot
      });
      totalRos += ro;
      totalAsr += asr;
      totalSold += sold;
    }
    // aggregate totals (weighted by ROs, like original)
    let reqTot = 0, closeTot = 0;
    if (totalRos > 0) {
      // weighted by ro
      reqTot = techRows.reduce((acc,r)=> acc + (r.reqTot||0)*(r.ros||0), 0) / totalRos;
      closeTot = techRows.reduce((acc,r)=> acc + (r.closeTot||0)*(r.ros||0), 0) / totalRos;
    }
    return { serviceName, techRows, ros: totalRos, asr: totalAsr, sold: totalSold, reqTot, closeTot };
  }).filter(s=>s.ros>0 || s.asr>0 || s.sold>0);

  // rank services by ASR/RO% (reqTot) by default, like original
  const sortedForRank = serviceAggs.slice().sort((a,b)=> (b.reqTot||0)-(a.reqTot||0));
  const rankMap = new Map();
  sortedForRank.forEach((s,i)=> rankMap.set(s.serviceName, {rank:i+1, total:sortedForRank.length}));

  const teams = ["all", ...(DATA?.teams||[]).map(t=>String(t))];
  const teamOpts = teams.map(t=>`<option value="${safe(t)}" ${String(t)===String(teamKey)?'selected':''}>${safe(String(t).toUpperCase())}</option>`).join("");
  const focusOpts = [
    `<option value="asr" ${focus==="asr"?'selected':''}>ASR</option>`,
    `<option value="sold" ${focus==="sold"?'selected':''}>SOLD</option>`,
  ].join("");

  const header = `
    <div class="panel">
      <div class="phead">
        <div class="h2">${safe(g.label)}</div>
        <div class="sub"><a href="#/">Back</a></div>
      </div>

      <div class="filtersRow">
        <div class="filterPill">
          <label>Team</label>
          <select id="grpTeam">${teamOpts}</select>
        </div>
        <div class="filterPill">
          <label>Focus</label>
          <select id="grpFocus">${focusOpts}</select>
        </div>
      </div>
    </div>
  `;

  const cards = serviceAggs.map(s=>{
    const rk = rankMap.get(s.serviceName) || {rank:"—", total:"—"};
    const roLink = `#/ros/${encodeURIComponent(s.serviceName)}?team=${encodeURIComponent(teamKey)}`;
    return `
      <div class="catCard serviceCard">
        <div class="catHeader">
          <div>
            <div class="catTitle">${safe(s.serviceName)}</div>
            <div class="catCounts">ROs: <b>${fmtInt(s.ros)}</b> • ASR: <b>${fmtInt(s.asr)}</b> • Sold: <b>${fmtInt(s.sold)}</b></div>
          </div>
          <div class="catRank">${rk.rank} of ${rk.total}<div class="byAsr">ASR/RO%</div></div>
        </div>

        <div class="techTilesRow">
          <div class="statTile t3">
            <div class="tLbl">ASR/RO</div>
            <div class="tVal">${fmtPctPlain(s.reqTot)}</div>
            <div class="goalLine">Goal: ${fmtGoal(getGoal(s.serviceName,"req"))}</div>
          </div>
          <div class="statTile t4">
            <div class="tLbl">Sold%</div>
            <div class="tVal">${fmtPct(s.closeTot)}</div>
            <div class="goalLine">Goal: ${fmtGoal(getGoal(s.serviceName,"close"))}</div>
          </div>
        </div>

        <div class="techList">${techListFor(s) || '<div class="sub">No technicians found.</div>'}</div>

        <div class="roLink"><a href="${roLink}">ROs</a></div>
      </div>
    `;
  }).join("");

  appEl.innerHTML = header + `
    <div class="sectionFrame">
      <div class="categoryGrid">${cards}</div>
    </div>
  `;

  const teamSel = document.getElementById("grpTeam");
  const focusSel = document.getElementById("grpFocus");
  const updateHash = ()=>{
    const t = teamSel.value;
    const f = focusSel.value;
    location.hash = `#/group/${encodeURIComponent(key)}?team=${encodeURIComponent(t)}&focus=${encodeURIComponent(f)}`;
  };
  if(teamSel) teamSel.addEventListener("change", updateHash);
  if(focusSel) focusSel.addEventListener("change", updateHash);
}
