import jwt from "jsonwebtoken";
import User from "../models/User.js";

// JWT secret - should be set in .env; fallback to a strong random string for development
const JWT_SECRET = process.env.JWT_SECRET || "default-jwt-secret-change-in-production-never-use-plain-text";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

// Sign a JWT token for a user id
function signToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Register a new user
export async function register({ name, email, password }) {
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new Error("User with this email already exists");
  }

  const user = new User({ name, email, password });
  await user.save();

  const token = signToken(user._id);
  return { user, token };
}

// Login an existing user
export async function login({ email, password }) {
  const user = await User.findOne({ email });
  if (!user) {
    throw new Error("Invalid email or password");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new Error("Invalid email or password");
  }

  const token = signToken(user._id);
  return { user, token };
}

// Protect middleware: verify JWT token and attach user to req
export function protect(req, res, next) {
  try {
    let token;

    // Check for Authorization header
    if (
      req.headers.authorization &&
      req.headers.authorization.startsWith("Bearer ")
    ) {
      token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
      return res.status(401).json({ error: "Not authorized, no token provided" });
    }

    // Verify token
    const decoded = jwt.verify(token, JWT_SECRET);

    // Attach user id to request
    req.user = { id: decoded.userId };
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ error: "Not authorized, invalid token" });
    }
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Not authorized, token expired" });
    }
    return res.status(401).json({ error: "Not authorized, token failed" });
  }
}

// Optional: Generate a refresh token (simple implementation)
export function generateRefreshToken(userId) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: "30d" });
}