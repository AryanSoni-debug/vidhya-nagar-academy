/* =========================================================
   Admin Panel — full CRUD wired to Supabase.
   Access is gated by `profiles.role === 'admin'`. Set that
   field manually in the Supabase table editor for staff accounts.
   ========================================================= */

let ADMIN_USER = null;

document.addEventListener("DOMContentLoaded", () => {
  checkAdminSession();

  document.getElementById("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errorEl = document.getElementById("admin-login-error");
    errorEl.classList.add("hidden");
    const email = document.getElementById("admin-email").value.trim();
    const password = document.getElementById("admin-password").value;

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      errorEl.textContent = friendlyError(error);
      errorEl.classList.remove("hidden");
      return;
    }
    await checkAdminSession();
  });

  document.getElementById("admin-logout").addEventListener("click", async () => {
    await supabase.auth.signOut();
    checkAdminSession();
  });

  document.querySelectorAll(".side-link[data-tab]").forEach((link) => {
    link.addEventListener("click", () => switchAdminTab(link.dataset.tab));
  });

  document.getElementById("settings-form").addEventListener("submit", saveSettings);
});

async function checkAdminSession() {
  const { data } = await supabase.auth.getSession();
  const authScreen = document.getElementById("admin-auth");
  const appScreen = document.getElementById("admin-app");

  if (!data.session) {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
    return;
  }

  const { data: profile } = await supabase.from("profiles").select("role, full_name").eq("id", data.session.user.id).single();
  if (!profile || profile.role !== "admin") {
    authScreen.classList.remove("hidden");
    appScreen.classList.add("hidden");
    document.getElementById("admin-login-error").textContent = "This account does not have admin access.";
    document.getElementById("admin-login-error").classList.remove("hidden");
    await supabase.auth.signOut();
    return;
  }

  ADMIN_USER = data.session.user;
  authScreen.classList.add("hidden");
  appScreen.classList.remove("hidden");
  switchAdminTab("students");
}

const ADMIN_LOADERS = {
  students: loadStudents,
  teachers: loadTeachers,
  blogs: loadAdminBlogs,
  notes: loadAdminNotes,
  tests: loadAdminTests,
  announcements: loadAdminAnnouncements,
  messages: loadAdminMessages,
  settings: () => {},
};

function switchAdminTab(tab) {
  document.querySelectorAll(".side-link[data-tab]").forEach((l) => l.classList.toggle("active", l.dataset.tab === tab));
  document.querySelectorAll(".admin-tab[data-tab]").forEach((p) => p.classList.toggle("hidden", p.dataset.tab !== tab));
  ADMIN_LOADERS[tab]?.();
}

