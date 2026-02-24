const mongoose = require("mongoose");
const moment = require('moment-timezone')

const userSchema = new mongoose.Schema({
  code: { type: String, unique: true }, 
  role: {
    type: String,
    enum: ["admin", "doctor", "nurse", "patient","hospital"],
    required: true
  },
  name: String,
  email: { type: String, },
  phone: { type: String,},
  password: String,
  gender: String,
  dob: String,
  age: String,
  bloodGroup: String,
  hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },

  qualification: [{ type: mongoose.Schema.Types.ObjectId, ref: "Qualification" }], // multiple allowed
  specialization: [{ type: mongoose.Schema.Types.ObjectId, ref: "Specialization" }],

  description: String,
  appointmentPrice: Number,
  consultationPrice: Number,
  department: {type:mongoose.Schema.Types.ObjectId,ref:'Department'},
  location: String,
  certificate: String,

  // Nurse-specific
  experience: Number,
  address: String,

  // Patient-specific
  doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  relation: String,
  patientWeight: String,
  additionalNotes: String,
  resetOtp: {
  type: String
},
resetOtpExpire: {
  type: Date
},
  fcmTokens: { type: [String], default: [] },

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

  // Meta
  isActive: { type: Boolean, default: true },
});

module.exports = mongoose.model("User", userSchema);
