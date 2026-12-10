import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import Avatar from "./Avatar";

function Report({ onGoToHistory }) {
  const location = useLocation();
  const navigate = useNavigate();

  // Get report data from URL state or session
  const { report } = new URLSearchParams(location.search);
  const [displayReport, setDisplayReport] = useState(null);

  useEffect(() => {
    // Try to get report from navigate state or session storage
    const reportData = sessionStorage.getItem("lastReport");
    if (reportData) {
      setDisplayReport(JSON.parse(reportData));
    }
  }, []);

  // Handle finish from interview
  useEffect(() => {
    if (onGoToHistory) {
      const handleFinish = (report) => {
        setDisplayReport(report);
        sessionStorage.setItem("lastReport", JSON.stringify(report));
      };
      // The onFinish callback from Interview component
      // We'll listen for it via a different mechanism in full app
    }
  }, [onGoToHistory]);

  if (!displayReport) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-lg shadow-lg max-w-md text-center">
          <div className="h-12 w-12 bg-primary-100 rounded mx-auto mb-4 flex items-center justify-center">
            <svg className="h-6 w-6 text-primary-600" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v5h4V5c0-1-1-2-2-2H6c-1 0-2 1-2 2v5zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2 2v5h4v-5zm-5 8c-1.1 0-2 .9-2 2h2c0-1.1.9-2 2-2h2c1.1 0 2 .9 2 2v2c0 1.1.9 2 2 2h-2c0 1.1-.9 2-2 2h-2c-1.1 0-2-.9-2-2v-2zm13-5v5h4v-5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v-5h4zm-8 5c1.1 0 2 .9 2 2h2c0-1.1-.9-2-2-2h-2c1.1 0 2-.9 2-2v-2c0-1.1-.9-2-2-2h-2c1.1 0 2 .9 2 2v2zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v5h4v-5z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-2">Interview Complete</h2>
          <p className="text-gray-600 mb-6">
            Click "Start Interview" to begin your mock interview.
          </p>
          <button
            onClick={() => navigate("/")}
            className="bg-primary-600 text-white px-6 py-3 rounded-md font-medium hover:bg-primary-700 transition-colors"
          >
            Start New Interview
          </button>
        </div>
      </div>
    );
  }

  // Extract scores for the chart
  const technicalScores = displayReport.individualEvaluations.map((e) => e.technical_depth || 0);
  const clarityScores = displayReport.individualEvaluations.map((e) => e.clarity || 0);
  const relevanceScores = displayReport.individualEvaluations.map((e) => e.relevance || 0);

  const avgTechnical = (
    (displayReport.averageScores.technical_depth || 0) * 10
  ).toFixed(1);
  const avgClarity = (
    (displayReport.averageScores.clarity || 0) * 10
  ).toFixed(1);
  const avgRelevance = (
    (displayReport.averageScores.relevance || 0) * 10
  ).toFixed(1);

  const overallScore = displayReport.overallScoreOutOf10 || 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 shadow-sm">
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
              <button
                onClick={() => navigate("/history")}
                className="text-gray-600 hover:text-gray-900 text-sm"
              >
                History
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 p-4">
        <div className="max-w-3xl mx-auto">

          {/* Overall Score Display */}
          <div className="mb-6 text-center">
            <h1 className="text-4xl font-bold text-primary-600 mb-2">
              {overallScore}/10
            </h1>
            <p className="text-lg text-gray-500">
              Interview Report
            </p>
          </div>

          {/* Score Averages Chart */}
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={[
              { name: "Technical Depth", average: parseFloat(avgTechnical) },
              { name: "Clarity", average: parseFloat(avgClarity) },
              { name: "Relevance", average: parseFloat(avgRelevance) },
            ]}>
              <XAxis dataKey="name" />
              <YAxis
                domain={["0", "5"]}
                tick={{ fontSize: 12 }}
                domainLabel={{ label: "Score (1-5)", offset: -8 }}
              />
              <Tooltip />
              <Legend verticalAlign="bottom" height={36} />
              <Bar
                dataKey="average"
                fill="#3b82f6"
                radius={{ outer: 4, inner: 1 }}
                barSize={30}
              />
            </BarChart>
          </ResponsiveContainer>

          {/* Strengths & Weaknesses */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-lg font-medium mb-3">Strengths</h3>
              <ul className="space-y-2 text-gray-700">
                {displayReport.strengths?.map((s, i) => (
                  <li key={i} className="flex items-start">
                    <svg className="h-4 w-4 text-green-500 flex-shrink-0 mt-1" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 5v5h4V5c0-1-1-2-2-2H6c-1 0-2 1-2 2v5zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2 2v5zm-5 8c-1.1 0-2 .9-2 2h2c0-1.1.9-2 2-2h2c1.1 0 2 .9 2 2v2c0 1.1.9 2 2 2h-2c0 1.1-.9 2-2 2h-2c-1.1 0-2-.9-2-2v-2zm13-5v5h4v-5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v-5h4zm-8 5c1.1 0 2 .9 2 2h2c0-1.1-.9-2-2-2h-2c1.1 0 2-.9 2-2v-2c0-1.1-.9-2-2-2h-2c1.1 0 2 .9 2 2v2zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v5h4v-5z" />
                    </svg>
                    <span>{s}</span>
                  </li>
                ))}
                {!displayReport.strengths || displayReport.strengths.length === 0 && (
                  <li className="text-gray-500">Strong technical understanding demonstrated</li>
                )}
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-medium mb-3">Areas for Improvement</h3>
              <ul className="space-y-2 text-gray-700">
                {displayReport.improvements?.map((imp, i) => (
                  <li key={imp} className="flex items-start">
                    <svg className="h-4 w-4 text-red-500 flex-shrink-0 mt-1" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 5v5h4V5c0-1-1-2-2-2H6c-1 0-2 1-2 2v5zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2 2v5zm-5 8c-1.1 0-2 .9-2 2h2c0-1.1.9-2 2-2h2c1.1 0 2 .9 2 2v2c0 1.1.9 2 2 2h-2c0 1.1-.9 2-2 2h-2c-1.1 0-2-.9-2-2v-2zm13-5v5h4v-5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v-5h4zm-8 5c1.1 0 2 .9 2 2h2c0-1.1-.9-2-2-2h-2c1.1 0 2-.9 2-2v-2c0-1.1-.9-2-2-2h-2c1.1 0 2 .9 2 2v2zm8-5V5c0-1-1-2-2-2h-4c-1 0-2 1-2-2v5h4v-5z" />
                    </svg>
                    <span>{imp}</span>
                  </li>
                ))}
                {!displayReport.improvements || displayReport.improvements.length === 0 && (
                  <li className="text-gray-500">Provide more specific examples with quantifiable results</li>
                )}
              </ul>
            </div>
          </div>

          {/* Overall Feedback */}
          <div className="mt-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="text-medium font-medium mb-2">Overall Feedback</h3>
            <p className="text-gray-600 leading-relaxed">
              {displayReport.overallFeedback || "Thank you for completing the interview. Review your answers and consider areas for growth."}
            </p>
          </div>

          {/* Action buttons */}
          <div className="mt-6 flex gap-3">
            <button
              onClick={() => navigate("/history")}
              className="flex-1 py-3 px-4 bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors text-sm">
              View History
            </button>
            <button
              onClick={() => sessionStorage.removeItem("lastReport") && navigate("/")}
              className="flex-1 py-3 px-4 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors text-sm">
              New Interview
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Report;