import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB, connection } from "./db.js";

// Load environment variables
dotenv.config();

// Configuration
const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

// Initialize Express app
const app = express();

// CORS configuration: allow only the Vite dev origin
app.use(
  cors({
    origin: FRONTEND_ORIGIN,
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));

// Rate limiting
import { authLimiter, aiLimiter, generalLimiter } from "./middleware/rateLimit.js";
app.use(generalLimiter);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Import routes
import cvRoutes from "./routes/cv.js";
import interviewRoutes from "./routes/interview.js";
import authRoutes from "./routes/auth.js";
import { protect } from "./services/auth.js";

// Apply specific rate limiters to routes
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/cv", protect, aiLimiter, cvRoutes);
app.use("/api/interview", protect, aiLimiter, interviewRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ error: "Internal server error" });
});

// Connect to MongoDB first, then start server
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 Mock Interviewer server running at http://localhost:${PORT}`);
      console.log(`📡 CORS enabled for origin: ${FRONTEND_ORIGIN}`);
      console.log(`📊 MongoDB connected: ${connection.name}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB, server not starting:", err);
    process.exit(1);
  });

export default app;