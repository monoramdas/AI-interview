import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config();

// Configuration
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/";
const DB_NAME = "AIinterview";

// Mongoose connection
let connectionPromise;

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (connectionPromise) return connectionPromise;

  connectionPromise = mongoose.connect(MONGODB_URI, { dbName: DB_NAME })
    .then(() => {
      console.log(`📊 Connected to MongoDB: ${mongoose.connection.host}`);
      return mongoose.connection;
    })
    .catch((error) => {
      console.error("Failed to connect to MongoDB:", error);
      throw error;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
}

mongoose.connection.on("error", (err) => {
  console.error("MongoDB connection error:", err);
});

mongoose.connection.on("disconnected", () => {
  console.warn("MongoDB disconnected");
});

// Close connection on process exit
export async function closeDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
    connectionPromise = null;
    console.log("MongoDB connection closed");
  }
}

// Graceful shutdown
process.on("SIGINT", async () => {
  await closeDB();
  process.exit(0);
});

// Export connection for debugging
export const connection = mongoose.connection;

// Export default connection
export default connection;