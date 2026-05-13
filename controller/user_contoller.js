const mongoose = require('mongoose');
const User = require("../models/users/users_model");
const bcrypt = require("bcryptjs");
const jwt = require('jsonwebtoken')
const DoctorSchedule = require('../models/admin/doctor_slot')
const { sendEmail } = require('../utlis/send_email')
const Counter = require('../models/admin/code_genrater')
const Appointment = require('../models/doctor/appoinments_model')
const moment = require('moment-timezone')
const Qualification = require("../models/admin/qualification_model");
const Specialization = require("../models/admin/specialization_model");
const Department = require("../models/admin/department_model");
const { findOne } = require('../models/doctor/prescription_parent_model');
const { error } = require('pdf-lib');
require('dotenv').config();
const EncryptionAES = require('../middleware/enc_aes/encryption');
const firebase = require("../config/firebase")
const crypto = require("crypto");

function normalizeIds(input) {
  let ids = input;

  if (typeof ids === "string") {
    try {
      ids = JSON.parse(ids);
    } catch {
      ids = [ids];
    }
  }

  if (!Array.isArray(ids)) ids = [ids];

  return ids
    .filter(id => mongoose.Types.ObjectId.isValid(id))
    .map(id => new mongoose.Types.ObjectId(id));
}

function generatePassword() {
  const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const lower = "abcdefghijklmnopqrstuvwxyz";
  const numbers = "0123456789";
  const symbols = "@#$%&*?";

  const allChars = upper + lower + numbers + symbols;

  let password = '';
  password += upper[Math.floor(Math.random() * upper.length)];
  password += lower[Math.floor(Math.random() * lower.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += symbols[Math.floor(Math.random() * symbols.length)];


  for (let i = 0; i < 4; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }


  return password.split('').sort(() => 0.5 - Math.random()).join('');
}

async function getNextCode() {
  const counter = await Counter.findOneAndUpdate(
    { name: 'patient_code' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const paddedNumber = String(counter.seq).padStart(6, '0');
  return `PAT-${paddedNumber}`;
};
exports.registration = async (req, res) => {
  try {

    console.log("Body received:", req.body);

    const createdBy = req.userId;
    let {
      code,
      role,
      name,
      email,
      phone,
      gender,
      dob,
      bloodGroup,
      hospital_id,
      qualification,
      description,
      appointmentPrice,
      consultationPrice,
      specialist,
      department,
      location,
      certificateUpload,
      experience,
      address,
      doctor_id,
      relation,
      patientWeight,
      additionalNotes,
      age
    } = req.body;

    console.log("role hh ",role);

    if (role === "patient") {

  // Patient email should not match doctor/nurse/hospital/admin
  if (email) {
    const existingEmail = await User.findOne({
      email: email.trim().toLowerCase(),
      role: { $in: ["doctor", "nurse", "hospital", "admin"] }
    });

    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: `Email already registered with other role`,
      });
    }
  }

  // Patient phone should not match doctor/nurse/hospital/admin
  if (phone) {
    const existingPhone = await User.findOne({
      phone: phone.trim(),
      role: { $in: ["doctor", "nurse", "hospital", "admin"] }
    });

    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: `Phone number already registered with other role`,
      });
    }
  }

} else {

  // Doctor/Nurse/Hospital/Admin must always be unique
  if (email) {
    const existingEmail = await User.findOne({
      email: email.trim().toLowerCase(),
    });

    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }
  }

  if (phone) {
    const existingPhone = await User.findOne({
      phone: phone.trim(),
    });

    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: "Phone number already registered",
      });
    }
  }
}

    if (role !== "patient" && email) {
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(400).json({ success: false, message: "Email already registered for another user" });
      }
    }
    if (role !== "patient" && phone) {
      const existingUser = await User.findOne({ phone });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Phone number already registered for another user"
        });
      }
    }
    let qualificationIds = [];
    let specializationIds = [];
    let validDepartment;
    let validNurseDepartment;

    if (role === 'doctor') {
      if (!code || code.trim() === "") {
        return res.status(400).json({ status: "0", message: "Doctor code is required" });
      }
      const existingDoctor = await User.findOne({
    code: code.trim(),
    hospital_id: hospital_id
  });

  if (existingDoctor) {
    return res.status(400).json({
      status: "0",
      message: "Doctor code already exists in this hospital"
    });
  }
      if (!name || name.trim() === "") {
        return res.status(400).json({ status: "0", message: "Doctor name is required" });
      }
      if (!email || email.trim() === "") {
        return res.status(400).json({ status: "0", message: "Doctor email is required" });
      }
      if (!phone || phone.trim() === "") {
        return res.status(400).json({ status: "0", message: "Doctor phone is required" });
      }
      if (!qualification || qualification.length === 0) {
        return res.status(400).json({ status: "0", message: "Doctor qualification is required" });
      }
      if (!appointmentPrice) {
        return res.status(400).json({ status: "0", message: "Doctor prices are required" });
      }
      if (!specialist || specialist.length === 0) {
        return res.status(400).json({ status: "0", message: "Doctor specialization is required" });
      }
      if (!department) {
        return res.status(400).json({ status: "0", message: "Doctor department is required" });
      }
      if (!hospital_id) {
        return res.status(400).json({ status: "0", message: "Hospital ID is required" });
      }

      qualificationIds = normalizeIds(qualification);
      const validQualifications = await Qualification.find({ _id: { $in: qualificationIds } });
      if (validQualifications.length !== [...new Set(qualificationIds.map(id => id.toString()))].length) {
        return res.status(400).json({ status: "0", message: "Some qualification(s) not found" });
      }

      specializationIds = normalizeIds(specialist);
      const validSpecializations = await Specialization.find({ _id: { $in: specializationIds } });
      if (validSpecializations.length !== specializationIds.length) {
        return res.status(400).json({ status: "0", message: "Invalid specialization(s) provided" });
      }
      validDepartment = await Department.findById(new mongoose.Types.ObjectId(department));
      if (!validDepartment) {
        return res.status(400).json({ status: "0", message: "Invalid department provided" });
      }
    }


    if (role === 'patient') {
      if (!name || name.trim() === "") {
        return res.status(400).json({ status: "0", message: "Patient name is required" });
      }
      // if (!phone || phone.trim() === "") {
      //   return res.status(400).json({ status: "0", message: "Patient phone is required" });
      // }
      if (!dob) {
        return res.status(400).json({ status: "0", message: "Patient date of birth is required" });
      }
      if (!gender) {
        return res.status(400).json({ status: "0", message: "Patient gender is required" });
      }
      // if (!doctor_id) {
      //   return res.status(400).json({ status: "0", message: "Doctor ID is required for patient" });
      // }
      if (!relation) {
        return res.status(400).json({ status: "0", message: "Patient relation is required" });
      }

    }


    if (role === 'nurse') {
      if (!code || code.trim() === "") {
        return res.status(400).json({ status: "0", message: "Nurse code is required" });
      }
      const existingNurse = await User.findOne({
    code: code.trim(),
    hospital_id: hospital_id
  });

  if (existingNurse) {
    return res.status(400).json({
      status: "0",
      message: "Nurse code already exists in this hospital"
    });
  }

      if (!name || name.trim() === "") {
        return res.status(400).json({ status: "0", message: "Nurse name is required" });
      }
      if (!email || email.trim() === "") {
        return res.status(400).json({ status: "0", message: "Nurse email is required" });
      }
      if (!phone || phone.trim() === "") {
        return res.status(400).json({ status: "0", message: "Nurse phone is required" });
      }
      if (!experience) {
        return res.status(400).json({ status: "0", message: "Nurse experience is required" });
      }
      if (!department) {
        return res.status(400).json({ status: "0", message: "Nurse department is required" });
      }
      if (!address) {
        return res.status(400).json({ status: "0", message: "Nurse address is required" });
      }
      if (!hospital_id) {
        return res.status(400).json({ status: "0", message: "Hospital ID is required" });
      }
      qualificationIds = normalizeIds(qualification);
      const validQualifications = await Qualification.find({ _id: { $in: qualificationIds } });
      if (validQualifications.length !== [...new Set(qualificationIds.map(id => id.toString()))].length) {
        return res.status(400).json({ status: "0", message: "Some qualification(s) not found" });
      }
      validNurseDepartment = await Department.findById(new mongoose.Types.ObjectId(department));
      if (!validNurseDepartment) {
        return res.status(400).json({ status: "0", message: "Invalid department for nurse" });
      }
    }


    let plainPassword = "12345678";

    if (role === 'patient') {
      code = await getNextCode();
    }
    const hashedPassword = await bcrypt.hash(plainPassword, 10);
    //let logoPath = null;
    // if (role !== 'patient') {
    //   logoPath = req.file ? `/uploads/doctor_certificate/${req.file.filename}` : null;
    // }
    let filePath = null;
    if (req.file) {
      // Patient, doctor, nurse sab ke liye
      if (role === 'doctor' || role === 'nurse') {
        filePath = `/uploads/doctor_certificate/${req.file.filename}`;
      } else if (role === 'patient') {
        filePath = `/uploads/patient_files/${req.file.filename}`;
      }
    }
    const newUser = new User({
      code,
      role,
      name,
      email,
      phone,
      password: hashedPassword,
      gender,
      dob,
      bloodGroup,
      hospital_id,
      age,
      certificate: filePath,
      // Doctor
      qualification: role === "doctor" ? qualificationIds : role === "nurse" ? qualificationIds : undefined,
      specialization: role === "doctor" ? specializationIds : undefined,
      department: role === "doctor" ? validDepartment._id
        : role === "nurse" ? validNurseDepartment._id
          : undefined,
      description: role === "doctor" ? description : undefined,
      appointmentPrice: role === "doctor" ? appointmentPrice : undefined,
      consultationPrice: role === "doctor" ? consultationPrice : undefined,

      location: role === "doctor" ? location : undefined,
      certificateUpload: role === "doctor" ? certificateUpload : undefined,
      createdBy,
      // Nurse
      experience: role === "nurse" ? experience : undefined,
      address: address ? address : undefined,

      // Patient
      doctor_id: doctor_id ? doctor_id : undefined,//role === "patient" ? doctor_id : undefined,
      relation: role === "patient" ? relation : undefined,
      patientWeight: role === "patient" ? patientWeight : undefined,
      additionalNotes: role === "patient" ? additionalNotes : undefined
    });

    await newUser.save();

    const subject = 'Your Account Has Been Created on ECare';
    const text = `Hi ${name},\n\nYour login credentials:\nEmail: ${email}\nPassword: ${plainPassword}`;
    const html = `
      <p>Hi <strong>${name}</strong>,</p>
      <p>Your account has been created by admin on <strong>ECare</strong>.</p>
      <p><strong>Login credentials:</strong></p>
      <ul>
        <li>Email: ${email}</li>
        <li>Password: ${plainPassword}</li>
      </ul>
      <p>Please change your password after first login.</p>
    `;

    if (role !== "patient") {
      sendEmail(email, null, subject, text, html);
    }


    res.status(200).json({ success: true, message: "User registered successfully", id: newUser._id, data: newUser });


  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }

}

