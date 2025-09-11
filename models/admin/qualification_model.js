const mongoose = require("mongoose");
const moment = require('moment-timezone');
const { unique } = require("@tensorflow/tfjs-node");
const qualificationSchema = new mongoose.Schema({
    qualification_code:{type:String,required: true,unique:true},
    name: { type: String, required: true, unique: true },
    abbreviation: String, // e.g. "MD"
    description: String,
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

module.exports = mongoose.model("Qualification", qualificationSchema);
