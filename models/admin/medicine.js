const mongoose = require('mongoose');
const moment = require('moment-timezone')

const medicineSchema = new mongoose.Schema({
    medicine_code: { type: String, required: true, unique: true },
    medicine_name: { type: String, required: true },
    medicine_description: { type: String },
    medicine_category_id: { type: mongoose.Schema.Types.ObjectId, ref: 'MedicineCategory', required: true },
    hospital_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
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

module.exports = mongoose.model('Medicine', medicineSchema);
