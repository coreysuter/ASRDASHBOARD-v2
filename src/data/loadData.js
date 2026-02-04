
export async function loadData() {
  // 1) If embedded JSON exists (optional), use it.
  const el = document.getElementById("data");
  if (el && el.textContent && el.type === "application/json") {
    return JSON.parse(el.textContent);
  }

  // 2) Otherwise fetch from data.json in same folder (GitHub Pages friendly)
  const res = await fetch("./data.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load data.json (${res.status})`);
  return await res.json();
}
