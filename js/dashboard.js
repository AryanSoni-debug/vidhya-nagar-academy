/* =========================================================
   Student Dashboard: sidebar navigation + data for every panel.
   Called by auth.js once a session is confirmed.
   ========================================================= */

let CURRENT_USER = null;
let CURRENT_PROFILE = null;
let ALL_TESTS = [];

function initDashboard(user) {
  CURRENT_USER = user;
  wireSidebar();
  loadProfile().then(() => {
    loadDashboardHome();
  });
}

function wireSidebar() {
  document.querySelectorAll(".side-link[data-panel]").forEach((link) => {
    link.addEventListener("click", () => switchPanel(link.dataset.panel), { once: false });
  });
}

const PANEL_LOADERS = {
  dashboard: loadDashboardHome,
  tests: loadTests,
  materials: loadMaterials,
  assignments: loadAssignments,
  results: loadResults,
  attendance: loadAttendance,
  announcements: loadAnnouncementsPanel,
  profile: loadProfileForm,
};

function switchPanel(panel) {
  document.querySelectorAll(".side-link[data-panel]").forEach((l) => l.classList.toggle("active", l.dataset.panel === panel));
  document.querySelectorAll(".panel[data-panel]").forEach((p) => p.classList.toggle("hidden", p.dataset.panel !== panel));
  const loader = PANEL_LOADERS[panel];
  if (loader) loader();
}

async function loadProfile() {
  const { data } = await supabase.from("profiles").select("*").eq("id", CURRENT_USER.id).single();
  CURRENT_PROFILE = data || {
    full_name: CURRENT_USER.user_metadata?.full_name || "Student",
    class: CURRENT_USER.user_metadata?.class || "",
    email: CURRENT_USER.email,
  };
  const nameEl = document.getElementById("welcome-name");
  if (nameEl) nameEl.textContent = CURRENT_PROFILE.full_name || "Student";
}

// ---------- Dashboard home ----------
async function loadDashboardHome() {
  const [{ count: testCount }, { count: assignCount }, notices] = await Promise.all([
    supabase.from("test_series").select("id", { count: "exact", head: true }),
    supabase.from("assignments").select("id", { count: "exact", head: true }).eq("student_class", CURRENT_PROFILE?.class || ""),
    supabase.from("announcements").select("id, title, body, created_at, category").order("created_at", { ascending: false }).limit(4),
  ]);

  document.getElementById("stat-tests").textContent = testCount ?? "0";
  document.getElementById("stat-assignments").textContent = assignCount ?? "0";
  document.getElementById("stat-attendance").textContent = "—";

  const { data: attendanceRows } = await supabase
    .from("attendance")
    .select("status")
    .eq("student_id", CURRENT_USER.id);
  if (attendanceRows && attendanceRows.length) {
    const present = attendanceRows.filter((r) => r.status === "present").length;
    document.getElementById("stat-attendance").textContent = Math.round((present / attendanceRows.length) * 100) + "%";
  }

  const noticesEl = document.getElementById("dash-notices");
  const list = notices.data || [];
  noticesEl.innerHTML = list.length
    ? list.map((n) => `<div class="notice"><span class="tag">${escapeHtml(n.category || "Notice")}</span><h4 class="font-semibold mt-2">${escapeHtml(n.title)}</h4><p class="text-sm" style="color:var(--ink-soft)">${escapeHtml((n.body || "").slice(0, 90))}</p></div>`).join("")
    : `<p class="text-sm" style="color:var(--ink-soft)">No notices yet.</p>`;
}

// ---------- Test Series ----------
async function loadTests() {
  const grid = document.getElementById("tests-grid");
  const { data, error } = await supabase
    .from("test_series")
    .select("id, title, description, cover_image, subject, class, test_date, duration_minutes, total_marks, form_link")
    .order("test_date", { ascending: true });

  ALL_TESTS = error ? [] : (data || []);
  renderTests();
  document.getElementById("test-search")?.addEventListener("input", renderTests);
}

function renderTests() {
  const grid = document.getElementById("tests-grid");
  const q = (document.getElementById("test-search")?.value || "").toLowerCase().trim();
  const filtered = ALL_TESTS.filter((t) => !q || t.title.toLowerCase().includes(q) || (t.subject || "").toLowerCase().includes(q));

  grid.innerHTML = filtered.length ? filtered.map((t) => `
    <div class="card card-hover overflow-hidden flex flex-col">
      <div class="h-32 bg-cover bg-center" style="background-image:url('${t.cover_image ? publicUrl(BUCKETS.testCovers, t.cover_image) : ""}'); background-color:var(--paper-warm)"></div>
      <div class="p-5 flex flex-col flex-1">
        <span class="tag w-fit mb-2">${escapeHtml(t.subject || "General")} · Class ${escapeHtml(t.class || "—")}</span>
        <h3 class="font-semibold mb-1">${escapeHtml(t.title)}</h3>
        <p class="text-sm mb-3 flex-1" style="color:var(--ink-soft)">${escapeHtml(t.description || "")}</p>
        <p class="text-xs mb-3 mono" style="color:var(--ink-soft)">${fmtDate(t.test_date)} · ${t.duration_minutes || "—"} min · ${t.total_marks || "—"} marks</p>
        <a href="${t.form_link || "#"}" target="_blank" rel="noopener" class="btn btn-primary btn-sm w-full">Start Test</a>
      </div>
    </div>`).join("") : `<p class="text-sm col-span-full" style="color:var(--ink-soft)">No tests available right now.</p>`;
}

