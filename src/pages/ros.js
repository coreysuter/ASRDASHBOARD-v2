
import { fmtInt, safe } from "../ui/format.js";

/**
 * Render a list of ROs that contain a given service phrase (case-insensitive),
 * across all technicians (optionally filtered by team via querystring).
 */
export function renderRos({ DATA, appEl, service, qs }) {
  const svc = String(service || "").trim();
  const team = (qs && qs.get("team")) ? String(qs.get("team")) : "all";

  const techs = Array.isArray(DATA?.techs) ? DATA.techs : [];
  const techById = new Map(techs.map(t => [String(t.id), t]));

  const phrase = svc.toUpperCase();

  function inTeam(t){
    if(team==="all") return true;
    return String(t?.team||"").toUpperCase() === String(team).toUpperCase();
  }

  const rows = [];
  const rbt = DATA?.ros_by_tech || {};
  for (const [techId, ros] of Object.entries(rbt)) {
    const t = techById.get(String(techId));
    if(!t || !inTeam(t)) continue;
    for (const r of (ros || [])) {
      const sold = String(r.sold_text || "");
      const unsold = String(r.unsold_text || "");
      const hit = sold.toUpperCase().includes(phrase) || unsold.toUpperCase().includes(phrase);
      if(!hit) continue;
      const status = sold.toUpperCase().includes(phrase) ? "SOLD" : "UNSOLD";
      rows.push({
        tech: t.name || t.id || techId,
        team: t.team || "",
        ro: r.ro || "",
        date: r.closed || r.ro_date || "",
        miles: r.miles,
        advisor: r.advisor || "",
        status,
        sold_text: sold,
        unsold_text: unsold,
      });
    }
  }

  rows.sort((a,b)=>{
    // newest first
    const da = String(a.date), db = String(b.date);
    if(da!==db) return da<db ? 1 : -1;
    return String(a.ro).localeCompare(String(b.ro));
  });

  const teamOpts = ["all", ...(DATA?.teams||[]).map(x=>String(x))];
  const teamSel = teamOpts.map(t=>`<option value="${safe(t)}" ${t===team?'selected':''}>${safe(t.toUpperCase())}</option>`).join("");

  const header = `
    <div class="panel">
      <div class="phead">
        <div class="h2">${safe(svc)} — ROs</div>
        <div class="sub"><a href="#/">Back</a></div>
      </div>
      <div class="filtersRow">
        <div class="filterPill">
          <label>Team</label>
          <select id="rosTeamSel">${teamSel}</select>
        </div>
      </div>
    </div>
  `;

  const body = rows.length ? rows.map(r=>`
    <div class="roRow">
      <div class="roTop">
        <div class="roId">RO <b>${safe(r.ro)}</b> <span class="roTag ${r.status==='SOLD'?'sold':'unsold'}">${safe(r.status)}</span></div>
        <div class="roMeta">${safe(r.date)} • ${safe(r.tech)} • ${safe(r.advisor ? 'Advisor: '+r.advisor : '')}</div>
      </div>
      <div class="roTxt">
        ${r.sold_text ? `<div class="roLine"><b>Sold:</b> ${safe(r.sold_text)}</div>` : ``}
        ${r.unsold_text ? `<div class="roLine"><b>Unsold:</b> ${safe(r.unsold_text)}</div>` : ``}
      </div>
      <div class="roMeta2">Miles: <b>${fmtInt(r.miles)}</b></div>
    </div>
  `).join("") : `<div class="panel"><div class="sub">No ROs found for <b>${safe(svc)}</b>.</div></div>`;

  appEl.innerHTML = header + `<div class="sectionFrame"><div class="roList">${body}</div></div>`;

  const sel = document.getElementById("rosTeamSel");
  if(sel){
    sel.addEventListener("change", ()=>{
      const t = sel.value || "all";
      location.hash = `#/ros/${encodeURIComponent(svc)}?team=${encodeURIComponent(t)}`;
    });
  }
}
