import { useState } from "react";
import { useNavigate } from "react-router-dom";

function UploadCV({ onStartInterview }) {
  const [file, setFile] = useState(null);
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("");
  const [cvPreview, setCvPreview] = useState(null);
  const [cvData, setCvData] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setCvData(null);
    setCvPreview(null);
    if (!selectedFile) return;

    // Validate file type
    const ext = selectedFile.name.split(".").pop().toLowerCase();
    if (ext !== "pdf" && ext !== "docx") {
      setFile(null);
      setError("Invalid file type. Only PDF and DOCX are allowed.");
      return;
    }

    // Validate file size (5 MB)
    if (selectedFile.size > 5 * 1024 * 1024) {
      setFile(null);
      setError("File too large. Maximum size is 5 MB.");
      return;
    }

    setError(null);
    setIsUploading(true);

    try {
      // Send to server for parsing
      const formData = new FormData();
      formData.append("cv", selectedFile);

      const response = await fetch("/api/cv", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "CV upload failed");
      }

      // Show preview of parsed result
      setCvPreview(data.cvTextPreview || "CV parsed successfully.");
      if (!data.cvData) {
        throw new Error("The CV parser did not return structured CV data.");
      }
      setCvData(data.cvData);

    } catch (err) {
      console.error("CV upload error:", err);
      setError(err.message || "Failed to process CV");
    } finally {
      setIsUploading(false);
    }
  };

  const handleStart = async () => {
    if (!file || !cvData || !role) {
      setError("Please upload a CV and enter a target role.");
      return;
    }

    setError(null);
    setIsStarting(true);
    try {
      const response = await fetch("/api/interview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cvData, role, level: level || "Junior" }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to start interview");
      }

      onStartInterview();
      navigate("/interview", {
        state: {
          sessionId: data.sessionId,
          firstQuestion: data.firstQuestion,
          role,
          level: level || "Junior",
        },
      });
    } catch (err) {
      console.error("Start interview error:", err);
      setError(err.message || "Failed to start interview. Please try again.");
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className="max-w-xl w-full space-y-4">
      {/* Error display */}
      {error && (
        <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded">
          {error}
        </div>
      )}

      {/* Upload section */}
      <div>
        <label className="block text-gray-700 font-medium mb-2">
          Upload CV (PDF or DOCX)
        </label>
        <input
          type="file"
          accept=".pdf, .docx"
          onChange={handleFileChange}
          className="mt-1 block w-full text-sm text-gray-500 file:mr-2 file:py-2 file:px-4 file:rounded-md file:text-sm file:font-medium file:bg-gray-50 file:text-gray-700 hover:file:text-blue-700"
        />
        {isUploading && <p className="text-sm text-gray-500">Processing...</p>}
      </div>

      {/* Role and Level selection */}
      <div>
        <label className="block text-gray-700 font-medium">Target Role</label>
        <input
          value={role}
          onChange={(e) => setRole(e.target.value)}
          placeholder="e.g. Backend Engineer, Frontend Engineer, Full Stack"
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm"
        />
        <label className="block text-gray-700 font-medium mt-4">Experience Level</label>
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 sm:text-sm"
        >
          <option value="">Select level</option>
          <option value="Junior">Junior</option>
          <option value="Mid">Mid-level</option>
          <option value="Senior">Senior</option>
          <option value="Lead">Lead</option>
        </select>
      </div>

      {/* CV Preview */}
      {cvPreview && (
        <div className="mt-6 p-4 bg-gray-50 rounded border">
          <p className="text-sm text-gray-600">
            CV extracted (preview): {cvPreview}
          </p>
          <p className="text-xs text-gray-500">
            If the preview looks correct, enter your target role and level above and click
            "Start Interview". If not, please upload a different CV file.
          </p>
        </div>
      )}

      {/* Start button */}
      <button
        onClick={handleStart}
        disabled={!file || !cvData || !role || isUploading || isStarting}
        // className="w-full py-3 px-4 bg-primary-600 text-white font-medium rounded-md hover:bg-primary-700 transition-colors disabled:opacity-50"
      >
        {isUploading ? "Processing CV..." : isStarting ? "Starting interview..." : "Start Interview"}
      </button>
    </div>
  );
}

export default UploadCV;