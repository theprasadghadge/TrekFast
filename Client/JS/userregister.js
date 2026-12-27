// ===== Always reset role to Trekker when page loads =====
window.addEventListener("pageshow", function () {
  const trekker = document.getElementById("trekker");
  const organizer = document.getElementById("organizer");
  if (trekker) trekker.checked = true;
  if (organizer) organizer.checked = false;
});

function goToOrganizer() {
  window.location.href = "organizeregistration.html";
}

// ===== Send OTP with Spinner =====
async function sendOTPWithSpinner() {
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
    const data = await apiFetch("/sendotp", {
      method: "POST",
      auth: false,
      body: { email },
    });

    btnText.textContent = "Resend";

    if (data.otp) {
      const otpInput = document.getElementById("otp");
      if (otpInput) otpInput.value = data.otp;
      status.textContent = `OTP: ${data.otp} (auto-filled - email service not configured)`;
      status.className = "mt-1 text-sm text-yellow-400";
    } else {
      status.textContent = "OTP sent to your email!";
      status.className = "mt-1 text-sm text-green-400";
    }
    status.classList.remove("hidden");
  } catch (err) {
    btnText.textContent = "Get OTP";
    status.textContent = err.message || "Could not send OTP.";
    status.className = "mt-1 text-sm text-red-400";
    status.classList.remove("hidden");
  } finally {
    spinner.classList.add("hidden");
    btn.disabled = false;
  }
}

// ===== Verify OTP =====
async function verifyOTP() {
  const otp = document.getElementById("otp").value.trim();
  const email = document.getElementById("email").value.trim();
  if (!otp) {
    alert("Enter OTP");
    return false;
  }
  if (!email) {
    alert("Enter your email first");
    return false;
  }

  try {
    await apiFetch("/verifyotp", {
      method: "POST",
      auth: false,
      body: { email, otp },
    });
    return true;
  } catch (err) {
    alert(err.message || "Invalid OTP");
    return false;
  }
}

// ===== Trekker Registration =====
async function handleRegister(e) {
  e.preventDefault();

  const password = document.getElementById("pass").value;
  const cpass = document.getElementById("cpass").value;
  const mobile = document.getElementById("mobile").value.replace(/\D/g, "");

  if (mobile.length !== 10) {
    return alert("Mobile number must be exactly 10 digits");
  }
  if (password.length < 8) {
    return alert("Password must be at least 8 characters long");
  }
  if (password !== cpass) {
    return alert("Passwords do not match");
  }

  const otpVerified = await verifyOTP();
  if (!otpVerified) return;

  const userData = {
    firstName: document.getElementById("firstName").value.trim(),
    middleName: document.getElementById("middleName").value.trim(),
    lastName: document.getElementById("lastName").value.trim(),
    mobile: mobile,
    email: document.getElementById("email").value.trim(),
    password: password,
  };

  const submitBtn = document.querySelector("button[type='submit']");
  submitBtn.disabled = true;
  submitBtn.textContent = "Registering...";

  try {
    const data = await apiFetch("/register", {
      method: "POST",
      auth: false,
      body: userData,
    });

    TrekApp.saveSession(data);
    alert(data.message || "Registered successfully!");
    window.location.href = "home.html";
  } catch (err) {
    alert(err.message || "Server error. Try again later.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Register";
  }
}