exports.login = async (req, res) => {
  const { emailOrPhone, password,fcmToken } = req.body;

  try {
    if (!emailOrPhone || !password) {
      return res.status(400).json({
        success: false,
        message: "Email/Phone and password are required",
      });
    }

    // 1️⃣ Find user by email or phone
    const users = await User.find({
      $or: [{ email: emailOrPhone }, { phone: emailOrPhone }],
    });

    if (!users || users.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    // 2️⃣ Match password for all matching users
    const matchedUsers = [];
    for (const user of users) {
      const isMatch = await bcrypt.compare(password, user.password);
      if (isMatch) matchedUsers.push(user);
    }

    if (matchedUsers.length === 0) {
      return res.status(400).json({ success: false, message: "Invalid credentials" });
    }

    // 3️⃣ Filter only active users
    const activeMatchedUsers = matchedUsers.filter(u => u.isActive);

    if (activeMatchedUsers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    // 4️⃣ If patient role has multiple users, return list for selection
    if (
      activeMatchedUsers[0].role === "patient" &&
      activeMatchedUsers.length > 1
    ) {
      return res.status(200).json({
        success: true,
        multiplePatients: activeMatchedUsers.map((u) => ({
          id: u._id,
          name: u.name,
          email: u.email,
          phone: u.phone,
        })),
      });
    }

    // 5️⃣ Single active user scenario
    const user = activeMatchedUsers[0];
        if (fcmToken) {
      if (!Array.isArray(user.fcmTokens)) user.fcmTokens = [];
      if (!user.fcmTokens.includes(fcmToken)) {
        user.fcmTokens.push(fcmToken);
        await user.save();
      }
    }
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET_KEY
    );

    const baseUrl = process.env.BASE_URL;
    const fullImageUrl = user.certificate ? `${baseUrl}${user.certificate}` : null;

      const userData = user.toObject();
    delete userData.password;

    return res.status(200).json({
      success: true,
      token,
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      data: {
        ...userData,
        certificate: fullImageUrl,
      },
      certificate: fullImageUrl,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.deleteAccount = async (req, res) => {
  try {
    const { emailOrPhone } = req.body;

    if (!emailOrPhone) {
      return res.status(400).json({
        success: false,
        message: "Email or phone is required",
      });
    }
    const user = await User.findOne({
      $or: [{ email: emailOrPhone }, { phone: emailOrPhone }],
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "User not found",
      });
    }
    if(!user.isActive){
 return res.status(400).json({
        success: false,
        message: "Invalid request",
      });
    }

    user.isActive = !user.isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Account deleted successfully",
    
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};
// exports.login = async (req, res) => {
//   const { emailOrPhone, password } = req.body;

//   try {
//     if (!emailOrPhone || !password) {
//       return res.status(400).json({ success: false, message: 'Email/Phone and password are required' });
//     }

//     const users = await User.find({
//       $or: [{ email: emailOrPhone }, { phone: emailOrPhone }]
//     });

//     if (!users || users.length === 0) {
//       return res.status(400).json({ success: false, message: 'Invalid credentials' });
//     }

//     // Check password for all matching users
//     const matchedUsers = [];
//     for (const user of users) {
//       const isMatch = await bcrypt.compare(password, user.password);
//       if (isMatch) matchedUsers.push(user);
//     }

//     if (matchedUsers.length === 0) {
//       return res.status(400).json({ success: false, message: 'Invalid credentials' });
//     }

//     // If patient role has multiple users, return list for selection
//     if (matchedUsers[0].role === 'patient' && matchedUsers.length > 1) {
//       return res.status(200).json({
//         success: true,
//         multiplePatients: matchedUsers.map(u => ({
//           id: u._id,
//           name: u.name,
//           email: u.email,
//           phone: u.phone,
//         })),
//       });
//     }

//     // Single user scenario
//     const user = matchedUsers[0];
//     const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET_KEY);

//      const baseUrl = process.env.BASE_URL;
//     const fullImageUrl = user.certificate
//       ? `${baseUrl}${user.certificate}`
//       : null;

//     res.status(200).json({
//       success: true,
//       token,
//       id: user._id,
//       name: user.name,
//       email: user.email,
//       role: user.role,
//       phone: user.phone,
//       data: {
//         ...user.toObject(),
//         certificate: fullImageUrl,
//       },
//       certificate: fullImageUrl
//     });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ success: false, message: 'Server error' });
//   }
// };


exports.editDoctorProfile = async (req, res) => {
  try {


    if (!req.body) {
      return res.status(400).json({ status: "0", message: "Request body is empty. Please provide required field(s)." });
    }

    const { doctorId, name, qualification, specialist, appointmentPrice, consultationPrice, phone } = req.body;
    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({ success: false, message: "Invalid doctor ID" });
    }

    const doctor = await User.findOne({ _id: doctorId, role: 'doctor' });
    if (!doctor || doctor.role !== "doctor") {
      return res.status(404).json({ success: false, message: "Doctor not found" });
    }

    if (phone) {
      if (phone !== doctor.phone) {
        const existingPhone = await User.findOne({ phone });
        if (existingPhone) {
          return res.status(400).json({ success: false, message: "Phone number already registered" });
        }
        doctor.phone = phone;
      }
    }


    if (qualification && qualification.length > 0) {
      const qualificationIds = normalizeIds(qualification);
      const validQualifications = await Qualification.find({ _id: { $in: qualificationIds } });
      if (validQualifications.length !== qualificationIds.length) {
        return res.status(400).json({ success: false, message: "Some qualification(s) not found" });
      }
      doctor.qualification = qualificationIds;
    }

    if (specialist && specialist.length > 0) {
      const specializationIds = normalizeIds(specialist);
      const validSpecializations = await Specialization.find({ _id: { $in: specializationIds } });
      if (validSpecializations.length !== specializationIds.length) {
        return res.status(400).json({ success: false, message: "Invalid specialization(s) provided" });
      }
      doctor.specialization = specializationIds;
    }

    if (appointmentPrice !== undefined) doctor.appointmentPrice = appointmentPrice;
    if (consultationPrice !== undefined) doctor.consultationPrice = consultationPrice;
    doctor.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
    doctor.updatedBy = req.userId;
    doctor.name = name || doctor.name;

    await doctor.save();

    res.status(200).json({ success: true, message: "Doctor updated successfully", data: doctor });

  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateAllUser = async (req, res) => {
  try {
    console.log("Update request:", req.body);

    const {
      id,  // user id from body
      code,
      role,
      name,
      email,
      phone,
      gender,
      dob,
      bloodGroup,
      hospital_id,
      qualification,
      description,
      appointmentPrice,
      consultationPrice,
      specialist,
      department,
      location,
      certificateUpload,
      experience,
      address,
      doctor_id,
      relation,
      patientWeight,
      additionalNotes,
      age
    } = req.body;

    if (!id) {
      return res.status(400).json({ status: "0", message: "User ID is required" });
    }

    let user = await User.findById(id);
    if (!user) {
      return res.status(404).json({ status: "0", message: "User not found" });
    }

    // Check duplicate email (if changed)
    if (email && email !== user.email) {
      const existing = await User.findOne({ email });
      if (existing) {
        return res.status(400).json({ success: false, message: "Email already registered" });
      }
      user.email = email;
    }

    // Check duplicate phone (if changed)
    if (phone && phone !== user.phone) {
      const existingPhone = await User.findOne({ phone });
      if (existingPhone) {
        return res.status(400).json({ success: false, message: "Phone number already registered" });
      }
      user.phone = phone;
    }

    let qualificationIds = [];
    let specializationIds = [];
    let validDepartment;
    let validNurseDepartment;

    /** ----------------- Doctor Update ----------------- **/
    if (role === 'doctor') {
      if (!code) return res.status(400).json({ status: "0", message: "Doctor code is required" });
      if (!name) return res.status(400).json({ status: "0", message: "Doctor name is required" });
      if (!email) return res.status(400).json({ status: "0", message: "Doctor email is required" });
      if (!phone) return res.status(400).json({ status: "0", message: "Doctor phone is required" });
      if (!qualification || qualification.length === 0) return res.status(400).json({ status: "0", message: "Doctor qualification is required" });
      if (!appointmentPrice) return res.status(400).json({ status: "0", message: "Doctor prices are required" });
      if (!specialist || specialist.length === 0) return res.status(400).json({ status: "0", message: "Doctor specialization is required" });
      if (!department) return res.status(400).json({ status: "0", message: "Doctor department is required" });
      if (!hospital_id) return res.status(400).json({ status: "0", message: "Hospital ID is required" });

      qualificationIds = normalizeIds(qualification);
      const validQualifications = await Qualification.find({ _id: { $in: qualificationIds } });
      if (validQualifications.length !== qualificationIds.length) {
        return res.status(400).json({ status: "0", message: "Some qualification(s) not found" });
      }

      specializationIds = normalizeIds(specialist);
      const validSpecializations = await Specialization.find({ _id: { $in: specializationIds } });
      if (validSpecializations.length !== specializationIds.length) {
        return res.status(400).json({ status: "0", message: "Invalid specialization(s) provided" });
      }

      validDepartment = await Department.findById(department);
      if (!validDepartment) {
        return res.status(400).json({ status: "0", message: "Invalid department provided" });
      }

      // update doctor fields
      Object.assign(user, {
        code,
        name,
        gender,
        dob,
        bloodGroup,
        hospital_id,
        qualification: qualificationIds,
        specialization: specializationIds,
        department: validDepartment._id,
        description,
        appointmentPrice,
        consultationPrice,
        location,
        certificateUpload,
        age,
        certificate: req.file ? `/uploads/doctor_certificate/${req.file.filename}` : user.certificate
      });
    }

    /** ----------------- Nurse Update ----------------- **/
    if (role === 'nurse') {
      if (!code) return res.status(400).json({ status: "0", message: "Nurse code is required" });
      if (!name) return res.status(400).json({ status: "0", message: "Nurse name is required" });
      if (!email) return res.status(400).json({ status: "0", message: "Nurse email is required" });
      if (!phone) return res.status(400).json({ status: "0", message: "Nurse phone is required" });
      if (!experience) return res.status(400).json({ status: "0", message: "Nurse experience is required" });
      if (!department) return res.status(400).json({ status: "0", message: "Nurse department is required" });
      if (!address) return res.status(400).json({ status: "0", message: "Nurse address is required" });
      if (!hospital_id) return res.status(400).json({ status: "0", message: "Hospital ID is required" });

      qualificationIds = normalizeIds(qualification);
      const validQualifications = await Qualification.find({ _id: { $in: qualificationIds } });
      if (validQualifications.length !== qualificationIds.length) {
        return res.status(400).json({ status: "0", message: "Some qualification(s) not found" });
      }

      validNurseDepartment = await Department.findById(department);
      if (!validNurseDepartment) {
        return res.status(400).json({ status: "0", message: "Invalid department for nurse" });
      }

      // update nurse fields
      Object.assign(user, {
        code,
        name,
        gender,
        dob,
        hospital_id,
        qualification: qualificationIds,
        department: validNurseDepartment._id,
        experience,
        address,
        age,
        certificate: req.file ? `/uploads/doctor_certificate/${req.file.filename}` : user.certificate
      });
    }

    /** ----------------- Patient Update ----------------- **/
    if (role === 'patient') {
      if (!name) return res.status(400).json({ status: "0", message: "Patient name is required" });
      if (!phone) return res.status(400).json({ status: "0", message: "Patient phone is required" });
      if (!dob) return res.status(400).json({ status: "0", message: "Patient date of birth is required" });
      if (!gender) return res.status(400).json({ status: "0", message: "Patient gender is required" });
      if (!relation) return res.status(400).json({ status: "0", message: "Patient relation is required" });

      // update patient fields
      Object.assign(user, {
        name,
        phone,
        dob,
        gender,
        relation,
        doctor_id,
        patientWeight,
        additionalNotes,
        age
      });
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: user
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};




exports.showSlotBasedonDoctor = async (req, res) => {
  try {

    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty.Please provide require field(s)."
      })
    }

    const { doctor_id } = req.body;

    if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid doctor_id format"
      })
    }

    const exitsUser = await User.findOne({
      _id: doctor_id,
      role: 'doctor'
    });

    if (!exitsUser) {
      return res.status(400).json({
        status: "0",
        message: "Doctor not found"
      })
    }

    const existsSlot = (await DoctorSchedule.find({ doctor_id: doctor_id })
      .populate({ path: 'hospital_id', select: 'hospital_name' })
      .populate({ path: 'doctor_id', select: 'name qualification specialist department appointmentPrice consultationPrice' }));

    if (existsSlot.length === 0) {
      return res.status(400).json({
        status: "0",
        message: "Doctor slot not availble"
      })
    }

    const finalResponse = existsSlot.map(res => {
      const slotsObjs = res.toObject();
      return {
        ...slotsObjs,
        hospital_id: slotsObjs.hospital_id?._id || '',
        hospital_name: slotsObjs.hospital_id?.hospital_name || '',
        doctor_id: slotsObjs.doctor_id?._id || '',
        doctor_name: slotsObjs.doctor_id?.name || '',
        doctor_qualification: slotsObjs.doctor_id?.qualification || '',
        doctor_specialist: slotsObjs.doctor_id?.specialist || '',
        doctor_department: slotsObjs.doctor_id?.department || '',
        doctor_consultationPrice: slotsObjs.doctor_id?.consultationPrice || '',
        doctor_appointmentPrice: slotsObjs.doctor_id?.appointmentPrice || '',
      }
    })

    return res.status(200).json({
      status: "1",
      message: "Doctor slot fetch successfully",
      data: finalResponse
    })

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.getAllPatientAppointment = async (req, res) => {
  try {
    const userId = req.userId;
    const role = req.role; // patient, doctor, nurse, hospital, admin
    const { appointmentDate, page = 1, limit = 10 } = req.query;

    const pageNumber = parseInt(page) || 1;
    const limitNumber = parseInt(limit) || 10;
    const skip = (pageNumber - 1) * limitNumber;

    let filter = {};

    if (role === "patient") {
      filter.patient_id = userId;
      if (appointmentDate) filter.appointmentDate = appointmentDate;

    } else if (role === "doctor") {
      filter.doctor_id = userId;
      if (appointmentDate) filter.appointmentDate = appointmentDate;

    } else if (role === "nurse") {
      const nurse = await User.findById(userId);
      if (!nurse) return res.status(404).json({ status: "0", message: "Nurse not found" });

      const hospitalId = nurse.hospital_id;
      const doctorsInHospital = await User.find({ role: "doctor", hospital_id: hospitalId }).select("_id");
      const doctorIds = doctorsInHospital.map(d => d._id);

      if (doctorIds.length === 0) {
        return res.status(404).json({ status: "0", message: "No doctors found in nurse's hospital" });
      }

      filter.doctor_id = { $in: doctorIds };
      if (appointmentDate) filter.appointmentDate = appointmentDate;

    } else if (role === "hospital") {
      const hospital = await User.findById(userId);
      if (!hospital) return res.status(404).json({ status: "0", message: "Hospital not found" });

      const hospitalId = hospital.hospital_id;
      const doctorsInHospital = await User.find({ role: "doctor", hospital_id: hospitalId }).select("_id");
      const doctorIds = doctorsInHospital.map(d => d._id);

      if (doctorIds.length === 0) {
        return res.status(404).json({ status: "0", message: "No doctors found in this hospital" });
      }

      filter.doctor_id = { $in: doctorIds };
      if (appointmentDate) filter.appointmentDate = appointmentDate;
    }
    // Admin: no filter, fetch all appointments

    const totalAppointments = await Appointment.countDocuments(filter);

    const getAppointments = await Appointment.find(filter)
      .populate({
        path: "doctor_id",
        select:
          "name email phone role qualification specialization consultationPrice appointmentPrice department hospital_id",
        populate: [
          { path: "specialization", select: "name" },
          { path: "qualification", select: "name" },
          { path: "department", select: "department_name" },
          { path: "hospital_id", select: "hospital_name" },
        ],
      })
      .populate("patient_id", "name email phone code relation age dob bloodGroup gender")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNumber);

    if (!getAppointments.length) {
      return res.status(404).json({ status: "0", message: "Appointments not found" });
    }

    const getAppointmentList = getAppointments.map((app) => {
      const doctor = app.doctor_id;
      return {
        ...app.toObject(),
        doctor_id: doctor
          ? {
            ...doctor.toObject(),
            specialization: doctor.specialization?.map((s) => s.name) || [],
            qualification: doctor.qualification?.map((q) => q.name) || [],
            department: doctor.department?.name || null,
            hospitalName: doctor.hospital_id?.hospital_name || null,
          }
          : null,
      };
    });

    return res.status(200).json({
      status: "1",
      message: "Appointment(s) fetched successfully",
      total: totalAppointments,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(totalAppointments / limitNumber),
      data: getAppointmentList,
    });
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};


// exports.getAllPatientAppointment = async (req, res) => {
//   try {
//     const id = req.userId;
//     const role = req.role;
//     const { appointmentDate, page = 1, limit = 10 } = req.query;

//     const pageNumber = parseInt(page) || 1;
//     const limitNumber = parseInt(limit) || 10;
//     const skip = (pageNumber - 1) * limitNumber;

//     let filter = {};

//     if (role === "patient") {
//       // 🔹 Patient ke liye patient_id fix hoga
//       filter.patient_id = id;
//       if (appointmentDate) {
//         filter.appointmentDate = appointmentDate;
//       }
//     } else {
//       // 🔹 Doctor/Nurse/Admin ke liye sirf date filter (optional)
//       if (appointmentDate) {
//         filter.appointmentDate = appointmentDate;
//       }
//     }

//     // total count (for pagination metadata)
//     const totalAppointments = await Appointment.countDocuments(filter);

//     const getAppointments = await Appointment.find(filter)
//       .populate({
//         path: "doctor_id",
//         select:
//           "name email phone role qualification specialization consultationPrice appointmentPrice department",
//         populate: [
//           { path: "specialization", select: "name" },
//           { path: "qualification", select: "name" },
//           { path: "department", select: "name" },
//         ],
//       })
//       .populate("patient_id", "name email phone code relation age dob bloodGroup gender")
//       .sort({ createdAt: -1 })
//       .skip(skip)
//       .limit(limitNumber);

//     if (!getAppointments.length) {
//       return res.status(404).json({
//         status: "0",
//         message: "Appointment not found",
//       });
//     }

//     const getAppointmentList = getAppointments.map((app) => {
//       const doctor = app.doctor_id;
//       return {
//         ...app.toObject(),
//         doctor_id: doctor
//           ? {
//             ...doctor.toObject(),
//             specialization: doctor.specialization?.map((s) => s.name) || [],
//             qualification: doctor.qualification?.map((q) => q.name) || [],
//             department: doctor.department?.name || null,
//           }
//           : null,
//       };
//     });

//     return res.status(200).json({
//       status: "1",
//       message: "Appointment(s) fetched successfully",
//       total: totalAppointments,
//       page: pageNumber,
//       limit: limitNumber,
//       totalPages: Math.ceil(totalAppointments / limitNumber),
//       data: getAppointmentList,
//     });
//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message,
//     });
//   }
// };


exports.checkbookAppointmentForPatient = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty. Please provide required field(s)"
      });
    }

    const patient_id = req.userId;
    const { date } = req.body;

    if (!date) {
      return res.status(400).json({
        status: "0",
        message: "Please provide date in valid form"
      });
    }

    // Find patient with assigned doctor
    const fetchPatient = await User.findOne({ _id: patient_id, role: 'patient' });

    if (!fetchPatient) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found"
      });
    }

    if (!fetchPatient.doctor_id) {
      return res.status(400).json({
        status: "0",
        message: "Doctor is not assigned to this patient"
      });
    }

    // Convert date to day name
    const dayName = moment(date, "YYYY-MM-DD").tz("Asia/Kolkata").format("dddd");

    // Fetch schedule of only the assigned doctor
    const schedules = await DoctorSchedule.find({
      day_of_week: dayName,
      doctor_id: fetchPatient.doctor_id
    })
      .populate("doctor_id", "name email phone role qualification specialist consultationPrice appointmentPrice department")
      .populate("hospital_id", "name address");

    if (!schedules.length) {
      return res.status(400).json({
        status: "0",
        message: "Doctor not available"
      })
    }

    return res.status(200).json({
      status: "1",
      message: "Doctor schedule fetched successfully",
      data: schedules
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};

exports.getPatientDoctorAndHospitalDoctors = async (req, res) => {
  try {
    const patientId = req.userId;

    const patient = await User.findOne({ _id: patientId, role: "patient", isActive: true })
      .populate({
        path: "doctor_id",
        select: "name email phone specialization qualification department hospital_id certificate",
        populate: [
          { path: "specialization", select: "name" },
          { path: "qualification", select: "name" },
          { path: "department", select: "department_name" }
        ]
      })
      .populate({
        path: "createdBy",
        select: "name email role hospital_id"
      });

    if (!patient) {
      return res.status(404).json({ status: 0, message: "Patient not found" });
    }

    let hospitalId;

    if (patient.doctor_id) {
      hospitalId = patient.doctor_id.hospital_id;
    } else if (patient.createdBy && patient.createdBy.role === "nurse") {

      hospitalId = patient.createdBy.hospital_id;
    }

    if (!hospitalId) {
      return res.status(404).json({ status: 0, message: "Hospital not found for this patient" });
    }

    const hospitalDoctors = await User.find({
      hospital_id: hospitalId,
      role: "doctor",
      isActive: true
    })
      .populate("specialization", "name")
      .populate("qualification", "name")
      .populate("department", "department_name")
      .select("name email phone specialization qualification department appointmentPrice certificate");

     const BASE_URL = process.env.BASE_URL;

    const doctorlist = hospitalDoctors.map(doc => ({
      ...doc.toObject(),
      specialization: doc.specialization?.map(s => s.name) || [],
      qualification: doc.qualification?.map(q => q.name) || [],
      department: doc.department?.department_name || null,
       certificate: doc.certificate
          ? `${BASE_URL}${doc.certificate.replace(/^\/+/, "")}`
          : null,
    }));

    return res.status(200).json({
      status: 1,
      message: "Patient doctor and hospital doctors fetched successfully",
      data: doctorlist
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: 0, message: err.message });
  }
};



// exports.getPatientDoctorAndHospitalDoctors = async (req, res) => {
//   try {
//     const patientId = req.userId;

//     const patient = await User.findOne({ _id: patientId, role: "patient", isActive: true })
//       .populate({
//         path: "doctor_id",
//         select: "name email phone specialization qualification department hospital_id",
//         populate: [
//           { path: "specialization", select: "name" },
//           { path: "qualification", select: "name" },
//           { path: "department", select: "department_name" }
//         ]
//       });

//     if (!patient) {
//       return res.status(404).json({ status: 0, message: "Patient not found" });
//     }

//     if (!patient.doctor_id) {
//       return res.status(404).json({ status: 0, message: "No doctor assigned to this patient" });
//     }

//     const assignedDoctor = patient.doctor_id;
//     const hospitalId = assignedDoctor.hospital_id;

//     if (!hospitalId) {
//       return res.status(404).json({ status: 0, message: "Doctor is not linked to any hospital" });
//     }

//     const hospitalDoctors = await User.find({
//       hospital_id: hospitalId,
//       role: "doctor",
//       isActive: true
//     })
//       .populate("specialization", "name")
//       .populate("qualification", "name")
//       .populate("department", "department_name")
//       .select("name email phone specialization qualification department appointmentPrice");

//     const doctorlist = hospitalDoctors.map(doc => ({
//       ...doc.toObject(),
//       specialization: doc.specialization?.map(s => s.name) || [],
//       qualification: doc.qualification?.map(q => q.name) || [],
//       department: doc.department?.department_name || null
//     }));

//     return res.status(200).json({
//       status: 1,
//       message: "Patient doctor and hospital doctors fetched successfully",
//       data: doctorlist

//     });

//   } catch (err) {
//     console.error(err);
//     return res.status(500).json({ status: 0, message: err.message });
//   }
// };
exports.getConsultedDoctorsWithLastAppointment = async (req, res) => {
  try {
    let patient_id;

    // Role check
    if (req.role === 'patient') {
      patient_id = req.userId;
    } else {
      patient_id = req.body.patient_id;
    }

    if (!patient_id) {
      return res.status(400).json({
        status: "0",
        message: "patient_id is required",
      });
    }

    const doctors = await Appointment.aggregate([
      {
        $match: { patient_id: new mongoose.Types.ObjectId(patient_id) }
      },
      // Group by doctor_id to get last appointment date
      {
        $group: {
          _id: "$doctor_id",
          lastAppointmentDate: { $max: "$appointmentDate" },
        },
      },
      // Lookup doctor details
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "doctorDetails",
        },
      },
      { $unwind: "$doctorDetails" },
      // Lookup specialization names
      {
        $lookup: {
          from: "specializations", // collection name
          localField: "doctorDetails.specialization",
          foreignField: "_id",
          as: "specializationDetails",
        },
      },
      // Lookup qualification names
      {
        $lookup: {
          from: "qualifications", // collection name
          localField: "doctorDetails.qualification",
          foreignField: "_id",
          as: "qualificationDetails",
        },
      },
      {
        $project: {
          _id: 0,
          doctor_id: "$_id",
          lastAppointmentDate: 1,
          name: "$doctorDetails.name",
          email: "$doctorDetails.email",
          specialization: "$specializationDetails.name", // array of names
          qualification: "$qualificationDetails.name",   // array of names
        },
      },
      { $sort: { lastAppointmentDate: -1 } },
    ]);

    if (!doctors || doctors.length === 0) {
      return res.status(404).json({
        status: "0",
        message: "No consulted doctors found",
      });
    }

    return res.status(200).json({
      status: "1",
      message: "Unique consulted doctors with last appointment fetched",
      data: doctors,
    });
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};

