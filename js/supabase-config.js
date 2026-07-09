/* =========================================================
   Supabase configuration
   Replace the two placeholders below with your own project's
   values (Project Settings → API in the Supabase dashboard).
   ========================================================= */
const SUPABASE_URL = "https://extlrftnacigslvubrfr.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_VUI9m2_eG8gaWcUuB-YhlA_heM56SKa";

// The Supabase CDN script tag included on every page exposes a global
// `supabase` object with `.createClient`. We overwrite that same global
// with our initialized client (rather than declaring a new `const`,
// which would collide with the library's own global and throw
// "Identifier 'supabase' has already been declared").
window.supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Storage bucket names used across the site (create these in
// Supabase → Storage, all set to "Public" for read access).
const BUCKETS = {
  notes: "notes",
  blogImages: "blog-images",
  testCovers: "test-covers",
};

/** Helper: build a public URL for a file stored in a bucket. */
function publicUrl(bucket, path) {
  if (!path) return "";
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data?.publicUrl || "";
}

/** Helper: friendly error surface for forms/toasts. */
function friendlyError(err) {
  if (!err) return "Something went wrong. Please try again.";
  return err.message || String(err);
}
