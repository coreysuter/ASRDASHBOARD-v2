
import { fmtInt, fmt1, fmtPct, safe, mean } from "../ui/format.js";
import { ICON_FILTER, ICON_SEARCH } from "../ui/icons.js";
import { UI } from "../state.js";

function techAsrPerRo(t, filterKey){
  const v = Number(t?.summary?.[filterKey]?.asr_per_ro);
  return Number.isFinite(v) ? v : null;
}
function techSoldPct(t, filterKey){
  const v = Number(t?.summary?.[filterKey]?.sold_pct);
  return Number.isFinite(v) ? v : null;
}
function teamAsrPerRo(teamTechs, filterKey){
  let asr=0, ros=0;
  for(const t of (teamTechs||[])){
    const r=Number(t.ros);
    const a=Number(t?.summary?.[filterKey]?.asr);
    if(Number.isFinite(r) && r>0) ros+=r;
    if(Number.isFinite(a)) asr+=a;
  }
  return ros>0 ? (asr/ros) : null;
}
function teamAverages(teamTechs, filterKey){
  return {
    ros_avg: mean(teamTechs.map(t=>t.ros)),
    odo_avg: mean(teamTechs.map(t=>t.odo)),
    asr_total_avg: mean(teamTechs.map(t=>t.summary?.[filterKey]?.asr)),
    asr_per_ro_avg: teamAsrPerRo(teamTechs, filterKey),
    sold_pct_avg: mean(teamTechs.map(t=>techSoldPct(t, filterKey))),
    sold_avg: mean(teamTechs.map(t=>t.summary?.[filterKey]?.sold)),
  };
}

function byTeam(DATA, team){ return (DATA.techs||[]).filter(t=>String(t.team||"").toUpperCase()===String(team||"").toUpperCase()); }

