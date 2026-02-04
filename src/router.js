
export function parseHash(){
  const h = location.hash || "#/";
  const [pathPart, qsPart] = h.replace(/^#/, "").split("?");
  const path = pathPart || "/";
  const qs = new URLSearchParams(qsPart || "");
  return { path, qs };
}

export function createRouter({ routes, renderNotFound }){
  async function handle(){
    const { path, qs } = parseHash();

    // Match simple routes
    for(const r of routes){
      const m = r.match(path);
      if(m){
        await r.render({ params: m.params, qs });
        return;
      }
    }
    renderNotFound({ path });
  }

  window.addEventListener("hashchange", handle);
  return { handle };
}

export function match(pattern){
  // patterns: "/", "/tech/:id", "/group/:key"
  const parts = pattern.split("/").filter(Boolean);
  return (path)=>{
    const segs = path.split("/").filter(Boolean);
    if(parts.length !== segs.length) return null;
    const params = {};
    for(let i=0;i<parts.length;i++){
      const p = parts[i], s = segs[i];
      if(p.startsWith(":")) params[p.slice(1)] = decodeURIComponent(s);
      else if(p !== s) return null;
    }
    return { params };
  };
}