// exports.fetchPatientDetails = async (req, res) => {
//   try {

//     if (!req.body) {
//       return res.status(400).json({
//         status: "0",
//         message: "Request body is empty.Please provide required field(s)"
//       })
//     }

//     const { patient_id } = req.body;

//     const exitsPatient = await User.findOne({ _id: patient_id, }).select("-password")
//     .populate("hospital_id", "hospital_name").populate("department","department_name")
//     .populate('specialization',"name")
//     .populate("qualification", "name");

//     if (!exitsPatient) {
//       return res.status(400).json({
//         status: "0",
//         message: "Patient not found"
//       })
//     }

//     return res.status(200).json({
//       status: "1",
//       message: "Patient details fetch successfully",
//       ...exitsPatient.toObject()
//     })

//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     })
//   }
// }

exports.fetchPatientDetails = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty. Please provide required field(s)",
      });
    }

    const { patient_id } = req.body;
    const baseUrl = `${req.protocol}://${req.get("host")}`;

    const exitsPatient = await User.findOne({ _id: patient_id })
      .select("-password")
      .populate("hospital_id", "hospital_name")
      .populate("department", "department_name")
      .populate("specialization", "name")
      .populate("qualification", "name");

    if (!exitsPatient) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found",
      });
    }

    const patientObj = exitsPatient.toObject();

    if (Array.isArray(patientObj.qualification)) {
      patientObj.qualification = patientObj.qualification.map(q => q.name);
    }

    if (Array.isArray(patientObj.specialization)) {
      patientObj.specialization = patientObj.specialization.map(s => s.name);
    }


    if (patientObj.certificate) {
      patientObj.certificate = `${baseUrl}${patientObj.certificate}`;
    }

    return res.status(200).json({
      status: "1",
      message: "Patient details fetch successfully",
      ...patientObj,
    });
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};

