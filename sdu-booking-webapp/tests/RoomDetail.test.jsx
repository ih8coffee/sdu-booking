import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("../src/api.js", () => ({
  getRoom: vi.fn(),
  getRoomSlots: vi.fn(),
  getBookings: vi.fn(),
  createBooking: vi.fn(),
  updateBookingStatus: vi.fn(),
}));

let currentUser = null;
vi.mock("../src/auth/AuthContext.jsx", () => ({
  useAuth: () => ({ user: currentUser, isStaff: currentUser?.role === "staff" }),
}));

import { createBooking, getBookings, getRoom, getRoomSlots, updateBookingStatus } from "../src/api.js";
import { BookingsProvider } from "../src/bookings/BookingsContext.jsx";
import RoomDetail from "../src/pages/RoomDetail.jsx";

const ROOM = {
  id: 72,
  name: "F303",
  building: "Main Building",
  floor: 3,
  capacity: 30,
  equipment: ["Projector", "Whiteboard"],
  description: "Small classroom.",
};

const slot = (n, available) => ({
  id: `72-${n}`,
  start: `2026-11-03T${["09:30", "10:30", "11:30"][n - 1]}`,
  end: `2026-11-03T${["10:20", "11:20", "12:20"][n - 1]}`,
  available,
});

const SLOTS = [slot(1, false), slot(2, true), slot(3, false)];

const booking = (id, s, status, userLogin = null) => ({
  id,
  roomId: 72,
  roomName: "F303",
  start: s.start,
  end: s.end,
  status,
  requestReason: userLogin ? "" : null,
  userLogin,
});

const OTHERS = booking(1, SLOTS[0], "confirmed");

const STUDENT = { login: "240107001", name: "Student 240107001", role: "student" };
const STAFF = { login: "staff01", name: "Staff 01", role: "staff" };

async function renderRoom(user) {
  currentUser = user;
  render(
    <MemoryRouter initialEntries={["/rooms/72"]}>
      <BookingsProvider>
        <Routes>
          <Route path="/rooms/:id" element={<RoomDetail />} />
          <Route path="/rooms" element={<p>rooms list</p>} />
          <Route path="/my-bookings" element={<p>my bookings page</p>} />
        </Routes>
      </BookingsProvider>
    </MemoryRouter>
  );
  await screen.findAllByText("Booked");
}

function backendAfter(slotIndex, newBooking) {
  getRoomSlots.mockResolvedValue(SLOTS.map((s, i) => (i === slotIndex ? { ...s, available: false } : s)));
  getBookings.mockResolvedValue([OTHERS, newBooking]);
}

beforeEach(() => {
  getRoom.mockReset().mockResolvedValue(ROOM);
  getRoomSlots.mockReset().mockResolvedValue(SLOTS);
  getBookings.mockReset().mockResolvedValue([OTHERS]);
  createBooking.mockReset();
  updateBookingStatus.mockReset();
});

describe("RoomDetail: what is shown", () => {
  it("shows the room's details", async () => {
    await renderRoom(STUDENT);
    expect(screen.getByRole("heading", { name: "F303" })).toBeTruthy();
    expect(screen.getByText(/Main Building · Floor 3 · Capacity 30/)).toBeTruthy();
    expect(screen.getByText("Small classroom.")).toBeTruthy();
    expect(screen.getByText("Projector")).toBeTruthy();
  });

  it("labels each slot: booked, free, or closed", async () => {
    await renderRoom(STUDENT);
    expect(screen.getAllByText("Booked")).toHaveLength(1);
    expect(screen.getAllByText("Available")).toHaveLength(1);
    expect(screen.getAllByText("Unavailable")).toHaveLength(1);
  });

  it("only offers a button on the free slot", async () => {
    await renderRoom(STUDENT);
    expect(screen.getAllByRole("button", { name: "Request" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("groups slots under their date", async () => {
    await renderRoom(STUDENT);
    expect(screen.getByRole("heading", { level: 4 }).textContent).toMatch(/Tuesday, 3 November|November 3/);
  });

  it("shows the backend's message when the room does not exist", async () => {
    getRoom.mockRejectedValue(new Error("Room not found"));
    getRoomSlots.mockResolvedValue([]);
    currentUser = STUDENT;
    render(
      <MemoryRouter initialEntries={["/rooms/72"]}>
        <BookingsProvider>
          <Routes>
            <Route path="/rooms/:id" element={<RoomDetail />} />
          </Routes>
        </BookingsProvider>
      </MemoryRouter>
    );
    expect(await screen.findByText("Room not found")).toBeTruthy();
  });
});

describe("RoomDetail: reserving as a student", () => {
  it("sends the request with the reason, then shows it pending", async () => {
    const mine = booking(5, SLOTS[1], "pending", STUDENT.login);
    createBooking.mockImplementation(async () => {
      backendAfter(1, mine);
      return mine;
    });
    await renderRoom(STUDENT);

    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: "  study group " } });
    fireEvent.click(screen.getByRole("button", { name: "Request" }));

    expect(await screen.findByText(/Request sent for F303/)).toBeTruthy();
    expect(createBooking).toHaveBeenCalledWith({ roomId: 72, slotId: "72-2", requestReason: "study group" });
    expect(await screen.findByText("pending")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Request" })).toBeNull();
  });

  it("can cancel its own request, which frees the slot again", async () => {
    const mine = booking(5, SLOTS[1], "pending", STUDENT.login);
    backendAfter(1, mine);
    updateBookingStatus.mockImplementation(async () => {
      getRoomSlots.mockResolvedValue(SLOTS);
      getBookings.mockResolvedValue([OTHERS, { ...mine, status: "cancelled" }]);
      return { ...mine, status: "cancelled" };
    });
    await renderRoom(STUDENT);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Reservation cancelled.")).toBeTruthy();
    expect(updateBookingStatus).toHaveBeenCalledWith(5, "cancelled");
    expect(await screen.findByRole("button", { name: "Request" })).toBeTruthy();
  });

  it("shows the backend's error when the slot was just taken", async () => {
    const { ApiError } = await vi.importActual("../src/api.js");
    createBooking.mockRejectedValue(new ApiError("Sorry, that slot was just taken.", 409));
    await renderRoom(STUDENT);

    fireEvent.click(screen.getByRole("button", { name: "Request" }));
    expect(await screen.findByText("Sorry, that slot was just taken.")).toBeTruthy();
  });

  it("does not offer the Book button reserved for staff", async () => {
    await renderRoom(STUDENT);
    expect(screen.queryByRole("button", { name: "Book" })).toBeNull();
  });
});

describe("RoomDetail: reserving as staff", () => {
  it("books the slot and the backend confirms it straight away", async () => {
    const mine = booking(6, SLOTS[1], "confirmed", STAFF.login);
    createBooking.mockImplementation(async () => {
      backendAfter(1, mine);
      return mine;
    });
    await renderRoom(STAFF);

    fireEvent.click(screen.getByRole("button", { name: "Book" }));

    expect(await screen.findByText(/It is confirmed/)).toBeTruthy();
    expect(await screen.findByText("confirmed")).toBeTruthy();
  });
});

describe("RoomDetail: another person's reservation", () => {
  it("shows it as Booked, with no cancel button", async () => {
    await renderRoom(STUDENT);
    await waitFor(() => expect(screen.getAllByText("Booked")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });
});
