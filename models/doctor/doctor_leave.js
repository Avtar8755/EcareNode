const mongoose = require("mongoose");
const moment = require("moment-timezone");

const doctorLeaveSchema = new mongoose.Schema({
  doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  leave_date: { type: String, required: true }, // "2025-09-10"
  reason: { type: String },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
  }
});

module.exports = mongoose.model("DoctorLeave", doctorLeaveSchema);
