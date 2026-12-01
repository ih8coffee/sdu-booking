import { subscribe } from "./eventBus";
import { BOOKING_REQUESTED } from "./BookingRequested";

const AUDIT_KEY = "sdu.auditLog";
const PROCESSED_KEY = "sdu.processedEvents";

const read = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const getAuditLog = () => read(AUDIT_KEY);

export function handleBookingRequested(event) {
  const processed = read(PROCESSED_KEY);
  if (processed.includes(event.eventId)) return;

  localStorage.setItem(
    AUDIT_KEY,
    JSON.stringify([
      ...getAuditLog(),
      {
        eventId: event.eventId,
        action: "BOOKING_REQUESTED",
        bookingId: event.bookingId,
        roomName: event.roomName,
        userLogin: event.userLogin,
        occurredAt: event.occurredAt,
      },
    ])
  );
  localStorage.setItem(PROCESSED_KEY, JSON.stringify([...processed, event.eventId]));
}

export const registerAuditLog = () => subscribe(BOOKING_REQUESTED, handleBookingRequested);