/* ---------------- Students ---------------- */
async function loadStudents() {
  const body = document.getElementById("students-body");
  const { data, error } = await supabase.from("profiles").select("full_name, class, email, created_at").eq("role", "student").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  body.innerHTML = rows.length ? rows.map((s) => `
    <tr class="border-t" style="border-color:var(--line)">
      <td class="p-3">${escapeHtml(s.full_name)}</td><td class="p-3">${escapeHtml(s.class || "—")}</td>
      <td class="p-3">${escapeHtml(s.email)}</td><td class="p-3">${fmtDate(s.created_at)}</td>
    </tr>`).join("") : `<tr><td class="p-3" colspan="4">No students yet.</td></tr>`;

  document.getElementById("student-search").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    [...body.children].forEach((tr) => { tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none"; });
  };
}

/* ---------------- Teachers ---------------- */
function openTeacherForm(existing = null) {
  const holder = document.getElementById("teacher-form-holder");
  holder.classList.remove("hidden");
  holder.innerHTML = `
    <h3 class="font-semibold mb-3">${existing ? "Edit" : "Add"} Teacher</h3>
    <div class="grid sm:grid-cols-2 gap-3 mb-3">
      <input id="t-name" class="field" placeholder="Full name" value="${existing?.full_name || ""}" />
      <input id="t-subject" class="field" placeholder="Subject" value="${existing?.subject || ""}" />
      <input id="t-email" class="field" placeholder="Email" value="${existing?.email || ""}" />
      <input id="t-phone" class="field" placeholder="Phone" value="${existing?.phone || ""}" />
    </div>
    <div class="flex gap-2">
      <button class="btn btn-primary btn-sm" onclick="saveTeacher(${existing ? `'${existing.id}'` : "null"})">Save</button>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('teacher-form-holder').classList.add('hidden')">Cancel</button>
    </div>`;
}

async function saveTeacher(id) {
  const payload = {
    full_name: document.getElementById("t-name").value.trim(),
    subject: document.getElementById("t-subject").value.trim(),
    email: document.getElementById("t-email").value.trim(),
    phone: document.getElementById("t-phone").value.trim(),
  };
  const { error } = id
    ? await supabase.from("teachers").update(payload).eq("id", id)
    : await supabase.from("teachers").insert(payload);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Teacher saved");
  document.getElementById("teacher-form-holder").classList.add("hidden");
  loadTeachers();
}

async function deleteTeacher(id) {
  if (!confirm("Remove this teacher?")) return;
  const { error } = await supabase.from("teachers").delete().eq("id", id);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Teacher removed");
  loadTeachers();
}

async function loadTeachers() {
  const body = document.getElementById("teachers-body");
  const { data, error } = await supabase.from("teachers").select("*").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  body.innerHTML = rows.length ? rows.map((t) => `
    <tr class="border-t" style="border-color:var(--line)">
      <td class="p-3">${escapeHtml(t.full_name)}</td><td class="p-3">${escapeHtml(t.subject || "")}</td><td class="p-3">${escapeHtml(t.email || "")}</td>
      <td class="p-3 flex gap-2">
        <button class="btn btn-outline btn-sm" onclick='openTeacherForm(${JSON.stringify(t)})'>Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteTeacher('${t.id}')">Delete</button>
      </td>
    </tr>`).join("") : `<tr><td class="p-3" colspan="4">No teachers yet.</td></tr>`;
}

/* ---------------- Blogs ---------------- */
function openBlogForm(existing = null) {
  const holder = document.getElementById("blog-form-holder");
  holder.classList.remove("hidden");
  holder.innerHTML = `
    <h3 class="font-semibold mb-3">${existing ? "Edit" : "New"} Blog Post</h3>
    <div class="grid sm:grid-cols-2 gap-3 mb-3">
      <input id="b-title" class="field" placeholder="Title" value="${existing?.title || ""}" />
      <input id="b-category" class="field" placeholder="Category" value="${existing?.category || ""}" />
      <input id="b-author" class="field" placeholder="Author" value="${existing?.author || "Admin"}" />
      <input id="b-cover" type="file" accept="image/*" class="field" />
    </div>
    <textarea id="b-excerpt" class="field mb-3" rows="2" placeholder="Short excerpt">${existing?.excerpt || ""}</textarea>
    <textarea id="b-content" class="field mb-3" rows="6" placeholder="Full content (HTML allowed)">${existing?.content || ""}</textarea>
    <select id="b-status" class="field mb-3 max-w-xs">
      <option value="published" ${existing?.status === "published" ? "selected" : ""}>Published</option>
      <option value="draft" ${existing?.status === "draft" ? "selected" : ""}>Draft</option>
    </select>
    <div class="flex gap-2">
      <button class="btn btn-primary btn-sm" onclick="saveBlog(${existing ? `'${existing.id}'` : "null"})">Save Post</button>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('blog-form-holder').classList.add('hidden')">Cancel</button>
    </div>`;
}

async function saveBlog(id) {
  const fileInput = document.getElementById("b-cover");
  let cover_image = null;
  if (fileInput.files[0]) {
    const file = fileInput.files[0];
    const path = `${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from(BUCKETS.blogImages).upload(path, file, { upsert: true });
    if (uploadError) return showToast(friendlyError(uploadError), "error");
    cover_image = path;
  }

  const payload = {
    title: document.getElementById("b-title").value.trim(),
    category: document.getElementById("b-category").value.trim(),
    author: document.getElementById("b-author").value.trim(),
    excerpt: document.getElementById("b-excerpt").value.trim(),
    content: document.getElementById("b-content").value,
    status: document.getElementById("b-status").value,
    published_at: new Date().toISOString(),
    ...(cover_image ? { cover_image } : {}),
  };

  const { error } = id ? await supabase.from("blogs").update(payload).eq("id", id) : await supabase.from("blogs").insert(payload);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Blog post saved");
  document.getElementById("blog-form-holder").classList.add("hidden");
  loadAdminBlogs();
}

async function deleteBlog(id) {
  if (!confirm("Delete this blog post?")) return;
  const { error } = await supabase.from("blogs").delete().eq("id", id);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Post deleted");
  loadAdminBlogs();
}

async function loadAdminBlogs() {
  const list = document.getElementById("admin-blogs-list");
  const { data, error } = await supabase.from("blogs").select("*").order("published_at", { ascending: false });
  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((b) => `
    <div class="card p-4 flex items-center justify-between gap-3">
      <div>
        <p class="font-semibold text-sm">${escapeHtml(b.title)} <span class="tag ml-1">${escapeHtml(b.status)}</span></p>
        <p class="text-xs" style="color:var(--ink-soft)">${escapeHtml(b.category || "")} · ${escapeHtml(b.author || "")} · ${fmtDate(b.published_at)}</p>
      </div>
      <div class="flex gap-2 shrink-0">
        <button class="btn btn-outline btn-sm" onclick='openBlogForm(${JSON.stringify(b).replace(/'/g, "&apos;")})'>Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteBlog('${b.id}')">Delete</button>
      </div>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No posts yet — create your first one.</p>`;
}

/* ---------------- Notes ---------------- */
function openNoteForm() {
  const holder = document.getElementById("note-form-holder");
  holder.classList.remove("hidden");
  holder.innerHTML = `
    <h3 class="font-semibold mb-3">Upload Note</h3>
    <div class="grid sm:grid-cols-2 gap-3 mb-3">
      <input id="n-title" class="field" placeholder="Title" />
      <input id="n-class" class="field" placeholder="Class (e.g. 10)" />
      <input id="n-subject" class="field" placeholder="Subject" />
      <input id="n-file" type="file" class="field" />
    </div>
    <textarea id="n-desc" class="field mb-3" rows="2" placeholder="Short description"></textarea>
    <div class="flex gap-2">
      <button class="btn btn-primary btn-sm" onclick="saveNote()">Upload</button>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('note-form-holder').classList.add('hidden')">Cancel</button>
    </div>`;
}

async function saveNote() {
  const file = document.getElementById("n-file").files[0];
  if (!file) return showToast("Please choose a file to upload", "error");
  const path = `${Date.now()}-${file.name}`;
  const { error: uploadError } = await supabase.storage.from(BUCKETS.notes).upload(path, file, { upsert: true });
  if (uploadError) return showToast(friendlyError(uploadError), "error");

  const payload = {
    title: document.getElementById("n-title").value.trim(),
    class: document.getElementById("n-class").value.trim(),
    subject: document.getElementById("n-subject").value.trim(),
    description: document.getElementById("n-desc").value.trim(),
    file_path: path,
    file_type: file.name.split(".").pop(),
  };
  const { error } = await supabase.from("notes").insert(payload);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Note uploaded");
  document.getElementById("note-form-holder").classList.add("hidden");
  loadAdminNotes();
}

async function deleteNote(id, path) {
  if (!confirm("Delete this note?")) return;
  await supabase.storage.from(BUCKETS.notes).remove([path]);
  const { error } = await supabase.from("notes").delete().eq("id", id);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Note deleted");
  loadAdminNotes();
}

async function loadAdminNotes() {
  const list = document.getElementById("admin-notes-list");
  const { data, error } = await supabase.from("notes").select("*").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((n) => `
    <div class="card p-4 flex items-center justify-between gap-3">
      <div><p class="font-semibold text-sm">${escapeHtml(n.title)}</p><p class="text-xs" style="color:var(--ink-soft)">Class ${escapeHtml(n.class || "—")} · ${escapeHtml(n.subject || "")}</p></div>
      <button class="btn btn-danger btn-sm" onclick="deleteNote('${n.id}', '${n.file_path}')">Delete</button>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No notes uploaded yet.</p>`;
}

/* ---------------- Test Series ---------------- */
function openTestForm(existing = null) {
  const holder = document.getElementById("test-form-holder");
  holder.classList.remove("hidden");
  holder.innerHTML = `
    <h3 class="font-semibold mb-3">${existing ? "Edit" : "Add"} Test</h3>
    <div class="grid sm:grid-cols-2 gap-3 mb-3">
      <input id="ts-title" class="field" placeholder="Test title" value="${existing?.title || ""}" />
      <input id="ts-subject" class="field" placeholder="Subject" value="${existing?.subject || ""}" />
      <input id="ts-class" class="field" placeholder="Class" value="${existing?.class || ""}" />
      <input id="ts-date" type="date" class="field" value="${existing?.test_date || ""}" />
      <input id="ts-duration" type="number" class="field" placeholder="Duration (minutes)" value="${existing?.duration_minutes || ""}" />
      <input id="ts-marks" type="number" class="field" placeholder="Total marks" value="${existing?.total_marks || ""}" />
      <input id="ts-link" class="field sm:col-span-2" placeholder="Google Form link" value="${existing?.form_link || ""}" />
      <input id="ts-cover" type="file" accept="image/*" class="field sm:col-span-2" />
    </div>
    <textarea id="ts-desc" class="field mb-3" rows="2" placeholder="Description">${existing?.description || ""}</textarea>
    <div class="flex gap-2">
      <button class="btn btn-primary btn-sm" onclick="saveTest(${existing ? `'${existing.id}'` : "null"})">Save Test</button>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('test-form-holder').classList.add('hidden')">Cancel</button>
    </div>`;
}

async function saveTest(id) {
  const fileInput = document.getElementById("ts-cover");
  let cover_image = null;
  if (fileInput.files[0]) {
    const file = fileInput.files[0];
    const path = `${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from(BUCKETS.testCovers).upload(path, file, { upsert: true });
    if (uploadError) return showToast(friendlyError(uploadError), "error");
    cover_image = path;
  }

  const payload = {
    title: document.getElementById("ts-title").value.trim(),
    subject: document.getElementById("ts-subject").value.trim(),
    class: document.getElementById("ts-class").value.trim(),
    test_date: document.getElementById("ts-date").value || null,
    duration_minutes: Number(document.getElementById("ts-duration").value) || null,
    total_marks: Number(document.getElementById("ts-marks").value) || null,
    form_link: document.getElementById("ts-link").value.trim(),
    description: document.getElementById("ts-desc").value.trim(),
    ...(cover_image ? { cover_image } : {}),
  };

  const { error } = id ? await supabase.from("test_series").update(payload).eq("id", id) : await supabase.from("test_series").insert(payload);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Test saved");
  document.getElementById("test-form-holder").classList.add("hidden");
  loadAdminTests();
}

