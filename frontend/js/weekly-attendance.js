requireAuth();
async function loadClasses() {
  const cs = await api("/classes");
  const select = document.querySelector("#class");
  select.innerHTML = cs.map(c => `<option value="${esc(c.name)}|${esc(c.division)}">${esc(c.name)} - ${esc(c.division)}</option>`).join("");
}
async function runReport() {
  const [cls, division] = document.querySelector("#class").value.split("|");
  const p = new URLSearchParams({ startDate: document.querySelector("#start").value, endDate: document.querySelector("#end").value, class: cls, division });
  const d = await api("/attendance/weekly?" + p);
  const head = document.querySelector("#head");
  head.innerHTML = `<tr><th>Student</th>${d.days.map(x => `<th>${new Date(x).toLocaleDateString(undefined,{weekday:"short"})}</th>`).join("")}<th>Attendance %</th></tr>`;
  document.querySelector("#body").innerHTML = d.rows.map(r => `<tr><td>${esc(r.rollNumber)} - ${esc(r.student)}</td>${r.days.map(v => `<td class="${v==="Present"?"present":v==="Absent"?"absent":""}">${v==="Present"?"P":v==="Absent"?"A":"-"}</td>`).join("")}<td>${r.percentage}%</td></tr>`).join("");
  document.querySelector("#summary").textContent = `Total working/attendance days in range: ${d.totalAttendanceDays}`;
}
document.addEventListener("DOMContentLoaded", () => {
  document.querySelector("#start").value = new Date(Date.now()-6*86400000).toISOString().slice(0,10);
  document.querySelector("#end").value = today();
  loadClasses().catch(e => showToast(e.message,"danger"));
  document.querySelector("#run").onclick = () => runReport().catch(e => showToast(e.message,"danger"));
});
