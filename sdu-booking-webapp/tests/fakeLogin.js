import { vi } from "vitest";

const ACCOUNTS = [
  { login: "240107001", password: "student123", role: "student", name: "Student 240107001" },
  { login: "staff01", password: "staff123", role: "staff", name: "Staff 01 (Registrar)" },
];

const b64url = (obj) =>
  btoa(JSON.stringify(obj)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function fakeToken({ login, role, name, exp = Math.floor(Date.now() / 1000) + 3600 }) {
  return `${b64url({ alg: "HS256", typ: "JWT" })}.${b64url({ sub: login, role, name, jti: "test", exp })}.sig`;
}

export const STUDENT = { login: "240107001", name: "Student 240107001", role: "student" };
export const STAFF = { login: "staff01", name: "Staff 01", role: "staff" };

export function saveSession(user) {
  localStorage.setItem("sdu.token", fakeToken(user));
}

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

export function stubLoginBackend({ revoked = new Set() } = {}) {
  const fetchMock = vi.fn(async (url, init = {}) => {
    const auth = init.headers?.Authorization?.replace("Bearer ", "");

    if (url.endsWith("/logout")) {
      if (auth) revoked.add(auth);
      return json({ "Result ": auth ? 1 : 0 });
    }

    if (url.includes("/bookings")) {
      if (!auth || revoked.has(auth)) return json({ error: "Login required" }, 401);
      return json([]);
    }

    const form = init.body;
    const account = ACCOUNTS.find(
      (a) => a.login === form.get("login") && a.password === form.get("password")
    );
    let result = 0;
    if (!account) result = 1;
    else if (account.role !== form.get("role")) result = 2;

    const body = {
      result,
      login: form.get("login"),
      role: form.get("role"),
      name: result === 1 ? "ERROR" : account.name,
      token: result === 0 ? fakeToken(account) : null,
    };
    return json(body);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
