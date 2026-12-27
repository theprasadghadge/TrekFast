// ===== Send OTP =====
async function getOTP() {
  const email = document.getElementById("email").value.trim();
  if (!email) return alert("Enter your email");

  try {
    const res = await fetch("https://trekfast.onrender.com/sendotp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email })
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || data.message || "Could not send OTP");
      return;
    }

    if (data.otp) {
      // No email provider configured — show and auto-fill the OTP so the
      // organizer can still complete registration.
      const otpInput = document.getElementById("otp");
      if (otpInput) otpInput.value = data.otp;
      alert(`Email service is not configured. Your OTP is: ${data.otp} (auto-filled)`);
    } else {
      alert(data.message || "OTP sent to your email");
    }

  } catch (err) {
    console.error(err);
    alert("Error sending OTP");
  }
}

// ===== Verify OTP =====
async function verifyOTP() {
  const email = document.getElementById("email").value.trim();
  const otp = document.getElementById("otp").value.trim();

  if (!otp) return alert("Enter OTP");
  if (!email) return alert("Email missing");

  try {
    const res = await fetch("https://trekfast.onrender.com/verifyotp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otp })
    });

    const data = await res.json();
    if (res.ok) return true;

    alert(data.error || data.message || "Invalid OTP");
    return false;

  } catch (err) {
    console.error(err);
    alert("Error verifying OTP");
    return false;
  }
}

// ===== Organizer Registration =====
async function handleOrganizerRegister(e) {
  e.preventDefault();

  const password = document.getElementById("password").value;
  const cpassword = document.getElementById("cpassword").value;
  const mobile = document.getElementById("mobile").value.trim();

  // ✅ Mobile validation (exactly 10 digits)
  if (mobile.length !== 10) {
    return alert("Mobile number must be 10 digits");
  }

  // ✅ Password validation (>6)
  if (password.length <= 6) {
    return alert("Password must be greater than 6 characters");
  }

  // Password match
  if (password !== cpassword) {
    return alert("Passwords do not match");
  }

  // OTP verification
  const otpVerified = await verifyOTP();
  if (!otpVerified) return;

  // Data
  const organizerData = {
    firstName: document.getElementById("firstName").value,
    middleName: document.getElementById("middleName").value,
    surname: document.getElementById("surname").value,
    email: document.getElementById("email").value,
    mobile: mobile,
    password: password,
    otp: document.getElementById("otp").value,

    organizationName: document.getElementById("orgName").value,
    experienceYears: document.getElementById("experience").value,
    address: document.getElementById("address").value,
    websiteOrSocial: document.getElementById("website").value,
    operatingRegion: document.getElementById("region").value,

    emergencyPerson: document.getElementById("emergencyPerson").value,
    emergencyNumber: document.getElementById("emergencyNumber").value,
    safetyCertifications: document.getElementById("certifications").value,
    firstAidAvailable: document.getElementById("firstAid").value,
    medicalSupport: document.getElementById("medical").value,

    // Hardcoded file paths
    personalId: "uploads/id.jpg",
    orgRegistrationDoc: "uploads/regdoc.pdf",
    experienceProof: "uploads/proof.pdf",

    termsAccepted: document.getElementById("terms").checked
  };

  try {
    const res = await fetch("https://trekfast.onrender.com/organizeregistration", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(organizerData)
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.message || "Registration failed. Please check your details.");
      return;
    }

    // Save the session returned by the server so the dashboard works
    // immediately after registration (no second login needed).
    if (data.token) localStorage.setItem("token", data.token);
    localStorage.setItem("userEmail", data.email || organizerData.email);
    localStorage.setItem("userType", "organizer");
    localStorage.setItem("userName", data.name || organizerData.firstName);
    localStorage.setItem("organizerEmail", data.email || organizerData.email);
    localStorage.setItem("organizerName", data.name || organizerData.firstName);

    alert(data.message || "Registered successfully!");
    setTimeout(() => {
      window.location.href = "orgnizerhome.html";
    }, 500);

  } catch (err) {
    console.error(err);
    alert("Server error. Try again later.");
  }
}