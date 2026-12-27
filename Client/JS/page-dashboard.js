/* Organizer dashboard page logic */
let allBookings = [];
let allTreks = [];

function toggleMenu() {
  const m = document.getElementById("mobileMenu");
  if (!m) return;
  m.style.display = m.style.display === "flex" ? "none" : "flex";
  m.style.flexDirection = "column";
}

function statusBadge(b) {
  const map = {
    paid: { text: "Paid", cls: "bg-green-100 text-green-700" },
    pending: { text: "Pending", cls: "bg-yellow-100 text-yellow-700" },
    failed: { text: "Failed", cls: "bg-red-100 text-red-600" },
    cancelled: { text: "Cancelled", cls: "bg-red-100 text-red-600" },
  };
  const s = map[b.status] || { text: b.status || "-", cls: "bg-gray-100 text-gray-600" };
  return `<span class="inline-block ${s.cls} text-xs font-semibold px-2 py-0.5 rounded-full">${esc(s.text)}</span>`;
}

async function loadDashboard() {
  const user = TrekApp.getUser();
  const email = user.organizerEmail || user.email;
  if (!email) {
    document.getElementById("bookingsTable").innerHTML =
      `<tr><td colspan="8" class="text-center py-8 text-red-400">Session expired. Please log in again.</td></tr>`;
    return;
  }
  document.getElementById("dashEmail").textContent = email;

  document.getElementById("trekBreakdown").innerHTML =
    `<div class="skeleton h-12 w-full"></div><div class="skeleton h-12 w-full mb-3"></div>`;

  try {
    const [bookings, treks] = await Promise.all([
      apiFetch("/organizerbookings"),
      apiFetch("/my-treks"),
    ]);
    allBookings = Array.isArray(bookings) ? bookings : [];
    allTreks = Array.isArray(treks) ? treks : [];
    renderStats();
    renderTrekBreakdown();
    renderBookingsTable(allBookings);
    renderRecentBookings();
  } catch (err) {
    if (err.status === 401) {
      TrekApp.clearSession();
      document.getElementById("bookingsTable").innerHTML =
        `<tr><td colspan="8" class="text-center py-8 text-red-400">Session expired. Please log in again.</td></tr>`;
      return;
    }
    document.getElementById("bookingsTable").innerHTML =
      `<tr><td colspan="8" class="text-center py-8 text-red-400">Error loading data: ${esc(err.message)}</td></tr>`;
  }
}

function paidBookings() {
  return allBookings.filter((b) => b.status === "paid");
}

function renderStats() {
  const paid = paidBookings();
  const totalPax = paid.reduce((s, b) => s + (Number(b.participants) || 0), 0);
  const totalRev = paid.reduce((s, b) => s + (Number(b.amountPaid) || 0), 0);
  document.getElementById("statTreks").textContent = allTreks.length;
  document.getElementById("statBookings").textContent = paid.length;
  document.getElementById("statParticipants").textContent = totalPax;
  document.getElementById("statRevenue").innerHTML = "&#8377;" + formatINR(totalRev);
}

function renderTrekBreakdown() {
  const bd = document.getElementById("trekBreakdown");
  if (!allTreks.length) {
    bd.innerHTML = `<p class="text-gray-400 text-sm text-center py-4">No treks listed yet.</p>`;
    return;
  }
  const paid = paidBookings();
  const byId = {};
  paid.forEach((b) => {
    const key = String(b.trekId || "");
    if (!byId[key]) byId[key] = { amount: 0, count: 0 };
    byId[key].amount += Number(b.amountPaid) || 0;
    byId[key].count += 1;
  });

  bd.innerHTML = allTreks
    .map((t) => {
      const stat = byId[String(t._id)] || { amount: 0, count: 0 };
      return `
    <div class="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
      <div class="min-w-0 pr-2">
        <p class="text-sm font-semibold text-gray-800 truncate">${esc(t.trekName)}</p>
        <p class="text-xs text-gray-500">&#8377;${formatINR(t.price)}/person &bull; Max ${esc(t.maxParticipants)}</p>
      </div>
      <div class="text-right flex-shrink-0">
        <p class="text-sm font-bold text-green-700">&#8377;${formatINR(stat.amount)}</p>
        <p class="text-xs text-gray-400">${stat.count} booking${stat.count === 1 ? "" : "s"}</p>
      </div>
    </div>`;
    })
    .join("");
}

