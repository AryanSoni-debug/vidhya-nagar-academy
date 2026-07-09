/* Loads latest announcements + blog posts from Supabase for the home page. */

async function loadHomeAnnouncements() {
  const el = document.getElementById("home-announcements");
  if (!el) return;
  const { data, error } = await supabase
    .from("announcements")
    .select("id, title, body, created_at, category")
    .order("created_at", { ascending: false })
    .limit(3);

  if (error || !data || data.length === 0) {
    el.innerHTML = `
      <div class="notice"><span class="tag">Notice</span><h3 class="display text-lg font-semibold mt-2 mb-1">Welcome to Vidhya Nagar Academy</h3><p class="text-sm" style="color:var(--ink-soft)">Announcements posted by the admin will appear here automatically.</p></div>
      <div class="notice"><span class="tag">Notice</span><h3 class="display text-lg font-semibold mt-2 mb-1">Admissions for 2026–27 open</h3><p class="text-sm" style="color:var(--ink-soft)">Visit the Contact Us page to enquire about seats.</p></div>
      <div class="notice"><span class="tag">Notice</span><h3 class="display text-lg font-semibold mt-2 mb-1">New Test Series added weekly</h3><p class="text-sm" style="color:var(--ink-soft)">Log in to your dashboard to view the latest tests.</p></div>`;
    return;
  }

  el.innerHTML = data.map((a) => `
    <div class="notice">
      <span class="tag">${escapeHtml(a.category || "Notice")}</span>
      <h3 class="display text-lg font-semibold mt-2 mb-1">${escapeHtml(a.title)}</h3>
      <p class="text-sm mb-2" style="color:var(--ink-soft)">${escapeHtml((a.body || "").slice(0, 110))}${(a.body || "").length > 110 ? "…" : ""}</p>
      <p class="text-xs" style="color:var(--ink-soft)">${fmtDate(a.created_at)}</p>
    </div>`).join("");
}

async function loadHomeBlogs() {
  const el = document.getElementById("home-blogs");
  if (!el) return;
  const { data, error } = await supabase
    .from("blogs")
    .select("id, title, excerpt, cover_image, category, author, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(3);

  if (error || !data || data.length === 0) {
    el.innerHTML = `<p class="text-sm col-span-full" style="color:var(--ink-soft)">No blog posts yet — check back soon, or visit the Blog page.</p>`;
    return;
  }

  el.innerHTML = data.map((b) => `
    <a href="blog.html?post=${b.id}" class="card card-hover overflow-hidden no-underline flex flex-col">
      <div class="h-40 bg-cover bg-center" style="background-image:url('${b.cover_image ? publicUrl(BUCKETS.blogImages, b.cover_image) : ""}'); background-color:var(--paper-warm)"></div>
      <div class="p-5">
        <span class="tag">${escapeHtml(b.category || "General")}</span>
        <h3 class="font-semibold mt-2 mb-1 leading-snug">${escapeHtml(b.title)}</h3>
        <p class="text-sm mb-2" style="color:var(--ink-soft)">${escapeHtml((b.excerpt || "").slice(0, 90))}</p>
        <p class="text-xs" style="color:var(--ink-soft)">${escapeHtml(b.author || "Admin")} · ${fmtDate(b.published_at)}</p>
      </div>
    </a>`).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  loadHomeAnnouncements();
  loadHomeBlogs();
});
