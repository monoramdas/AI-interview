import express from "express";
import multer from "multer";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { extractCVData } from "../services/ai.js";

// Configure multer: store temp files in memory, delete after parsing
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    // Only accept PDF and DOCX
    const ext = file.originalname.split(".").pop().toLowerCase();
    if (ext === "pdf" || ext === "docx") {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only PDF and DOCX are allowed."), false);
    }
  },
});

const router = express.Router();

// POST /api/cv - Upload and parse CV
router.post(
  "/",
  upload.single("cv"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded." });
      }

      const fileBuffer = req.file.buffer;
      const originalName = req.file.originalname;
      const ext = originalName.split(".").pop().toLowerCase();

      let cvText;

      // Parse based on file type
      if (ext === "pdf") {
        const pdfData = await pdfParse(fileBuffer);
        cvText = pdfData.text;
      } else if (ext === "docx") {
        const docxResult = await mammoth.extractRawText({ buffer: fileBuffer });
        cvText = docxResult.text;
      }

      // Clean up temp file (in-memory storage, but good practice to clear buffer)
      req.file.buffer = null;
      if (typeof cvText !== "string" || !cvText.trim()) {
        return res.status(422).json({
          error: "No readable text was found in the CV. Scanned PDFs need OCR before upload.",
        });
      }

      // Send CV text to LLM for structured extraction using the AI wrapper
      const cvData = await extractCVData(cvText, process.env.LLM_PROVIDER || "gemini");

      res.json({
        success: true,
        filename: originalName,
        fileSize: req.file.size,
        cvTextLength: cvText.length,
        message: "CV file uploaded and parsed successfully.",
        cvData,
        // Include a preview of the raw extracted text (first 500 chars)
        cvTextPreview: cvText.substring(0, 500),
      });
    } catch (error) {
      if (req.file) req.file.buffer = null;
      console.error("CV parsing error:", error);
      const rateLimited = /429|rate.?limit|quota/i.test(error.message || "");
      const providerUnavailable = /not configured|API key/i.test(error.message || "");
      res.status(rateLimited || providerUnavailable ? 503 : 500).json({
        error: rateLimited
          ? "The AI service is busy. Please wait a moment and try again."
          : providerUnavailable
            ? "The AI service is not configured. Check your LLM provider and API key."
            : error.message || "Failed to parse CV",
      });
    }
  }
);

export default router;