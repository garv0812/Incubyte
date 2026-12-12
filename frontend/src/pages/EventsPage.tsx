import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  MapPin,
  Search,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { bookTicketsApi } from "../api/bookings.api";
import { getErrorMessage } from "../api/client";
import { searchEventsApi } from "../api/events.api";
import { useToast } from "../context/ToastContext";
import {
  EVENT_CATEGORIES,
  type EventItem,
  type SearchEventsParams,
} from "../types";
import { formatCurrency, formatDateTime } from "../utils/format";

const INITIAL_FILTERS: SearchEventsParams = {
  name: "",
  venue: "",
  category: "",
  startDate: "",
  endDate: "",
  minPrice: "",
  maxPrice: "",
};

interface EventCardProps {
  event: EventItem;
  isEnded: boolean;
  onBook: (event: EventItem) => void;
}

function EventCard({ event, isEnded, onBook }: EventCardProps) {
  const isSoldOut = event.availableSeats <= 0;
  const cannotBook = isEnded || isSoldOut;
  const bookedSeats = Math.max(0, event.capacity - event.availableSeats);
  const fillPercent =
    event.capacity > 0
      ? Math.min(100, Math.round((bookedSeats / event.capacity) * 100))
      : 0;
  const isLowSeats =
    !isEnded &&
    !isSoldOut &&
    event.capacity > 0 &&
    event.availableSeats / event.capacity <= 0.2;

  return (
    <article
      className={`flex flex-col justify-between rounded-2xl border p-6 shadow-sm transition-shadow ${
        isEnded
          ? "border-slate-200/80 bg-slate-50/80 opacity-85"
          : "border-slate-200 bg-white hover:shadow-md"
      }`}
    >
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold capitalize text-indigo-700">
              {event.category}
            </span>
            {isEnded && (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Clock className="h-3 w-3" />
                Ended
              </span>
            )}
            {isLowSeats && (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                Only {event.availableSeats} left!
              </span>
            )}
          </div>
          <span className="font-mono text-xs text-slate-500">
            {event.eventCode}
          </span>
        </div>

        <h2 className="text-xl font-bold text-slate-900">{event.name}</h2>
        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
            {event.description}
          </p>
        )}

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatDateTime(event.date)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 shrink-0 text-slate-400" />
              <dd>
                {isEnded ? (
                  <span className="text-slate-500">
                    {event.availableSeats} of {event.capacity} seats unbooked
                  </span>
                ) : isSoldOut ? (
                  <span className="font-semibold text-rose-600">Sold out</span>
                ) : (
                  <span>
                    <strong className="text-slate-900">
                      {event.availableSeats}
                    </strong>{" "}
                    of {event.capacity} seats left
                  </span>
                )}
              </dd>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  isEnded
                    ? "bg-slate-400"
                    : isSoldOut
                      ? "bg-rose-500"
                      : isLowSeats
                        ? "bg-amber-500"
                        : "bg-indigo-500"
                }`}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>
        </dl>
      </div>

      <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <span className="block text-xs text-slate-500">Ticket Price</span>
          <span className="text-lg font-bold text-slate-900">
            {event.price === 0 ? "Free" : formatCurrency(event.price)}
          </span>
        </div>

        <button
          type="button"
          disabled={cannotBook}
          onClick={() => onBook(event)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            cannotBook
              ? "bg-slate-200/80 text-slate-500 cursor-not-allowed"
              : "bg-indigo-600 text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
          }`}
        >
          <Ticket className="h-4 w-4" />
          {isEnded ? "Event Ended" : isSoldOut ? "Sold Out" : "Book"}
        </button>
      </div>
    </article>
  );
}

