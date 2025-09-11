const mongoose = require('mongoose');

const permissionSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true }, // e.g., create_patient, update_patient, delete_patient
  description: String
}, { timestamps: true });

module.exports = mongoose.model('Permission', permissionSchema);
