import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as bookingsApi from "../api/bookings.api";
import * as eventsApi from "../api/events.api";
import { ToastProvider } from "../context/ToastContext";
import { EventsPage } from "../pages/EventsPage";
import type { EventItem } from "../types";

vi.mock("../api/events.api");
vi.mock("../api/bookings.api");

const futureIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: "evt-1",
    eventCode: "EVT-UP-1",
    name: "Tech Summit",
    venue: "Bengaluru",
    category: "conference",
    date: futureIso,
    price: 50,
    capacity: 100,
    availableSeats: 10,
  },
  {
    id: "evt-2",
    eventCode: "EVT-SOLD-2",
    name: "Sold Out Concert",
    venue: "Mumbai",
    category: "concert",
    date: futureIso,
    price: 75,
    capacity: 50,
    availableSeats: 0,
  },
  {
    id: "evt-3",
    eventCode: "EVT-END-3",
    name: "Past Theatre Show",
    venue: "Delhi",
    category: "theatre",
    date: pastIso,
    price: 40,
    capacity: 80,
    availableSeats: 20,
  },
];

function renderEventsPage() {
  return render(
    <ToastProvider>
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>
    </ToastProvider>
  );
}

describe("EventsPage", () => {
  beforeEach(() => {
    vi.mocked(eventsApi.searchEventsApi).mockResolvedValue({
      events: sampleEvents,
    });
  });

  it("displays upcoming events by default, marks low seats, disables sold out, and switches to Ended Events tab", async () => {
    const user = userEvent.setup();
    renderEventsPage();

    await waitFor(() => {
      expect(screen.getByText("Tech Summit")).toBeInTheDocument();
    });

    expect(screen.getByText("Only 10 left!")).toBeInTheDocument();
    expect(screen.getByText("Sold Out Concert")).toBeInTheDocument();
    expect(screen.queryByText("Past Theatre Show")).not.toBeInTheDocument();

    const soldOutButton = screen.getByRole("button", { name: /sold out/i });
    expect(soldOutButton).toBeDisabled();

    await user.click(screen.getByRole("tab", { name: /ended events/i }));

    expect(screen.getByText("Past Theatre Show")).toBeInTheDocument();
    expect(screen.queryByText("Tech Summit")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /event ended/i })).toBeDisabled();
  });

  it("opens booking modal, calculates total price, and submits booking", async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.bookTicketsApi).mockResolvedValue({
      booking: {
        id: "bkg-1",
        userId: "u1",
        eventId: "evt-1",
        tickets: 2,
        totalPrice: 100,
        status: "CONFIRMED",
        createdAt: new Date().toISOString(),
        event: sampleEvents[0],
      },
    });

    renderEventsPage();

    await waitFor(() => {
      expect(screen.getByText("Tech Summit")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^book$/i }));

    const ticketInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(ticketInput);
    await user.type(ticketInput, "2");

    expect(screen.getByText("$100.00")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    await waitFor(() => {
      expect(bookingsApi.bookTicketsApi).toHaveBeenCalledWith("evt-1", 2);
    });
    expect(
      screen.getAllByText(/confirmed 2 tickets for "tech summit"/i).length
    ).toBeGreaterThanOrEqual(1);
  });
});
