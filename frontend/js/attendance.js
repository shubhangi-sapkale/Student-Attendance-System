requireAuth();
let students = [];

async function loadClasses() {
  const classes = await api("/classes");
  document.querySelector("#class").innerHTML = classes.map(c => `<option value="${esc(c.name)}" data-division="${esc(c.division)}">${esc(c.name)} - ${esc(c.division)}</option>`).join("");
  if (classes.length) loadStudentsForClass();
}
async function loadStudentsForClass() {
  const opt = document.querySelector("#class").selectedOptions[0];
  const cls = opt?.value, div = opt?.dataset.division;
  document.querySelector("#division").value = div || "";
  if (!cls || !div) return;
  students = await api(`/students?class=${encodeURIComponent(cls)}&division=${encodeURIComponent(div)}&status=Active`);
  document.querySelector("#rows").innerHTML = students.map((s,i) => `<tr>
    <td>${s.rollNumber}</td><td>${esc(s.fullName)}</td>
    <td><input type="radio" name="s-${s._id}" value="Present" checked></td>
    <td><input type="radio" name="s-${s._id}" value="Absent"></td></tr>`).join("");
}
function setAll(status) {
  document.querySelectorAll(`input[value="${status}"]`).forEach(x => x.checked = true);
}
async function submitAttendance() {
  const records = students.map(s => ({ studentId: s._id, status: document.querySelector(`input[name="s-${s._id}"]:checked`).value }));
  try {
    const d = await api("/attendance", { method: "POST", body: JSON.stringify({
      date: document.querySelector("#date").value,
      class: document.querySelector("#class").value,
      division: document.querySelector("#division").value,
      records
    })});
    document.querySelector("#result").innerHTML = `<div class="alert alert-success">Attendance submitted. Total: ${d.total} | Present: ${d.present} | Absent: ${d.absent} | ${d.percentage}%</div>`;
  } catch(e) { showToast(e.message, "danger"); }
}
document.addEventListener("DOMContentLoaded", () => {
  document.querySelector("#date").value = today();
  document.querySelector("#class").addEventListener("change", loadStudentsForClass);
  document.querySelector("#allPresent").onclick = () => setAll("Present");
  document.querySelector("#allAbsent").onclick = () => setAll("Absent");
  document.querySelector("#submit").onclick = submitAttendance;
  loadClasses().catch(e => showToast(e.message, "danger"));
});
