const mongoose = require('mongoose');
const moment = require('moment-timezone');

const PaymentSchema = new mongoose.Schema({
    payment_method: { type: String, required: true },
    transaction_number: { type: String, required: true, unique: true },
    amount: { type: Number, required: true },
    patient_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    appointment_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
    doctor_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' ,required: true },
    createdAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
    },
    updatedAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
    }
});

module.exports = mongoose.model('PaymentHistory', PaymentSchema);
