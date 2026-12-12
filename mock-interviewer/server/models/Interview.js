import mongoose from "mongoose";

const { Schema } = mongoose;

// Interview schema
const interviewSchema = new Schema(
  {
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
    created_at: {
      type: Date,
      default: Date.now,
    },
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
  },
  {
    timestamps: true,
  }
);

// Index for querying by role/level
interviewSchema.index({ role: 1, level: 1 });

const Interview = mongoose.model("AIinterview", interviewSchema);

export default Interview;