export function EventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<SearchEventsParams>(INITIAL_FILTERS);
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeTab, setActiveTab] = useState<"upcoming" | "ended">("upcoming");

  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [ticketInput, setTicketInput] = useState("1");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const parsedTicketCount = Math.max(1, Number.parseInt(ticketInput, 10) || 1);

  const loadEvents = useCallback(
    async (activeFilters: SearchEventsParams, filtering: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const data = await searchEventsApi(activeFilters);
        setEvents(data.events);
        setIsFiltering(filtering);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadEvents(INITIAL_FILTERS, false);
  }, [loadEvents]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    await loadEvents(filters, true);
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    void loadEvents(INITIAL_FILTERS, false);
  };

  const openBookingModal = (event: EventItem) => {
    if (new Date(event.date) <= new Date() || event.availableSeats <= 0) {
      return;
    }
    setSelectedEvent(event);
    setTicketInput("1");
    setBookingError(null);
  };

  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    setBookingLoading(true);
    setBookingError(null);
    try {
      const { booking } = await bookTicketsApi(
        selectedEvent.id,
        parsedTicketCount
      );
      setEvents((prev) =>
        prev.map((evt) =>
          evt.id === selectedEvent.id
            ? { ...evt, availableSeats: evt.availableSeats - parsedTicketCount }
            : evt
        )
      );
      const message = `Confirmed ${booking.tickets} ticket${booking.tickets > 1 ? "s" : ""} for "${selectedEvent.name}" (${formatCurrency(booking.totalPrice)}).`;
      setSuccessBanner(message);
      showToast(message);
      setSelectedEvent(null);
    } catch (err) {
      setBookingError(getErrorMessage(err));
    } finally {
      setBookingLoading(false);
    }
  };

  const now = new Date();
  const upcomingEvents = events.filter((event) => new Date(event.date) > now);
  const endedEvents = events
    .filter((event) => new Date(event.date) <= now)
    .reverse();

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Events Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover upcoming concerts, conferences, sports, and theatre experiences.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Event status filter"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "upcoming"}
            onClick={() => setActiveTab("upcoming")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "upcoming"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Calendar className="h-4 w-4" />
            Upcoming Events ({upcomingEvents.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ended"}
            onClick={() => setActiveTab("ended")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === "ended"
                ? "bg-slate-800 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Clock className="h-4 w-4" />
            Ended Events ({endedEvents.length})
          </button>
        </div>
      </div>

      {successBanner && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{successBanner}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/bookings"
              className="font-semibold text-emerald-700 underline hover:text-emerald-900"
            >
              View My Bookings
            </Link>
            <button
              type="button"
              onClick={() => setSuccessBanner(null)}
              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSearch}
        className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Filter className="h-4 w-4 text-indigo-600" />
          Search &amp; Filter Events
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Event name..."
              value={filters.name}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, name: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, venue: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          <select
            value={filters.category}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, category: e.target.value }))
            }
            aria-label="Filter by category"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Min $"
              value={filters.minPrice}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, minPrice: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Max $"
              value={filters.maxPrice}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              From date
            </label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, startDate: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              To date
            </label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, endDate: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="sm:col-span-2 flex items-end justify-end gap-2">
            {isFiltering && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Reset
              </button>
            )}
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
              Search
            </button>
          </div>
        </div>
      </form>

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
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : activeTab === "upcoming" ? (
        <section aria-labelledby="upcoming-events-heading">
          <div className="mb-4 flex items-center justify-between">
            <h2
              id="upcoming-events-heading"
              className="text-xl font-bold text-slate-900"
            >
              Upcoming Events
            </h2>
            <span className="text-sm text-slate-500">
              {upcomingEvents.length}{" "}
              {upcomingEvents.length === 1 ? "event" : "events"}
            </span>
          </div>

          {upcomingEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Ticket className="mx-auto h-10 w-10 text-slate-400" />
              <h3 className="mt-3 text-lg font-semibold text-slate-900">
                No upcoming events found
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Try adjusting your search filters or check back later for new events.
              </p>
              {isFiltering && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  Show all events
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcomingEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isEnded={false}
                  onBook={openBookingModal}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <section aria-labelledby="ended-events-heading">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-slate-500" />
              <h2
                id="ended-events-heading"
                className="text-xl font-bold text-slate-800"
              >
                Ended Events
              </h2>
            </div>
            <span className="text-sm text-slate-500">
              {endedEvents.length}{" "}
              {endedEvents.length === 1 ? "event" : "events"}
            </span>
          </div>

          {endedEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              No ended events found{isFiltering ? " for your current filters" : ""}.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {endedEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  isEnded={true}
                  onBook={openBookingModal}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Book Tickets
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  {selectedEvent.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {bookingError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmBooking} className="space-y-4">
              <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600 space-y-1">
                <p>
                  <strong className="text-slate-800">Date:</strong>{" "}
                  {formatDateTime(selectedEvent.date)}
                </p>
                <p>
                  <strong className="text-slate-800">Venue:</strong>{" "}
                  {selectedEvent.venue}
                </p>
                <p>
                  <strong className="text-slate-800">Available seats:</strong>{" "}
                  {selectedEvent.availableSeats}
                </p>
              </div>

              <div>
                <label
                  htmlFor="booking-tickets"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Number of tickets
                </label>
                <input
                  id="booking-tickets"
                  type="number"
                  min={1}
                  max={selectedEvent.availableSeats}
                  step={1}
                  required
                  value={ticketInput}
                  onChange={(e) => setTicketInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3">
                <span className="text-sm font-medium text-indigo-900">
                  Total Price
                </span>
                <span className="text-lg font-bold text-indigo-700">
                  {formatCurrency(selectedEvent.price * parsedTicketCount)}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {bookingLoading ? "Booking..." : "Confirm Booking"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default EventsPage;