exports.listOfAllPatientBasedOnNumber = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty.Please provide required field(s)",
      })
    }
    const { phone } = req.body;

    if (!phone) {
      return res.status(400).json({
        status: "0",
        message: "Please provide required field(s)",
        data: exitsPatient
      })
    }

    const exitsPatient = await User.find({ role: "patient", phone: phone }).sort({ createdAt: -1 }).select("-password");

    if (exitsPatient.length === 0) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found",
        data: exitsPatient
      })
    }

    return res.status(200).json({
      status: "1",
      message: "Patient list fetch successfully",
      data: exitsPatient
    })

  } catch (error) {

    return res.status(500).json({
      status: "0",
      message: error.message,

    })
  }
}

exports.generatePatientToken = async (req, res) => {
  const { patientId,fcmToken } = req.body;

  try {
    if (!patientId) {
      return res.status(400).json({ success: false, message: "Patient ID is required" });
    }

    const patient = await User.findById(patientId);
    if (!patient || patient.role !== "patient") {
      return res.status(404).json({ success: false, message: "Patient not found" });
    }


    const token = jwt.sign(
      { userId: patient._id, role: patient.role },
      process.env.JWT_SECRET_KEY
    );
    // const token = jwt.sign(
    //   { userId: patient._id, role: patient.role },
    //   process.env.JWT_SECRET_KEY,
    //   { expiresIn: "1h" } // optional expiry
    // );

     if (fcmToken) {
      if (!Array.isArray(user.fcmTokens)) user.fcmTokens = [];
      if (!patient.fcmTokens.includes(fcmToken)) {
        patient.fcmTokens.push(fcmToken);
        await patient.patient();
      }
    }

    res.status(200).json({
      success: true,
      token,
      id: patient._id,
      name: patient.name,
      phone: patient.phone,
      role: patient.role,
      email: patient.email,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error" });
  }
};

exports.changePassword = async (req, res) => {
  try {
    if(!req.body){
      return res.status(400).json({
        status:"0",
        message:"Request body is empty.Please provide required field(s)"
      })
    }
    const userId = req.userId;
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ status: "0", message: "All fields are required." });
    }

    const user = await User.findById({_id:userId});
    if (!user) return res.status(400).json({ status: "0", message: "User not found." });

    // Check old password
    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) return res.status(400).json({ status: "0", message: "Old password is incorrect." });

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    await user.save();

    return res.status(200).json({ status: "1", message: "Password changed successfully." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: "0", message:err.message });
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: "0",
        message: "Email is required"
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        status: "0",
        message: "User not found with this email"
      });
    }

    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // 🔐 Hash OTP before saving
    const hashedOtp = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    user.resetOtp = hashedOtp;
    user.resetOtpExpire = Date.now() + 10 * 60 * 1000; // 10 minutes

    await user.save();

    // Email HTML
    const html = `
      <div style="font-family: Arial; padding: 20px;">
        <h2>Password Reset OTP</h2>
        <p>Your OTP for password reset is:</p>
        <h1 style="color:#2b6cb0;">${otp}</h1>
        <p>This OTP is valid for 10 minutes.</p>
      </div>
    `;

    await sendEmail(
      user.email,
      null,
      "Password Reset OTP - ECare",
      `Your OTP is ${otp}`,
      html
    );

    return res.status(200).json({
      status: "1",
      message: "OTP sent successfully to your email"
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({
      status: "0",
      message: err.message
    });
  }
};