function renderRecentBookings() {
  const rb = document.getElementById("recentBookings");
  const recent = paidBookings()
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);
  if (!recent.length) {
    rb.innerHTML = `<p class="text-gray-400 text-sm text-center py-4">No paid bookings yet.</p>`;
    return;
  }
  rb.innerHTML = recent
    .map(
      (b) => `
    <div class="flex items-center justify-between p-3 hover:bg-gray-50 rounded-xl transition mb-1">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-9 h-9 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-sm flex-shrink-0">${esc(String(b.trekkerName || "?").charAt(0).toUpperCase())}</div>
        <div class="min-w-0">
          <p class="text-sm font-semibold text-gray-800 truncate">${esc(b.trekkerName)}</p>
          <p class="text-xs text-gray-500 truncate">${esc(b.trekName)} &bull; ${esc(b.participants)} pax</p>
        </div>
      </div>
      <div class="text-right flex-shrink-0">
        <p class="text-sm font-bold text-green-700">&#8377;${formatINR(b.amountPaid)}</p>
        <p class="text-xs text-gray-400">${esc(new Date(b.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }))}</p>
      </div>
    </div>`
    )
    .join("");
}

function renderBookingsTable(bookings) {
  const tbody = document.getElementById("bookingsTable");
  const noMsg = document.getElementById("noBookingsMsg");
  if (!bookings.length) {
    tbody.innerHTML = "";
    noMsg.classList.remove("hidden");
    return;
  }
  noMsg.classList.add("hidden");
  tbody.innerHTML = bookings
    .map((b, i) => {
      const isCancelled = b.status === "cancelled";
      const cancellable = b.status === "paid" || b.status === "pending";
      const actionCell = isCancelled
        ? statusBadge(b)
        : cancellable
          ? `<button onclick="cancelBookingOrg('${esc(b._id)}')" class="text-xs bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 transition font-semibold">Cancel</button>`
          : statusBadge(b);
      return `
    <tr class="hover:bg-gray-50 transition ${i % 2 === 0 ? "" : "bg-gray-50/30"} ${isCancelled ? "opacity-60" : ""}">
      <td class="px-4 py-3">
        <p class="font-semibold text-gray-800">${esc(b.trekkerName)}</p>
        <p class="text-xs text-gray-500">${esc(b.trekkerEmail)}</p>
        <p class="text-xs text-gray-400">${esc(b.trekkerPhone)}</p>
      </td>
      <td class="px-4 py-3"><p class="font-medium text-gray-700">${esc(b.trekName)}</p><p class="text-xs text-gray-400">${esc(b.trekDate || "")}</p></td>
      <td class="px-4 py-3 text-xs text-gray-600">${esc(new Date(b.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }))}</td>
      <td class="px-4 py-3"><span class="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full text-xs font-semibold">${esc(b.participants)} pax</span></td>
      <td class="px-4 py-3 font-bold text-green-700">&#8377;${formatINR(b.amountPaid)}</td>
      <td class="px-4 py-3 text-xs text-gray-600">${esc(b.gender || "-")}</td>
      <td class="px-4 py-3"><span class="font-mono text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">${b.razorpayPaymentId ? esc(String(b.razorpayPaymentId).slice(-10)) + "..." : "-"}</span></td>
      <td class="px-4 py-3">${actionCell}<div class="mt-1">${!isCancelled && cancellable ? statusBadge(b) : ""}</div></td>
    </tr>`;
    })
    .join("");
}

async function cancelBookingOrg(bookingId) {
  if (!confirm("Are you sure you want to cancel this booking? Paid bookings are refunded automatically.")) return;
  try {
    const data = await apiFetch(`/cancelbooking/${encodeURIComponent(bookingId)}`, { method: "PATCH" });
    alert(data.message || "Booking cancelled successfully.");
    loadDashboard();
  } catch (err) {
    alert(err.message || "Failed to cancel booking.");
  }
}

function filterBookings() {
  const q = document.getElementById("searchBooking").value.toLowerCase();
  const filtered = allBookings.filter(
    (b) =>
      String(b.trekkerName || "").toLowerCase().includes(q) ||
      String(b.trekName || "").toLowerCase().includes(q) ||
      String(b.trekkerEmail || "").toLowerCase().includes(q)
  );
  renderBookingsTable(filtered);
}

window.addEventListener("DOMContentLoaded", () => {
  if (!TrekApp.requireRole("organizer")) return;
  const saved = TrekApp.getUser().organizerEmail || TrekApp.getUser().email;
  if (saved) document.getElementById("dashEmail").textContent = saved;
  loadDashboard();
});
