import { useState, useEffect } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import Landing from "../pages/Landing";
import History from "../pages/History";
import Interview from "../pages/Interview";
import InterviewerAvatarDemo from "../components/InterviewerAvatarDemo";
import Report from "../pages/Report";
import RootLayout from "../rootLayout/RootLayout";
import UploadCV from "../pages/UploadCV";
import Login from "../pages/Login";
import SignUp from "../pages/SignUp";
import { authFetch } from "../utils/auth";

function AppRoutes() {
  const [report, setReport] = useState(null);
  const navigate = useNavigate();

  function finishInterview(finalReport) {
    setReport(finalReport);
    navigate("/report");
  }

  function viewSavedReport(savedReport) {
    setReport(savedReport);
    navigate("/report");
  }

  function startNewInterview() {
    setReport(null);
    navigate("/upload");
  }

  async function handleResumeInterview(interviewId) {
    try {
      const response = await authFetch("/api/interview/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interviewId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to resume interview");
      }

      // Navigate to interview page with the resumed session data
      navigate("/interview", {
        state: {
          sessionId: data.sessionId,
          firstQuestion: data.firstQuestion,
          role: data.role,
          level: data.level,
        },
      });
    } catch (err) {
      console.error("Resume interview error:", err);
      alert(err.message || "Failed to resume interview. Please try again.");
    }
  }

  function handleAuthSuccess(user, token) {
    console.log("Auth successful for:", user);
    // After login/signup, go to upload CV page to start an interview
    navigate("/upload");
  }

  return (
    <RootLayout>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/upload"
          element={
            <div className="mx-auto flex min-h-full w-full max-w-xl items-center p-4">
              <UploadCV />
            </div>
          }
        />
        <Route path="/interview" element={<Interview onFinish={finishInterview} />} />
        <Route
          path="/report"
          element={
            <Report
              report={report}
              onGoToHistory={() => navigate("/history")}
              onNewInterview={startNewInterview}
            />
          }
        />
        <Route
          path="/history"
          element={
            <History
              onStartNewInterview={startNewInterview}
              onViewReport={viewSavedReport}
              onResumeInterview={handleResumeInterview}
            />
          }
        />
        <Route path="/avatar-demo" element={<InterviewerAvatarDemo />} />
        <Route path="/login" element={<Login onSignUpClick={() => navigate("/signup")} onAuthSuccess={handleAuthSuccess} />} />
        <Route path="/signup" element={<SignUp onLoginClick={() => navigate("/login")} onAuthSuccess={handleAuthSuccess} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </RootLayout>
  );
}

export default AppRoutes;