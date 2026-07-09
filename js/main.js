/* =========================================================
   Shared behavior across every page: mobile nav, dark mode,
   active-link highlighting, year stamp, toast helper.
   ========================================================= */

// ---------- Dark mode ----------
(function initTheme() {
  const saved = localStorage.getItem("vna-theme");
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (prefersDark ? "dark" : "light");
  document.documentElement.setAttribute("data-theme", theme);
})();

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("vna-theme", next);
  document.querySelectorAll("[data-theme-icon]").forEach((el) => {
    el.textContent = next === "dark" ? "☀️" : "🌙";
  });
}

document.addEventListener("DOMContentLoaded", () => {
  // Theme toggle buttons
  document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
    btn.addEventListener("click", toggleTheme);
  });
  document.querySelectorAll("[data-theme-icon]").forEach((el) => {
    el.textContent = document.documentElement.getAttribute("data-theme") === "dark" ? "☀️" : "🌙";
  });

  // Mobile nav toggle
  const menuBtn = document.querySelector("[data-menu-toggle]");
  const mobileMenu = document.querySelector("[data-mobile-menu]");
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener("click", () => {
      mobileMenu.classList.toggle("hidden");
    });
  }

  // Active nav link based on current file name
  const path = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-link").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === path || (path === "" && href === "index.html")) {
      link.classList.add("active");
    }
  });

  // Footer year
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
});

// ---------- Toast ----------
function showToast(message, type = "success") {
  let holder = document.getElementById("toast-holder");
  if (!holder) {
    holder = document.createElement("div");
    holder.id = "toast-holder";
    holder.style.cssText = "position:fixed;top:1rem;right:1rem;z-index:9999;display:flex;flex-direction:column;gap:.5rem;";
    document.body.appendChild(holder);
  }
  const toast = document.createElement("div");
  const bg = type === "error" ? "#DC2626" : type === "info" ? "#3B82F6" : "#10B981";
  toast.style.cssText = `background:${bg};color:#fff;padding:.75rem 1.1rem;border-radius:10px;box-shadow:0 8px 24px -8px rgba(0,0,0,.35);font-family:Inter,sans-serif;font-size:.9rem;max-width:320px;animation:fadeUp .25s ease;`;
  toast.textContent = message;
  holder.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = "opacity .3s ease, transform .3s ease";
    toast.style.opacity = "0";
    toast.style.transform = "translateY(-6px)";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

/** Simple date formatter used across pages. */
function fmtDate(d) {
  if (!d) return "";
  const date = new Date(d);
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** Escape user-provided text before injecting into innerHTML. */
function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[m]));
}
