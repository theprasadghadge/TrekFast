const form = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");

function showLoginError(message) {
  const box = document.getElementById("loginError");
  if (box) {
    box.textContent = message;
    box.classList.remove("hidden");
  } else {
    alert(message);
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const userType = document.getElementById("trekker").checked ? "trekker" : "organizer";
  const box = document.getElementById("loginError");
  if (box) box.classList.add("hidden");

  loginBtn.disabled = true;
  loginBtn.textContent = "Logging in...";

  try {
    const data = await apiFetch("/login", {
      method: "POST",
      auth: false,
      body: { email, password, userType },
    });

    TrekApp.saveSession(data);
    window.location.href = userType === "trekker" ? "home.html" : "organizerhome.html";
  } catch (err) {
    showLoginError(err.message || "Login failed. Please try again.");
    loginBtn.disabled = false;
    loginBtn.textContent = "Login";
  }
});