async function deleteTest(id) {
  if (!confirm("Delete this test?")) return;
  const { error } = await supabase.from("test_series").delete().eq("id", id);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Test deleted");
  loadAdminTests();
}

async function loadAdminTests() {
  const list = document.getElementById("admin-tests-list");
  const { data, error } = await supabase.from("test_series").select("*").order("test_date", { ascending: false });
  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((t) => `
    <div class="card p-4 flex items-center justify-between gap-3">
      <div><p class="font-semibold text-sm">${escapeHtml(t.title)}</p><p class="text-xs" style="color:var(--ink-soft)">${escapeHtml(t.subject || "")} · Class ${escapeHtml(t.class || "—")} · ${fmtDate(t.test_date)}</p></div>
      <div class="flex gap-2 shrink-0">
        <button class="btn btn-outline btn-sm" onclick='openTestForm(${JSON.stringify(t).replace(/'/g, "&apos;")})'>Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteTest('${t.id}')">Delete</button>
      </div>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No tests yet.</p>`;
}

/* ---------------- Announcements ---------------- */
function openAnnouncementForm() {
  const holder = document.getElementById("announcement-form-holder");
  holder.classList.remove("hidden");
  holder.innerHTML = `
    <h3 class="font-semibold mb-3">Post Announcement</h3>
    <div class="grid sm:grid-cols-2 gap-3 mb-3">
      <input id="a-title" class="field" placeholder="Title" />
      <input id="a-category" class="field" placeholder="Category (e.g. Exam, Holiday)" />
    </div>
    <textarea id="a-body" class="field mb-3" rows="3" placeholder="Announcement text"></textarea>
    <div class="flex gap-2">
      <button class="btn btn-primary btn-sm" onclick="saveAnnouncement()">Post</button>
      <button class="btn btn-ghost btn-sm" onclick="document.getElementById('announcement-form-holder').classList.add('hidden')">Cancel</button>
    </div>`;
}

async function saveAnnouncement() {
  const payload = {
    title: document.getElementById("a-title").value.trim(),
    category: document.getElementById("a-category").value.trim(),
    body: document.getElementById("a-body").value.trim(),
  };
  const { error } = await supabase.from("announcements").insert(payload);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Announcement posted");
  document.getElementById("announcement-form-holder").classList.add("hidden");
  loadAdminAnnouncements();
}

async function deleteAnnouncement(id) {
  if (!confirm("Delete this announcement?")) return;
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return showToast(friendlyError(error), "error");
  showToast("Announcement deleted");
  loadAdminAnnouncements();
}

async function loadAdminAnnouncements() {
  const list = document.getElementById("admin-announcements-list");
  const { data, error } = await supabase.from("announcements").select("*").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((a) => `
    <div class="card p-4 flex items-center justify-between gap-3">
      <div><p class="font-semibold text-sm">${escapeHtml(a.title)} <span class="tag ml-1">${escapeHtml(a.category || "")}</span></p><p class="text-xs" style="color:var(--ink-soft)">${fmtDate(a.created_at)}</p></div>
      <button class="btn btn-danger btn-sm" onclick="deleteAnnouncement('${a.id}')">Delete</button>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No announcements yet.</p>`;
}

/* ---------------- Messages ---------------- */
async function loadAdminMessages() {
  const list = document.getElementById("admin-messages-list");
  const { data, error } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false });
  const rows = error ? [] : (data || []);
  list.innerHTML = rows.length ? rows.map((m) => `
    <div class="card p-4">
      <div class="flex justify-between text-sm mb-1"><p class="font-semibold">${escapeHtml(m.name)}</p><p style="color:var(--ink-soft)">${fmtDate(m.created_at)}</p></div>
      <p class="text-xs mb-2" style="color:var(--ink-soft)">${escapeHtml(m.email)} · ${escapeHtml(m.phone || "")}</p>
      <p class="text-sm">${escapeHtml(m.message)}</p>
    </div>`).join("") : `<p class="text-sm" style="color:var(--ink-soft)">No messages yet.</p>`;
}

/* ---------------- Settings ---------------- */
async function saveSettings(e) {
  e.preventDefault();
  const rows = [
    { key: "academy_name", value: document.getElementById("setting-name").value },
    { key: "contact_email", value: document.getElementById("setting-email").value },
    { key: "contact_phone", value: document.getElementById("setting-phone").value },
    { key: "address", value: document.getElementById("setting-address").value },
  ];
  const { error } = await supabase.from("settings").upsert(rows, { onConflict: "key" });
  if (error) return showToast(friendlyError(error), "error");
  showToast("Settings saved");
}
