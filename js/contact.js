/* Contact Us: writes enquiries into the Supabase `contact_messages` table. */

document.getElementById("contact-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("contact-submit");
  const status = document.getElementById("contact-status");
  const payload = {
    name: document.getElementById("c-name").value.trim(),
    email: document.getElementById("c-email").value.trim(),
    phone: document.getElementById("c-phone").value.trim(),
    message: document.getElementById("c-message").value.trim(),
  };

  btn.disabled = true;
  btn.textContent = "Sending…";

  const { error } = await supabase.from("contact_messages").insert(payload);

  btn.disabled = false;
  btn.textContent = "Send message";
  status.classList.remove("hidden");

  if (error) {
    status.textContent = "Couldn't send your message. Please try again in a moment.";
    status.style.color = "#DC2626";
    showToast(friendlyError(error), "error");
  } else {
    status.textContent = "Thanks — your message has been sent. We'll get back to you soon.";
    status.style.color = "#10B981";
    showToast("Message sent successfully");
    e.target.reset();
  }
});
