import express from "express";
import multer from "multer";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import { extractCVData } from "../services/ai.js";
import db from "../db.js";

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

      // Send CV text to LLM for structured extraction using the AI wrapper
      let cvData;
      try {
        cvData = await extractCVData(cvText, process.env.LLM_PROVIDER || "gemini");
      } catch (aiError) {
        console.error("CV LLM extraction error:", aiError);
        // Fallback: return minimal structured data
        cvData = {
          name: "Unknown",
          skills: [],
          projects: [],
          experience: [],
          education: [],
        };
      }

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
      console.error("CV parsing error:", error);
      res.status(500).json({ error: error.message || "Failed to parse CV" });
    }
  }
);

export default router;