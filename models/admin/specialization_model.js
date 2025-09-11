const mongoose = require("mongoose");
const moment = require('moment-timezone')

const specializationSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  description: String,
  department: { type: mongoose.Schema.Types.ObjectId, ref: "Department" },
  createdBy: { type: String, ref: 'User', },
      updatedBy: { type: String, ref: 'User', },
      createdAt: {
          type: String,
          default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
      },
      updatedAt: {
          type: String,
          default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
      },
  isActive: { type: Boolean, default: true }
});

module.exports = mongoose.model("Specialization", specializationSchema);
