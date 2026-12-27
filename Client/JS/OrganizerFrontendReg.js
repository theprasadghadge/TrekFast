// ===== Send OTP =====
async function getOTP() {
  const email = document.getElementById("email").value.trim();
  if (!email) return alert("Enter your email");

  try {
    const data = await apiFetch("/sendotp", {
      method: "POST",
      auth: false,
      body: { email },
    });

    if (data.otp) {
      const otpInput = document.getElementById("otp");
      if (otpInput) otpInput.value = data.otp;
      alert(`Email service is not configured. Your OTP is: ${data.otp} (auto-filled)`);
    } else {
      alert(data.message || "OTP sent to your email");
    }
  } catch (err) {
    alert(err.message || "Error sending OTP");
  }
}

// ===== Verify OTP =====
async function verifyOTP() {
  const email = document.getElementById("email").value.trim();
  const otp = document.getElementById("otp").value.trim();

  if (!otp) return alert("Enter OTP");
  if (!email) return alert("Email missing");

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

const MAX_FILE_BYTES = 5 * 1024 * 1024;

function checkFile(inputId, required) {
  const input = document.getElementById(inputId);
  const file = input && input.files && input.files[0];
  if (!file) {
    if (required) throw new Error(`${inputId} document is required.`);
    return null;
  }
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is larger than 5 MB.`);
  return file;
}

// ===== Organizer Registration =====
async function handleOrganizerRegister(e) {
  e.preventDefault();

  const password = document.getElementById("password").value;
  const cpassword = document.getElementById("cpassword").value;
  const mobile = document.getElementById("mobile").value.replace(/\D/g, "");

  if (mobile.length !== 10) {
    return alert("Mobile number must be 10 digits");
  }
  if (password.length < 8) {
    return alert("Password must be at least 8 characters long");
  }
  if (password !== cpassword) {
    return alert("Passwords do not match");
  }
  if (!document.getElementById("terms").checked) {
    return alert("Please accept the Terms & Conditions");
  }

  let personalId, orgRegistrationDoc, experienceProof;
  try {
    personalId = checkFile("personalId", true);
    orgRegistrationDoc = checkFile("orgRegistrationDoc", true);
    experienceProof = checkFile("experienceProof", false);
  } catch (err) {
    return alert(err.message);
  }

  const otpVerified = await verifyOTP();
  if (!otpVerified) return;

  const formData = new FormData();
  formData.append("firstName", document.getElementById("firstName").value.trim());
  formData.append("middleName", document.getElementById("middleName").value.trim());
  formData.append("surname", document.getElementById("surname").value.trim());
  formData.append("email", document.getElementById("email").value.trim());
  formData.append("mobile", mobile);
  formData.append("password", password);
  formData.append("organizationName", document.getElementById("orgName").value.trim());
  formData.append("experienceYears", document.getElementById("experience").value);
  formData.append("address", document.getElementById("address").value.trim());
  formData.append("websiteOrSocial", document.getElementById("website").value.trim());
  formData.append("operatingRegion", document.getElementById("region").value.trim());
  formData.append("emergencyPerson", document.getElementById("emergencyPerson").value.trim());
  formData.append("emergencyNumber", document.getElementById("emergencyNumber").value.trim());
  formData.append("safetyCertifications", document.getElementById("certifications").value.trim());
  formData.append("firstAidAvailable", document.getElementById("firstAid").value);
  formData.append("medicalSupport", document.getElementById("medical").value);
  formData.append("termsAccepted", "true");
  formData.append("personalId", personalId);
  formData.append("orgRegistrationDoc", orgRegistrationDoc);
  if (experienceProof) formData.append("experienceProof", experienceProof);

  const submitBtn = document.querySelector("button[type='submit']");
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Registering...";
  }

  try {
    const data = await apiFetch("/organizeregistration", {
      method: "POST",
      auth: false,
      body: formData,
    });

    TrekApp.saveSession({
      token: data.token,
      email: data.email,
      userType: "organizer",
      name: data.name,
    });

    alert(data.message || "Registered successfully!");
    window.location.href = "organizerhome.html";
  } catch (err) {
    alert(err.message || "Registration failed. Please check your details.");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Register";
    }
  }
}
