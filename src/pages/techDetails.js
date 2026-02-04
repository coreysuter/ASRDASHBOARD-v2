
import { fmtInt, fmt1, fmtPct, fmtPctPlain, safe } from "../ui/format.js";
import { ICON_FILTER } from "../ui/icons.js";
import { UI } from "../state.js";

function slug(s){
  return String(s||"").toLowerCase().trim()
    .replace(/\s+/g," ")
    .replace(/[^a-z0-9]+/g,"-")
    .replace(/^-+|-+$/g,"");
}

function catLabel(DATA, cat){
  const map = DATA.categoryLabels || DATA.category_labels || {};
  const raw = map[cat] || cat || "";
  return String(raw).replace(/_/g," ").trim();
}

function buildSvcExtremes(DATA, tech, kind){
  const cats = new Set();
  for(const t of (DATA.techs||[])){
    for(const k of Object.keys(t.categories||{})) cats.add(k);
  }
  const CAT_LIST = Array.from(cats);
  const rows = CAT_LIST.map(cat=>{
    const c = (tech.categories||{})[cat] || {};
    const asr = Number(c.asr)||0;
    const sold = Number(c.sold)||0;
    const req = Number(c.req);
    const close = Number(c.close);
    return { cat, label: catLabel(DATA, cat), id: `svc-${slug(cat)}`, asr, sold, req:Number.isFinite(req)?req:null, close:Number.isFinite(close)?close:null };
  });
  const key = (kind==="sold") ? "sold" : "asr";
  const top = rows.slice().sort((a,b)=> (b[key]-a[key]) ).slice(0,3);
  const bot = rows.slice().sort((a,b)=> (a[key]-b[key]) ).slice(0,3);

  function rightText(r){
    return kind==="sold"
      ? `Sold ${fmtInt(r.sold)} • ${fmtPctPlain(r.close)}`
      : `ASR ${fmtInt(r.asr)} • ${fmtPctPlain(r.req)}`;
  }
  function rowHtml(r, idx){
    return `
      <div class="techRow svcRankRow">
        <div class="techRowLeft">
          <span class="rankNum">${idx+1}.</span>
          <a href="#" data-jump="${safe(r.id)}">${safe(r.label)}</a>
        </div>
        <span class="mini">${safe(rightText(r))}</span>
      </div>
    `;
  }
  return { topHtml: top.map(rowHtml).join(""), botHtml: bot.map(rowHtml).join("") };
}

