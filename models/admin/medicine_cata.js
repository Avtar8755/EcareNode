const mongoose = require('mongoose');
const moment = require('moment-timezone')
const MedicineCategorySchema = new mongoose.Schema({
    cata_code: {
        type: String,
        required: true,
        unique: true,
    },
    category_name: {
        type: String,
        required: true,
        unique: true,
    },
    category_description: {
        type: String,
    },
    hospital_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hospital',
        required: true,
    },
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
}
);

module.exports = mongoose.model('MedicineCategory', MedicineCategorySchema);
