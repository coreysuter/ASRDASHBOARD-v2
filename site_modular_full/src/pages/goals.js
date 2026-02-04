
import { fmtInt, fmtPct, fmtPctPlain, fmtGoal, safe } from "../ui/format.js";
import { getGoalRaw, setGoalRaw, parseGoalInput, goalToInput } from "../state.js";

const BRAKES_ORDER = ["TOTAL BRAKES AND ROTORS","FRONT BRAKES AND ROTORS","REAR BRAKES AND ROTORS"];
const TIRES_ORDER  = ["TOTAL SETS OF 2 TIRES","TWO TIRES","FOUR TIRES"];

function normKey(name){
  return String(name||"").trim().toUpperCase();
}
function stripColor(name){
  return String(name||"").replace(/\s*\((RED|YELLOW)\)\s*/gi,"").trim();
}

export function renderGoals({ DATA, appEl }) {
  const sections = Array.isArray(DATA?.sections) ? DATA.sections : [];
  const fluidSet = new Set((DATA?.fluid_categories||[]).map(s=>normKey(s)));
  const allCats = [];
  for(const sec of sections){
    for(const c of (sec.categories||[])){
      if(!allCats.includes(c)) allCats.push(c);
    }
  }

  // Query param section (optional)
  const hash = location.hash || "";
  const qs = hash.includes("?") ? hash.split("?")[1] : "";
  const params = new URLSearchParams(qs || "");
  const sectionSel = params.get("sec") || "ALL";

  function catsForSectionName(name){
    const up = normKey(name);
    if(up==="ALL" || up==="ALL SECTIONS") return allCats.slice();
    const sec = sections.find(s=>normKey(s.name)===up);
    return sec ? (sec.categories||[]).slice() : allCats.slice();
  }

  function isFluidCategory(cat){
    return fluidSet.has(normKey(cat));
  }

  // Fluids apply-all
  const applyAllFl = String(getGoalRaw("__META_FLUIDS","apply_all"))==="1";

  function getGoal(cat, metric){
    if(isFluidCategory(cat) && applyAllFl){
      const v = getGoalRaw("__FLUIDS_ALL", metric);
      return (v!==null && v!==undefined) ? v : null;
    }
    const v = getGoalRaw(cat, metric);
    return (v!==null && v!==undefined) ? v : null;
  }

  // Avg helpers (based on DATA.techs cats)
  const techs = Array.isArray(DATA?.techs) ? DATA.techs : [];
  function avgForCat(cat){
    let ros=0, asr=0, sold=0;
    let reqW=0, closeW=0;
    for(const t of techs){
      const c = (t?.cats||{})[cat];
      if(!c) continue;
      const r = Number(c.ros)||0;
      ros += r;
      asr += Number(c.asr)||0;
      sold += Number(c.sold)||0;
      reqW += (Number(c.req_tot)||0) * r;
      closeW += (Number(c.close_tot)||0) * r;
    }
    const req = ros>0 ? reqW/ros : 0;
    const close = ros>0 ? closeW/ros : 0;
    return {ros, asr, sold, req, close};
  }

  function avgLineHtml(cat){
    const a = avgForCat(cat);
    if(!a.ros && !a.asr && !a.sold) return "";
    return `<div class="gAvg">Avg: <b>${fmtPctPlain(a.req)}</b> • Sold: <b>${fmtPct(a.close)}</b> • ROs: <b>${fmtInt(a.ros)}</b></div>`;
  }

  function rowHtml(cat){
    const rReq = goalToInput(getGoal(cat,"req"));
    const rClose = goalToInput(getGoal(cat,"close"));
    const disabled = (applyAllFl && isFluidCategory(cat) && normKey(cat)!=="MOA OIL ADDITIVE" && normKey(cat)!=="ALL FLUIDS");
    return `
      <div class="goalRow ${disabled?'rowDisabled':''}" data-cat="${safe(cat)}">
        <div class="goalName">
          <div class="gTitle">${safe(cat)}</div>
          ${avgLineHtml(cat)}
        </div>
        <div class="goalInputs">
          <div class="goalIn">
            <label>ASR/RO</label>
            <input class="goalInput" data-metric="req" value="${safe(rReq||"")}" ${disabled?'disabled':''} placeholder="e.g. 30%">
          </div>
          <div class="goalIn">
            <label>Sold%</label>
            <input class="goalInput" data-metric="close" value="${safe(rClose||"")}" ${disabled?'disabled':''} placeholder="e.g. 12%">
          </div>
        </div>
      </div>
    `;
  }

  // Brakes / tires special rows with red/yellow
  function baseMapForColored(cats){
    const map = new Map(); // base -> {red, yellow, base}
    for(const c of cats){
      const base = stripColor(c);
      const up = normKey(c);
      const obj = map.get(base) || { base, red:null, yellow:null, any:null };
      if(/\(RED\)/i.test(c)) obj.red = c;
      else if(/\(YELLOW\)/i.test(c)) obj.yellow = c;
      else obj.any = c;
      map.set(base,obj);
    }
    return map;
  }

  function orderCats(cats, orderArr){
    const upMap = new Map();
    (cats||[]).forEach(c=>upMap.set(normKey(c), c));
    const used = new Set();
    const out = [];
    (orderArr||[]).forEach(o=>{
      const key = normKey(o);
      if(upMap.has(key)){
        out.push(upMap.get(key)); used.add(upMap.get(key));
      } else {
        // partial
        for(const [k,v] of upMap.entries()){
          if(k.includes(key) && !used.has(v)){ out.push(v); used.add(v); break; }
        }
      }
    });
    for(const c of (cats||[])) if(!used.has(c)) out.push(c);
    return out;
  }

  function brakeOrTireBlock(kind, cats){
    const META = kind==="brakes" ? "__META_BRAKES" : "__META_TIRES";
    const applyAll = String(getGoalRaw(META,"apply_all"))==="1";
    const ryGlobal = String(getGoalRaw(META,"ry"))==="1";

    const orderArr = kind==="brakes" ? BRAKES_ORDER : TIRES_ORDER;

    // Determine base keys (without color) that exist
    const baseMap = baseMapForColored(cats);
    const bases = Array.from(baseMap.keys());
    const orderedBases = orderCats(bases, orderArr);

    const applyRow = `
      <div class="brApplyAllRow">
        <div class="q">ONE GOAL FOR ALL RECS?</div>
        <label><input type="radio" name="${kind}_apply_all" value="yes" ${applyAll?'checked':''}> Yes</label>
        <label><input type="radio" name="${kind}_apply_all" value="no" ${!applyAll?'checked':''}> No</label>
      </div>
      <div class="brRYRow">
        <div class="q">RED/YELLOW GOALS?</div>
        <div class="brRYRight">
          <span class="swLab off">Off</span>
          <label class="switch sm">
            <input id="${kind}_ry_global" type="checkbox" ${ryGlobal?'checked':''}>
            <span class="slider"></span>
          </label>
          <span class="swLab on">On</span>
        </div>
      </div>
    `;

    function rowForBase(base){
      // goal keys use base (no color)
      const rowDisabled = (applyAll && normKey(base)!==normKey(orderArr[0])); // only allow "TOTAL ..." when applyAll
      const avgCat = baseMap.get(base)?.any || baseMap.get(base)?.red || baseMap.get(base)?.yellow;

      const rReq   = goalToInput(getGoalRaw(base,"req"));
      const rClose = goalToInput(getGoalRaw(base,"close"));
      const yReq   = goalToInput(getGoalRaw(base,"req_y"));
      const yClose = goalToInput(getGoalRaw(base,"close_y"));

      return `
        <div class="goalRow tight brakeRow ${rowDisabled?'rowDisabled':''}" data-brake-base="${safe(base)}">
          <div class="goalName">
            <div class="gTitle">${safe(base)}</div>
            ${avgCat ? avgLineHtml(avgCat) : ""}
          </div>

          <div class="brCell">
            <div class="brLine">
              <span class="brTag red">RED</span>
              <div class="brInputs">
                <input class="goalInput" data-metric="req" value="${safe(rReq||"")}" ${rowDisabled?'disabled':''} placeholder="ASR%">
                <input class="goalInput" data-metric="close" value="${safe(rClose||"")}" ${rowDisabled?'disabled':''} placeholder="Sold%">
              </div>
            </div>

            <div class="brLine ${ryGlobal?'':'inactive'}">
              <span class="brTag yellow">YELLOW</span>
              <div class="brInputs">
                <input class="goalInput" data-metric="req_y" value="${safe(yReq||"")}" ${(!ryGlobal||rowDisabled)?'disabled':''} placeholder="ASR%">
                <input class="goalInput" data-metric="close_y" value="${safe(yClose||"")}" ${(!ryGlobal||rowDisabled)?'disabled':''} placeholder="Sold%">
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const rows = orderedBases.map(b=>rowForBase(b)).join("");
    return `<div class="goalBlock">${applyRow}${rows}</div>`;
  }

  // Build section options
  const secNames = ["ALL", ...(sections.map(s=>String(s.name||"")).filter(Boolean))];
  const secOpts = secNames.map(n=>{
    const up = normKey(n);
    return `<option value="${safe(up)}" ${normKey(sectionSel)===up?'selected':''}>${safe(up==="ALL"?"ALL SECTIONS":String(n).toUpperCase())}</option>`;
  }).join("");

  const header = `
    <div class="panel">
      <div class="phead">
        <div class="h2">Goals</div>
        <div class="sub">Set targets (stored in your browser). <a href="#/">Back</a></div>
      </div>

      <div class="filtersRow">
        <div class="filterPill">
          <label>Section</label>
          <select id="goalSectionSel">${secOpts}</select>
        </div>

        <div class="filterPill" style="min-width:260px">
          <label>Fluids</label>
          <div class="inlineRow" style="gap:10px">
            <span class="sub">One goal for all fluids</span>
            <label class="switch sm">
              <input id="applyAllFluids" type="checkbox" ${applyAllFl?'checked':''}>
              <span class="slider"></span>
            </label>
          </div>
        </div>
      </div>
    </div>
  `;

  // Decide what to render based on section
  const selCats = catsForSectionName(sectionSel);

  // Find brakes/tires cats by section name
  const brakesSec = sections.find(s=>/BRAKE/i.test(String(s.name||"")));
  const tiresSec = sections.find(s=>/TIRE/i.test(String(s.name||"")));

  const isBrakesView = /BRAKE/i.test(sectionSel) || (sectionSel==="ALL" && brakesSec);
  const isTiresView  = /TIRE/i.test(sectionSel)  || (sectionSel==="ALL" && tiresSec);

  let bodyHtml = "";
  // If viewing brakes or tires explicitly, render special blocks first
  if (/BRAKE/i.test(sectionSel) && brakesSec) {
    bodyHtml += `<div class="panel"><div class="h3">BRAKES</div>${brakeOrTireBlock("brakes", brakesSec.categories||[])}</div>`;
  } else if (/TIRE/i.test(sectionSel) && tiresSec) {
    bodyHtml += `<div class="panel"><div class="h3">TIRES</div>${brakeOrTireBlock("tires", tiresSec.categories||[])}</div>`;
  } else {
    // normal categories list (and optionally include special blocks when ALL)
    if (normKey(sectionSel)==="ALL" && brakesSec) {
      bodyHtml += `<div class="panel"><div class="h3">BRAKES</div>${brakeOrTireBlock("brakes", brakesSec.categories||[])}</div>`;
    }
    if (normKey(sectionSel)==="ALL" && tiresSec) {
      bodyHtml += `<div class="panel"><div class="h3">TIRES</div>${brakeOrTireBlock("tires", tiresSec.categories||[])}</div>`;
    }

    const normal = selCats.filter(c=>{
      // exclude colored variants from normal list (handled in blocks)
      if(/\((RED|YELLOW)\)/i.test(c)) return false;
      if(brakesSec && brakesSec.categories?.includes(c)) return false;
      if(tiresSec && tiresSec.categories?.includes(c)) return false;
      return true;
    });

    // If apply all fluids, show the special "__FLUIDS_ALL" row at top of fluids list when fluids selected or ALL.
    const showAllFluidsRow = applyAllFl && (normKey(sectionSel)==="ALL" || /FLUID/i.test(sectionSel));
    if(showAllFluidsRow){
      bodyHtml += `
        <div class="panel">
          <div class="h3">ALL FLUIDS</div>
          <div class="goalRow" data-cat="__FLUIDS_ALL">
            <div class="goalName">
              <div class="gTitle">ALL FLUIDS</div>
              <div class="gAvg sub">Applies to all fluid categories while enabled.</div>
            </div>
            <div class="goalInputs">
              <div class="goalIn">
                <label>ASR/RO</label>
                <input class="goalInput" data-cat="__FLUIDS_ALL" data-metric="req" value="${safe(goalToInput(getGoalRaw("__FLUIDS_ALL","req"))||"")}" placeholder="e.g. 30%">
              </div>
              <div class="goalIn">
                <label>Sold%</label>
                <input class="goalInput" data-cat="__FLUIDS_ALL" data-metric="close" value="${safe(goalToInput(getGoalRaw("__FLUIDS_ALL","close"))||"")}" placeholder="e.g. 12%">
              </div>
            </div>
          </div>
        </div>
      `;
    }

    bodyHtml += `
      <div class="panel">
        <div class="h3">${safe(normKey(sectionSel)==="ALL" ? "CATEGORIES" : sectionSel.toUpperCase())}</div>
        <div class="goalList">${normal.map(rowHtml).join("")}</div>
      </div>
    `;
  }

  appEl.innerHTML = header + `<div class="sectionFrame">${bodyHtml}</div>`;

  // Listeners
  const secEl = document.getElementById("goalSectionSel");
  if(secEl){
    secEl.addEventListener("change", ()=>{
      const v = secEl.value || "ALL";
      location.hash = `#/settings/goals?sec=${encodeURIComponent(v)}`;
    });
  }

  const applyEl = document.getElementById("applyAllFluids");
  if(applyEl){
    applyEl.addEventListener("change", ()=>{
      setGoalRaw("__META_FLUIDS","apply_all", applyEl.checked ? 1 : 0);
      renderGoals({ DATA, appEl });
    });
  }

  // radio + toggle for brakes/tires blocks
  function bindMeta(kind){
    const META = kind==="brakes" ? "__META_BRAKES" : "__META_TIRES";
    const radios = document.querySelectorAll(`input[name="${kind}_apply_all"]`);
    radios.forEach(r=>{
      r.addEventListener("change", ()=>{
        setGoalRaw(META, "apply_all", r.value==="yes" ? 1 : 0);
        renderGoals({ DATA, appEl });
      });
    });
    const ry = document.getElementById(`${kind}_ry_global`);
    if(ry){
      ry.addEventListener("change", ()=>{
        setGoalRaw(META, "ry", ry.checked ? 1 : 0);
        renderGoals({ DATA, appEl });
      });
    }
  }
  if(document.querySelector('input[name="brakes_apply_all"]')) bindMeta("brakes");
  if(document.querySelector('input[name="tires_apply_all"]')) bindMeta("tires");

  // all goal inputs
  document.querySelectorAll(".goalInput").forEach(inp=>{
    inp.addEventListener("change", ()=>{
      const cat = inp.getAttribute("data-cat")
        || inp.closest("[data-cat]")?.getAttribute("data-cat")
        || inp.closest("[data-brake-base]")?.getAttribute("data-brake-base")
        || "";
      const metric = inp.getAttribute("data-metric") || "";
      const parsed = parseGoalInput(inp.value);
      if(cat && metric){
        setGoalRaw(cat, metric, parsed);
      }
      // re-render so overrides & disabled states apply
      renderGoals({ DATA, appEl });
    });
  });
}
