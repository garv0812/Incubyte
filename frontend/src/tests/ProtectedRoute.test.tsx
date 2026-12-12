import { MemoryRouter, Route, Routes } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from "../api/client";
import { ProtectedRoute } from "../components/ProtectedRoute";
import { AuthProvider } from "../context/AuthContext";

function renderWithRoutes(initialPath: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/login" element={<div>Login View</div>} />
          <Route path="/" element={<div>Events Home</div>} />
          <Route
            path="/bookings"
            element={
              <ProtectedRoute>
                <div>Bookings View</div>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute requireAdmin>
                <div>Admin View</div>
              </ProtectedRoute>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe("ProtectedRoute", () => {
  it("redirects unauthenticated users to /login", () => {
    renderWithRoutes("/bookings");
    expect(screen.getByText("Login View")).toBeInTheDocument();
  });

  it("blocks regular USER from ADMIN routes and redirects to /", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "jwt-token");
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: "u1",
        name: "Alice",
        email: "alice@example.com",
        role: "USER",
      })
    );

    renderWithRoutes("/admin");
    expect(screen.getByText("Events Home")).toBeInTheDocument();
  });

  it("allows ADMIN users into ADMIN routes", () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, "jwt-token");
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: "a1",
        name: "Admin",
        email: "admin@example.com",
        role: "ADMIN",
      })
    );

    renderWithRoutes("/admin");
    expect(screen.getByText("Admin View")).toBeInTheDocument();
  });
});
