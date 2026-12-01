import { createContext, useCallback, useContext, useEffect, useMemo } from "react";
import { createBooking, getBookings, updateBookingStatus } from "../api";
import { useAuth } from "../auth/AuthContext.jsx";
import useFetch from "../useFetch";
import { publish } from "../events/eventBus";
import { bookingRequested } from "../events/BookingRequested";
import { registerAuditLog } from "../events/auditLog";

const ACTIVE = ["pending", "confirmed"];

export const isActive = (b) => ACTIVE.includes(b.status);

const BookingsContext = createContext(null);

export function BookingsProvider({ children }) {
  const { user } = useAuth();
  const server = useFetch(() => (user ? getBookings() : Promise.resolve([])), [user?.login]);
  const { reload } = server;

  useEffect(() => registerAuditLog(), []);

  const all = useMemo(() => server.data || [], [server.data]);

  const mine = useMemo(() => (user ? all.filter((b) => b.userLogin === user.login) : []), [all, user]);

  const findActive = useCallback(
    (roomId, start, end) =>
      all.find(
        (b) => isActive(b) && String(b.roomId) === String(roomId) && b.start === start && b.end === end
      ),
    [all]
  );

  const reserve = useCallback(
    async (room, slot, requestReason = "") => {
      try {
        const booking = await createBooking({ roomId: room.id, slotId: slot.id, requestReason });
        publish(bookingRequested(booking));
        reload();
        return { ok: true, booking };
      } catch (err) {
        if (err.status === 409) reload(); // someone else got it, show the fresh state
        return { ok: false, error: err.message };
      }
    },
    [reload]
  );

  const setStatus = useCallback(
    async (id, status) => {
      try {
        const booking = await updateBookingStatus(id, status);
        reload();
        return { ok: true, booking };
      } catch (err) {
        if (err.status === 409) reload();
        return { ok: false, error: err.message };
      }
    },
    [reload]
  );

  const value = useMemo(
    () => ({
      all,
      mine,
      loading: server.loading,
      error: server.error,
      findActive,
      reserve,
      setStatus,
      reload,
    }),
    [all, mine, server.loading, server.error, findActive, reserve, setStatus, reload]
  );

  return <BookingsContext.Provider value={value}>{children}</BookingsContext.Provider>;
}

export function useBookings() {
  return useContext(BookingsContext);
}
