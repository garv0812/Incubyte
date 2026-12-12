import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Ticket,
  XCircle,
} from "lucide-react";
import { cancelBookingApi, getMyBookingsApi } from "../api/bookings.api";
import { getErrorMessage } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { BookingItem } from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

interface BookingCardProps {
  booking: BookingItem;
  eventEnded: boolean;
  cancellingId: string | null;
  onCancel: (booking: BookingItem) => void;
}

function BookingCard({
  booking,
  eventEnded,
  cancellingId,
  onCancel,
}: BookingCardProps) {
  const isConfirmed = booking.status === "CONFIRMED";
  const canCancel = isConfirmed && !eventEnded;

  return (
    <div
      className={`flex flex-col justify-between gap-4 rounded-2xl border p-6 shadow-sm sm:flex-row sm:items-center ${
        eventEnded
          ? "border-slate-200/80 bg-slate-50/80 opacity-85"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              isConfirmed
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-200 text-slate-700"
            }`}
          >
            {isConfirmed ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            {booking.status}
          </span>
          <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium capitalize text-indigo-700">
            {booking.event.category}
          </span>
          {eventEnded && (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              <Clock className="h-3 w-3" />
              Event Ended
            </span>
          )}
          <span className="font-mono text-xs text-slate-500">
            {booking.event.eventCode}
          </span>
        </div>

        <h3 className="text-lg font-bold text-slate-900">
          {booking.event.name}
        </h3>

        <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-4 w-4 text-slate-400" />
            {formatDateTime(booking.event.date)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-slate-400" />
            {booking.event.venue}
          </span>
        </div>

        <p className="text-xs text-slate-500">
          Booked on {formatDateTime(booking.createdAt)}
        </p>
      </div>

      <div className="flex items-center justify-between gap-6 border-t border-slate-100 pt-4 sm:border-t-0 sm:pt-0">
        <div className="text-left sm:text-right">
          <p className="text-sm font-medium text-slate-600">
            {booking.tickets} {booking.tickets === 1 ? "ticket" : "tickets"}
          </p>
          <p className="text-lg font-bold text-slate-900">
            {formatCurrency(booking.totalPrice)}
          </p>
        </div>

        {canCancel ? (
          <button
            type="button"
            disabled={cancellingId === booking.id}
            onClick={() => onCancel(booking)}
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {cancellingId === booking.id ? "Cancelling..." : "Cancel"}
          </button>
        ) : (
          isConfirmed &&
          eventEnded && (
            <button
              type="button"
              disabled
              className="rounded-xl bg-slate-200/80 px-4 py-2 text-sm font-semibold text-slate-500 cursor-not-allowed"
            >
              Event Ended
            </button>
          )
        )}
      </div>
    </div>
  );
}

export function MyBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"upcoming" | "ended">("upcoming");

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getMyBookingsApi();
      setBookings(data.bookings);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (booking: BookingItem) => {
    if (new Date(booking.event.date) <= new Date()) {
      return;
    }
    setCancellingId(booking.id);
    setError(null);
    setFeedback(null);
    try {
      const { booking: updated } = await cancelBookingApi(booking.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === booking.id ? updated : item))
      );
      const message = `Cancelled booking for "${booking.event.name}" and released ${booking.tickets} ticket${booking.tickets > 1 ? "s" : ""}.`;
      setFeedback(message);
      showToast(message, "info");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setCancellingId(null);
    }
  };

  const now = new Date();
  const upcomingBookings = bookings.filter(
    (booking) => new Date(booking.event.date) > now
  );
  const endedBookings = bookings.filter(
    (booking) => new Date(booking.event.date) <= now
  );
  const confirmedBookings = bookings.filter(
    (booking) => booking.status === "CONFIRMED"
  );
  const totalConfirmedTickets = confirmedBookings.reduce(
    (sum, b) => sum + b.tickets,
    0
  );
  const totalConfirmedSpent = confirmedBookings.reduce(
    (sum, b) => sum + b.totalPrice,
    0
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            My Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your ticket reservations or cancel upcoming bookings before an event starts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {bookings.length > 0 && (
            <div
              role="tablist"
              aria-label="Booking event status filter"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "upcoming"}
                onClick={() => setActiveTab("upcoming")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === "upcoming"
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Calendar className="h-4 w-4" />
                Upcoming ({upcomingBookings.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "ended"}
                onClick={() => setActiveTab("ended")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors cursor-pointer ${
                  activeTab === "ended"
                    ? "bg-slate-800 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Clock className="h-4 w-4" />
                Ended Events ({endedBookings.length})
              </button>
            </div>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Browse more events &rarr;
          </Link>
        </div>
      </div>

      {feedback && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {!loading && bookings.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Confirmed Bookings
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {confirmedBookings.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Active Tickets
            </p>
            <p className="mt-1 text-2xl font-bold text-indigo-600">
              {totalConfirmedTickets}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Spent
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {formatCurrency(totalConfirmedSpent)}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-3 text-lg font-semibold text-slate-900">
            No bookings yet
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Explore upcoming events and reserve your first seat.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : activeTab === "upcoming" ? (
        <section aria-labelledby="upcoming-bookings-heading">
          <div className="mb-4 flex items-center justify-between">
            <h2
              id="upcoming-bookings-heading"
              className="text-xl font-bold text-slate-900"
            >
              Upcoming Event Bookings
            </h2>
            <span className="text-sm text-slate-500">
              {upcomingBookings.length}{" "}
              {upcomingBookings.length === 1 ? "booking" : "bookings"}
            </span>
          </div>
          {upcomingBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No upcoming event bookings.
            </div>
          ) : (
            <div className="space-y-4">
              {upcomingBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  eventEnded={false}
                  cancellingId={cancellingId}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section aria-labelledby="ended-bookings-heading">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-500" />
              <h2
                id="ended-bookings-heading"
                className="text-xl font-bold text-slate-800"
              >
                Ended Event Bookings
              </h2>
            </div>
            <span className="text-sm text-slate-500">
              {endedBookings.length}{" "}
              {endedBookings.length === 1 ? "booking" : "bookings"}
            </span>
          </div>
          {endedBookings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              No bookings for ended events.
            </div>
          ) : (
            <div className="space-y-4">
              {endedBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  eventEnded={true}
                  cancellingId={cancellingId}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default MyBookingsPage;
