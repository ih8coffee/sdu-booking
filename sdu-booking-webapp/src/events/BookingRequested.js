export const BOOKING_REQUESTED = "BookingRequested";
export function bookingRequested(booking) {
  return {
    type: BOOKING_REQUESTED,
    eventId: crypto.randomUUID(),
    occurredAt: new Date().toISOString(),
    bookingId: booking.id,
    roomId: booking.roomId,
    roomName: booking.roomName,
    userLogin: booking.userLogin,
    status: booking.status,
  };
}
