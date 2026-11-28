requireAuth();

function statusLabel(status) {
  if (status === "success") return "Sent";
  if (status === "failed") return "Failed";
  return "Not Sent";
}

async function retryNotification(id) {
  try {
    await api(`/notifications/${id}/retry`, { method: "POST" });
    showToast("Notification retry completed.");
    await loadNotifications();
  } catch (e) {
    showToast(e.message, "danger");
    await loadNotifications();
  }
}

async function loadNotifications() {
  const rows = await api("/notifications");
  document.querySelector("#rows").innerHTML = rows.length ? rows.map(n => {
    const a = n.attendanceId || {};
    const subject = a.subjectId?.name || "-";
    const time = a.startTime && a.endTime ? `${a.startTime} - ${a.endTime}` : "-";
    const label = statusLabel(n.status);
    const badge = n.status === "success" ? "text-bg-success" : "text-bg-danger";
    const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
    const retry = n.status === "failed" && ["Admin","Teacher"].includes(currentUser.role)
      ? `<button class="btn btn-sm btn-outline-primary" onclick="retryNotification('${n._id}')">Retry</button>`
      : "-";

    return `<tr>
      <td>${esc(n.studentId?.fullName || "")}</td>
      <td>${esc(subject)}</td>
      <td>${a.date ? new Date(a.date).toLocaleDateString() : "-"}</td>
      <td>${esc(time)}</td>
      <td><span class="badge ${badge}">${label}</span></td>
      <td>${esc(n.providerMessageId || n.errorMessage || "-")}</td>
      <td>${retry}</td>
    </tr>`;
  }).join("") : `<tr><td colspan="7" class="text-center text-muted">No notifications found.</td></tr>`;
}

document.addEventListener("DOMContentLoaded", () => {
  loadNotifications().catch(e => showToast(e.message, "danger"));
});