exports.verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        status: "0",
        message: "Email and OTP required"
      });
    }

    const user = await User.findOne({ email });

    if (!user || !user.resetOtp) {
      return res.status(400).json({
        status: "0",
        message: "Invalid request"
      });
    }

    const hashedOtp = crypto
      .createHash("sha256")
      .update(otp)
      .digest("hex");

    if (user.resetOtp !== hashedOtp) {
      return res.status(400).json({
        status: "0",
        message: "Invalid OTP"
      });
    }

    if (user.resetOtpExpire < Date.now()) {
      return res.status(400).json({
        status: "0",
        message: "OTP expired"
      });
    }

    return res.status(200).json({
      status: "1",
      message: "OTP verified successfully"
    });

  } catch (err) {
    return res.status(500).json({
      status: "0",
      message: err.message
    });
  }
};


exports.resetPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({
        status: "0",
        message: "Email and new password required"
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        status: "0",
        message: "User not found"
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);

    // Clear OTP
    user.resetOtp = undefined;
    user.resetOtpExpire = undefined;

    await user.save();

    return res.status(200).json({
      status: "1",
      message: "Password reset successful"
    });

  } catch (err) {
    return res.status(500).json({
      status: "0",
      message: err.message
    });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const role = req.role;
    let filePath = null;

    if (req.file) {
      if (role === 'doctor' || role === 'nurse') {
        filePath = `/uploads/doctor_certificate/${req.file.filename}`;
      } else if (role === 'patient') {
        filePath = `/uploads/patient_files/${req.file.filename}`;
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { certificate: filePath, updatedAt: new Date() },
      { new: true }
    );
    const baseUrl = process.env.BASE_URL;
    const fullImageUrl = filePath ? `${baseUrl}${filePath}` : null;

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: {
        ...updatedUser.toObject(),
        certificate: fullImageUrl, // send absolute URL
      },
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.sendNotification=async(req,res)=>{
  const { token, title, body } = req.body;

  try {
    await firebase.messaging().send({
      token,
      notification: { title, body },
    });
    res.status(200).send("Notification sent!");
  } catch (error) {
    console.error(error);
    res.status(500).send(error.message);
  }
}


exports.logout = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const { fcmToken } = req.body;

    if (!authHeader) {
      return res.status(400).json({
        success: false,
        message: "Authorization token required",
      });
    }

    const token = authHeader.split(" ")[1];

    // Get userId from middleware
    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Ensure arrays exist before filtering
    user.authTokens = Array.isArray(user.authTokens)
      ? user.authTokens.filter((t) => t !== token)
      : [];

    if (fcmToken) {
      user.fcmTokens = Array.isArray(user.fcmTokens)
        ? user.fcmTokens.filter((t) => t !== fcmToken)
        : [];
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};






