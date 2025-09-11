const mongoose = require('mongoose')
const User = require('../models/users/users_model')
const PrescriptionParent = require('../models/doctor/prescription_parent_model');
const PrescriptionMedicine = require('../models/doctor/prescription_medicine_model');
const HealthMetric = require('../models/patient/HealthMetric_model')
const Counter = require('../models/admin/code_genrater')
const BookAppoinment = require('../models/doctor/appoinments_model')
const moment = require('moment-timezone')
const AppointmentPrescription = require('../models/patient_nurse/appointment_prescription_model')
const LabReport = require('../models/patient_nurse/lab_reports_model')
const MedicalHistory = require('../models/patient/medical_history')
const fs = require("fs");
const path = require("path");


async function getUniqueCode(prefix, counterName) {
  const counter = await Counter.findOneAndUpdate(
    { name: counterName },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const paddedNumber = String(counter.seq).padStart(6, "0");
  return `${prefix}-${paddedNumber}`;
}

exports.uploadLabReport = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body empty. Please provide required field(s)"
      });
    }

    const { patientId, appointmentId, reportType, remarks, lab_name, reportDate } = req.body;

    if (!patientId || !reportType || !reportDate) {
      return res.status(400).json({
        status: "0",
        message: "patientId, reportType and reportDate are required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid Patient ID format"
      });
    }

    const checkPatient = await User.findOne({ _id: patientId, role: "patient" });
    if (!checkPatient) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found"
      });
    }

    let doctorId = null;
    if (appointmentId) {
      if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
        return res.status(400).json({
          status: "0",
          message: "Invalid Appointment ID"
        });
      }

      const appointment = await BookAppoinment.findById(appointmentId);
      if (!appointment) {
        return res.status(400).json({
          status: "0",
          message: "Appointment not found"
        });
      }

      doctorId = appointment.doctor_id;

      if (appointment.patient_id.toString() !== patientId) {
        return res.status(400).json({
          status: "0",
          message: "This appointment does not belong to given patient"
        });
      }
    } else {
      doctorId = req.userId || null;
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        status: "0",
        message: "At least one report file is required"
      });
    }

    const reportFiles = req.files.map(file => ({
      fileUrl: `/uploads/labReports/${file.filename}`,
      fileType: file.mimetype.includes("pdf") ? "pdf" : "image"
    }));

    const code = await getUniqueCode("LAB", "lap_reports");

    const newReport = new LabReport({
      code,
      patientId,
      appointmentId: appointmentId || null,
      doctorId,
      lab_name,
      reportDate,
      reportType,
      remarks,
      reportFiles,
      createdBy: req.userId || "system"
    });

    await newReport.save();

    return res.status(200).json({
      status: "1",
      message: "Lab report uploaded successfully",
      data: newReport
    });

  } catch (error) {
    if (req.files && req.files.length > 0) {
      req.files.forEach(file => {
        const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      });
    }
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};

// exports.uploadLabReport = async (req, res) => {
//   try {
//     if (!req.body) {
//       return res.status(400).json({
//         status: "0",
//         message: "Request body empty.Please provide required field(s)"
//       })
//     }
//     const { patientId, appointmentId, reportType, remarks, lab_name, reportDate } = req.body;

//     if (!patientId || !reportType || !reportDate) {
//       if (req.files && req.files.length > 0) {
//         req.files.forEach(file => {
//           const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//           if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//         });
//       }
//       return res.status(400).json({
//         status: "0",
//         message: "patientId , reportType and reportDate are required"
//       });
//     }

//     if (!mongoose.Types.ObjectId.isValid(patientId)) {
//       if (req.files && req.files.length > 0) {
//         req.files.forEach(file => {
//           const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//           if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//         });
//       }
//       return res.status(400).json({
//         status: "0",
//         message: "Invalid Patient ID format"
//       });
//     }

  
//     const checkPatient = await User.findOne({ _id: patientId, role: "patient" });
//     if (!checkPatient) {
//       if (req.files && req.files.length > 0) {
//         req.files.forEach(file => {
//           const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//           if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//         });
//       }
//       return res.status(400).json({
//         status: "0",
//         message: "Patient not found"
//       });
//     }

//     let doctorId = null;
//     if (appointmentId) {
//       if (req.files && req.files.length > 0) {
//         req.files.forEach(file => {
//           const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//           if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//         });
//       }
//       if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
//         if (req.files && req.files.length > 0) {
//           req.files.forEach(file => {
//             const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//             if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//           });
//         }
//         return res.status(400).json({
//           status: "0",
//           message: "Invalid Appointment ID"
//         });
//       }

//       const appointment = await BookAppoinment.findById(appointmentId);
//       if (!appointment) {
//         if (req.files && req.files.length > 0) {
//           req.files.forEach(file => {
//             const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//             if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//           });
//         }
//         return res.status(400).json({
//           status: "0",
//           message: "Appointment not found"
//         });
//       }

//       // doctor from appointment
//       doctorId = appointment.doctor_id;

//       // patient check
//       if (appointment.patient_id.toString() !== patientId) {
//         if (req.files && req.files.length > 0) {
//           req.files.forEach(file => {
//             const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//             if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//           });
//         }
//         return res.status(400).json({
//           status: "0",
//           message: "This appointment does not belong to given patient"
//         });
//       }
//     } else {
//       // doctor can be from token (if required)
//       doctorId = req.userId || null;
//     }

//     // ✅ Collect uploaded files
//     if (!req.files || req.files.length === 0) {
//       return res.status(400).json({
//         status: "0",
//         message: "At least one report file is required"
//       });
//     }

//     const reportFiles = req.files.map(file => ({
//       fileUrl: `/uploads/labReports/${file.filename}`,
//       fileType: file.mimetype.includes("pdf") ? "pdf" : "image"
//     }));

