const API_BASE = "/api";

async function api(path, options = {}) {
  const token = localStorage.getItem("token");
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(API_BASE + path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) {
    localStorage.clear();
    location.href = "/login.html";
    throw new Error(data.message || "Session expired.");
  }
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data;
}

function qs(name) { return new URLSearchParams(location.search).get(name); }
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c]));
}
function showToast(message, type = "success") {
  const el = document.createElement("div");
  el.className = `alert alert-${type} position-fixed top-0 end-0 m-3 shadow`;
  el.style.zIndex = 2000; el.textContent = message;
  document.body.appendChild(el); setTimeout(() => el.remove(), 3000);
}
function today() { const d=new Date(); const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,"0"); const day=String(d.getDate()).padStart(2,"0"); return `${y}-${m}-${day}`; }
