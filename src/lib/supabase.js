const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || "https://ltslsyoulxfqjghkaxrg.supabase.co").replace(/\\/$/, "");
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_NkJ5ZS-RVtEsRnOjXp5s8w_JyFYiOq-";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY);

function headers(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    ...extra,
  };
}

async function request(path, options = {}) {
  if (!isSupabaseConfigured) {
    throw new Error("The app is not connected yet. Add the Supabase settings to your .env.local file.");
  }

  const response = await fetch(`${SUPABASE_URL}${path}`, {
    ...options,
    headers: headers(options.headers || {}),
  });

  const raw = await response.text();
  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = raw;
  }

  if (!response.ok) {
    const message = data?.message || data?.error_description || data?.error || raw;
    throw new Error(message || `Supabase request failed (${response.status}).`);
  }

  return data;
}

export async function getLiveEvent(slug) {
  const query = new URLSearchParams({
    select: "id,slug,title,subtitle,event_date,max_duration_seconds",
    slug: `eq.${slug}`,
    status: "eq.live",
    limit: "1",
  });
  const rows = await request(`/rest/v1/memento_events?${query.toString()}`);
  return rows?.[0] || null;
}

export async function getActivePrompts(eventId) {
  const query = new URLSearchParams({
    select: "id,prompt_text,sort_order",
    event_id: `eq.${eventId}`,
    active: "eq.true",
    order: "sort_order.asc",
  });
  return (await request(`/rest/v1/memento_prompts?${query.toString()}`)) || [];
}

export function makeUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function uploadMementoVideo(blob, eventId, submissionId) {
  const extension = blob.type.includes("mp4") ? "mp4" : "webm";
  const storagePath = `${eventId}/${submissionId}.${extension}`;
  const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");
  const contentType = (blob.type || (extension === "mp4" ? "video/mp4" : "video/webm")).split(";")[0];
  await request(`/storage/v1/object/memento-videos/${encodedPath}`, {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "x-upsert": "false",
    },
    body: blob,
  });
  return storagePath;
}

export async function insertMementoSubmission(payload) {
  await request("/rest/v1/memento_submissions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    },
    body: JSON.stringify(payload),
  });
}
