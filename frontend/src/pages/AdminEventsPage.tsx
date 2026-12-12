import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  PlusCircle,
  Trash2,
  X,
} from "lucide-react";
import { addSeatsApi } from "../api/bookings.api";
import { getErrorMessage } from "../api/client";
import {
  createEventApi,
  deleteEventApi,
  searchEventsApi,
  updateEventApi,
} from "../api/events.api";
import { EVENT_CATEGORIES, type EventItem } from "../types";
import { useToast } from "../context/ToastContext";
import {
  formatCurrency,
  formatDateTime,
  toDateTimeLocalValue,
} from "../utils/format";

interface EventFormState {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: string;
  date: string;
  price: string;
  capacity: string;
}

const EMPTY_FORM: EventFormState = {
  eventCode: "",
  name: "",
  description: "",
  venue: "",
  category: "conference",
  date: "",
  price: "0",
  capacity: "50",
};

export function AdminEventsPage() {
  const { showToast } = useToast();
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [formState, setFormState] = useState<EventFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [seatTarget, setSeatTarget] = useState<EventItem | null>(null);
  const [seatsToAdd, setSeatsToAdd] = useState(10);
  const [addingSeats, setAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchEventsApi({});
      setEvents(data.events);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAllEvents();
  }, [loadAllEvents]);

  const openCreateModal = () => {
    setEditingEvent(null);
    setFormState(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (event: EventItem) => {
    setEditingEvent(event);
    setFormState({
      eventCode: event.eventCode,
      name: event.name,
      description: event.description || "",
      venue: event.venue,
      category: event.category,
      date: toDateTimeLocalValue(event.date),
      price: String(event.price),
      capacity: String(event.capacity),
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveEvent = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);

    const payload = {
      eventCode: formState.eventCode.trim(),
      name: formState.name.trim(),
      description: formState.description.trim() || undefined,
      venue: formState.venue.trim(),
      category: formState.category.trim(),
      date: new Date(formState.date).toISOString(),
      price: Number(formState.price),
      capacity: Number(formState.capacity),
    };

    try {
      if (editingEvent) {
        const { event } = await updateEventApi(editingEvent.id, payload);
        setEvents((prev) =>
          prev.map((item) => (item.id === editingEvent.id ? event : item))
        );
        const msg = `Updated event "${event.name}".`;
        setFeedback(msg);
        showToast(msg);
      } else {
        const { event } = await createEventApi(payload);
        setEvents((prev) => [...prev, event]);
        const msg = `Created event "${event.name}".`;
        setFeedback(msg);
        showToast(msg);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    setError(null);
    setFeedback(null);
    try {
      await deleteEventApi(deleteTarget.id);
      setEvents((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      const msg = `Deleted event "${deleteTarget.name}".`;
      setFeedback(msg);
      showToast(msg, "info");
      setDeleteTarget(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleAddSeats = async (e: FormEvent) => {
    e.preventDefault();
    if (!seatTarget) return;

    setAddingSeats(true);
    setError(null);
    setFeedback(null);
    try {
      const { event } = await addSeatsApi(seatTarget.id, seatsToAdd);
      setEvents((prev) =>
        prev.map((item) => (item.id === seatTarget.id ? event : item))
      );
      const msg = `Added ${seatsToAdd} seats to "${event.name}".`;
      setFeedback(msg);
      showToast(msg);
      setSeatTarget(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAddingSeats(false);
    }
  };

  const now = new Date();
  const upcomingCount = events.filter((e) => new Date(e.date) > now).length;
  const endedCount = events.length - upcomingCount;
  const totalCapacity = events.reduce((sum, e) => sum + e.capacity, 0);
  const totalAvailable = events.reduce((sum, e) => sum + e.availableSeats, 0);
  const totalBooked = Math.max(0, totalCapacity - totalAvailable);
  const occupancyPct =
    totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 100) : 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Admin Event Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, edit, delete events, and expand seat capacity.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Event
        </button>
      </div>

      {feedback && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {!loading && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Events
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {events.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Upcoming / Ended
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              <span className="text-indigo-600">{upcomingCount}</span>
              <span className="mx-1.5 text-slate-300">/</span>
              <span className="text-slate-600">{endedCount}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Available Seats
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900">
              {totalAvailable}{" "}
              <span className="text-sm font-medium text-slate-500">
                / {totalCapacity}
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Seat Occupancy
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-600">
              {occupancyPct}%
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

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-600">
            No events created yet. Click &ldquo;Add Event&rdquo; to create one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Event</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Date &amp; Venue</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Seats</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900">
                        {event.name}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {event.eventCode}
                      </p>
                    </td>
                    <td className="px-4 py-4 capitalize text-slate-700">
                      {event.category}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <p>{formatDateTime(event.date)}</p>
                      <p className="text-xs text-slate-500">{event.venue}</p>
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-900">
                      {formatCurrency(event.price)}
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      <strong>{event.availableSeats}</strong> / {event.capacity}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSeatTarget(event);
                            setSeatsToAdd(10);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(event)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                {editingEvent ? "Update Event" : "Create New Event"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEvent} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Event Code
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.eventCode}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, eventCode: e.target.value }))
                    }
                    placeholder="EVT-2027-01"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="event-category"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Category
                  </label>
                  <select
                    id="event-category"
                    required
                    value={formState.category}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, category: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm capitalize focus:border-indigo-500 focus:outline-none"
                  >
                    {EVENT_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                    {!EVENT_CATEGORIES.includes(
                      formState.category as (typeof EVENT_CATEGORIES)[number]
                    ) &&
                      formState.category && (
                        <option value={formState.category}>
                          {formState.category}
                        </option>
                      )}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Event Name
                </label>
                <input
                  type="text"
                  required
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, name: e.target.value }))
                  }
                  placeholder="Global Tech Summit"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Venue
                </label>
                <input
                  type="text"
                  required
                  value={formState.venue}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, venue: e.target.value }))
                  }
                  placeholder="Bengaluru Convention Center"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formState.price}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, price: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={formState.capacity}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, capacity: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Date &amp; Time
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formState.date}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, date: e.target.value }))
                    }
                    className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Description (optional)
                </label>
                <textarea
                  rows={2}
                  value={formState.description}
                  onChange={(e) =>
                    setFormState((p) => ({ ...p, description: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {saving
                    ? "Saving..."
                    : editingEvent
                      ? "Save Changes"
                      : "Create Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seatTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Add Seats</h2>
              <button
                type="button"
                onClick={() => setSeatTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-sm text-slate-600">
              Increase seat capacity for{" "}
              <strong className="text-slate-900">{seatTarget.name}</strong>{" "}
              (currently {seatTarget.availableSeats} / {seatTarget.capacity}).
            </p>
            <form onSubmit={handleAddSeats} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Seats to add
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  required
                  value={seatsToAdd}
                  onChange={(e) =>
                    setSeatsToAdd(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSeatTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingSeats}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
                >
                  {addingSeats ? "Adding..." : "Add Seats"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Delete Event
              </h2>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
                aria-label="Close delete modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Are you sure you want to permanently delete{" "}
              <strong className="text-slate-900">{deleteTarget.name}</strong> (
              <span className="font-mono text-xs">{deleteTarget.eventCode}</span>
              )? This action cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? "Deleting..." : "Delete Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminEventsPage;
