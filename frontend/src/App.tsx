import { BrowserRouter } from "react-router-dom";

export function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            EventPulse
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Frontend scaffolding ready. Implement Auth, Events, Bookings, and Admin views next.
          </p>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;
