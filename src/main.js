
import { loadData } from "./data/loadData.js";
import { createRouter, match } from "./router.js";
import { renderMenuTechLists } from "./ui/menu.js";
import { renderDashboard } from "./pages/dashboard.js";
import { renderTechDetails } from "./pages/techDetails.js";
import { renderGroup } from "./pages/group.js";
import { renderGoals } from "./pages/goals.js";
import { renderRos } from "./pages/ros.js";
import { renderNotFound } from "./pages/notFound.js";

const appEl = document.getElementById("app");

function setGeneratedLine(DATA){
  const el = document.getElementById("generatedLine");
  if(!el) return;
  const gen = DATA?.meta?.generated_on || DATA?.generated_on || "";
  el.innerHTML = gen ? `Generated: <b>${gen}</b>` : "";
}

function openTechSearch(){
  alert("Tech search modal will be moved into src/ui next. For now, use the menu list.");
}

let DATA = null;

const actions = {
  goTech: (id)=>{ location.hash = `#/tech/${encodeURIComponent(id)}`; return false; },
  renderCurrent: ()=> router.handle(),
  openTechSearch,
};

const routes = [
  { match: match("/"), render: async()=>{ document.body.classList.remove("route-tech"); renderDashboard({ DATA, appEl, actions }); } },
  { match: match("/tech/:id"), render: async({params})=>{ renderTechDetails({ DATA, appEl, techId: params.id, actions }); } },
  { match: match("/group/:key"), render: async({params})=>{ document.body.classList.remove("route-tech"); renderGroup({ DATA, appEl, key: params.key, actions }); } },
  { match: match("/settings/goals"), render: async()=>{ document.body.classList.remove("route-tech"); renderGoals({ DATA, appEl, actions }); } },
  { match: match("/ros/:service"), render: async({params, qs})=>{ document.body.classList.remove("route-tech"); renderRos({ DATA, appEl, service: params.service, qs, actions }); } },
];

const router = createRouter({
  routes,
  renderNotFound: ({path})=> renderNotFound(appEl, path),
});

(async function boot(){
  try{
    DATA = await loadData();
    window.DATA = DATA; // keep global for easy debugging / legacy helpers
    setGeneratedLine(DATA);

    // Menu lists (technicians)
    renderMenuTechLists(DATA, { goTech: actions.goTech });

    // Minimal Services list -> group links
    const asrMenu = document.getElementById("asrMenuLinks");
    if(asrMenu){
      const links = (DATA.sections||[]).map(sec=>{
        const key = String(sec.name||"").trim().toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
        return `<a class="menuLink" href="#/group/${encodeURIComponent(key)}">${String(sec.name||"").toUpperCase()}</a>`;
      }).join("");
      asrMenu.innerHTML = links;
    }

    await router.handle();
  }catch(e){
    console.error(e);
    appEl.innerHTML = `<div class="panel"><div class="phead"><div class="h2">Site Error</div>
      <div class="sub">Could not load data / start app.</div></div>
      <div class="list"><pre style="white-space:pre-wrap;opacity:.85">${String(e?.stack||e)}</pre></div></div>`;
  }
})();