// ---------- Study Materials ----------
async function loadMaterials() {
  const grid = document.getElementById("materials-grid");
  const { data, error } = await supabase
    .from("notes")
    .select("id, title, subject, class, file_path, file_type, description")
    .eq("class", CURRENT_PROFILE?.class || "")
    .order("created_at", { ascending: false });

  const rows = error ? [] : (data || []);
  grid.innerHTML = rows.length ? rows.map((n) => `
    <div class="card p-5">
      <span class="tag mb-2 inline-block">${escapeHtml(n.subject || "General")}</span>
      <h3 class="font-semibold mb-1">${escapeHtml(n.title)}</h3>
      <p class="text-sm mb-3" style="color:var(--ink-soft)">${escapeHtml(n.description || "")}</p>
      <a href="${publicUrl(BUCKETS.notes, n.file_path)}" target="_blank" class="btn btn-outline btn-sm">Open / Download</a>
    </div>`).join("") : `<p class="text-sm col-span-full" style="color:var(--ink-soft)">No study materials uploaded for your class yet. Check the Free Notes page for general notes.</p>`;
}

// ---------- Assignments ----------
async function loadAssignments() {
  const list = document.getElementById("assignments-list");
  const { data, error } = await supabase
    .from("assignments")
    .select("id, title, due_date, subject, status")
    .eq("student_class", CURRENT_PROFILE?.class || "")
    .order("due_date", { ascending: true });

  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((a) => `
    <div class="card p-4 flex items-center justify-between">
      <div>
        <p class="font-semibold text-sm">${escapeHtml(a.title)}</p>
        <p class="text-xs" style="color:var(--ink-soft)">${escapeHtml(a.subject || "")} · Due ${fmtDate(a.due_date)}</p>
      </div>
      <span class="tag" style="background:${a.status === "submitted" ? "rgba(16,185,129,.14)" : "rgba(245,158,11,.14)"}; color:${a.status === "submitted" ? "var(--leaf)" : "var(--marigold)"}">${escapeHtml(a.status || "pending")}</span>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No assignments right now.</p>`;
}

// ---------- Results ----------
async function loadResults() {
  const body = document.getElementById("results-body");
  const { data, error } = await supabase
    .from("results")
    .select("test_title, subject, marks_obtained, total_marks, result_date")
    .eq("student_id", CURRENT_USER.id)
    .order("result_date", { ascending: false });

  const rows = error ? [] : (data || []);
  body.innerHTML = rows.length ? rows.map((r) => `
    <tr class="border-t" style="border-color:var(--line)">
      <td class="p-3">${escapeHtml(r.test_title)}</td>
      <td class="p-3">${escapeHtml(r.subject || "")}</td>
      <td class="p-3 mono">${r.marks_obtained}</td>
      <td class="p-3 mono">${r.total_marks}</td>
      <td class="p-3">${fmtDate(r.result_date)}</td>
    </tr>`).join("") : `<tr><td class="p-3" colspan="5" style="color:var(--ink-soft)">No results published yet.</td></tr>`;
}

// ---------- Attendance ----------
async function loadAttendance() {
  const { data, error } = await supabase
    .from("attendance")
    .select("date, status")
    .eq("student_id", CURRENT_USER.id)
    .order("date", { ascending: false })
    .limit(20);

  const rows = error ? [] : (data || []);
  const present = rows.filter((r) => r.status === "present").length;
  document.getElementById("attendance-percent").textContent = rows.length ? Math.round((present / rows.length) * 100) + "%" : "—%";

  document.getElementById("attendance-list").innerHTML = rows.length ? rows.map((r) => `
    <div class="card p-3 flex items-center justify-between text-sm">
      <span>${fmtDate(r.date)}</span>
      <span class="tag" style="background:${r.status === "present" ? "rgba(16,185,129,.14)" : "rgba(220,38,38,.12)"}; color:${r.status === "present" ? "var(--leaf)" : "#DC2626"}">${escapeHtml(r.status)}</span>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No attendance records yet.</p>`;
}

// ---------- Announcements panel ----------
async function loadAnnouncementsPanel() {
  const grid = document.getElementById("announcements-grid");
  const { data, error } = await supabase.from("announcements").select("id, title, body, category, created_at").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  grid.innerHTML = rows.length ? rows.map((n) => `
    <div class="notice"><span class="tag">${escapeHtml(n.category || "Notice")}</span><h4 class="font-semibold mt-2">${escapeHtml(n.title)}</h4><p class="text-sm" style="color:var(--ink-soft)">${escapeHtml(n.body || "")}</p><p class="text-xs mt-2" style="color:var(--ink-soft)">${fmtDate(n.created_at)}</p></div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No announcements yet.</p>`;
}

// ---------- Profile ----------
function loadProfileForm() {
  document.getElementById("profile-name").value = CURRENT_PROFILE?.full_name || "";
  document.getElementById("profile-class").value = CURRENT_PROFILE?.class || "";
  document.getElementById("profile-email").value = CURRENT_PROFILE?.email || CURRENT_USER.email || "";
}

document.getElementById("profile-form")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const full_name = document.getElementById("profile-name").value.trim();
  const studentClass = document.getElementById("profile-class").value.trim();

  const { error } = await supabase.from("profiles").upsert({
    id: CURRENT_USER.id,
    full_name,
    class: studentClass,
    email: CURRENT_USER.email,
  });

  if (error) {
    showToast(friendlyError(error), "error");
  } else {
    CURRENT_PROFILE = { ...CURRENT_PROFILE, full_name, class: studentClass };
    document.getElementById("welcome-name").textContent = full_name;
    showToast("Profile updated");
  }
});
