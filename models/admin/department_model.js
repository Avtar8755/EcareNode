const mongoose = require('mongoose');
const moment = require('moment-timezone')

const departmentSchema = new mongoose.Schema({
  department_code: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  department_name: {
    type: String,
    required: true,
    trim: true,
  },
  department_description: {
    type: String,
    trim: true,
  },
  head_of_department: {
    type: String,
    trim: true,
    ref:'User'
  },
  hospital_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Hospital',
    required: true,
  },
  updatedBy: { type: String, ref: 'User', },
  createdAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
  },
  updatedAt: {
    type: String,
    default: () => moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
  },
  isActive: {
  type: Boolean,
  default: true, 
},
});

module.exports = mongoose.model('Department', departmentSchema);
