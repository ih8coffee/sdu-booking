import * as mock from "./mockData";
import { getToken } from "./auth/token";

const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");

const MOCK_DELAY_MS = 1200;

export const OFFLINE_EVENT = "sdu-api-offline";
let offline = false;
export const isOffline = () => offline;

export const UNAUTHORIZED_EVENT = "sdu-api-unauthorized";

function markOffline() {
  if (offline) return;
  offline = true;
  window.dispatchEvent(new Event(OFFLINE_EVENT));
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function readJson(res) {
  try {
    return await res.json();
  } catch {
    return null; // not json
  }
}

function check(res, body, sentToken) {
  if (res.ok) return body;
  if (res.status === 401 && sentToken) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  throw new ApiError(body?.error || `Request failed (HTTP ${res.status})`, res.status);
}

async function get(path, fallback) {
  const headers = authHeaders();
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, { headers });
  } catch (err) {
    console.warn(`API call to ${path} failed (${err.message}), using mock data`);
    markOffline();
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return fallback();
  }
  return check(res, await readJson(res), !!headers.Authorization);
}

async function send(method, path, data) {
  const headers = { ...authHeaders(), "Content-Type": "application/json" };
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, { method, headers, body: JSON.stringify(data ?? {}) });
  } catch {
    throw new ApiError("Can't reach the server.", 0);
  }
  return check(res, await readJson(res), !!headers.Authorization);
}

export const getRooms = () => get("/rooms", () => mock.rooms);

export const getRoom = (id) =>
  get(`/rooms/${id}`, () => {
    const room = mock.rooms.find((r) => String(r.id) === String(id));
    if (!room) throw new ApiError("Room not found", 404);
    return room;
  });

export const getRoomSlots = (id) => get(`/rooms/${id}/slots`, () => mock.slots(id));

export const getBookings = () => get("/bookings", () => mock.bookings());

export const createBooking = ({ roomId, slotId, requestReason = "" }) =>
  send("POST", "/bookings", { roomId, slotId, requestReason });

export const updateBookingStatus = (id, status) => send("PATCH", `/bookings/${id}`, { status });

export async function checkSession() {
  const token = getToken();
  if (!token) return false;
  let res;
  try {
    res = await fetch(`${BASE_URL}/bookings?mine=true`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new ApiError("Can't reach the server.", 0);
  }
  if (res.status === 401) return false;
  if (!res.ok) throw new ApiError(`Session check failed (HTTP ${res.status})`, res.status);
  return true;
}

export async function postLogin(login, password, role) {
  let res;
  try {
    res = await fetch(`${BASE_URL}/login`, {
      method: "POST",
      body: new URLSearchParams({ login, password, role }),
    });
  } catch {
    throw new ApiError("Can't reach the server.", 0);
  }

  const body = await readJson(res);
  if (!res.ok || !body) {
    throw new ApiError(body?.error || `Login failed (HTTP ${res.status})`, res.status);
  }
  return body;
}

export async function postLogout() {
  const headers = authHeaders();
  if (!headers.Authorization) return;
  await fetch(`${BASE_URL}/logout`, { method: "POST", headers });
}
