// Development requests stay same-origin so the Vite proxy can preserve the
// admin_session cookie while forwarding them to the shared Render backend.
const API_ORIGIN = import.meta.env.DEV
  ? ""
  : (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export const API_ROOT = `${API_ORIGIN}/api`;

export function apiUrl(path) {
  return `${API_ROOT}/${String(path).replace(/^\/+/, "")}`;
}
