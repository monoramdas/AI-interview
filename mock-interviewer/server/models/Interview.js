import mongoose from "mongoose";

const { Schema } = mongoose;

// Interview schema
const interviewSchema = new Schema(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      index: true,
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      trim: true,
    },
    level: {
      type: String,
      required: [true, "Level is required"],
      enum: ["Junior", "Mid-level", "Senior", "Lead"],
      default: "Junior",
    },
    cv_json: {
      type: Schema.Types.Mixed,
      required: [true, "CV data is required"],
    },
    // Remove duplicate created_at - use timestamps.createdAt instead
    final_score: {
      type: Number,
      min: 0,
      max: 10,
    },
    report_json: {
      type: Schema.Types.Mixed,
    },
    // Track which questions were asked
    questionsAsked: {
      type: Number,
      default: 0,
    },
    // Session state for resume capability
    session_state: {
      cvData: Schema.Types.Mixed,
      currentQuestion: String,
      history: Schema.Types.Mixed,
      nextOrder: { type: Number, default: 1 },
    },
  },
  {
    timestamps: true,
  }
);

// Index for querying by role/level
interviewSchema.index({ role: 1, level: 1 });
// Index for user's interviews sorted by creation time
interviewSchema.index({ user_id: 1, createdAt: -1 });

const Interview = mongoose.model("AIinterview", interviewSchema);

export default Interview;