export function renderTechDetails({ DATA, appEl, techId, actions }){
  const tech = (DATA.techs||[]).find(t=>t.id===techId);
  if(!tech){
    appEl.innerHTML = `<div class="panel"><div class="phead"><div class="h2">Technician not found</div><div class="sub"><a href="#/">Back</a></div></div></div>`;
    return;
  }

  document.body.classList.add("route-tech");
  const hash = location.hash || "";
  const qs = hash.includes("?") ? hash.split("?")[1] : "";
  let filterKey = "total";
  if(qs){
    const p = new URLSearchParams(qs);
    filterKey = p.get("filter") || "total";
  }

  const s = tech.summary?.[filterKey] || {};
  const tfOpen = !!UI.techFilters[techId];

  const asrExt = buildSvcExtremes(DATA, tech, "asr");
  const soldExt = buildSvcExtremes(DATA, tech, "sold");

  // Header grid (name panel + right quick panel)
  const header = `
    <div class="techHeaderGrid">
      <div class="panel techHeaderPanel">
        <div class="phead">
          <div class="titleRow techTitleRow">
            <div class="techTitleLeft">
              <label for="menuToggle" class="hamburgerMini" aria-label="Menu">☰</label>
            </div>
            <div class="techNameWrap">
              <div class="h2 techH2Big">${safe(tech.name||tech.id)}</div>
              <div class="techTeamLine">${safe(tech.team||"")}</div>
            </div>
            <div class="overallBlock">
              <div class="big">${fmt1(Number(s.asr_per_ro),1)}</div>
              <div class="tag">Avg ASR/RO</div>
              <div class="overallMetric">${fmtPct(Number(s.sold_pct))}</div>
              <div class="tag">Sold%</div>
            </div>
          </div>

          <div class="pills">
            <div class="pill"><div class="k">ROs</div><div class="v">${fmtInt(tech.ros)}</div></div>
            <div class="pill"><div class="k">Avg ODO</div><div class="v">${fmtInt(tech.odo)}</div></div>
            <div class="pill"><div class="k">Total ASR</div><div class="v">${fmtInt(s.asr)}</div></div>
            <div class="pill"><div class="k">Sold</div><div class="v">${fmtInt(s.sold)}</div></div>
          </div>

          <div class="iconBar" style="margin-top:0">
            <button class="iconBtn" data-action="filters" aria-label="Filters" title="Filters">${ICON_FILTER}</button>
          </div>

          <div class="ctlPanel ${tfOpen?"open":""}">
            <div class="controls" style="margin-top:10px">
              <div>
                <label>Summary Filter</label>
                <select id="techFilter">
                  <option value="total" ${filterKey==="total"?"selected":""}>With Fluids (Total)</option>
                  <option value="without_fluids" ${filterKey==="without_fluids"?"selected":""}>Without Fluids</option>
                  <option value="fluids_only" ${filterKey==="fluids_only"?"selected":""}>Fluids Only</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="panel techQuickPanel" aria-label="Top and bottom services">
        <div class="phead">
          <div class="quickTitleRow">
            <div class="quickTitle">ASR</div>
            <div class="quickTitle">SOLD</div>
          </div>
          <div class="quickInnerGrid">
            <div class="quickDarkBox">
              <div class="quickSectionTitle">Top 3 Most Recommended</div>
              <div class="quickList">${asrExt.topHtml || `<div class="quickEmpty">—</div>`}</div>
              <div class="quickSectionTitle mid">Bottom 3 Least Recommended</div>
              <div class="quickList">${asrExt.botHtml || `<div class="quickEmpty">—</div>`}</div>
            </div>
            <div class="quickDarkBox">
              <div class="quickSectionTitle">Top 3 Most Sold</div>
              <div class="quickList">${soldExt.topHtml || `<div class="quickEmpty">—</div>`}</div>
              <div class="quickSectionTitle mid">Bottom 3 Least Sold</div>
              <div class="quickList">${soldExt.botHtml || `<div class="quickEmpty">—</div>`}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Sections/cards (anchors)
  const sectionsHtml = (DATA.sections||[]).map(sec=>{
    const cards = (sec.categories||[]).map(cat=>{
      const id = `svc-${slug(cat)}`;
      return `<div class="catCard" id="${safe(id)}">
        <div class="catHeader">
          <div class="catTitleBlock">
            <div class="catTitle">${safe(catLabel(DATA, cat))}</div>
            <div class="muted svcMetaLine" style="margin-top:2px">
              ${(fmtInt(tech.categories?.[cat]?.asr||0))} ASR · ${(fmtInt(tech.categories?.[cat]?.sold||0))} Sold · ${(fmtInt(tech.ros))} ROs
            </div>
          </div>
        </div>
      </div>`;
    }).join("");

    return `<div class="panel">
      <div class="phead">
        <div class="titleRow">
          <div><div class="h2 techH2">${safe(sec.name)}</div></div>
        </div>
      </div>
      <div class="list"><div class="categoryGrid">${cards}</div></div>
    </div>`;
  }).join("");

  appEl.innerHTML = header + sectionsHtml;

  // Wire filter toggle
  appEl.querySelector("button[data-action='filters']")?.addEventListener("click", ()=>{
    UI.techFilters[techId] = !UI.techFilters[techId];
    actions.renderCurrent();
  });
  // Wire filter select
  const sel = appEl.querySelector("#techFilter");
  if(sel){
    sel.addEventListener("change", ()=>{
      const v = sel.value || "total";
      location.hash = `#/tech/${encodeURIComponent(techId)}?filter=${encodeURIComponent(v)}`;
    });
  }

  // Jump handlers
  appEl.querySelectorAll("a[data-jump]").forEach(a=>{
    a.addEventListener("click",(e)=>{
      e.preventDefault();
      const id = a.getAttribute("data-jump");
      const el = document.getElementById(id);
      if(!el) return;
      el.scrollIntoView({behavior:"smooth", block:"start"});
      el.classList.add("flash");
      setTimeout(()=>el.classList.remove("flash"), 1200);
    });
  });
}
