import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Button } from "./components/Button.jsx";
import { onboardingPaths } from "./onboarding.js";
import Admin from "./pages/Admin.jsx";
import { MyProfile } from "./pages/MyProfile/MyProfile.jsx";

export function AdminRoutes({ onLogOut })
{
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-line">
        <nav className="mx-auto flex min-h-17 w-full max-w-7xl items-center justify-between gap-4 px-6">
          <Link
            to={onboardingPaths.admin}
            className="rounded text-lg font-bold text-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            L9aDar Administration
          </Link>
          <Button
            className="min-h-11 shrink-0 cursor-pointer rounded-xl border border-line px-4 text-sm font-semibold hover:bg-background-secondary focus-visible:outline-2 focus-visible:outline-primary"
            onClick={onLogOut}
          >
            Log out
          </Button>
        </nav>
      </header>
      <main className="flex-1">
        <Routes>
          <Route
            path={onboardingPaths.admin}
            element={<Admin />}
          />
          <Route
              path="/admin/edit/:id"
              element={<MyProfile />}
          />
          <Route
            path="*"
            element={
              <Navigate
                to={onboardingPaths.admin}
                replace
              />
            }
          />
        </Routes>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-6 py-5 text-sm">
          <span className="font-semibold">L9aDar</span>
          <Link
            to={onboardingPaths.admin}
            className="rounded text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            Administration
          </Link>
        </div>
      </footer>
    </div>
  );
}