function renderTeam(DATA, team, st, { goTech, openTechSearch, toggleTeamFilters }){
  const techs = byTeam(DATA, team);
  const av = teamAverages(techs, st.filterKey);

  const ranked = techs.slice().sort((a,b)=>{
    const na = st.sortBy==="sold_pct" ? Number(techSoldPct(a, st.filterKey)) : Number(techAsrPerRo(a, st.filterKey));
    const nb = st.sortBy==="sold_pct" ? Number(techSoldPct(b, st.filterKey)) : Number(techAsrPerRo(b, st.filterKey));
    return (Number.isFinite(nb)?nb:-999) - (Number.isFinite(na)?na:-999);
  });
  const rankIndex = new Map();
  ranked.forEach((t,i)=>rankIndex.set(t.id, {rank:i+1,total:ranked.length}));

  const rows = ranked.map(t=>{
    const s = t.summary?.[st.filterKey] || {};
    const rk = rankIndex.get(t.id) || {rank:null,total:null};
    const asrpr = techAsrPerRo(t, st.filterKey);
    const soldpct = techSoldPct(t, st.filterKey);

    return `
      <div class="techRow">
        <div class="techMeta" style="align-items:flex-start">
          <div class="techMetaLeft">
            <div class="val name" style="font-size:16px">
              <a href="#/tech/${encodeURIComponent(t.id)}" data-tech="${safe(t.id)}" style="text-decoration:none;color:inherit">${safe(t.name||t.id)}</a>
            </div>
            <div class="rankUnder">${rk.rank??"—"} of ${rk.total??"—"}<div class="byAsr">${st.sortBy==="sold_pct"?"Sold%":"ASR/RO"}</div></div>
          </div>
        </div>
        <div class="techTiles">
          <div class="techTile tE"><div class="tLbl">ROs</div><div class="tVal">${fmtInt(t.ros)}</div></div>
          <div class="techTile tA"><div class="tLbl">Avg ODO</div><div class="tVal">${fmtInt(t.odo)}</div></div>
          <div class="techTile tC"><div class="tLbl">Total ASR</div><div class="tVal">${fmtInt(s.asr)}</div></div>
          <div class="techTile tB"><div class="tLbl">Sold</div><div class="tVal">${fmtInt(s.sold)}</div></div>
          <div class="techTile tD"><div class="tLbl">${st.sortBy==="sold_pct" ? "Sold%" : "ASR/RO"}</div><div class="tVal">${st.sortBy==="sold_pct" ? fmtPct(soldpct) : fmt1(asrpr,1)}</div></div>
        </div>
      </div>
    `;
  }).join("");

  const filterLabel = st.filterKey==="without_fluids" ? "Without Fluids" : (st.filterKey==="fluids_only" ? "Fluids Only" : "With Fluids (Total)");
  const applied = `<span class="filtersText"><i>Filters: ${safe(filterLabel)}, ${st.sortBy==="sold_pct"?"Focus: Sold%":"Focus: ASR/RO"}</i></span>`;

  return `
    <div class="panel techHeaderPanel">
      <div class="phead">
        <div class="titleRow">
          <div>
            <div class="h2 teamTitle">${safe(team)}</div>
          </div>
          <div class="teamStat">
            <div class="num">${st.sortBy==="sold_pct" ? fmtPct(av.sold_pct_avg) : fmt1(av.asr_per_ro_avg,1)}</div>
            <div class="lbl">${st.sortBy==="sold_pct" ? "Sold%" : "Avg ASR/RO (Summary)"}</div>
          </div>
        </div>

        <div class="pills">
          <div class="pill"><div class="k">Avg ROs</div><div class="v">${fmtInt(av.ros_avg)}</div></div>
          <div class="pill"><div class="k">Avg ODO</div><div class="v">${fmtInt(av.odo_avg)}</div></div>
          <div class="pill"><div class="k">Total ASR</div><div class="v">${fmtInt(av.asr_total_avg)}</div></div>
          <div class="pill"><div class="k">${st.sortBy==="sold_pct" ? "ASR/RO" : "Sold %"}</div><div class="v">${st.sortBy==="sold_pct" ? fmt1(av.asr_per_ro_avg,1) : fmtPct(av.sold_pct_avg)}</div></div>
        </div>

        <div class="iconBar">
          <button class="iconBtn" data-team="${safe(team)}" data-action="filters" aria-label="Filters" title="Filters">${ICON_FILTER}</button>
          <div class="appliedInline">${applied}</div>
          <button class="iconBtn pushRight" data-action="search" aria-label="Search" title="Search">${ICON_SEARCH}</button>
        </div>

        <div class="ctlPanel ${st.filtersOpen?"open":""}">
          <div class="controls">
            <div>
              <label>Filter</label>
              <select data-team="${safe(team)}" data-ctl="filter">
                <option value="total" ${st.filterKey==="total"?"selected":""}>With Fluids (Total)</option>
                <option value="without_fluids" ${st.filterKey==="without_fluids"?"selected":""}>Without Fluids</option>
                <option value="fluids_only" ${st.filterKey==="fluids_only"?"selected":""}>Fluids Only</option>
              </select>
            </div>
            <div>
              <label>Focus</label>
              <select data-team="${safe(team)}" data-ctl="sort">
                <option value="asr_per_ro" ${st.sortBy==="asr_per_ro"?"selected":""}>ASR/RO (default)</option>
                <option value="sold_pct" ${st.sortBy==="sold_pct"?"selected":""}>Sold%</option>
              </select>
            </div>
          </div>
        </div>
      </div>
      <div class="list">${rows || `<div class="notice">No technicians found.</div>`}</div>
    </div>
  `;
}

export function renderDashboard({ DATA, appEl, actions }){
  const { goTech, openTechSearch } = actions;
  const stE = UI.team.EXPRESS;
  const stK = UI.team.KIA;

  appEl.innerHTML = `
    <div class="teamsGrid">
      ${renderTeam(DATA, "EXPRESS", stE, actions)}
      ${renderTeam(DATA, "KIA", stK, actions)}
    </div>
  `;

  // wire tech links
  appEl.querySelectorAll("a[data-tech]").forEach(a=>{
    a.addEventListener("click",(e)=>{
      e.preventDefault();
      goTech(a.getAttribute("data-tech"));
    });
  });

  // wire filters/search
  appEl.querySelectorAll("button[data-action='filters']").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const team = btn.getAttribute("data-team");
      UI.team[team].filtersOpen = !UI.team[team].filtersOpen;
      actions.renderCurrent();
    });
  });
  appEl.querySelectorAll("button[data-action='search']").forEach(btn=>{
    btn.addEventListener("click", ()=> openTechSearch());
  });

  // selects
  appEl.querySelectorAll("select[data-ctl]").forEach(sel=>{
    const team = sel.getAttribute("data-team");
    const ctl = sel.getAttribute("data-ctl");
    sel.addEventListener("change", ()=>{
      if(ctl==="filter") UI.team[team].filterKey = sel.value;
      if(ctl==="sort") UI.team[team].sortBy = sel.value;
      actions.renderCurrent();
    });
  });
}