//     const code = await getUniqueCode('LAB', 'lap_reports')
//     const newReport = new LabReport({
//       code,
//       patientId,
//       appointmentId: appointmentId || null,
//       doctorId,
//       lab_name,
//       reportDate,
//       reportType,
//       remarks,
//       reportFiles,
//       createdBy: req.userId || "system"
//     });

//     await newReport.save();

//     return res.status(200).json({
//       status: "1",
//       message: "Lab report uploaded successfully",
//       data: newReport
//     });

//   } catch (error) {
//     if (req.files && req.files.length > 0) {
//       req.files.forEach(file => {
//         const filePath = path.join(__dirname, "../uploads/labReports", file.filename);
//         if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
//       });
//     }
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     });
//   }
// };

exports.addMedicalHistory = async (req, res) => {
  try {
    let patientId;

    if (req.role === "patient") {
      patientId = req.userId || req.user._id;
    } else {
      patientId = req.body.patient_id;
    }

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: "Patient ID is required"
      });
    }

    const exitsUser = await User.findOne({ _id: patientId, role: 'patient' });
    if (!exitsUser) {
      return res.status(400).json({
        success: false,
        message: "Patient not exits"
      });
    }

    // ---------------- VALIDATION ----------------
    const { sectionOne } = req.body;

    if (sectionOne) {
      if (sectionOne.pregnant && !["Yes", "No", "Not applicable"].includes(sectionOne.pregnant)) {
        return res.status(400).json({ success: false, message: "Invalid value for pregnant" });
      }

      if (sectionOne.tobacco && !["Yes", "No"].includes(sectionOne.tobacco)) {
        return res.status(400).json({ success: false, message: "Invalid value for tobacco" });
      }

      if (sectionOne.allergies && !["Yes", "No"].includes(sectionOne.allergies)) {
        return res.status(400).json({ success: false, message: "Invalid value for allergies" });
      }
    }


    // ---------------- END VALIDATION ----------------

    const code = await getUniqueCode("MH", "medical_history");

    const medicalHistory = new MedicalHistory({
      ...req.body,
      code,
      patient_id: patientId,
      createdBy: req.userId || null,
    });

    await medicalHistory.save();

    return res.status(200).json({
      success: true,
      message: "Medical history added successfully",
      data: medicalHistory,
    });

  } catch (error) {
    console.error("Error in addMedicalHistory:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message,
    });
  }
};

exports.getMedicalHistoryByPatient = async (req, res) => {
  try {

    let patientId;


    if (req.role === "patient") {
      patientId = req.userId || req.user._id;
    } else {
      patientId = req.body.patientId;
    }
    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: "Patient ID is required"
      });
    }
    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid Patient ID format"
      })
    }

    const exitsUser = await User.findOne({ _id: patientId, role: 'patient' });
    if (!exitsUser) {
      return res.status(400).json({
        success: false,
        message: "Patient not exits"
      });
    }

    const history = await MedicalHistory.findOne({ patient_id: patientId })
      .populate("patient_id", "name age phone")
      .populate("createdBy", "name email");

    if (!history) {
      return res.status(404).json({
        success: false,
        message: "No medical history found for this patient"
      });
    }

    return res.status(200).json({
      success: true,
      ...history.toObject()
    });

  } catch (error) {
    console.error("Error in getMedicalHistoryByPatient:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message
    });
  }
};

exports.getMedicalHistoryByPatient = async (req, res) => {
  try {

    let patientId;


    if (req.role === "patient") {
      patientId = req.userId || req.user._id;
    } else {
      patientId = req.body.patientId;
    }

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: "Patient ID is required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Patient ID format"
      });
    }


    const exitsUser = await User.findOne({ _id: patientId, role: "patient" });
    if (!exitsUser) {
      return res.status(404).json({
        success: false,
        message: "Patient not exists"
      });
    }
    console.log(`patientId ${patientId}`);

    const history = await MedicalHistory.findOne({ patient_id: patientId })
      .populate("patient_id", "name age phone")
      .populate("createdBy", "name email");

    if (!history) {
      return res.status(400).json({
        success: false,
        message: "No medical history found for this patient"
      });
    }

    return res.status(200).json({
      success: true,
      ...history.toObject()
    });

  } catch (error) {
    console.error("Error in getMedicalHistoryByPatient:", error);
    return res.status(500).json({
      success: false,
      message: "Server Error",
      error: error.message
    });
  }
};

exports.getLapReportsBasedOnPatient = async (req, res) => {
  try {

    let patientId;

    if (req.role === "patient") {
      patientId = req.userId || req.user._id;
    } else {
      patientId = req.body.patientId;
    }

    if (!patientId) {
      return res.status(400).json({
        success: false,
        message: "Patient ID is required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(patientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Patient ID format"
      });
    }

    const exitsUser = await User.findOne({ _id: patientId, role: "patient" });
    if (!exitsUser) {
      return res.status(404).json({
        success: false,
        message: "Patient not exists"
      });
    }
    console.log(`patientId ${patientId}`);

    const history = await LabReport.find({ patientId: patientId })
      .populate("patientId", "name age phone")
      .populate("createdBy", "name email");

    if (!history) {
      return res.status(400).json({
        success: false,
        message: "No medical history found for this patient"
      });
    }

    const BASE_URL = process.env.BASE_URL

      const updatedHistory = history.map(report => {
      if (report.reportFiles && report.reportFiles.length > 0) {
        report.reportFiles = report.reportFiles.map(file => ({
          ...file,
          fileUrl: `${BASE_URL}${file.fileUrl}`
        }));
      }
      return report;
    });

    return res.status(200).json({
      success: true,
      data: updatedHistory
    });



  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}






