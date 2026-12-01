import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { ApiError } from "../src/api.js";

vi.mock("../src/api.js", async (importOriginal) => ({
  ApiError: (await importOriginal()).ApiError,
  getBookings: vi.fn(),
  createBooking: vi.fn(),
  updateBookingStatus: vi.fn(),
}));

let currentUser = null;
vi.mock("../src/auth/AuthContext.jsx", () => ({ useAuth: () => ({ user: currentUser }) }));

import { createBooking, getBookings, updateBookingStatus } from "../src/api.js";
import { BookingsProvider, useBookings } from "../src/bookings/BookingsContext.jsx";

const ROOM = { id: 72, name: "F303" };
const TAKEN = { id: "72-1", start: "2026-11-03T09:30", end: "2026-11-03T10:20" };
const REJECTED = { id: "72-2", start: "2026-11-03T10:30", end: "2026-11-03T11:20" };
const FREE = { id: "72-3", start: "2026-11-03T11:30", end: "2026-11-03T12:20" };

const student = { login: "240107001", name: "Student 240107001", role: "student" };

const SERVER_BOOKINGS = [
  { id: 1, roomId: 72, roomName: "F303", start: TAKEN.start, end: TAKEN.end, status: "confirmed", requestReason: null, userLogin: null },
  { id: 2, roomId: 72, roomName: "F303", start: REJECTED.start, end: REJECTED.end, status: "rejected", requestReason: "club", userLogin: "240107001" },
];

const wrapper = ({ children }) => <BookingsProvider>{children}</BookingsProvider>;

async function setup() {
  const hook = renderHook(() => useBookings(), { wrapper });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

beforeEach(() => {
  currentUser = student;
  getBookings.mockReset().mockResolvedValue(SERVER_BOOKINGS);
  createBooking.mockReset();
  updateBookingStatus.mockReset();
});

describe("BookingsContext: loading", () => {
  it("shows the backend's bookings as they are", async () => {
    const { result } = await setup();
    expect(result.current.all).toEqual(SERVER_BOOKINGS);
  });

  it("mine = the bookings the backend says are this user's", async () => {
    const { result } = await setup();
    expect(result.current.mine.map((b) => b.id)).toEqual([2]);
  });

  it("doesn't call the backend when nobody is logged in", async () => {
    currentUser = null;
    const { result } = await setup();
    expect(getBookings).not.toHaveBeenCalled();
    expect(result.current.all).toEqual([]);
  });

  it("reports the error when the backend call fails", async () => {
    getBookings.mockRejectedValue(new Error("backend down"));
    const { result } = await setup();
    expect(result.current.error.message).toBe("backend down");
    expect(result.current.all).toEqual([]);
  });
});

describe("BookingsContext: finding what is taken", () => {
  it("finds an active booking by room, start and end", async () => {
    const { result } = await setup();
    expect(result.current.findActive(72, TAKEN.start, TAKEN.end).id).toBe(1);
  });

  it("treats the room id as equal whether it is a number or a string", async () => {
    const { result } = await setup();
    expect(result.current.findActive("72", TAKEN.start, TAKEN.end)).toBeDefined();
  });

  it("ignores rejected bookings, so that slot counts as free", async () => {
    const { result } = await setup();
    expect(result.current.findActive(72, REJECTED.start, REJECTED.end)).toBeUndefined();
  });

  it("returns nothing for a free slot or another room", async () => {
    const { result } = await setup();
    expect(result.current.findActive(72, FREE.start, FREE.end)).toBeUndefined();
    expect(result.current.findActive(99, TAKEN.start, TAKEN.end)).toBeUndefined();
  });
});

describe("BookingsContext: reserving", () => {
  it("sends roomId, slotId and the reason to the backend, then reloads", async () => {
    const created = { id: 3, roomId: 72, roomName: "F303", start: FREE.start, end: FREE.end, status: "pending", userLogin: student.login };
    createBooking.mockResolvedValue(created);
    const hook = await setup();
    getBookings.mockResolvedValue([...SERVER_BOOKINGS, created]);

    let outcome;
    await act(async () => {
      outcome = await hook.result.current.reserve(ROOM, FREE, "study group");
    });

    expect(createBooking).toHaveBeenCalledWith({ roomId: 72, slotId: "72-3", requestReason: "study group" });
    expect(outcome).toEqual({ ok: true, booking: created });
    await waitFor(() => expect(hook.result.current.findActive(72, FREE.start, FREE.end)?.id).toBe(3));
    expect(getBookings).toHaveBeenCalledTimes(2);
  });

  it("returns the backend's error, e.g. a slot someone just took", async () => {
    createBooking.mockRejectedValue(new ApiError("Sorry, that slot was just taken.", 409));
    const hook = await setup();

    let outcome;
    await act(async () => {
      outcome = await hook.result.current.reserve(ROOM, FREE);
    });

    expect(outcome).toEqual({ ok: false, error: "Sorry, that slot was just taken." });
    await waitFor(() => expect(getBookings).toHaveBeenCalledTimes(2));
  });
});

describe("BookingsContext: changing status", () => {
  it("PATCHes the new status and reloads", async () => {
    updateBookingStatus.mockResolvedValue({ ...SERVER_BOOKINGS[0], status: "cancelled" });
    const hook = await setup();

    let outcome;
    await act(async () => {
      outcome = await hook.result.current.setStatus(1, "cancelled");
    });

    expect(updateBookingStatus).toHaveBeenCalledWith(1, "cancelled");
    expect(outcome.ok).toBe(true);
    await waitFor(() => expect(getBookings).toHaveBeenCalledTimes(2));
  });

  it("returns the backend's refusal (a student can't approve)", async () => {
    updateBookingStatus.mockRejectedValue(new ApiError("Only staff can approve or reject", 403));
    const hook = await setup();

    let outcome;
    await act(async () => {
      outcome = await hook.result.current.setStatus(2, "confirmed");
    });
    expect(outcome).toEqual({ ok: false, error: "Only staff can approve or reject" });
  });

  it("stores nothing in the browser", async () => {
    updateBookingStatus.mockResolvedValue({});
    const hook = await setup();
    await act(() => hook.result.current.setStatus(1, "cancelled"));
    expect(localStorage.length).toBe(0);
  });
});
