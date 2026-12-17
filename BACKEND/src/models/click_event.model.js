import mongoose from "mongoose";

const clickEventSchema = new mongoose.Schema(
  {
    shortUrlId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "shortUrl",
      required: true,
      index: true,
    },
    shortCode: {
      type: String,
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    clickedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    referrerDomain: {
      type: String,
      default: "Direct",
    },
    deviceType: {
      type: String,
      enum: ["desktop", "mobile", "tablet", "bot", "unknown"],
      default: "unknown",
    },
    browser: {
      type: String,
      default: "Other",
    },
    os: {
      type: String,
      default: "Other",
    },
  },
  { versionKey: false }
);

clickEventSchema.index({ shortUrlId: 1, clickedAt: -1 });
clickEventSchema.index({ userId: 1, clickedAt: -1 });

const ClickEvent = mongoose.model("ClickEvent", clickEventSchema);

export default ClickEvent;
