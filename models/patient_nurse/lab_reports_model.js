const mongoose = require("mongoose");
const moment = require("moment-timezone");

const labReportSchema = new mongoose.Schema({
  code:{type:String},
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: false }, 
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },

  lab_name: { type: String, required: false },

  reportType: { type: String, required: true }, // e.g. "Blood Test", "X-Ray"
  
  reportFiles: [
    {
      fileUrl: { type: String, required: true }, // path or cloud url
      fileType: { type: String, enum: ["image", "pdf"], required: true } // image/pdf
    }
  ],

  remarks: { type: String },

  reportDate: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD"),
  },

  createdBy: { type: String, ref: "User" },
  updatedBy: { type: String, ref: "User" },
  createdAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
  },
  updatedAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
  },
});

module.exports = mongoose.model("Lab_Report", labReportSchema);
