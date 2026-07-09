/* Free Notes: fetch from Supabase `notes` table + Storage bucket `notes`. */

let ALL_NOTES = [];

const FILE_ICONS = { pdf: "📄", doc: "📝", docx: "📝", img: "🖼️", ppt: "📊", default: "📁" };
function iconFor(fileType) {
  const key = (fileType || "").toLowerCase();
  if (key.includes("pdf")) return FILE_ICONS.pdf;
  if (key.includes("doc")) return FILE_ICONS.doc;
  if (["jpg", "jpeg", "png", "webp"].some((x) => key.includes(x))) return FILE_ICONS.img;
  if (key.includes("ppt")) return FILE_ICONS.ppt;
  return FILE_ICONS.default;
}

async function fetchNotes() {
  const { data, error } = await supabase
    .from("notes")
    .select("id, title, class, subject, file_path, file_type, description, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    ALL_NOTES = [];
  } else {
    ALL_NOTES = data || [];
  }
  populateFilters();
  renderNotes();
}

function populateFilters() {
  const classSel = document.getElementById("filter-class");
  const subjectSel = document.getElementById("filter-subject");
  const classes = [...new Set(ALL_NOTES.map((n) => n.class).filter(Boolean))].sort();
  const subjects = [...new Set(ALL_NOTES.map((n) => n.subject).filter(Boolean))].sort();

  classSel.innerHTML = `<option value="">All classes</option>` + classes.map((c) => `<option value="${escapeHtml(c)}">Class ${escapeHtml(c)}</option>`).join("");
  subjectSel.innerHTML = `<option value="">All subjects</option>` + subjects.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join("");
}

function renderNotes() {
  const grid = document.getElementById("notes-grid");
  const empty = document.getElementById("notes-empty");
  const q = (document.getElementById("notes-search").value || "").toLowerCase().trim();
  const cls = document.getElementById("filter-class").value;
  const subject = document.getElementById("filter-subject").value;

  const filtered = ALL_NOTES.filter((n) => {
    const matchesQ = !q || n.title.toLowerCase().includes(q) || (n.description || "").toLowerCase().includes(q);
    const matchesClass = !cls || n.class === cls;
    const matchesSubject = !subject || n.subject === subject;
    return matchesQ && matchesClass && matchesSubject;
  });

  if (filtered.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    return;
  }
  empty.classList.add("hidden");

  grid.innerHTML = filtered.map((n) => {
    const url = publicUrl(BUCKETS.notes, n.file_path);
    return `
    <div class="card card-hover p-5 flex flex-col">
      <div class="flex items-start gap-3 mb-3">
        <div class="text-3xl">${iconFor(n.file_type)}</div>
        <div class="flex-1">
          <h3 class="font-semibold leading-snug">${escapeHtml(n.title)}</h3>
          <p class="text-xs" style="color:var(--ink-soft)">Class ${escapeHtml(n.class || "—")} · ${escapeHtml(n.subject || "General")}</p>
        </div>
      </div>
      <p class="text-sm mb-4 flex-1" style="color:var(--ink-soft)">${escapeHtml(n.description || "")}</p>
      <div class="flex gap-2">
        <a href="${url}" target="_blank" rel="noopener" class="btn btn-outline btn-sm flex-1">Preview</a>
        <a href="${url}" download class="btn btn-primary btn-sm flex-1">Download</a>
      </div>
    </div>`;
  }).join("");
}

document.addEventListener("DOMContentLoaded", () => {
  fetchNotes();
  ["notes-search", "filter-class", "filter-subject"].forEach((id) => {
    document.getElementById(id).addEventListener("input", renderNotes);
    document.getElementById(id).addEventListener("change", renderNotes);
  });
});
