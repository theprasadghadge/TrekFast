/* My Bookings page logic */
(function () {
  const DEF_IMG =
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=60";
  let allBookings = [];

  window.toggleMenu = function () {
    const m = document.getElementById("mobileMenu");
    if (m) m.classList.toggle("open");
  };

  const show = (id) => document.getElementById(id).classList.remove("hidden");
  const hide = (id) => document.getElementById(id).classList.add("hidden");

  function getEnd(b) {
    if (b.trekEndDate) return new Date(b.trekEndDate);
    if (b.trekDate) {
      const d = new Date(b.trekDate);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  function bookingState(b) {
    const end = getEnd(b);
    const completed = b.status === "paid" && end && end < new Date();
    return {
      end,
      completed,
      active: b.status === "paid" && !completed,
    };
  }

  window.loadBookings = async function () {
    ["notLoggedIn", "bookingsList", "emptyState", "emptyFilter", "errorState", "statsRow", "filterRow"].forEach(hide);
    show("loadingState");
    try {
      const data = await apiFetch("/mybookings");
      hide("loadingState");
      allBookings = Array.isArray(data) ? data : [];
      if (!allBookings.length) {
        show("emptyState");
        return;
      }

      let active = 0;
      let completed = 0;
      let spent = 0;
      allBookings.forEach((b) => {
        const st = bookingState(b);
        if (st.active) active++;
        if (st.completed) completed++;
        if (b.status === "paid") spent += Number(b.amountPaid) || 0;
      });

      document.getElementById("statTotal").textContent = allBookings.length;
      document.getElementById("statActive").textContent = active;
      document.getElementById("statCompleted").textContent = completed;
      document.getElementById("statSpent").textContent = "\u20B9" + spent.toLocaleString("en-IN");

      show("statsRow");
      show("filterRow");
      renderBookings(allBookings);
    } catch (err) {
      hide("loadingState");
      if (err.status === 401) {
        TrekApp.clearSession();
        show("notLoggedIn");
        return;
      }
      show("errorState");
      document.getElementById("errorMsg").textContent = err.message || "Could not load bookings.";
    }
  };

  window.filterBookings = function (type, btn) {
    document.querySelectorAll(".filter-tab").forEach((t) => {
      t.className =
        "filter-tab px-4 py-2 rounded-full text-sm font-medium text-gray-600 border border-gray-300 bg-white hover:border-green-600 hover:text-green-700 transition";
    });
    btn.className =
      "filter-tab active px-4 py-2 rounded-full text-sm font-medium bg-green-700 text-white border border-green-700 transition";

    let filtered = allBookings;
    if (type === "active") filtered = allBookings.filter((b) => bookingState(b).active);
    else if (type === "completed") filtered = allBookings.filter((b) => bookingState(b).completed);
    else if (type === "pending") filtered = allBookings.filter((b) => b.status === "pending");
    else if (type === "failed") filtered = allBookings.filter((b) => b.status === "failed");
    else if (type === "cancelled") filtered = allBookings.filter((b) => b.status === "cancelled");

    if (!filtered.length) {
      hide("bookingsList");
      show("emptyFilter");
    } else {
      hide("emptyFilter");
      renderBookings(filtered);
    }
  };

  function renderBookings(bookings) {
    const list = document.getElementById("bookingsList");
    const now = new Date();

    list.innerHTML = bookings
      .map((b) => {
        const end = getEnd(b);
        const expired = end ? end < now : false;
        const isFailed = b.status === "failed";
        const isPending = b.status === "pending";
        const isCancelled = b.status === "cancelled";
        const isPaid = b.status === "paid";

        let badgeCls = "badge-active";
        let badgeTxt = "Active";
        let badgeIcon = "&#9989;";
        if (isCancelled) {
          badgeCls = "badge-cancelled";
          badgeTxt = "Cancelled";
          badgeIcon = "&#10060;";
        } else if (isFailed) {
          badgeCls = "badge-failed";
          badgeTxt = "Payment Failed";
          badgeIcon = "&#10060;";
        } else if (isPending) {
          badgeCls = "badge-pending";
          badgeTxt = "Pending";
          badgeIcon = "&#9203;";
        } else if (isPaid && expired) {
          badgeCls = "badge-expired";
          badgeTxt = "Completed";
          badgeIcon = "&#127937;";
        }

        const bookedOn = new Date(b.createdAt || Date.now()).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        });
        const trekDateFmt = b.trekDate ? b.trekDate : "Date TBD";
        const img = /^https?:\/\//i.test(b.trekImage || "") ? b.trekImage : DEF_IMG;
        const imgFilter = expired && isPaid ? "grayscale opacity-70" : "";
        const canCancel = isPaid || isPending;
        const cancelBtn = canCancel
          ? `<button onclick="cancelMyBooking('${esc(b._id)}')" class="text-xs bg-red-50 text-red-600 border border-red-200 px-4 py-1.5 rounded-lg hover:bg-red-100 transition font-semibold">&#10005; Cancel Booking</button>`
          : "";

        return `
          <div class="booking-card bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col sm:flex-row ${isCancelled ? "opacity-70" : ""}">
            <div class="sm:w-48 md:w-56 flex-shrink-0">
              <img src="${esc(img)}" alt="${esc(b.trekName)}"
                class="w-full h-48 sm:h-full object-cover ${imgFilter}"
                onerror="this.src='${DEF_IMG}'">
            </div>
            <div class="flex-1 p-5 flex flex-col justify-between gap-3">
              <div class="flex items-start justify-between gap-2 flex-wrap">
                <div>
                  <h3 class="text-lg font-bold text-gray-800">${esc(b.trekName || "Trek")}</h3>
                  ${b.trekLocation ? `<p class="text-sm text-gray-400 mt-0.5">&#128205; ${esc(b.trekLocation)}</p>` : ""}
                </div>
                <span class="text-xs font-semibold px-3 py-1 rounded-full ${badgeCls} flex-shrink-0">
                  ${badgeIcon} ${badgeTxt}
                </span>
              </div>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div class="bg-gray-50 rounded-xl p-3">
                  <p class="text-xs text-gray-400 font-medium">Trek Date</p>
                  <p class="font-semibold text-gray-700 mt-0.5">&#128197; ${esc(trekDateFmt)}</p>
                </div>
                <div class="bg-gray-50 rounded-xl p-3">
                  <p class="text-xs text-gray-400 font-medium">Participants</p>
                  <p class="font-semibold text-gray-700 mt-0.5">&#128101; ${esc(b.participants || 1)} person${(b.participants || 1) > 1 ? "s" : ""}</p>
                </div>
                <div class="bg-green-50 rounded-xl p-3 col-span-2 sm:col-span-1">
                  <p class="text-xs text-gray-400 font-medium">Amount Paid</p>
                  <p class="font-bold text-green-700 mt-0.5 text-base">&#8377;${formatINR(b.amountPaid)}</p>
                </div>
              </div>
              <div class="flex items-center justify-between text-xs text-gray-400 pt-1 border-t border-gray-50 flex-wrap gap-2">
                <span>Booking ID: <span class="font-mono text-gray-500">${b._id ? esc(String(b._id).slice(-8).toUpperCase()) : "N/A"}</span></span>
                <div class="flex items-center gap-3">
                  <span>Booked on ${esc(bookedOn)}</span>
                  ${cancelBtn}
                </div>
              </div>
            </div>
          </div>`;
      })
      .join("");

    show("bookingsList");
  }

  window.cancelMyBooking = async function (bookingId) {
    if (!confirm("Are you sure you want to cancel this booking? Paid bookings are refunded automatically.")) return;
    try {
      const data = await apiFetch("/cancelbooking/" + encodeURIComponent(bookingId), { method: "PATCH" });
      const overlay = document.getElementById("cancelSuccessOverlay");
      const note = document.getElementById("cancelSuccessNote");
      if (note) note.textContent = data.message || "Your booking has been cancelled.";
      overlay.classList.remove("hidden");
      overlay.classList.add("flex");
      await loadBookings();
    } catch (err) {
      alert(err.message || "Failed to cancel booking.");
    }
  };

  window.closeCancelSuccess = function () {
    const overlay = document.getElementById("cancelSuccessOverlay");
    overlay.classList.add("hidden");
    overlay.classList.remove("flex");
  };

  document.addEventListener("DOMContentLoaded", () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("success") === "1") {
      const trek = urlParams.get("trek");
      const payId = urlParams.get("payId");
      let msg = trek ? `Your booking for ${trek} is confirmed.` : "Your trek has been booked successfully.";
      if (payId) msg += ` Payment ID: ${payId}`;
      document.getElementById("successMsg").textContent = msg;
      show("successBanner");
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (!TrekApp.requireRole("trekker")) return;
    if (!TrekApp.getToken()) {
      hide("loadingState");
      show("notLoggedIn");
      return;
    }
    loadBookings();
  });
})();
