/* =========================================================
   Authentication: Login, Sign Up, Forgot Password, session gate.
   Uses Supabase Auth (email + password).
   ========================================================= */

function showAuthTab(tab) {
  document.querySelectorAll(".auth-tab").forEach((f) => f.classList.toggle("hidden", f.dataset.tab !== tab));
  document.querySelectorAll(".auth-tab-btn").forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle("btn-primary", active);
    b.classList.toggle("btn-outline", !active);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".auth-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => showAuthTab(btn.dataset.tab));
  });
  if (window.location.hash === "#signup") showAuthTab("signup");

  // ---------- Login ----------
  document.getElementById("login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("login-error");
    errorEl.classList.add("hidden");
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      errorEl.textContent = friendlyError(error);
      errorEl.classList.remove("hidden");
      return;
    }

    // Fetch user's role
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .single();

    if (profileError) {
      errorEl.textContent = "Unable to load your profile.";
      errorEl.classList.remove("hidden");
      return;
    }

    showToast("Welcome back!");

    // Redirect based on role
    if (profile.role === "admin") {
      window.location.href = "admin.html";
    } else {
      window.location.href = "dashboard.html";
    }
  });

  // ---------- Sign up ----------
  document.getElementById("signup-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("signup-error");
    errorEl.classList.add("hidden");
    const name = document.getElementById("signup-name").value.trim();
    const studentClass = document.getElementById("signup-class").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin + "/dashboard.html",
        data: {
          full_name: name,
          class: studentClass,
          role: "student",
        },
      },
    });

    if (error) {
      errorEl.textContent = friendlyError(error);
      errorEl.classList.remove("hidden");
      return;
    }

    // Mirror profile into the `profiles` table (id = auth.users.id via trigger,
    // but we also upsert here in case the DB trigger isn't set up yet).
    if (data.user) {
      await supabase.from("profiles").upsert({
        id: data.user.id,
        full_name: name,
        class: studentClass,
        email,
        role: "student",
      });
    }

    showToast("Account created — check your email to confirm, then log in.");
    showAuthTab("login");
  });

  // ---------- Forgot password ----------
  document.getElementById("forgot-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("forgot-error");
    errorEl.classList.remove("hidden");
    const email = document.getElementById("forgot-email").value.trim();

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });

    if (error) {
      errorEl.textContent = friendlyError(error);
      errorEl.style.color = "#DC2626";
    } else {
      errorEl.textContent = "Reset link sent — please check your inbox.";
      errorEl.style.color = "#10B981";
    }
  });

  // ---------- Logout ----------
  document.getElementById("logout-btn")?.addEventListener("click", async () => {
    await supabase.auth.signOut();
    showToast("Logged out");
    checkSession();
  });

  checkSession();
});

/** Show the dashboard app if a session exists, otherwise the auth screen. */
async function checkSession() {
  const { data } = await supabase.auth.getSession();

  const authScreen = document.getElementById("auth-screen");
  const appScreen = document.getElementById("app-screen");

  if (!authScreen || !appScreen) return;

  if (!data.session) {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
    return;
  }

  // Fetch role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.session.user.id)
    .single();

  // If admin, send to admin panel
  if (profile?.role === "admin") {
    window.location.href = "admin.html";
    return;
  }

  // Otherwise show student dashboard
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");

  if (typeof initDashboard === "function") {
    initDashboard(data.session.user);
  }
}