import { useState } from "react";
import { Link } from "react-router-dom";
import UploadCV from "./components/UploadCV";
import Interview from "./components/Interview";
import Report from "./components/Report";
import History from "./components/History";
import Avatar from "./components/Avatar";

function App() {
  const [currentView, setCurrentView] = useState("upload");

  const views = {
    upload: () => (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <UploadCV onStartInterview={startInterview} />
      </div>
    ),
    interview: () => (
      <div className="min-h-screen">
        <Avatar />
        <Interview onFinish={finishInterview} onGoToReport={goToReport} />
      </div>
    ),
    report: () => (
      <div className="min-h-screen">
        <Report onGoToHistory={goToHistory} />
      </div>
    ),
    history: () => (
      <div className="min-h-screen">
        <History onGoToReport={goToReport} />
      </div>
    ),
  };

  function startInterview() {
    setCurrentView("interview");
  }

  function goToReport() {
    setCurrentView("report");
  }

  function goToHistory() {
    setCurrentView("history");
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navigation */}
      <nav className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="avatar-container">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                  <circle cx="12" cy="12" r="10"/>
                  <path d="M12 6v6l4 2"/>
                </svg>
              </div>
              <span className="text-xl font-semibold">AI Interviewer</span>
            </div>
            <div className="hidden md:flex items-center gap-4">
              <Link to="/history" className="text-gray-600 hover:text-gray-900 text-sm">
                History
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Main content */}
      <main className="min-h-[calc(100vh-64px)] flex flex-col">
        {views[currentView] ? views[currentView]() : null}
      </main>
    </div>
  );
}

export default App;