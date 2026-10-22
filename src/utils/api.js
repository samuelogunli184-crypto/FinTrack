const API_ORIGIN = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export const API_ROOT = `${API_ORIGIN}/api`;

export function apiUrl(path) {
  return `${API_ROOT}/${String(path).replace(/^\/+/, "")}`;
}
