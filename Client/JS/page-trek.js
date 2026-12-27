/* Trek listing page logic */
function toggleMenu() {
  const m = document.getElementById("mobileMenu");
  if (!m) return;
  m.style.display = m.style.display === "flex" ? "none" : "flex";
  m.style.flexDirection = "column";
}

let allTreks = [];
let activeFilter = "all";
const difficultyColors = {
  Easy: "bg-green-100 text-green-800",
  Moderate: "bg-yellow-100 text-yellow-800",
  Difficult: "bg-orange-100 text-orange-800",
  Extreme: "bg-red-100 text-red-800",
};
const DEFAULT_TREK_IMG =
  "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80";

function isTrekBookable(trek) {
  if (!trek || !trek.startDate) return false;
  return new Date(trek.startDate).getTime() > Date.now();
}

async function loadTreks() {
  try {
    const treks = await apiFetch("/gettreks", { auth: false });
    allTreks = Array.isArray(treks) ? treks : [];
    filterTreks();
  } catch (err) {
    document.getElementById("trekGrid").innerHTML =
      `<div class="col-span-3 text-center py-20"><p class="text-red-500 text-lg">Could not load treks. ${esc(err.message)}</p></div>`;
  }
}

function setFilter(btn, f) {
  document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  activeFilter = f;
  filterTreks();
}

function filterTreks() {
  const s = document.getElementById("searchInput").value.toLowerCase();
  const o = document.getElementById("sortSelect").value;
  let filtered = allTreks.filter(
    (t) =>
      (activeFilter === "all" || t.difficulty === activeFilter) &&
      (!s ||
        String(t.trekName || "").toLowerCase().includes(s) ||
        String(t.location || "").toLowerCase().includes(s) ||
        String(t.state || "").toLowerCase().includes(s))
  );
  if (o === "price-low") filtered.sort((a, b) => a.price - b.price);
  else if (o === "price-high") filtered.sort((a, b) => b.price - a.price);
  else filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  renderTreks(filtered);
}

