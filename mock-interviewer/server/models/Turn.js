import mongoose from "mongoose";

const { Schema } = mongoose;

// Turn schema - stores individual question/answer pairs
const turnSchema = new Schema(
  {
    interviewId: {
      type: Schema.Types.ObjectId,
      ref: "AIinterview",
      required: [true, "Interview reference is required"],
    },
    question: {
      type: String,
      required: [true, "Question text is required"],
    },
    answer: {
      type: String,
    },
    evaluation_json: {
      type: Schema.Types.Mixed,
      // Stores: { technical_depth, clarity, relevance, feedback }
    },
    order_index: {
      type: Number,
      min: 1,
      required: [true, "Order index is required"],
    },
  },
  {
    timestamps: true,
  }
);

// Index for querying turns by interview
turnSchema.index({ interviewId: 1, order_index: 1 });

const Turn = mongoose.model("Turn", turnSchema);

export default Turn;