/* Blog listing: search + category filter + detail modal, backed by Supabase `blogs` table. */

let ALL_POSTS = [];
let ACTIVE_CATEGORY = "All";

async function fetchPosts() {
  const { data, error } = await supabase
    .from("blogs")
    .select("id, title, excerpt, content, cover_image, category, author, published_at, status")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) {
    console.error(error);
    ALL_POSTS = [];
  } else {
    ALL_POSTS = data || [];
  }
  renderCategories();
  renderGrid();
  maybeOpenFromQuery();
}

function renderCategories() {
  const holder = document.getElementById("category-filters");
  const categories = ["All", ...new Set(ALL_POSTS.map((p) => p.category).filter(Boolean))];
  holder.innerHTML = categories.map((c) => `
    <button class="btn btn-sm ${c === ACTIVE_CATEGORY ? "btn-primary" : "btn-outline"}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>
  `).join("");
  holder.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      ACTIVE_CATEGORY = btn.dataset.cat;
      renderCategories();
      renderGrid();
    });
  });
}

function renderGrid() {
  const grid = document.getElementById("blog-grid");
  const empty = document.getElementById("blog-empty");
  const q = (document.getElementById("blog-search").value || "").toLowerCase().trim();

  const filtered = ALL_POSTS.filter((p) => {
    const matchesCategory = ACTIVE_CATEGORY === "All" || p.category === ACTIVE_CATEGORY;
    const matchesQuery = !q || p.title.toLowerCase().includes(q) || (p.excerpt || "").toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  grid.innerHTML = filtered.map((p) => `
    <article class="card card-hover overflow-hidden flex flex-col cursor-pointer" onclick="openPostModal('${p.id}')">
      <div class="h-44 bg-cover bg-center" style="background-image:url('${p.cover_image ? publicUrl(BUCKETS.blogImages, p.cover_image) : ""}'); background-color:var(--paper-warm)"></div>
      <div class="p-5 flex flex-col flex-1">
        <span class="tag w-fit">${escapeHtml(p.category || "General")}</span>
        <h3 class="font-semibold mt-2 mb-1.5 leading-snug">${escapeHtml(p.title)}</h3>
        <p class="text-sm mb-3 flex-1" style="color:var(--ink-soft)">${escapeHtml((p.excerpt || "").slice(0, 100))}</p>
        <p class="text-xs" style="color:var(--ink-soft)">${escapeHtml(p.author || "Admin")} · ${fmtDate(p.published_at)}</p>
      </div>
    </article>`).join("");
}

function openPostModal(id) {
  const post = ALL_POSTS.find((p) => String(p.id) === String(id));
  if (!post) return;
  document.getElementById("post-modal-cover").style.backgroundImage = post.cover_image ? `url('${publicUrl(BUCKETS.blogImages, post.cover_image)}')` : "";
  document.getElementById("post-modal-tag").textContent = post.category || "General";
  document.getElementById("post-modal-title").textContent = post.title;
  document.getElementById("post-modal-meta").textContent = `${post.author || "Admin"} · ${fmtDate(post.published_at)}`;
  document.getElementById("post-modal-content").innerHTML = post.content || "<p>No content yet.</p>";
  document.getElementById("post-modal").classList.remove("hidden");
  history.replaceState(null, "", `blog.html?post=${post.id}`);
}

function closePostModal() {
  document.getElementById("post-modal").classList.add("hidden");
  history.replaceState(null, "", "blog.html");
}

function maybeOpenFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const postId = params.get("post");
  if (postId) openPostModal(postId);
}

document.addEventListener("DOMContentLoaded", () => {
  fetchPosts();
  document.getElementById("blog-search").addEventListener("input", renderGrid);
  document.getElementById("post-modal").addEventListener("click", (e) => {
    if (e.target.id === "post-modal") closePostModal();
  });
});
