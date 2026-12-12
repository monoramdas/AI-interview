import { useState } from "react";
import UploadCV from "./components/UploadCV";
import Interview from "./components/Interview";
import Report from "./components/Report";
import History from "./components/History";
import InterviewerAvatarDemo from "./components/InterviewerAvatarDemo";

function App() {
  const [currentView, setCurrentView] = useState("upload");
  const [report, setReport] = useState(null);

  const views = {
    upload: () => (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <UploadCV onStartInterview={startInterview} />
      </div>
    ),
    interview: () => (
      <div className="min-h-screen">
        <Interview onFinish={finishInterview} onGoToReport={goToReport} />
      </div>
    ),
    report: () => (
      <div className="min-h-screen">
        <Report report={report} onGoToHistory={goToHistory} onNewInterview={startNewInterview} />
      </div>
    ),
    history: () => (
      <div className="min-h-screen">
        <History onStartNewInterview={startNewInterview} onViewReport={viewSavedReport} />
      </div>
    ),
    avatarDemo: () => <InterviewerAvatarDemo />,
  };

  function startInterview() {
    setCurrentView("interview");
  }

  function finishInterview(finalReport) {
    setReport(finalReport);
    setCurrentView("report");
  }

  function goToReport() {
    setCurrentView("report");
  }

  function goToHistory() {
    setCurrentView("history");
  }

  function viewSavedReport(savedReport) {
    setReport(savedReport);
    setCurrentView("report");
  }

  function startNewInterview() {
    setReport(null);
    setCurrentView("upload");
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
              <button onClick={goToHistory} className="text-gray-600 hover:text-gray-900 text-sm">
                History
              </button>
              <button
                onClick={() => setCurrentView("avatarDemo")}
                className="text-gray-600 hover:text-gray-900 text-sm"
              >
                Avatar demo
              </button>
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