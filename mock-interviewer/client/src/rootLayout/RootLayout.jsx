import { NavLink, useLocation } from "react-router-dom";

function RootLayout({ children }) {
  const { pathname } = useLocation();

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gray-50">
      <header className="h-16 shrink-0 border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-4">
          <NavLink to="/" aria-label="Interview AI home" className="flex items-center gap-2 text-gray-900">
            <img src="/avatar/interviewai-logo.svg" alt="" className="h-10 w-52" />
            {/* <span className="hidden text-xl font-semibold sm:inline">AI Interviewer</span> */}
          </NavLink>
          <nav aria-label="Main navigation" className="flex items-center gap-2 sm:gap-4">
            <NavLink
              to="/history"
              className={({ isActive }) =>
                `text-sm ${isActive ? "font-semibold text-blue-700" : "text-gray-600 hover:text-gray-900"}`
              }
            >
              History
            </NavLink>
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `text-sm ${isActive ? "font-semibold text-blue-700" : "text-gray-600 hover:text-gray-900"}`
              }
            >
              Log in
            </NavLink>
            <NavLink
              to="/signup"
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-medium ${
                  isActive ? "bg-blue-700 text-white" : "bg-blue-600 text-white hover:bg-blue-700"
                }`
              }
            >
              Sign up
            </NavLink>
          </nav>
        </div>
      </header>

      <main
        className={`flex min-h-0 flex-1 flex-col ${
          pathname === "/interview" ? "overflow-hidden" : "overflow-y-auto"
        }`}
      >
        {children}
      </main>
    </div>
  );
}

export default RootLayout;
