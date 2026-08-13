import { Platform } from "react-native";

import { storage } from "@/src/utils/storage";

const BASE = process.env.EXPO_PUBLIC_BACKEND_URL;

const ADMIN_PW_KEY = "gpokeshop_admin_pw";

export function imageUrl(pathOrUrl?: string | null): string | undefined {
  if (!pathOrUrl) return undefined;
  if (pathOrUrl.startsWith("http")) return pathOrUrl;
  if (pathOrUrl.startsWith("/api/")) return `${BASE}${pathOrUrl}`;
  return pathOrUrl;
}

async function request(path: string, options: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, options);
  if (!res.ok) {
    let msg = `Error ${res.status}`;
    try {
      const body = await res.json();
      msg = body.detail || msg;
    } catch {}
    throw new Error(msg);
  }
  return res.json();
}

// ---- Public ----
export const api = {
  getCategories: () => request("/api/categories"),
  getCards: (category?: string) =>
    request(`/api/cards${category ? `?category=${encodeURIComponent(category)}` : ""}`),
  getCard: (id: string) => request(`/api/cards/${id}`),
  getSettings: () => request("/api/settings"),
  createOrder: (payload: any) =>
    request("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};

// ---- Admin ----
export async function getAdminPassword(): Promise<string | null> {
  return storage.secureGet(ADMIN_PW_KEY, "");
}
export async function setAdminPassword(pw: string) {
  return storage.secureSet(ADMIN_PW_KEY, pw);
}
export async function clearAdminPassword() {
  return storage.secureRemove(ADMIN_PW_KEY);
}

export async function adminLogin(password: string) {
  return request("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

async function adminHeaders() {
  const pw = await getAdminPassword();
  return { "X-Admin-Password": pw || "", "Content-Type": "application/json" };
}

export const adminApi = {
  getOrders: async () =>
    request("/api/orders", { headers: await adminHeaders() }),
  updateOrderStatus: async (id: string, status: string) =>
    request(`/api/orders/${id}/status`, { method: "PUT", headers: await adminHeaders(), body: JSON.stringify({ status }) }),
  createCategory: async (payload: any) =>
    request("/api/categories", { method: "POST", headers: await adminHeaders(), body: JSON.stringify(payload) }),
  deleteCategory: async (id: string) =>
    request(`/api/categories/${id}`, { method: "DELETE", headers: await adminHeaders() }),
  createCard: async (payload: any) =>
    request("/api/cards", { method: "POST", headers: await adminHeaders(), body: JSON.stringify(payload) }),
  updateCard: async (id: string, payload: any) =>
    request(`/api/cards/${id}`, { method: "PUT", headers: await adminHeaders(), body: JSON.stringify(payload) }),
  deleteCard: async (id: string) =>
    request(`/api/cards/${id}`, { method: "DELETE", headers: await adminHeaders() }),
  updateSettings: async (payload: any) =>
    request("/api/settings", { method: "PUT", headers: await adminHeaders(), body: JSON.stringify(payload) }),
  uploadImage: async (uri: string, name: string, type: string) => {
    const pw = await getAdminPassword();
    const form = new FormData();
    if (Platform.OS === "web") {
      const blob = await (await fetch(uri)).blob();
      form.append("file", blob, name);
    } else {
      // @ts-ignore - native FormData file shape
      form.append("file", { uri, name, type });
    }
    const res = await fetch(`${BASE}/api/upload`, {
      method: "POST",
      headers: { "X-Admin-Password": pw || "" },
      body: form,
    });
    if (!res.ok) throw new Error("Upload gagal");
    return res.json();
  },
};
