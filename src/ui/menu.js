
import { safe } from "./format.js";

export function getTechsByTeam(DATA, teamKey){
  const techs = (DATA.techs || []);
  const key = String(teamKey||"").toUpperCase();
  return techs.filter(t => String(t.team||"").toUpperCase() === key);
}

export function renderMenuTechLists(DATA, { goTech }){
  const ex = document.getElementById('menuTechListExpress');
  const ki = document.getElementById('menuTechListKia');
  if(!ex || !ki) return;

  const mk = (teamKey, el)=>{
    const list = getTechsByTeam(DATA, teamKey).slice()
      .sort((a,b)=>(a.name||"").localeCompare(b.name||""));
    el.innerHTML = list.map(t=>`<a class="menuLink menuTechLink" href="#/tech/${encodeURIComponent(t.id)}" data-tech="${safe(t.id)}">${safe(t.name||t.id)}</a>`).join("");
    el.querySelectorAll("a[data-tech]").forEach(a=>{
      a.addEventListener("click",(e)=>{
        e.preventDefault();
        const id = a.getAttribute("data-tech");
        goTech(id);
        // close menu
        const mt = document.getElementById("menuToggle");
        if(mt) mt.checked = false;
      });
    });
  };

  mk("EXPRESS", ex);
  mk("KIA", ki);
}
