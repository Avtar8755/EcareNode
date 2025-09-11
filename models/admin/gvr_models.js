const mongoose = require("mongoose");
const moment = require('moment-timezone')

const ParameterSchema = new mongoose.Schema({

    code: {
        type: String,
        required: true,
        unique: true
    },
    parameter_name: {
        type: String,
        required: true,
        unique: true
    },
    normal_range: {
        type: String,
        required: true
    },
    global_range: {
        type: String,
        required: true
    },
    unit: {
        type: String,
        required: true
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
});

module.exports = mongoose.model("Parameter", ParameterSchema);
