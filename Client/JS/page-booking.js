/* Booking page logic: loads trek from the server and creates/verifies a Razorpay order. */
(function () {
  const DEFAULT_TREK_IMG =
    "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=200&q=60";
  const SB_DEFIMG = DEFAULT_TREK_IMG;

  let trek = null;
  let pax = 1;

  const $ = (id) => document.getElementById(id);
  const val = (id) => ($(id) ? $(id).value.trim() : "");

  function showSummaryError(message) {
    const name = $("summaryName");
    if (name) name.textContent = message;
    const btn = $("payBtn");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = "Booking unavailable";
    }
  }

  function renderSummary() {
    if (!trek) return;
    const img = $("summaryImg");
    img.src = /^https?:\/\//i.test(trek.imageUrl || "") ? trek.imageUrl : DEFAULT_TREK_IMG;
    img.onerror = () => {
      img.src = DEFAULT_TREK_IMG;
    };
    $("summaryName").textContent = trek.trekName || "Trek";
    $("summaryLocation").textContent = [trek.location, trek.state].filter(Boolean).join(", ");
    $("summaryDuration").textContent = trek.duration ? "\u23F1 " + trek.duration : "";
    $("summaryDifficulty").textContent = trek.difficulty ? "\u26F0 " + trek.difficulty : "";
    $("summaryPrice").textContent = Number(trek.price || 0).toLocaleString("en-IN");
    updateTotals();
  }

  function updateTotals() {
    if (!trek) return;
    const total = Number(trek.price || 0) * pax;
    const fmt = total.toLocaleString("en-IN");
    $("totalDisplay").textContent = fmt;
    $("finalTotal").textContent = fmt;
    $("payBtnAmt").textContent = fmt;
    $("summaryLine").textContent =
      pax + " participant" + (pax !== 1 ? "s" : "") + " x \u20B9" + Number(trek.price || 0).toLocaleString("en-IN");
  }

  window.changePax = function (d) {
    if (!trek) return;
    const maxPax = Math.max(1, Number(trek.maxParticipants) || 1);
    pax = Math.min(maxPax, Math.max(1, pax + d));
    $("paxCount").textContent = pax;
    updateTotals();
  };

  window.formatAadhar = function (el) {
    const v = el.value.replace(/\D/g, "").slice(0, 12);
    el.value = v.replace(/(.{4})/g, "$1 ").trim();
  };

  window.showStep = function (n) {
    [1, 2, 3].forEach((i) => {
      $("step" + i).classList.add("hidden");
      $("step" + i + "bar").className = "step";
    });
    $("step" + n).classList.remove("hidden");
    $("step" + n + "bar").classList.add("active");
    for (let i = 1; i < n; i++) $("step" + i + "bar").classList.add("done");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  function showErr(step, msg) {
    const el = $("err" + step);
    el.textContent = msg;
    el.classList.remove("hidden");
    window.setTimeout(() => el.classList.add("hidden"), 5000);
  }

  window.goStep = function (n) {
    if (n === 2) {
      const nm = val("bkName");
      const ag = val("bkAge");
      const gd = $("bkGender").value;
      const ph = val("bkPhone").replace(/\D/g, "");
      const em = val("bkEmail");
      const ad = val("bkAddress");
      if (!nm || !ag || !gd || !ph || !em || !ad) {
        showErr(1, "Please fill in all required fields.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        showErr(1, "Enter a valid email address.");
        return;
      }
      if (!/^\d{10}$/.test(ph)) {
        showErr(1, "Enter a valid 10-digit phone number.");
        return;
      }
      if (Number(ag) < 5 || Number(ag) > 100) {
        showErr(1, "Age must be between 5 and 100.");
        return;
      }
    }
    if (n === 3) {
      const aa = val("bkAadhar").replace(/\s/g, "");
      const en = val("bkEmgName");
      const ep = val("bkEmgPhone").replace(/\D/g, "");
      if (!aa || !en || !ep) {
        showErr(2, "Please fill in all fields.");
        return;
      }
      if (!/^\d{12}$/.test(aa)) {
        showErr(2, "Aadhar must be exactly 12 digits.");
        return;
      }
      if (!/^\d{10}$/.test(ep)) {
        showErr(2, "Enter a valid 10-digit emergency phone number.");
        return;
      }
    }
    window.showStep(n);
  };

  window.proceedToPayment = async function () {
    if (!trek) {
      showErr(3, "Trek information is not available. Please go back and try again.");
      return;
    }
    if (new Date(trek.startDate).getTime() <= Date.now()) {
      showErr(3, "Booking is closed for this trek.");
      return;
    }
    if (!$("riskCheck").checked) {
      showErr(3, "You must read and accept the Risk Acknowledgement to proceed.");
      return;
    }
    if (typeof window.Razorpay !== "function") {
      showErr(3, "Payment gateway failed to load. Please refresh and try again.");
      return;
    }

    const btn = $("payBtn");
    btn.disabled = true;
    btn.innerHTML = "Processing...";

    const payload = {
      trekId: trek._id,
      participants: pax,
      trekkerName: val("bkName"),
      trekkerPhone: val("bkPhone"),
      emergencyPhone: val("bkEmgPhone"),
      age: Number(val("bkAge")),
      gender: $("bkGender").value,
      address: val("bkAddress"),
      aadharNumber: val("bkAadhar").replace(/\s/g, ""),
      riskAcknowledged: true,
    };
    const savedEmail = TrekApp.getUser().email;
    if (!savedEmail) {
      showErr(3, "Please login again to continue.");
      btn.disabled = false;
      btn.innerHTML = "&#x1F4B3; Pay &#8377;" + (Number(trek.price) * pax).toLocaleString("en-IN");
      return;
    }

    const resetBtn = () => {
      btn.disabled = false;
      btn.innerHTML = "&#x1F4B3; Pay &#8377;" + (Number(trek.price) * pax).toLocaleString("en-IN");
    };

    try {
      const data = await apiFetch("/create-order", { method: "POST", body: payload });

      const options = {
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "TrekFast",
        description: data.trekName,
        order_id: data.orderId,
        prefill: {
          name: payload.trekkerName,
          email: savedEmail,
          contact: payload.trekkerPhone,
        },
        theme: { color: "#15803d" },
        handler: async (response) => {
          try {
            await apiFetch("/verify-payment", {
              method: "POST",
              body: {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                bookingId: data.bookingId,
              },
            });
            window.location.href =
              "mybooking.html?success=1&payId=" +
              encodeURIComponent(response.razorpay_payment_id) +
              "&trek=" +
              encodeURIComponent(data.trekName || "");
          } catch (verifyErr) {
            showErr(3, verifyErr.message || "Payment verification failed.");
            resetBtn();
          }
        },
        modal: { ondismiss: resetBtn },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", (r) => {
        showErr(3, "Payment failed: " + ((r && r.error && r.error.description) || "please try again."));
        resetBtn();
      });
      rzp.open();
    } catch (err) {
      showErr(3, err.message || "Server error. Please try again.");
      resetBtn();
    }
  };

  // ---------- Sidebar bookings ----------
  function show(id) {
    const el = $(id);
    if (el) el.classList.remove("hidden");
  }
  function hide(id) {
    const el = $(id);
    if (el) el.classList.add("hidden");
  }

  window.loadSidebarBookings = async function () {
    ["sbNotLoggedIn", "sbList", "sbEmpty", "sbError", "sbFooter"].forEach(hide);
    show("sbLoading");

    try {
      const bookings = await apiFetch("/mybookings");
      hide("sbLoading");
      const list = Array.isArray(bookings) ? bookings : [];
      if (!list.length) {
        show("sbEmpty");
        return;
      }

      const recent = list.slice(0, 5);
      const container = $("sbList");
      container.innerHTML = recent
        .map((b) => {
          const end = b.trekEndDate ? new Date(b.trekEndDate) : b.trekDate ? new Date(b.trekDate) : null;
          const expired = end ? end < new Date() : false;
          const isFailed = b.status === "failed";
          const isPending = b.status === "pending";
          const isCancelled = b.status === "cancelled";
          const badgeCls = isCancelled
            ? "bg-red-100 text-red-600"
            : isFailed
              ? "bg-red-100 text-red-600"
              : isPending
                ? "bg-yellow-100 text-yellow-700"
                : expired
                  ? "bg-gray-100 text-gray-500"
                  : "bg-green-100 text-green-700";
          const badgeTxt = isCancelled
            ? "Cancelled"
            : isFailed
              ? "Failed"
              : isPending
                ? "Pending"
                : expired
                  ? "Completed"
                  : "Active";
          const bookedOn = new Date(b.createdAt || Date.now()).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          });
          const img = /^https?:\/\//i.test(b.trekImage || "") ? b.trekImage : SB_DEFIMG;
          return `
          <div class="flex gap-3 p-4 hover:bg-gray-50 transition">
            <img src="${esc(img)}" alt="${esc(b.trekName)}"
              class="w-14 h-14 rounded-xl object-cover flex-shrink-0 ${expired ? "opacity-60 grayscale" : ""}"
              onerror="this.src='${SB_DEFIMG}'">
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-gray-800 text-sm truncate">${esc(b.trekName)}</p>
              <p class="text-xs text-gray-400 mt-0.5">${esc(b.trekDate || "Date TBD")}</p>
              <div class="flex items-center justify-between mt-1.5 gap-2">
                <span class="text-xs font-bold text-green-700">&#8377;${formatINR(b.amountPaid)}</span>
                <span class="text-xs font-semibold px-2 py-0.5 rounded-full ${badgeCls}">${badgeTxt}</span>
              </div>
              <p class="text-xs text-gray-300 mt-1">Booked ${esc(bookedOn)}</p>
            </div>
          </div>`;
        })
        .join("");

      show("sbList");
      show("sbFooter");
      const link = document.querySelector("#sbFooter a");
      if (link && list.length > 5) link.textContent = "View all " + list.length + " bookings \u2192";
    } catch (err) {
      hide("sbLoading");
      if (err.status === 401) {
        show("sbNotLoggedIn");
        return;
      }
      show("sbError");
      $("sbErrorMsg").textContent = err.message || "Could not load bookings.";
    }
  };

  document.addEventListener("DOMContentLoaded", async () => {
    if (!TrekApp.requireRole("trekker")) return;

    const user = TrekApp.getUser();
    if (user.email && $("bkEmail")) $("bkEmail").value = user.email;
    if (user.name && $("bkName")) $("bkName").value = user.name;
    if (TrekApp.getToken()) loadSidebarBookings();
    else show("sbNotLoggedIn");

    const id = new URLSearchParams(window.location.search).get("trekId") || "";
    if (!/^[a-f\d]{24}$/i.test(id)) {
      hide("sbLoading");
      showSummaryError("Invalid trek. Please choose a trek again.");
      return;
    }

    try {
      trek = await apiFetch("/treks/" + encodeURIComponent(id), { auth: false });
      renderSummary();
      if (new Date(trek.startDate).getTime() <= Date.now()) {
        showErr(3, "Booking is closed for this trek.");
        const btn = $("payBtn");
        btn.disabled = true;
        btn.innerHTML = "Booking Closed";
      }
    } catch (err) {
      showSummaryError(err.message || "Could not load trek details.");
    }
  });
})();
