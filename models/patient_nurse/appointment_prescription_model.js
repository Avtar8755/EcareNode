const mongoose = require("mongoose");
const moment = require("moment-timezone")

const appointmentprescriptionSchema = new mongoose.Schema({
  code:{type:String},
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", required: false },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  prescriptionImage: { type: String, required: true },
  nextScheduleDate: { type: String },
   createdBy: { type: String, ref: 'User' },
      updatedBy: { type: String, ref: 'User' },
      createdAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
      },
      updatedAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
      },
});

module.exports = mongoose.model("AppointmentPrescription", appointmentprescriptionSchema);
