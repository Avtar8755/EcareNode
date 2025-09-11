const mongoose = require('mongoose');
const moment = require('moment-timezone');

const MedicineItemSchema = new mongoose.Schema({
    medicine: String,
    dosage: String,
    frequency: String,
    timings: String,
    startDate: String,
    endDate: String,
    instructions: String,
}, { _id: false });

const PrescriptionMedicineSchema = new mongoose.Schema({
    parentId: { type: mongoose.Schema.Types.ObjectId, ref: "PrescriptionParent" },
    gernal_notes:{type: String,},
    medicines: [MedicineItemSchema],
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

module.exports = mongoose.model("PrescriptionMedicine", PrescriptionMedicineSchema);
