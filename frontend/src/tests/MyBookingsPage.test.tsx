import { MemoryRouter } from "react-router-dom";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as bookingsApi from "../api/bookings.api";
import { ToastProvider } from "../context/ToastContext";
import { MyBookingsPage } from "../pages/MyBookingsPage";
import type { BookingItem } from "../types";

vi.mock("../api/bookings.api");

const futureIso = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
const pastIso = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

const sampleBookings: BookingItem[] = [
  {
    id: "bkg-upcoming",
    userId: "u1",
    eventId: "evt-1",
    tickets: 2,
    totalPrice: 100,
    status: "CONFIRMED",
    createdAt: new Date().toISOString(),
    event: {
      id: "evt-1",
      eventCode: "EVT-UP-1",
      name: "Upcoming Jazz Night",
      venue: "Blue Note",
      category: "concert",
      date: futureIso,
      price: 50,
      capacity: 100,
      availableSeats: 80,
    },
  },
  {
    id: "bkg-ended",
    userId: "u1",
    eventId: "evt-2",
    tickets: 1,
    totalPrice: 40,
    status: "CONFIRMED",
    createdAt: new Date().toISOString(),
    event: {
      id: "evt-2",
      eventCode: "EVT-PAST-2",
      name: "Finished Workshop",
      venue: "Tech Hub",
      category: "workshop",
      date: pastIso,
      price: 40,
      capacity: 50,
      availableSeats: 10,
    },
  },
];

describe("MyBookingsPage", () => {
  beforeEach(() => {
    vi.mocked(bookingsApi.getMyBookingsApi).mockResolvedValue({
      bookings: sampleBookings,
    });
  });

  it("allows cancelling upcoming confirmed bookings and disables cancellation on ended event bookings", async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.cancelBookingApi).mockResolvedValue({
      booking: { ...sampleBookings[0], status: "CANCELLED" },
    });

    render(
      <ToastProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </ToastProvider>
    );

    await waitFor(() => {
      expect(screen.getByText("Upcoming Jazz Night")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^cancel$/i }));

    await waitFor(() => {
      expect(bookingsApi.cancelBookingApi).toHaveBeenCalledWith("bkg-upcoming");
    });
    expect(screen.getByText("CANCELLED")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /ended events/i }));

    expect(screen.getByText("Finished Workshop")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /event ended/i })
    ).toBeDisabled();
  });
});
