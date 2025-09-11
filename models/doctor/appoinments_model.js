const mongoose = require('mongoose')
const moment = require('moment-timezone');

const appointmentSchema = new mongoose.Schema(
  {
    code:{
      type:String,
    },
    patient_id: {
      type: mongoose.Types.ObjectId,
      required: true,
      trim: true,
      ref:'User'
    },
    doctor_id: {
      type: mongoose.Types.ObjectId,
      required: true,
      trim: true,
      ref:'User'
    },
    appointmentDate: {
      type: String,
      required: true,
    },
    timeSlot: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Confirmed", "Cancelled", "Completed"],
      default: "Pending",
    },
    appointment_type: {
      type: String,
      enum: ["In-Person", "Online"],
      default: "In-Person"
    },
    reason: {
      type: String,
     
    },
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
  },

);
module.exports = mongoose.model("Appointment", appointmentSchema);