function renderTreks(treks) {
  const grid = document.getElementById("trekGrid");
  const noT = document.getElementById("noTreks");
  document.getElementById("trekCount").textContent = `Showing ${treks.length} trek${treks.length !== 1 ? "s" : ""}`;
  if (!treks.length) {
    grid.innerHTML = "";
    noT.classList.remove("hidden");
    return;
  }
  noT.classList.add("hidden");
  grid.innerHTML = treks
    .map((t) => {
      const id = esc(t._id);
      const name = esc(t.trekName);
      const img = safeUrl(t.imageUrl, DEFAULT_TREK_IMG);
      const bookable = isTrekBookable(t);
      return `
    <div class="trek-card">
      <div class="relative h-52 overflow-hidden cursor-pointer" onclick="openModal('${id}')">
        <img src="${img}" alt="${name}" class="w-full h-full object-cover hover:scale-105 transition-transform duration-500" onerror="this.src='${DEFAULT_TREK_IMG}'">
        <div class="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
        <span class="difficulty-badge absolute top-3 right-3 ${difficultyColors[t.difficulty] || "bg-gray-100 text-gray-700"}">${esc(t.difficulty)}</span>
        <div class="absolute bottom-3 left-4 text-white"><p class="text-xs opacity-80">&#128205; ${esc(t.location)}</p></div>
      </div>
      <div class="p-5 flex flex-col flex-grow">
        <h3 class="text-lg font-bold text-gray-800 mb-1 leading-snug">${name}</h3>
        <p class="text-green-700 text-sm font-medium mb-2">${esc(t.state)}</p>
        <p class="text-gray-500 text-sm mb-3 line-clamp-2 flex-grow">${esc(t.description)}</p>
        <div class="grid grid-cols-2 gap-y-1 text-sm text-gray-600 mb-4">
          <span>&#9201; ${esc(t.duration)}</span><span>&#128207; ${esc(t.distance)}</span>
          <span>&#128101; Max ${esc(t.maxParticipants)}</span>${t.altitude ? `<span>&#9968; ${esc(t.altitude)}</span>` : "<span></span>"}
        </div>
        <div class="flex items-center justify-between pt-3 border-t border-gray-100 gap-2">
          <div>
            <span class="text-xl font-bold text-green-700">&#8377;${formatINR(t.price)}</span>
            <span class="text-xs text-gray-400 ml-1">/ person</span>
          </div>
          <div class="flex gap-2">
            <button onclick="openModal('${id}')" class="border border-green-700 text-green-700 px-3 py-2 rounded-lg hover:bg-green-50 transition text-xs font-semibold">Details</button>
            ${
              bookable
                ? `<button onclick="event.stopPropagation();goToBooking('${id}')" class="bg-green-700 text-white px-3 py-2 rounded-lg hover:bg-green-600 transition text-xs font-semibold">&#127915; Book Now</button>`
                : `<span class="bg-gray-100 text-gray-500 px-3 py-2 rounded-lg text-xs font-semibold">&#128336; Booking Closed</span>`
            }
          </div>
        </div>
      </div>
    </div>`;
    })
    .join("");
}

function openModal(id) {
  const t = allTreks.find((x) => x._id === id);
  if (!t) return;
  const fmt = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const img = safeUrl(t.imageUrl, DEFAULT_TREK_IMG);
  const bookable = isTrekBookable(t);
  document.getElementById("modalContent").innerHTML = `
    <div class="relative">
      <img src="${img}" alt="${esc(t.trekName)}" class="w-full h-64 object-cover rounded-t-2xl" onerror="this.src='${DEFAULT_TREK_IMG}'">
      <button onclick="closeModalBtn()" class="absolute top-4 right-4 bg-white rounded-full w-9 h-9 flex items-center justify-center shadow-md text-gray-600 hover:text-red-500 transition text-xl font-bold">&#10005;</button>
      <span class="difficulty-badge absolute bottom-4 left-4 ${difficultyColors[t.difficulty] || ""}">${esc(t.difficulty)}</span>
    </div>
    <div class="p-7">
      <h2 class="text-3xl font-bold text-gray-800 mb-1">${esc(t.trekName)}</h2>
      <p class="text-green-700 font-medium mb-4">&#128205; ${esc(t.location)}, ${esc(t.state)}</p>
      <p class="text-gray-600 text-base mb-6 leading-relaxed">${esc(t.description)}</p>
      <div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
        <div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#9201;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">Duration</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.duration)}</div></div>
        <div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#128207;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">Distance</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.distance)}</div></div>
        ${t.altitude ? `<div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#9968;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">Altitude</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.altitude)}</div></div>` : ""}
        <div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#128681;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">Start</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.startingPoint)}</div></div>
        <div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#127937;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">End</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.endingPoint)}</div></div>
        <div class="bg-green-50 rounded-xl p-3 text-center"><div class="text-2xl mb-1">&#128101;</div><div class="text-xs text-gray-500 uppercase tracking-wide font-medium">Max Group</div><div class="text-sm font-bold text-gray-800 mt-1">${esc(t.maxParticipants)} People</div></div>
      </div>
      <div class="bg-gray-50 rounded-xl p-4 mb-6"><h3 class="font-bold text-gray-700 mb-3">&#128197; Schedule</h3>
        <div class="grid grid-cols-2 gap-3 text-sm text-gray-600">
          <div><span class="font-medium">Start:</span> ${esc(fmt(t.startDate))}</div>
          <div><span class="font-medium">End:</span> ${esc(fmt(t.endDate))}</div>
          <div><span class="font-medium">Meeting Time:</span> ${esc(t.meetingTime || "-")}</div>
        </div>
      </div>
      ${
        t.includes || t.excludes
          ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        ${t.includes ? `<div class="bg-green-50 rounded-xl p-4"><h3 class="font-bold text-green-700 mb-2">&#9989; Includes</h3><p class="text-sm text-gray-600">${esc(t.includes)}</p></div>` : ""}
        ${t.excludes ? `<div class="bg-red-50 rounded-xl p-4"><h3 class="font-bold text-red-600 mb-2">&#10060; Excludes</h3><p class="text-sm text-gray-600">${esc(t.excludes)}</p></div>` : ""}
      </div>`
          : ""
      }
      <div class="bg-gray-50 rounded-xl p-4 mb-6"><h3 class="font-bold text-gray-700 mb-3">&#129489; Organizer</h3>
        <div class="text-sm text-gray-600 space-y-1"><p>&#128100; ${esc(t.organizerName)}</p><p>&#128231; ${esc(t.organizerEmail)}</p><p>&#128222; ${esc(t.organizerPhone)}</p></div>
      </div>
      <div class="flex items-center justify-between pt-4 border-t border-gray-200">
        <div><span class="text-3xl font-bold text-green-700">&#8377;${formatINR(t.price)}</span><span class="text-xs text-gray-400 ml-2">per person</span></div>
        ${
          bookable
            ? `<button onclick="closeModalBtn();goToBooking('${esc(t._id)}')" class="bg-green-700 text-white px-8 py-3 rounded-xl hover:bg-green-600 transition text-base font-semibold">&#127915; Book Now</button>`
            : `<span class="bg-gray-100 text-gray-500 px-8 py-3 rounded-xl text-base font-semibold border border-gray-200">&#128336; Booking Closed</span>`
        }
      </div>
    </div>`;
  document.getElementById("trekModal").classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeModal(e) {
  if (e.target === document.getElementById("trekModal")) closeModalBtn();
}
function closeModalBtn() {
  document.getElementById("trekModal").classList.remove("open");
  document.body.style.overflow = "";
}

function goToBooking(trekId) {
  window.location.href = "booking.html?trekId=" + encodeURIComponent(trekId);
}

loadTreks();
