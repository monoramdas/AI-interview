import { useState, useEffect } from "react";

function History({ onStartNewInterview, onViewReport }) {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadHistory() {
      try {
        const response = await fetch("/api/interview/interviews");
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Failed to load interview history.");
        }
        setInterviews(data.interviews || []);
      } catch (err) {
        setError(err.message || "Failed to load interview history.");
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, []);

  if (interviews.length === 0 && !loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-3xl mx-auto text-center">
          <div className="h-12 w-12 bg-gray-200 rounded-xl flex items-center justify-center mx-auto mb-6">
            <svg className="h-6 w-6 text-gray-400" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 2H3v20l8 3-8 3v2H3v-2h2v2h8v-2h2v-2h-8V5h8v2zM5 5h14v2H5V5zm7 14H5v-2h14v2zm0-6H5v-2h14v2z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-4">No Interview History</h2>
          <p className="text-gray-600 mb-6">
            {error || "Your interview history will appear here after completing interviews."}
          </p>
          <button
            onClick={onStartNewInterview}
            className="bg-primary-600 text-white px-6 py-3 rounded-md font-medium hover:bg-primary-700 transition-colors"
          >
            Start New Interview
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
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
              <span className="text-xl font-semibold">Interview History</span>
            </div>
            <div className="hidden md:flex items-center gap-4">
              <button
                onClick={onStartNewInterview}
                className="text-gray-600 hover:text-gray-900 text-sm"
              >
                New Interview
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4">
        <div className="max-w-5xl mx-auto">
          {loading ? (
            <div className="text-center py-8">
              <p>Loading interview history...</p>
            </div>
          ) : interviews.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No interviews recorded yet.</p>
            </div>
          ) : (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-md">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="p-3 text-left text-sm font-medium text-gray-600">Date</th>
                      <th className="p-3 text-left text-sm font-medium text-gray-600">Role</th>
                      <th className="p-3 text-left text-sm font-medium text-gray-600">Level</th>
                      <th className="p-3 text-left text-sm font-medium text-gray-600">Score</th>
                      <th className="p-3 text-left text-sm font-medium text-gray-600">Report</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interviews.map((interview) => (
                      <tr key={interview.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="p-3 text-sm text-gray-500">
                          {new Date(interview.created_at).toLocaleDateString()}
                        </td>
                        <td className="p-3 text-sm font-medium text-gray-700">
                          {interview.role}
                        </td>
                        <td className="p-3 text-sm text-gray-500">
                          {interview.level}
                        </td>
                        <td className="p-3 text-sm font-medium">
                          {interview.final_score ? `${interview.final_score}/10` : "N/A"}
                        </td>
                        <td className="p-3 text-sm">
                          <button
                            onClick={() => onViewReport(interview.report_json)}
                            disabled={!interview.report_json}
                            className="text-blue-600 hover:text-blue-800 disabled:text-gray-400"
                          >
                            View report
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Empty state if no interviews */}
              {interviews.length === 0 && (
                <p className="mt-4 text-gray-500 text-center text-sm">
                  No interviews found. Start your first interview!
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default History;