/* Organizer "Your Trek" page: create, edit and remove treks. */
(function () {
  const DIFF_COLORS = {
    Easy: "bg-green-100 text-green-800",
    Moderate: "bg-yellow-100 text-yellow-800",
    Difficult: "bg-orange-100 text-orange-800",
    Extreme: "bg-red-100 text-red-800",
  };
  const DEF_IMG =
    "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80";

  let myTreks = [];
  const $ = (id) => document.getElementById(id);
  const valueOf = (id) => ($(id) ? $(id).value.trim() : "");

  window.toggleMenu = function () {
    const m = $("mobileMenu");
    if (!m) return;
    m.style.display = m.style.display === "flex" ? "none" : "flex";
    m.style.flexDirection = "column";
  };

  window.scrollToForm = function () {
    const el = $("addTrekSection");
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  function showMsg(msg, ok = true) {
    const el = $("formMsg");
    el.textContent = msg;
    el.className =
      "mb-4 px-4 py-3 rounded-lg text-sm font-medium " +
      (ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800");
    el.classList.remove("hidden");
    window.setTimeout(() => el.classList.add("hidden"), 5000);
  }

  function readTrekForm() {
    return {
      trekName: valueOf("trekName"),
      location: valueOf("location"),
      state: valueOf("state"),
      description: valueOf("description"),
      difficulty: valueOf("difficulty"),
      duration: valueOf("duration"),
      distance: valueOf("distance"),
      altitude: valueOf("altitude"),
      startingPoint: valueOf("startingPoint"),
      endingPoint: valueOf("endingPoint"),
      startDate: valueOf("startDate"),
      endDate: valueOf("endDate"),
      meetingTime: valueOf("meetingTime"),
      maxParticipants: valueOf("maxParticipants"),
      price: valueOf("price"),
      includes: valueOf("includes"),
      excludes: valueOf("excludes"),
      organizerName: valueOf("organizerName"),
      organizerEmail: valueOf("organizerEmail"),
      organizerPhone: valueOf("organizerPhone"),
      imageUrl: valueOf("imageUrl"),
    };
  }

  window.submitTrek = async function () {
    const btn = $("submitBtn");
    const fields = readTrekForm();
    const required = [
      "trekName",
      "location",
      "state",
      "description",
      "difficulty",
      "duration",
      "distance",
      "startingPoint",
      "endingPoint",
      "startDate",
      "endDate",
      "meetingTime",
      "maxParticipants",
      "price",
      "organizerName",
      "organizerEmail",
      "organizerPhone",
    ];
    for (const k of required) {
      if (!fields[k]) {
        showMsg("Please fill in: " + k.replace(/([A-Z])/g, " $1").toLowerCase(), false);
        return;
      }
    }
    if (fields.startDate > fields.endDate) {
      showMsg("Start date cannot be after the end date. Please fix the dates.", false);
      return;
    }

    btn.disabled = true;
    btn.innerHTML = "Adding...";
    try {
      const data = await apiFetch("/addtrek", { method: "POST", body: fields });
      showMsg(data.message || "Trek added successfully!", true);
      const section = $("addTrekSection");
      if (section) {
        section.querySelectorAll("input, textarea, select").forEach((el) => {
          if (el.id !== "organizerEmail" && el.id !== "organizerName" && el.id !== "organizerPhone") {
            el.value = "";
          }
        });
      }
      await loadMyTreks();
    } catch (err) {
      showMsg(err.message || "Failed to add trek.", false);
    } finally {
      btn.disabled = false;
      btn.innerHTML = "&#128640; Add Trek";
    }
  };

  window.loadMyTreks = async function () {
    const container = $("orgTreksList");
    container.innerHTML = `<p class="text-gray-400 col-span-3 text-center py-10">Loading your treks...</p>`;
    try {
      const treks = await apiFetch("/my-treks");
      myTreks = Array.isArray(treks) ? treks : [];
      if (!myTreks.length) {
        container.innerHTML = `<p class="text-gray-400 col-span-3 text-center py-10">No treks listed yet. Add your first trek above!</p>`;
        return;
      }
      container.innerHTML = myTreks
        .map((t) => {
          const img = /^https?:\/\//i.test(t.imageUrl || "") ? t.imageUrl : DEF_IMG;
          return `
        <div class="trek-card">
          <div class="relative h-44 overflow-hidden">
            <img src="${esc(img)}" alt="${esc(t.trekName)}" class="w-full h-full object-cover" onerror="this.src='${DEF_IMG}'">
            <span class="diff-badge absolute top-3 right-3 ${DIFF_COLORS[t.difficulty] || "bg-gray-100 text-gray-700"}">${esc(t.difficulty)}</span>
          </div>
          <div class="p-4">
            <h3 class="text-base font-bold text-gray-800 mb-1">${esc(t.trekName)}</h3>
            <p class="text-green-700 text-xs font-medium mb-3">&#128205; ${esc(t.location)}, ${esc(t.state)}</p>
            <div class="grid grid-cols-2 gap-1 text-xs text-gray-600 mb-3">
              <span>&#9201; ${esc(t.duration)}</span>
              <span>&#128101; Max ${esc(t.maxParticipants)}</span>
              <span>&#128176; &#8377;${formatINR(t.price)}</span>
              <span>&#128197; ${esc(new Date(t.startDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" }))}</span>
            </div>
            <div class="flex gap-2">
              <button onclick="location.href='dashboard.html'" class="flex-1 text-xs border border-green-700 text-green-700 py-2 rounded-lg hover:bg-green-50 transition font-semibold">&#128202; Bookings</button>
              <button onclick="openEditModalById('${esc(t._id)}')" class="flex-1 text-xs border border-blue-500 text-blue-600 py-2 rounded-lg hover:bg-blue-50 transition font-semibold">&#9998; Edit</button>
              <button onclick="deleteTrek('${esc(t._id)}')" class="flex-1 text-xs bg-red-50 text-red-600 border border-red-200 py-2 rounded-lg hover:bg-red-100 transition font-semibold">&#128465; Delete</button>
            </div>
          </div>
        </div>`;
        })
        .join("");
    } catch (err) {
      if (err.status === 401) {
        TrekApp.clearSession();
        window.location.replace("index.html");
        return;
      }
      container.innerHTML = `<p class="text-red-500 col-span-3 text-center py-10">${esc(err.message || "Error loading treks.")}</p>`;
    }
  };

  window.deleteTrek = async function (id) {
    if (!confirm("Delete this trek? It will be removed from listings; existing bookings stay intact.")) return;
    try {
      const data = await apiFetch("/deletetrek/" + encodeURIComponent(id), { method: "DELETE" });
      alert(data.message || "Trek removed successfully.");
      await loadMyTreks();
    } catch (err) {
      alert(err.message || "Could not delete trek.");
    }
  };

  // ---------- Edit modal ----------
  window.openEditModalById = function (id) {
    const trek = myTreks.find((t) => String(t._id) === String(id));
    if (trek) openEditModal(trek);
  };

  function openEditModal(trek) {
    $("editTrekId").value = trek._id;
    $("editModalSubtitle").textContent = trek.trekName || "";
    $("editTrekName").value = trek.trekName || "";
    $("editLocation").value = trek.location || "";
    $("editState").value = trek.state || "";
    $("editDifficulty").value = trek.difficulty || "";
    $("editDescription").value = trek.description || "";
    $("editDuration").value = trek.duration || "";
    $("editDistance").value = trek.distance || "";
    $("editAltitude").value = trek.altitude || "";
    $("editStartingPoint").value = trek.startingPoint || "";
    $("editEndingPoint").value = trek.endingPoint || "";
    $("editImageUrl").value = trek.imageUrl || "";
    $("editStartDate").value = trek.startDate ? new Date(trek.startDate).toISOString().slice(0, 10) : "";
    $("editEndDate").value = trek.endDate ? new Date(trek.endDate).toISOString().slice(0, 10) : "";
    $("editMeetingTime").value = trek.meetingTime || "";
    $("editMaxParticipants").value = trek.maxParticipants || "";
    $("editPrice").value = trek.price || "";
    $("editIncludes").value = trek.includes || "";
    $("editExcludes").value = trek.excludes || "";
    $("editFormMsg").classList.add("hidden");
    $("editModal").classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  window.closeEditModal = function () {
    $("editModal").classList.add("hidden");
    document.body.style.overflow = "";
  };

  function showEditMsg(msg, ok = true) {
    const el = $("editFormMsg");
    el.textContent = msg;
    el.className =
      "px-4 py-3 rounded-lg text-sm font-medium " +
      (ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800");
    el.classList.remove("hidden");
    if (ok) window.setTimeout(() => el.classList.add("hidden"), 4000);
  }

  window.saveEditTrek = async function () {
    const id = $("editTrekId").value;
    const btn = $("editSaveBtn");
    const fields = {
      trekName: valueOf("editTrekName"),
      location: valueOf("editLocation"),
      state: valueOf("editState"),
      description: valueOf("editDescription"),
      difficulty: valueOf("editDifficulty"),
      duration: valueOf("editDuration"),
      distance: valueOf("editDistance"),
      altitude: valueOf("editAltitude"),
      startingPoint: valueOf("editStartingPoint"),
      endingPoint: valueOf("editEndingPoint"),
      imageUrl: valueOf("editImageUrl"),
      startDate: valueOf("editStartDate"),
      endDate: valueOf("editEndDate"),
      meetingTime: valueOf("editMeetingTime"),
      maxParticipants: valueOf("editMaxParticipants"),
      price: valueOf("editPrice"),
      includes: valueOf("editIncludes"),
      excludes: valueOf("editExcludes"),
    };

    const required = [
      "trekName",
      "location",
      "state",
      "description",
      "difficulty",
      "duration",
      "distance",
      "startingPoint",
      "endingPoint",
      "startDate",
      "endDate",
      "meetingTime",
      "maxParticipants",
      "price",
    ];
    for (const k of required) {
      if (!fields[k]) {
        showEditMsg("Please fill in: " + k.replace(/([A-Z])/g, " $1").toLowerCase(), false);
        return;
      }
    }
    if (fields.startDate > fields.endDate) {
      showEditMsg("Start date cannot be after the end date. Please fix the dates.", false);
      return;
    }

    btn.disabled = true;
    btn.innerHTML = "Saving...";
    try {
      const data = await apiFetch("/updatetrek/" + encodeURIComponent(id), {
        method: "PUT",
        body: fields,
      });
      showEditMsg(data.message || "Trek updated successfully!", true);
      window.setTimeout(() => {
        closeEditModal();
        loadMyTreks();
      }, 1000);
    } catch (err) {
      showEditMsg(err.message || "Failed to update trek.", false);
    } finally {
      btn.disabled = false;
      btn.innerHTML = "&#9989; Save Changes";
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    if (!TrekApp.requireRole("organizer")) return;

    const modal = $("editModal");
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeEditModal();
      });
    }

    const user = TrekApp.getUser();
    if (user.organizerEmail || user.email) {
      const emailInput = $("organizerEmail");
      emailInput.value = user.organizerEmail || user.email;
      emailInput.readOnly = true;
    }
    if (user.name && $("organizerName") && !$("organizerName").value) {
      $("organizerName").value = user.name;
    }

    loadMyTreks();
  });
})();
