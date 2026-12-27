function getUserType() {
  return document.querySelector('input[name="userType"]:checked').value;
}

// Uses the shared apiFetch when available, with a small standalone fallback so
// the reset flow still works if app.js was cached/loaded out of order.
function resetApiFetch(path, options) {
  if (typeof window.apiFetch === "function") return window.apiFetch(path, options);

  options = options || {};
  var host = window.location.hostname;
  var isLocal =
    window.location.protocol === "file:" || !host || host === "localhost" || host === "127.0.0.1";
  var base =
    window.API_BASE ||
    (isLocal
      ? "http://localhost:3000"
      : /(^|\.)vercel\.app$/i.test(host)
        ? "https://trekfast.onrender.com"
        : window.location.origin);

  return fetch(String(base).replace(/\/+$/, "") + path, {
    method: options.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: options.body ? JSON.stringify(options.body) : undefined,
  }).then(async function (res) {
    var text = await res.text();
    var data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = text;
    }
    if (!res.ok) {
      throw new Error((data && (data.message || data.error)) || "Request failed (" + res.status + ")");
    }
    return data;
  });
}

// ===== Send Reset OTP =====
async function sendResetOTP() {
  const email = document.getElementById("email").value.trim();
  if (!email) return alert("Enter your email");

  const btn = document.getElementById("otpBtn");
  const btnText = document.getElementById("otpBtnText");
  const spinner = document.getElementById("otpSpinner");
  const status = document.getElementById("otpStatus");

  btn.disabled = true;
  btnText.textContent = "Sending...";
  spinner.classList.remove("hidden");
  status.classList.add("hidden");

  try {
    const data = await resetApiFetch("/send-reset-otp", {
      method: "POST",
      auth: false,
      body: { email, userType: getUserType() },
    });

    btnText.textContent = "Resend";
    if (data.otp) {
      const otpInput = document.getElementById("otp");
      if (otpInput) otpInput.value = data.otp;
      status.textContent = `OTP: ${data.otp} (auto-filled - email service not configured)`;
      status.className = "mt-1 text-sm text-yellow-300";
    } else {
      status.textContent = data.message || "If an account exists, an OTP has been sent.";
      status.className = "mt-1 text-sm text-green-300";
    }
    status.classList.remove("hidden");
  } catch (err) {
    btnText.textContent = "Get OTP";
    status.textContent = err.message || "Could not send OTP";
    status.className = "mt-1 text-sm text-red-400";
    status.classList.remove("hidden");
  } finally {
    spinner.classList.add("hidden");
    btn.disabled = false;
  }
}

// ===== Reset Password Submit =====
document.getElementById("forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const otp = document.getElementById("otp").value.trim();
  const newPassword = document.getElementById("newPassword").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const userType = getUserType();

  if (newPassword.length < 8) {
    alert("Password must be at least 8 characters long");
    return;
  }
  if (newPassword !== confirmPassword) {
    alert("Passwords do not match");
    return;
  }
  if (!otp) {
    alert("Enter the OTP sent to your email");
    return;
  }

  const resetBtn = document.getElementById("resetBtn");
  resetBtn.disabled = true;
  resetBtn.textContent = "Resetting...";

  try {
    await resetApiFetch("/verify-reset-otp", {
      method: "POST",
      auth: false,
      body: { email, otp },
    });

    const data = await resetApiFetch("/reset-password", {
      method: "POST",
      auth: false,
      body: { email, newPassword, userType },
    });

    alert(data.message || "Password reset successfully!");
    window.location.href = "index.html";
  } catch (err) {
    alert(err.message || "Could not reset password. Try again.");
  } finally {
    resetBtn.disabled = false;
    resetBtn.textContent = "Reset Password";
  }
});
