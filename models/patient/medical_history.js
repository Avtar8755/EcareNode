const mongoose = require("mongoose");
const moment = require("moment-timezone");

const yesNo = ["Yes", "No"];
const yesNoNA = ["Yes", "No", "Not applicable"];

const medicalHistorySchema = new mongoose.Schema({
    code: { type: String },
    patient_id: { type: mongoose.Types.ObjectId, required: true, ref: 'User' },

    sectionOne: {
        pregnant: { type: String, enum: yesNoNA },
        oralContraceptives: { type: String, enum: yesNoNA },
        medication: { type: String, enum: yesNo },
        tobacco: { type: String, enum: yesNo },
        controlledSubstances: { type: String, enum: yesNo },
        allergies: { type: String, enum: yesNo },
        otherConditions: [{ type: String }],
        illnessNotListed: { type: String, enum: yesNo },
       
    },
    // conditions: [
    //     {
    //         conditionName: { type: String, required: true },
    //         diagnosedDate: { type: String },
    //         status: { type: String, enum: ["Active", "Resolved", "Chronic"], default: "Active" },
    //         notes: { type: String }
    //     }
    // ],
     familyHistory: [
            {
                disease: { type: String },
                familyMembers: { type: String },
            },
        ],
    hospitalization: [
        {
            monthYear: { type: String },
            reason: { type: String },
            hospital: { type: String },
        },
    ],

    // otherHospitalizations: [
    //     {
    //         monthYear: { type: String },
    //         reason: { type: String },
    //         hospital: { type: String },
    //     },
    // ],

    guardianInfo: {
        parentOrGuardianName: { type: String },
        relationshipToPatient: { type: String },
    },

    createdBy: { type: mongoose.Types.ObjectId, ref: 'User' },
    updatedBy: { type: mongoose.Types.ObjectId, ref: 'User' },

    createdAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
    },
    updatedAt: {
        type: String,
        default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
    },
});

module.exports = mongoose.model("MedicalHistory", medicalHistorySchema);
