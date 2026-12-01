import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider } from "../src/auth/AuthContext.jsx";
import RequireAuth from "../src/components/RequireAuth.jsx";
import { STAFF, STUDENT, fakeToken, saveSession, stubLoginBackend } from "./fakeLogin.js";

beforeEach(() => {
  stubLoginBackend();
});

function LoginStub() {
  const { state } = useLocation();
  return <p>login page (came from {state?.from ?? "nowhere"})</p>;
}

function renderAt(path, user) {
  if (user) saveSession(user);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginStub />} />
          <Route
            path="/rooms"
            element={
              <RequireAuth>
                <p>rooms page</p>
              </RequireAuth>
            }
          />
          <Route
            path="/manage"
            element={
              <RequireAuth role="staff">
                <p>manage page</p>
              </RequireAuth>
            }
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
}

describe("RequireAuth", () => {
  it("sends a logged-out visitor to /login", () => {
    renderAt("/rooms");
    expect(screen.getByText(/login page/)).toBeTruthy();
    expect(screen.queryByText("rooms page")).toBeNull();
  });

  it("remembers which page they were trying to open", () => {
    renderAt("/manage");
    expect(screen.getByText("login page (came from /manage)")).toBeTruthy();
  });

  it("lets any logged-in user into a normal page", async () => {
    renderAt("/rooms", STUDENT);
    expect(await screen.findByText("rooms page")).toBeTruthy();
  });

  it("waits for the backend to confirm a saved session before showing the page", async () => {
    renderAt("/rooms", STUDENT);
    expect(screen.getByText(/checking your session/i)).toBeTruthy();
    expect(screen.queryByText("rooms page")).toBeNull();
    expect(await screen.findByText("rooms page")).toBeTruthy();
  });

  it("sends the user to /login when the backend says the saved session is dead", async () => {
    const token = fakeToken(STUDENT);
    localStorage.setItem("sdu.token", token);
    stubLoginBackend({ revoked: new Set([token]) });
    renderAt("/rooms");
    expect(await screen.findByText(/login page/)).toBeTruthy();
    expect(localStorage.getItem("sdu.token")).toBeNull();
  });

  it("blocks a student from a staff-only page", async () => {
    renderAt("/manage", STUDENT);
    expect(await screen.findByText("Staff only")).toBeTruthy();
    expect(screen.queryByText("manage page")).toBeNull();
  });

  it("lets staff into a staff-only page", async () => {
    renderAt("/manage", STAFF);
    expect(await screen.findByText("manage page")).toBeTruthy();
  });
});
