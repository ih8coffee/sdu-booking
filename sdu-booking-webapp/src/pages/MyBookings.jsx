import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isActive, useBookings } from "../bookings/BookingsContext.jsx";
import Status from "../components/Status.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import Reveal from "../components/Reveal.jsx";
import { SkeletonList } from "../components/Skeleton.jsx";
import { fmtWhen } from "../format";

export default function MyBookings() {
  const navigate = useNavigate();
  const { mine: unsorted, loading, error, setStatus } = useBookings();
  const [notice, setNotice] = useState(null);

  const mine = useMemo(() => [...unsorted].sort((a, b) => a.start.localeCompare(b.start)), [unsorted]);

  const cancel = async (b) => {
    const result = await setStatus(b.id, "cancelled");
    setNotice(result.ok ? null : result.error);
  };

  return (
    <section>
      <h2>My bookings</h2>
      <Status error={error} />
      {notice && <div className="notice no">{notice}</div>}
      {loading && <SkeletonList count={3} />}
      {!loading && mine.length === 0 && <p className="muted">You have no reservations yet.</p>}
      {mine.length > 0 && (
        <ul className="list">
          {mine.map((b, i) => (
            <Reveal as="li" key={b.id} className="list-item" index={i}>
              <span>
                <Link to={`/rooms/${b.roomId}`}>{b.roomName}</Link>
                <br />
                <span className="muted">{fmtWhen(b.start, b.end)}</span>
              </span>
              <span className="slot-actions">
                <StatusBadge status={b.status} />
                {isActive(b) && (
                  <button className="secondary" onClick={() => cancel(b)}>
                    Cancel
                  </button>
                )}
              </span>
            </Reveal>
          ))}
        </ul>
      )}
      <div className="button-row">
        <button onClick={() => navigate("/rooms")}>Browse rooms</button>
      </div>
    </section>
  );
}
