const mongoose = require('mongoose');
const moment = require('moment-timezone')

const HealthMetricSchema = new mongoose.Schema({
    health_code: { type: String, required: true, unique: true },
    nurse_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User',},
    doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', },
    patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', },
    parameter_id: { type: String, required: true, ref: 'Parameter' },
    patient_range: { type: String, required: true },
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
});

module.exports = mongoose.model('HealthMetric', HealthMetricSchema);
