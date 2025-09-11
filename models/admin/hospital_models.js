const mongoose = require('mongoose');
const moment = require('moment-timezone');

const hospitalSchema = new mongoose.Schema({
  hospital_code: { type: String, required: true, unique: true },
  hospital_name: { type: String, required: true,unique:true },
  contact_number: { type: String, required: true },
  email: { type: String, required: true },
  website: { type: String },
  logo: { type: String },
  working_hours: {
    start: { type: String, required: true },
    end: { type: String, required: true }
  },
  saturday_policy: {
    type: String,
    enum: ['all', 'alternate', '1st_3rd', 'none'],
    default: 'all'
  },
  timezone: { type: String, default: 'Asia/Kolkata' },
  address: { type: String, required: true },
  hospital_description: { type: String },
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
  isActive: { type: Boolean, default: true },

},);

module.exports = mongoose.model('Hospital', hospitalSchema);
