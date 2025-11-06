const mongoose = require('mongoose');
const moment = require('moment-timezone')

const doctorScheduleSchema = new mongoose.Schema({
    schedule_code: { type: String, required: true, unique: true },
    hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
    doctor_id: { type: String, required: true, ref: 'User' },
    day_of_week: {
        type: [String],
        enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        required: true
    },
    available_from: { type: String, required: true },
    available_to: { type: String, required: true },
    slot_duration: { type: Number, required: true },
    appointment_type: {
        type: String,
        enum: ['virtual', 'in-person', 'both'],
        required: true
    },
    location: { type: String, required: true },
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

module.exports = mongoose.model('DoctorSchedule', doctorScheduleSchema);
