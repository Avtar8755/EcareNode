const mongoose = require("mongoose");
const moment = require("moment-timezone");
const chatMessageSchema = new mongoose.Schema(
  {
    room_id: {
      type: String,
      required: true,
    },
    sender_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    message: {
      type: String,
      default: "",
    },
    message_type: {
      type: String,
      enum: ["text", "image", "file"],
      default: "text",
    },
    file_url: {
      type: String,
      default: null,
    },
    read_by: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("ChatMessage", chatMessageSchema);
