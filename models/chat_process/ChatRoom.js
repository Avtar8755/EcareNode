const moment = require("moment-timezone");
const mongoose = require("mongoose");

const chatRoomSchema = new mongoose.Schema({
  room_id: { type: String, unique: true },
  doctor_id: { type: String, required: true, ref: "User" },
  doctor_name: { type: String, required: true },
  patient_id: { type: String, required: true, ref: "User" },
  patient_name: { type: String, required: true },
  nurse_id: { type: String, ref: "User" },
  nurse_name: { type: String },
  members: [{ type: String }],
  updatedBy: { type: String, ref: "User" },
  createdBy: { type: String, ref: "User" },
  createdAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
  },
  updatedAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
  },
});

module.exports = mongoose.model("ChatRoom", chatRoomSchema);

