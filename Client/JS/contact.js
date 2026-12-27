const form = document.getElementById("contactForm");
const btn = document.getElementById("sendBtn");
const spinner = document.getElementById("spinner");
const btnText = document.getElementById("btnText");

form.addEventListener("submit", async function (e) {
  e.preventDefault();

  spinner.classList.remove("hidden");
  btnText.textContent = "Sending...";
  btn.disabled = true;

  const formData = {
    fullName: document.getElementById("fullName").value.trim(),
    email: document.getElementById("email").value.trim(),
    phone: document.getElementById("phone").value.trim(),
    subject: document.getElementById("subject").value.trim(),
    message: document.getElementById("message").value.trim(),
  };

  try {
    const result = await apiFetch("/contact", {
      method: "POST",
      auth: false,
      body: formData,
    });
    alert(result.message || "Message sent successfully");
    form.reset();
  } catch (err) {
    alert(err.message || "Something went wrong");
  } finally {
    spinner.classList.add("hidden");
    btnText.textContent = "Send Message";
    btn.disabled = false;
  }
});
