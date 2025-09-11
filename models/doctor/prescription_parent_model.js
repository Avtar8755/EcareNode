const mongoose = require('mongoose');
const moment = require('moment-timezone')

const PrescriptionSchema = new mongoose.Schema({
    prescriptionCode: { type: String, required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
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

module.exports = mongoose.model('PrescriptionParent', PrescriptionSchema);
