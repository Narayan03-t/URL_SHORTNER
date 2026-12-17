import mongoose from "mongoose";
import { logger } from "../utils/logger.js";

export const connectDB = async (mongoUri) => {
  const uri = mongoUri || process.env.MONGO_URI;
  if (!uri) {
    throw new Error("MONGO_URI environment variable is required");
  }

  const conn = await mongoose.connect(uri, {
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });

  logger.info("MongoDB connected", {
    host: conn.connection.host,
    database: conn.connection.name,
  });

  return conn;
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info("MongoDB disconnected");
  }
};

export const checkDbReadiness = async () => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { ready: false, state: mongoose.connection.readyState };
  }
  try {
    await mongoose.connection.db.admin().ping();
    return { ready: true, state: mongoose.connection.readyState };
  } catch (error) {
    return { ready: false, state: mongoose.connection.readyState, error: error.message };
  }
};
