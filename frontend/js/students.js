requireAuth();
let editingId = null;

async function loadStudents() {
  const p = new URLSearchParams();
  const search = document.querySelector("#search").value;
  const cls = document.querySelector("#classFilter").value;
  const division = document.querySelector("#divisionFilter").value;
  if (search) p.set("search", search); if (cls) p.set("class", cls); if (division) p.set("division", division);
  const students = await api("/students?" + p);
  const body = document.querySelector("#studentRows");
  body.innerHTML = students.map(s => `<tr>
    <td>${esc(s.rollNumber)}</td><td>${esc(s.studentId)}</td><td>${esc(s.fullName)}</td>
    <td>${esc(s.class)}-${esc(s.division)}</td><td>${esc(s.parentPhone)}</td>
    <td><span class="badge ${s.status === "Active" ? "text-bg-success" : "text-bg-secondary"}">${esc(s.status)}</span></td>
    <td><a class="btn btn-sm btn-outline-primary" href="/edit-student.html?id=${s._id}">Edit</a>
    <button class="btn btn-sm btn-outline-danger" onclick="deleteStudent('${s._id}')">Delete</button></td></tr>`).join("");
}
async function deleteStudent(id) {
  if (!confirm("Delete this student?")) return;
  try { await api("/students/" + id, { method: "DELETE" }); showToast("Student deleted."); loadStudents(); }
  catch (e) { showToast(e.message, "danger"); }
}
document.addEventListener("DOMContentLoaded", () => {
  ["search","classFilter","divisionFilter"].forEach(id => document.querySelector("#"+id).addEventListener("input", loadStudents));
  loadStudents();
});
