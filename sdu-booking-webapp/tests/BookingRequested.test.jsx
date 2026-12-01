import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

vi.mock("../src/api.js", () => ({ getBookings: vi.fn(), createBooking: vi.fn() }));

const student = { login: "240107001", name: "Student 240107001", role: "student" };
vi.mock("../src/auth/AuthContext.jsx", () => ({ useAuth: () => ({ user: student }) }));

import { createBooking, getBookings } from "../src/api.js";
import { BookingsProvider, useBookings } from "../src/bookings/BookingsContext.jsx";
import { publish, subscribe } from "../src/events/eventBus.js";
import { BOOKING_REQUESTED, bookingRequested } from "../src/events/BookingRequested.js";
import { getAuditLog } from "../src/events/auditLog.js";

const ROOM = { id: 72, name: "F303" };
const SLOT = { id: "72-3", start: "2026-11-03T11:30", end: "2026-11-03T12:20" };
const wrapper = ({ children }) => <BookingsProvider>{children}</BookingsProvider>;

async function setup() {
  const hook = renderHook(() => useBookings(), { wrapper });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

beforeEach(() => {
  getBookings.mockReset();
  getBookings.mockResolvedValue([]);
  createBooking.mockReset();
  createBooking.mockResolvedValue({
    id: 7,
    roomId: 72,
    roomName: "F303",
    start: SLOT.start,
    end: SLOT.end,
    status: "pending",
    requestReason: "",
    userLogin: "240107001",
  });
});

describe("BookingRequested event", () => {
  it("Test 1: a reservation succeeds, publishes the event and is written to the audit log", async () => {
    const received = [];
    const unsubscribe = subscribe(BOOKING_REQUESTED, (e) => received.push(e));
    const hook = await setup();

    let outcome;
    await act(async () => {
      outcome = await hook.result.current.reserve(ROOM, SLOT);
    });

    expect(outcome.ok).toBe(true);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({ type: BOOKING_REQUESTED, bookingId: outcome.booking.id });
    expect(received[0].eventId).toBeTruthy();
    expect(received[0].occurredAt).toBeTruthy();

    const log = getAuditLog();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      action: "BOOKING_REQUESTED",
      bookingId: outcome.booking.id,
      eventId: received[0].eventId,
      userLogin: "240107001",
    });
    unsubscribe();
  });

  it("publishes nothing when the backend refuses the booking", async () => {
    createBooking.mockRejectedValue(Object.assign(new Error("Sorry, that slot was just taken."), { status: 409 }));
    const received = [];
    const unsubscribe = subscribe(BOOKING_REQUESTED, (e) => received.push(e));
    const hook = await setup();

    await act(() => hook.result.current.reserve(ROOM, SLOT));

    expect(received).toHaveLength(0);
    expect(getAuditLog()).toHaveLength(0);
    unsubscribe();
  });

  it("Test 2: the same event published twice is only audited once", async () => {
    await setup();
    const event = bookingRequested({
      id: 1,
      roomId: 72,
      roomName: "F303",
      userLogin: "240107001",
      status: "pending",
    });

    publish(event);
    publish(event);

    expect(getAuditLog()).toHaveLength(1);
  });
});
