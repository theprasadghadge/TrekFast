/* Shared client helpers: escaping, session handling, role guards, API fetch. */
(function () {
  var SESSION_KEYS = ["token", "userEmail", "userType", "userName", "organizerEmail", "organizerName"];

  function getApiBase() {
    return String(window.API_BASE || window.location.origin).replace(/\/+$/, "");
  }

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback) {
    var candidate = String(url || "").trim();
    if (/^https?:\/\//i.test(candidate)) return esc(candidate);
    return esc(fallback || "");
  }

  function formatINR(value) {
    var num = Number(value) || 0;
    return num.toLocaleString("en-IN");
  }

  function getToken() {
    try {
      return localStorage.getItem("token") || "";
    } catch (e) {
      return "";
    }
  }

  function getUser() {
    try {
      return {
        token: localStorage.getItem("token") || "",
        email: localStorage.getItem("userEmail") || "",
        name: localStorage.getItem("userName") || "",
        userType: localStorage.getItem("userType") || "",
        organizerEmail: localStorage.getItem("organizerEmail") || "",
        organizerName: localStorage.getItem("organizerName") || "",
      };
    } catch (e) {
      return { token: "", email: "", name: "", userType: "", organizerEmail: "", organizerName: "" };
    }
  }

  function saveSession(data) {
    try {
      localStorage.setItem("token", data.token || "");
      localStorage.setItem("userEmail", data.email || "");
      localStorage.setItem("userType", data.userType || "");
      localStorage.setItem("userName", data.name || "");
      if (data.userType === "organizer") {
        localStorage.setItem("organizerEmail", data.email || "");
        localStorage.setItem("organizerName", data.name || "");
      } else {
        localStorage.removeItem("organizerEmail");
        localStorage.removeItem("organizerName");
      }
    } catch (e) {
      /* storage unavailable */
    }
  }

  function clearSession() {
    try {
      SESSION_KEYS.forEach(function (key) {
        localStorage.removeItem(key);
      });
    } catch (e) {
      /* ignore */
    }
  }

  function decodeTokenPayload(token) {
    try {
      var part = token.split(".")[1];
      if (!part) return null;
      part = part.replace(/-/g, "+").replace(/_/g, "/");
      while (part.length % 4) part += "=";
      return JSON.parse(atob(part));
    } catch (e) {
      return null;
    }
  }

  /** Returns true when the session is valid for the role; otherwise redirects. */
  function requireRole(role, redirect) {
    var token = getToken();
    var user = getUser();
    var payload = token ? decodeTokenPayload(token) : null;
    var expired = payload && payload.exp && payload.exp * 1000 <= Date.now();
    var roleOk = !role || user.userType === role;
    if (!token || !payload || expired || !roleOk) {
      clearSession();
      window.location.replace(redirect || "index.html");
      return false;
    }
    return true;
  }

  function logout() {
    clearSession();
    window.location.href = "index.html";
  }

  async function apiFetch(path, options) {
    options = options || {};
    var headers = Object.assign({}, options.headers || {});
    var token = options.token !== undefined ? options.token : getToken();
    if (options.auth !== false && token) headers.Authorization = "Bearer " + token;

    var body = options.body;
    if (body && typeof body === "object" && !(body instanceof FormData)) {
      headers["Content-Type"] = headers["Content-Type"] || "application/json";
      body = JSON.stringify(body);
    }

    var res = await fetch(getApiBase() + path, {
      method: options.method || "GET",
      headers: headers,
      body: body,
    });

    var contentType = res.headers.get("content-type") || "";
    var data = null;
    if (contentType.indexOf("application/json") !== -1) {
      data = await res.json().catch(function () { return null; });
    } else {
      data = await res.text().catch(function () { return null; });
    }

    if (!res.ok) {
      var err = new Error((data && (data.message || data.error)) || "Request failed (" + res.status + ")");
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function toggleMenu() {
    var m = document.getElementById("mobileMenu");
    if (!m) return;
    var shown = m.style.display === "flex" || m.style.display === "block";
    m.style.display = shown ? "none" : "flex";
    m.style.flexDirection = "column";
  }

  /** Shows the user or organizer navbar on pages that include both. */
  function initRoleNav() {
    var userNav = document.getElementById("userNav");
    var orgNav = document.getElementById("orgNav");
    if (!userNav || !orgNav) return;

    var isOrganizer = getUser().userType === "organizer";
    userNav.style.display = isOrganizer ? "none" : "flex";
    orgNav.style.display = isOrganizer ? "flex" : "none";

    var userMenu = document.getElementById("userMobileMenu");
    var orgMenu = document.getElementById("orgMobileMenu");
    if (userMenu) userMenu.style.display = "none";
    if (orgMenu) orgMenu.style.display = "none";

    function bindMenu(buttonId, menu) {
      var btn = document.getElementById(buttonId);
      if (!btn || !menu) return;
      btn.onclick = function () {
        var shown = menu.style.display === "flex" || menu.style.display === "block";
        menu.style.display = shown ? "none" : "flex";
        menu.style.flexDirection = "column";
      };
    }
    bindMenu("userHamburger", userMenu);
    bindMenu("orgHamburger", orgMenu);
  }

  window.addEventListener("DOMContentLoaded", initRoleNav);
  window.addEventListener("resize", function () {
    if (window.innerWidth < 768) return;
    ["mobileMenu", "userMobileMenu", "orgMobileMenu"].forEach(function (id) {
      var m = document.getElementById(id);
      if (!m) return;
      m.style.display = "none";
      m.classList.remove("open");
    });
  });

  window.API_BASE = getApiBase();
  window.TrekApp = {
    esc: esc,
    safeUrl: safeUrl,
    formatINR: formatINR,
    getToken: getToken,
    getUser: getUser,
    saveSession: saveSession,
    clearSession: clearSession,
    requireRole: requireRole,
    logout: logout,
    apiFetch: apiFetch,
    toggleMenu: toggleMenu,
    initRoleNav: initRoleNav,
  };
  window.esc = esc;
  window.safeUrl = safeUrl;
  window.formatINR = formatINR;
  window.toggleMenu = toggleMenu;
  window.apiFetch = apiFetch;
  window.doLogout = logout;
})();
