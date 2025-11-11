const mongoose = require('mongoose')
const User = require('../models/users/users_model')
const PrescriptionParent = require('../models/doctor/prescription_parent_model');
const PrescriptionMedicine = require('../models/doctor/prescription_medicine_model');
const HealthMetric = require('../models/patient/HealthMetric_model')
const Counter = require('../models/admin/code_genrater')
const BookAppoinment = require('../models/doctor/appoinments_model')
const moment = require('moment-timezone')
const AppointmentPrescription = require('../models/patient_nurse/appointment_prescription_model')
const DoctorLeave = require('../models/doctor/doctor_leave')
const DoctorSchedule = require('../models/admin/doctor_slot')
const fs = require("fs");
const path = require("path");
const Hospital = require("../models/admin/hospital_models")
const ChatRoom = require("../models/chat_process/ChatRoom")
const logger = require("../utlis/logger");
const mailQueue = require("../config/queue");
require('dotenv').config();

async function getNextCode() {
    const counter = await Counter.findOneAndUpdate(
        { name: 'health_metric' },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );

    const paddedNumber = String(counter.seq).padStart(6, '0');
    return `HELT-${paddedNumber}`;
};
async function getAppoinmentNextCode() {
    const counter = await Counter.findOneAndUpdate(
        { name: 'appointment' },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );

    const paddedNumber = String(counter.seq).padStart(6, '0');
    return `APET-${paddedNumber}`;
};

async function getUniqueCode(prefix, counterName) {
    const counter = await Counter.findOneAndUpdate(
        { name: counterName },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );

    const paddedNumber = String(counter.seq).padStart(6, "0");
    return `${prefix}-${paddedNumber}`;
}

// exports.addHealthReports = async (req, res) => {
//     try {
//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body is empty. Please provide required field(s)."
//             });
//         }

//         const createdBy = req.userId;
//         let { patient_id, parameter_id, patient_range } = req.body;
//         let doctor_id = null;

//         const loggedInUser = await User.findById(createdBy);

//         if (!loggedInUser) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid user"
//             });
//         }

//         if (loggedInUser.role === "patient") {
//             patient_id = createdBy;
//             doctor_id = loggedInUser.doctor_id || null;
//             //doctor_id = loggedInUser.doctor_id;
//         }
//         else if (!patient_id) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "patient_id is required"
//             });
//         }

//         if (!mongoose.Types.ObjectId.isValid(patient_id)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid patient_id format"
//             });
//         }

//         if (!mongoose.Types.ObjectId.isValid(parameter_id)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid parameter_id format"
//             });
//         }

//         const patient = await User.findOne({ _id: patient_id, role: 'patient' });
//         if (!patient) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient not found or invalid role"
//             });
//         }

//         const health_code = await getNextCode();

//         const health_metric = new HealthMetric({
//             health_code,
//             parameter_id,
//             patient_id,
//             nurse_id: loggedInUser.role === "nurse" ? createdBy : null,
//             doctor_id: doctor_id || null,
//             patient_range,
//             createdBy
//         });

//         await health_metric.save();

//         return res.status(200).json({
//             status: "1",
//             message: "Health metric added successfully"
//         });

//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         });
//     }
// };


exports.addHealthReports = async (req, res) => {
    try {
        if (!req.body || !req.body.vitals) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty. Please provide required field(s)."
            });
        }

        const createdBy = req.userId;
        const { patient_id, vitals } = req.body;
        let doctor_id = null;
        let finalPatientId = patient_id;

        const loggedInUser = await User.findById(createdBy);
        if (!loggedInUser) {
            return res.status(400).json({
                status: "0",
                message: "Invalid user"
            });
        }

        if (loggedInUser.role === "patient") {
            finalPatientId = createdBy;
            doctor_id = loggedInUser.doctor_id || null;
        } else if (!finalPatientId) {
            return res.status(400).json({
                status: "0",
                message: "patientId is required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(finalPatientId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patientId format"
            });
        }

        const patient = await User.findOne({ _id: finalPatientId, role: "patient" });
        if (!patient) {
            return res.status(400).json({
                status: "0",
                message: "Patient not found or invalid role"
            });
        }

        // Vitals insert
        let healthMetrics = [];
        for (const vital of vitals) {
            if (!mongoose.Types.ObjectId.isValid(vital.parameter_id)) {
                return res.status(400).json({
                    status: "0",
                    message: `Invalid parameter_id format for ${vital.parameter_id}`
                });
            }

            const health_code = await getNextCode();

            const metric = new HealthMetric({
                health_code,
                parameter_id: vital.parameter_id,
                patient_id: finalPatientId,
                nurse_id: loggedInUser.role === "nurse" ? createdBy : null,
                doctor_id: doctor_id || null,
                patient_range: vital.patient_range,
                createdBy
            });

            healthMetrics.push(metric);
        }

        // Bulk save
        await HealthMetric.insertMany(healthMetrics);

        return res.status(200).json({
            status: "1",
            message: "Health metrics added successfully",
            data: healthMetrics
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};

exports.getHealthReports = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty."
            })
        }
        const { patient_id } = req.body;
        if (!mongoose.Types.ObjectId.isValid(patient_id)) {
            return res.status(400).json({
                status: '0',
                message: "Invalid patient_id format"
            })
        }

        const health_reports = await HealthMetric.find({
            patient_id: patient_id
        }).populate({ path: 'nurse_id', select: 'name department' })
            .populate({ path: 'doctor_id', select: 'name department' })
            .populate({ path: 'parameter_id', select: 'parameter_name global_range normal_range' }).sort({ health_code: -1 })

        if (health_reports.length === 0) {
            return res.status(400).json({
                status: "0",
                message: "Health reports not found against this patient"
            })
        }

        const finalRespose = health_reports.map(res => {
            const healthReportsObj = res.toObject();
            return {
                ...healthReportsObj,
                nurse_id: healthReportsObj.nurse_id?._id || '',
                nurse_name: healthReportsObj.nurse_id?.name || '',
                nurse_department: healthReportsObj.nurse_id?.department || '',
                doctor_id: healthReportsObj.doctor_id?._id || '',
                doctor_name: healthReportsObj.doctor_id?.name || '',
                doctor_department: healthReportsObj.doctor_id?.department || '',
                parameter_id: healthReportsObj.parameter_id?._id || '',
                parameter_name: healthReportsObj.parameter_id?.parameter_name || '',
                normal_range: healthReportsObj.parameter_id?.normal_range || '',
                global_range: healthReportsObj.parameter_id?.global_range || '',

            }
        })

        return res.status(200).json({
            status: "1",
            message: "Health reports fetched successfully",
            data: finalRespose
        })

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}

exports.getPatientList = async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const role = req.role;
    const userId = req.userId;

    const pageNumber = parseInt(page) || 1;
    const limitNumber = parseInt(limit) || 10;
    const skip = (pageNumber - 1) * limitNumber;

    let patientFilter = { role: "patient" };

    if (role === "nurse") {

            const nurseUser = await User.findById(userId);
    if (!nurseUser) return res.status(404).json({ status: "0", message: "Nurse not found" });

    const hospitalId = nurseUser.hospital_id;

    // All nurses in this hospital
    const nursesInHospital = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
    const nurseIds = nursesInHospital.map(n => n._id);

    // Patients created by nurses OR created by hospital itself
    // hospital user(s) in this hospital
    const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
    const hospitalUserIds = hospitalUsers.map(h => h._id);

    patientFilter.$or = [
        { createdBy: { $in: nurseIds } },
        { createdBy: { $in: hospitalUserIds } }
    ];
      
    //   const nurse = await User.findById(userId);
    //   if (!nurse) return res.status(404).json({ status: "0", message: "Nurse not found" });

    //   const nurseHospitalId = nurse.hospital_id;
    //   const nursesInHospital = await User.find({ role: "nurse", hospital_id: nurseHospitalId }).select("_id");
    //   const nurseIds = nursesInHospital.map(n => n._id);

    //   if (nurseIds.length === 0) {
    //     return res.status(404).json({ status: "0", message: "No patients found" });
    //   }

    // const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
    // const hospitalUserIds = hospitalUsers.map(h => h._id);

    // patientFilter.$or = [
    //     { createdBy: { $in: nurseIds } },
    //     { createdBy: { $in: hospitalUserIds } }
    // ];

    //  patientFilter.createdBy = { $in: nurseIds };

    } else if (role === "hospital") {
      // Hospital role: fetch hospital_id from hospital user's record
      const hospitalUser = await User.findById(userId); // token user ID
      if (!hospitalUser) return res.status(404).json({ status: "0", message: "Hospital user not found" });

      const hospitalId = hospitalUser.hospital_id;

      // Find all nurses for this hospital
      const nursesInHospital = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
      const nurseIds = nursesInHospital.map(n => n._id);

      if (nurseIds.length === 0) {
        return res.status(404).json({ status: "0", message: "No patients found" });
      }

      patientFilter.createdBy = { $in: nurseIds };
    }

    const totalPatients = await User.countDocuments(patientFilter);

    // Fetch patients
    let fetchPatient = await User.find(patientFilter)
      .sort({ createdAt: -1 })
      .select("-password")
      .skip(skip)
      .limit(limitNumber)
      .populate("doctor_id", "name");

    const BASE_URL = process.env.BASE_URL;

    fetchPatient = fetchPatient.map(patient => {
      const obj = patient.toObject();
      if (!obj.doctor_id) obj.doctor_id = null;
      obj.certificate = obj.certificate ? `${BASE_URL}${obj.certificate}` : null;
      return obj;
    });

    if (!fetchPatient.length) {
      return res.status(404).json({ status: "0", message: "No patients found" });
    }

    return res.status(200).json({
      status: "1",
      message: "Patients fetched successfully",
      total: totalPatients,
      page: pageNumber,
      limit: limitNumber,
      totalPages: Math.ceil(totalPatients / limitNumber),
      data: fetchPatient,
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: "0", message: error.message });
  }
};

exports.bookAppoinmentForPatient = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body must be empty. Please provide required filed(s)"
            })
        }

        const createdBy = req.userId;
        const { doctor_id, patient_number, patient_id, timeSlot, appointmentDate, status, appointment_type, reason } = req.body;
        if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid doctor id format"
            })
        }
        if (!mongoose.Types.ObjectId.isValid(patient_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient id"
            });
        }


        const checkDoctor = await User.findOne({ _id: doctor_id, role: 'doctor' });
        // const checkPatient = await User.findOne({ phone: patient_number, role: 'patient' });
        const checkPatient = await User.findOne({ _id: patient_id, role: 'patient', phone: patient_number });


        if (!checkDoctor) {
            return res.status(400).json({
                status: "0",
                message: "Doctor not found"
            })
        }

        if (!checkPatient) {
            return res.status(400).json({
                status: "0",
                message: "Patient not found"
            })
        }


        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const apptDate = new Date(appointmentDate);

        if (apptDate < today) {
            return res.status(400).json({
                status: "0",
                message: "Appointment date cannot be in the past",
            });
        }

        const now = moment().tz("Asia/Kolkata");
        const selectedDate = moment(appointmentDate).tz("Asia/Kolkata");

        console.log("Appoinment book current date",now);
        console.log("Seleted date",selectedDate);

        if (selectedDate.isSame(now, 'day')) {
            let slotStart = timeSlot.split('-')[0].trim();
            const slotMoment = moment(`${appointmentDate} ${slotStart}`, "YYYY-MM-DD HH:mm").tz("Asia/Kolkata");

            if (slotMoment.isBefore(now)) {
                return res.status(400).json({
                    status: "0",
                    message: "Cannot book an appointment for a past time slot today",
                });
            }
        }
        const dayName = moment(appointmentDate).tz("Asia/Kolkata").format("dddd");
        const doctorSchedule = await DoctorSchedule.findOne({
            doctor_id,
            day_of_week: dayName,
        });

        if (!doctorSchedule) {
            return res.status(400).json({
                status: "0",
                message: `Doctor is not available on ${appointmentDate}`,
            });
        }

        const existingAppointment = await BookAppoinment.findOne({
            patient_id: checkPatient._id,
            appointmentDate: appointmentDate,
        });

        if (existingAppointment) {
            return res.status(400).json({
                status: "0",
                message: "Patient already has an appointment on this date"
            });
        }

        let code = await getAppoinmentNextCode();

        const newAppoinment = new BookAppoinment({
            doctor_id,
            patient_id: checkPatient._id,
            timeSlot,
            code,
            appointmentDate,
            appointment_type,
            status,
            createdBy,
            reason
        });

       

        await newAppoinment.save();

       const populatedAppointment = await BookAppoinment.findById(newAppoinment._id)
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
      .populate(
        "patient_id",
        "name email phone code relation age dob bloodGroup gender"
      );

    return res.status(200).json({
      status: "1",
      message: "Appointment booked successfully",
      data: populatedAppointment
    });
    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}

// exports.getAllDoctorAppoinment = async (req, res) => {
//     try {
//         const { doctor_id, appointmentDate, page = 1, limit = 10 } = req.body || {};
//         let filter = {};

//         if (doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
//             filter.doctor_id = doctor_id;
//         }

//         if (appointmentDate) {
//             filter.appointmentDate = appointmentDate;
//         }

//         const skip = (parseInt(page) - 1) * parseInt(limit);

//         const totalAppointments = await BookAppoinment.countDocuments(filter);

//         const fetchAllAppointments = await BookAppoinment.find(filter)
//             .populate({
//                 path: "doctor_id",
//                 select:
//                     "name email phone role qualification specialization consultationPrice appointmentPrice department hospital_id",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" },
//                     { path: "hospital_id", select: "hospital_name" },
//                 ],
//             })
//             .populate("patient_id", "name email phone code relation age dob bloodGroup gender")
//             .sort({ createdAt: -1 })
//             .skip(skip)
//             .limit(parseInt(limit));

//         const validAppointments = fetchAllAppointments.filter(
//             (app) => app.doctor_id && app.doctor_id._id
//         );

//         if (validAppointments.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "No valid appointments found. Doctor does not exist in User table.",
//             });
//         }

//         const transformedAppointments = await Promise.all(
//             validAppointments.map(async (app) => {
//                 const doctor = app.doctor_id;

//                 // Find last visit for same patient
//                 const lastVisit = await BookAppoinment.findOne({
//                     patient_id: app.patient_id._id,
//                     _id: { $ne: app._id },
//                 })
//                     .sort({ appointmentDate: -1 })
//                     .select("appointmentDate");

//                 return {
//                     ...app.toObject(),
//                     doctor_id: {
//                         ...doctor.toObject(),
//                         specialization: doctor.specialization?.map((s) => s.name) || [],
//                         qualification: doctor.qualification?.map((q) => q.name) || [],
//                         department: doctor.department?.name || null,
//                         hospitalName: doctor.hospital_id?.name || null, // 👈 include hospital name here
//                     },
//                     lastVisitDate: lastVisit ? lastVisit.appointmentDate : null,
//                 };
//             })
//         );

//         return res.status(200).json({
//             status: "1",
//             message: "Appointment(s) fetched successfully",
//             totalCount: totalAppointments,
//             page: parseInt(page),
//             limit: parseInt(limit),
//             totalPages: Math.ceil(totalAppointments / limit),
//             data: transformedAppointments,
//         });
//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message,
//         });
//     }
// };

exports.getAllDoctorAppoinment = async (req, res) => {
  try {
    const { doctor_id, appointmentDate, page = 1, limit = 10 } = req.body || {};
    const role = req.role;
    const userId = req.userId;

    let filter = {};

    // Role-based filtering
    if (role === "doctor") {
      filter.doctor_id = userId;
    } 
    else if (role === "patient") {
      filter.patient_id = userId;
    } 
    else if (role === "nurse") {
      // Nurse: fetch appointments for doctors in nurse's hospital
      const nurse = await User.findById(userId);
      if (!nurse) return res.status(404).json({ status: "0", message: "Nurse not found" });

      const hospitalId = nurse.hospital_id;
      const doctorsInHospital = await User.find({ role: "doctor", hospital_id: hospitalId }).select("_id");
      const doctorIds = doctorsInHospital.map(d => d._id);

      if (doctorIds.length === 0) {
        return res.status(404).json({ status: "0", message: "No doctors found in nurse's hospital" });
      }

      filter.doctor_id = { $in: doctorIds };
    }

    // Optional filters
    if (doctor_id) filter.doctor_id = doctor_id;
    if (appointmentDate) filter.appointmentDate = appointmentDate;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const totalAppointments = await BookAppoinment.countDocuments(filter);

    const appointments = await BookAppoinment.find(filter)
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
      .limit(parseInt(limit));

    if (!appointments.length) {
      return res.status(404).json({ status: "0", message: "No appointments found" });
    }

    // Transform appointments
    const transformedAppointments = await Promise.all(
      appointments.map(async app => {
        const doctor = app.doctor_id;

        const lastVisit = await BookAppoinment.findOne({
          patient_id: app.patient_id._id,
          _id: { $ne: app._id },
        })
          .sort({ appointmentDate: -1 })
          .select("appointmentDate");

        return {
          ...app.toObject(),
          doctor_id: {
            ...doctor.toObject(),
            specialization: doctor.specialization?.map(s => s.name) || [],
            qualification: doctor.qualification?.map(q => q.name) || [],
            department: doctor.department?.name || null,
            hospitalName: doctor.hospital_id?.hospital_name || null,
          },
          lastVisitDate: lastVisit ? lastVisit.appointmentDate : null,
        };
      })
    );

    return res.status(200).json({
      status: "1",
      message: "Appointments fetched successfully",
      totalCount: totalAppointments,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(totalAppointments / limit),
      data: transformedAppointments,
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({ status: "0", message: error.message });
  }
};

    exports.addDoctorLeave = async (req, res) => {
        try {
            const { doctor_id, leave_date, reason } = req.body;

            const existLeave = await DoctorLeave.findOne({ doctor_id, leave_date });
            if (existLeave) {
                logger.info(`Leave already exists for doctor ${doctor_id} on ${leave_date}`);
                return res.status(400).json({
                    status: "0",
                    message: "Leave already assigned for this date"
                });
            }

            const newLeave = new DoctorLeave({
                doctor_id,
                leave_date,
                reason,
                createdBy: req.userId
            });
            await newLeave.save();


            const appointments = await BookAppoinment.find({
                doctor_id,
                appointmentDate: leave_date,
                status: { $nin: ["Cancelled", "Completed"] }
            }).populate("patient_id", "name email");

            if (appointments.length > 0) {

                await BookAppoinment.updateMany(
                    { doctor_id, appointmentDate: leave_date },
                    { $set: { status: "Cancelled", updatedAt: new Date() } }
                );


                for (const app of appointments) {
                    if (app.patient_id && app.patient_id.email) {
                        mailQueue.add({
                            to: app.patient_id.email,
                            subject: "Appointment Cancelled",
                            text: `Dear ${app.patient_id.name},\n\nYour appointment on ${app.appointmentDate} has been cancelled because the doctor is on leave.\n\nSorry for the inconvenience.`,
                        });
                        console.log("📩 Mail job queued for:", app.patient_id.email);
                        logger.info(
                `📩 Mail queued for patient ${app.patient_id.name} <${app.patient_id.email}> (Doctor: ${doctor_id}, Date: ${leave_date})`
            );

                    }
                }
            }

            logger.info(
        `✅ Doctor leave added for doctor ${doctor_id} on ${leave_date}, total ${appointments.length} appointments cancelled`
        );

            return res.status(200).json({
                status: "1",
                message: "Doctor leave added, appointments cancelled & patients notified"
            });

        } catch (error) {
            logger.error(`❌ Error adding doctor leave: ${error.message}`);
            return res.status(500).json({ status: "0", message: error.message });
        }
    };


exports.getDoctorLeaves = async (req, res) => {
    try {

        let doctor_id;

        if (req.role == "doctor") {

            doctor_id = req.userId;

        } else {
            doctor_id = req.body.doctor_id;
        }

        const fetchLeaves = await DoctorLeave.find({ doctor_id: doctor_id }).sort({ createdAt: -1 }).lean();

        if (!fetchLeaves || fetchLeaves.length === 0) {
            return res.status(400).json({
                status: "0",
                message: "Data not found"
            });
        }

        return res.status(200).json({
            status: "1",
            message: "Leave fetch successfully",
            data: fetchLeaves
        })

    } catch (error) {
        return res.status(500).json({
            status: "0"
        })
    }
}


exports.updateAppointmentStatus = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body must be empty.Please provide required field(s)"
            })
        }
        const { appointmentId, status } = req.body;

        if (!appointmentId || !status) {
            return res.status(400).json({
                status: "0",
                message: "appointmentId and status are required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid appointment id format"
            });
        }

        const allowedStatus = ["Pending", "Confirmed", "Cancelled", "Completed"];
        if (!allowedStatus.includes(status)) {
            return res.status(400).json({
                status: "0",
                message: `Invalid status. Allowed values: ${allowedStatus.join(", ")}`
            });
        }

        const appointment = await BookAppoinment.findById(appointmentId);

        if (!appointment) {
            return res.status(404).json({
                status: "0",
                message: "Appointment not found"
            });
        }

        appointment.status = status;
        appointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

        await appointment.save();

        return res.status(200).json({
            status: "1",
            message: "Appointment status updated successfully",
            data: appointment
        });
    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};

exports.uploadAppointmentPrescriptionForPatient = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty. Please provide required field(s)"
            });
        }

        const { appointmentId, patientId, nextScheduleDate } = req.body;

        if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
            return res.status(400).json({ status: "0", message: "Invalid Appointment ID" });
        }
        if (!mongoose.Types.ObjectId.isValid(patientId)) {
            if (req.file) fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
            return res.status(400).json({ status: "0", message: "Invalid Patient ID" });
        }

        const patient = await User.findOne({ _id: patientId, role: "patient" });
        if (!patient) {
            if (req.file) fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
            return res.status(400).json({ status: "0", message: "Patient not found" });
        }

        const oldAppointment = await BookAppoinment.findById(appointmentId);
        if (!oldAppointment) {
            return res.status(404).json({ status: "0", message: "Appointment not found" });
        }

        if (oldAppointment.status !== "Confirmed") {
            return res.status(400).json({
                status: "0",
                message: "Prescription can only be uploaded for confirmed appointments"
            });
        }
        if (String(oldAppointment.patient_id) !== String(patientId)) {
            return res.status(400).json({ status: "0", message: "This patient does not belong to the provided appointment" });
        }

        const existingPrescription = await AppointmentPrescription.findOne({ appointmentId });
        if (existingPrescription) {
            if (req.file) fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
            return res.status(400).json({ status: "0", message: "Prescription already uploaded for this appointment" });
        }

        if (!nextScheduleDate || nextScheduleDate.trim() === "") {
            return res.status(400).json({ status: "0", message: "nextScheduleDate is required" });
        }

        const parsedDate = moment(nextScheduleDate, "YYYY-MM-DD").format("YYYY-MM-DD");
        const today = moment().tz("Asia/Kolkata").startOf("day").format("YYYY-MM-DD");
        if (parsedDate <= today) {
            return res.status(400).json({ status: "0", message: "Appointment date must be in the future" });
        }

        const dayOfWeek = moment(parsedDate).format("dddd");
        const doctorSchedule = await DoctorSchedule.findOne({
            doctor_id: oldAppointment.doctor_id,
            day_of_week: dayOfWeek
        });

        if (!doctorSchedule) {
            if (req.file) fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
            return res.status(400).json({ status: "0", message: `Doctor is not available on selected date` });
        }


        const prescriptionImage = req.file ? `/uploads/prescriptions/${req.file.filename}` : null;
        const prescriptionCode = await getUniqueCode("PDOC", "appointment_prescription");

        const newPrescription = new AppointmentPrescription({
            code: prescriptionCode,
            appointmentId,
            patientId,
            doctorId: oldAppointment.doctor_id,
            prescriptionImage,
            nextScheduleDate
        });
        await newPrescription.save();

        oldAppointment.status = "Completed";
        oldAppointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
        await oldAppointment.save();

        const existingAppointment = await BookAppoinment.findOne({
            patient_id: patientId,
            doctor_id: oldAppointment.doctor_id,
            appointmentDate: parsedDate
        });

        if (existingAppointment) {
            return res.status(400).json({ status: "0", message: "Patient already has an appointment with this doctor on given date" });
        }

        // Create new appointment
        const nextCode = await getAppoinmentNextCode();
        const newAppointment = new BookAppoinment({
            code: nextCode,
            patient_id: patientId,
            doctor_id: oldAppointment.doctor_id,
            appointmentDate: parsedDate,
            timeSlot: oldAppointment.timeSlot,
            status: "Pending",
            appointment_type: oldAppointment.appointment_type,
            reason: oldAppointment.reason,
            createdBy: req.userId,
            updatedBy: req.userId,
            createdAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
            updatedAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
        });
        await newAppointment.save();

        const doctor = await User.findById(oldAppointment.doctor_id);
        let nurse_id;
        if(req.role==="nurse"){
nurse_id=req.userId;
        }else{
            nurse_id=oldAppointment.createdBy

        }
    const nurse = await User.findOne({ _id: nurse_id, role: "nurse" }); 

    const existingRoom = await ChatRoom.findOne({
      patient_id: patientId,
      doctor_id: oldAppointment.doctor_id
    });

    if (!existingRoom) {
      const members = nurse ? [patientId, oldAppointment.doctor_id, nurse._id] : [patientId, oldAppointment.doctor_id];
      const newRoom = new ChatRoom({
        room_id: `room_${patientId}_${oldAppointment.doctor_id}`,
        doctor_id: oldAppointment.doctor_id,
        doctor_name: doctor?.name,
        patient_id: patientId,
        patient_name: patient.name,
        nurse_id: nurse?._id || null,
        nurse_name: nurse?.name || null,
        members
      });

      await newRoom.save();
    }

        return res.status(200).json({
            status: "1",
            message: "Prescription uploaded, old appointment completed & new appointment scheduled successfully",
            data: { prescription: newPrescription, nextAppointment: newAppointment }
        });

    } catch (error) {
        return res.status(500).json({ status: "0", message: error.message });
    }
};


exports.getLastVitalsDetails = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty. Please provide required fields."
            });
        }

        const { patient_id } = req.body;

        if (!patient_id) {
            return res.status(400).json({
                status: "0",
                message: "patient_id is required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(patient_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient_id format"
            });
        }

        // Required vitals in lowercase
        const requiredVitals = [
            "heart rate",
            "blood pressure",
            "spo2",
            "temperature",
            "respiratory rate",
            "weight"
        ];

        // Initialize output
        const vitalsData = {};
        requiredVitals.forEach(v => vitalsData[v] = null);

        // Fetch all health metrics for patient, sorted by latest first
        const lastRecords = await HealthMetric.find({ patient_id })
            .populate({ path: 'parameter_id', select: 'parameter_name' })
            .sort({ createdAt: -1 })
            .lean();

        let lastAddedDate = null;

        for (let record of lastRecords) {
            const paramName = record.parameter_id?.parameter_name?.trim().toLowerCase();
            if (paramName && requiredVitals.includes(paramName) && vitalsData[paramName] === null) {
                vitalsData[paramName] = record.patient_range;
                if (!lastAddedDate) lastAddedDate = record.createdAt;
            }

            // Stop if all vitals have value
            if (Object.values(vitalsData).every(v => v !== null)) break;
        }

        // Convert keys back to proper capitalization
        const formattedVitals = {
            "Heart Rate": vitalsData["heart rate"],
            "Blood Pressure": vitalsData["blood pressure"],
            "SPO2": vitalsData["spo2"],
            "Temperature": vitalsData["temperature"],
            "Respiratory Rate": vitalsData["respiratory rate"],
            "Weight": vitalsData["weight"]
        };

        return res.status(200).json({
            status: "1",
            message: "Last vitals fetched successfully",

            ...formattedVitals,
            lastAddedDate

        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};





// exports.uploadAppointmentPrescriptionForPatient = async (req, res) => {
//     try {
//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body is empty. Please provide required field(s)"
//             });
//         }

//         const { appointmentId, patientId, nextScheduleDate } = req.body;


//         if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid Appointment ID"
//             });
//         }
//         if (!mongoose.Types.ObjectId.isValid(patientId)) {
//             if (req.file) {
//                 fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
//             }
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid Patient ID"
//             });
//         }

//         const checkPatient = await User.findOne({ _id: patientId, role: "patient" });
//         if (!checkPatient) {
//             if (req.file) {
//                 fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
//             }
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient not found"
//             });
//         }

//         const oldAppointment = await BookAppoinment.findById(appointmentId);
//         if (!oldAppointment) {
//             return res.status(404).json({
//                 status: "0",
//                 message: "Appointment not found"
//             });
//         }

//         if (oldAppointment.status !== "Completed") {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Prescription can only be uploaded for completed appointments"
//             });
//         }

//         if (String(oldAppointment.patient_id) !== String(patientId)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "This patient does not belong to the provided appointment"
//             });
//         }
//         const existingPrescription = await AppointmentPrescription.findOne({ appointmentId: appointmentId });
//         if (existingPrescription) {
//             if (req.file) {
//                 fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
//             }
//             return res.status(400).json({
//                 status: "0",
//                 message: "Prescription already uploaded for this appointment"
//             });
//         }
//         const parsedDate = moment(nextScheduleDate, "YYYY-MM-DD").format("YYYY-MM-DD");
//         const dayOfWeek = moment(parsedDate).format("dddd"); // e.g. "Monday"

//         const doctorSchedule = await DoctorSchedule.findOne({
//             doctor_id: oldAppointment.doctor_id,
//             day_of_week: dayOfWeek
//         });

//         if (!doctorSchedule) {
//             if (req.file) {
//                 fs.unlinkSync(path.join(__dirname, `../uploads/prescriptions/${req.file.filename}`));
//             }
//             return res.status(400).json({
//                 status: "0",
//                 message: `Doctor is not available on Selected date`
//             });
//         }


//         // Prescription save
//         const prescriptionImage = req.file ? `/uploads/prescriptions/${req.file.filename}` : null;
//         const prescriptionCode = await getUniqueCode("PDOC", "appointment_prescription");

//         const newPrescription = new AppointmentPrescription({
//             code: prescriptionCode,
//             appointmentId,
//             patientId,
//             doctorId: oldAppointment.doctor_id,
//             prescriptionImage,
//             nextScheduleDate
//         });
//         await newPrescription.save();

//         if (!nextScheduleDate || nextScheduleDate.trim() === "") {
//             return res.status(400).json({
//                 status: "0",
//                 message: "nextScheduleDate is required"
//             });
//         }


//         const today = moment().tz("Asia/Kolkata").startOf("day").format("YYYY-MM-DD");

//         if (parsedDate <= today) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Appointment date must be in the future (not today or past)"
//             });
//         }

//         const existingAppointment = await BookAppoinment.findOne({
//             patient_id: patientId,
//             doctor_id: oldAppointment.doctor_id,
//             appointmentDate: parsedDate
//         });

//         if (existingAppointment) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient already has an appointment with this doctor on given date"
//             });
//         }

//         const nextCode = await getAppoinmentNextCode();

//         const newAppointment = new BookAppoinment({
//             code: nextCode,
//             patient_id: patientId,
//             doctor_id: oldAppointment.doctor_id,
//             appointmentDate: parsedDate,
//             timeSlot: oldAppointment.timeSlot,
//             status: "Pending",
//             appointment_type: oldAppointment.appointment_type,
//             reason: oldAppointment.reason,
//             createdBy: req.userId,
//             updatedBy: req.userId,
//             createdAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
//             updatedAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
//         });

//         await newAppointment.save();

//         return res.status(200).json({
//             status: "1",
//             message: "Prescription uploaded & new appointment scheduled successfully",
//             data: {
//                 prescription: newPrescription,
//                 nextAppointment: newAppointment
//             }
//         });

//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         });
//     }
// };


exports.getAllPrescriptionForPatient = async (req, res) => {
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

        let fetchPrescription = await AppointmentPrescription.find({ patientId: patientId }).sort({ createdAt: -1 }).populate("appointmentId", 'appointmentDate appointment_type reason')
            .populate("doctorId", 'name specialist');

        const baseUrl = process.env.BASE_URL;
        fetchPrescription = fetchPrescription.map(prescription => {
            return {
                ...prescription._doc,
                prescriptionImage: prescription.prescriptionImage
                    ? `${baseUrl}${prescription.prescriptionImage}`
                    : null
            };
        });

        if (fetchPrescription.length === 0) {
            return res.status(400).json({
                status: "0",
                message: "Data not found"
            })
        }

        return res.status(200).json({
            status: "1",
            message: "Data fetch successfully",
            data: fetchPrescription
        })

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}


exports.createAppoinmentBasedOnNextSchDate = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.Please provide required field(s)"
            })
        }

        const createdBy = req.userId;
        const { appointmentId, next_date } = req.body;

        if (!mongoose.Types.ObjectId.isValid(appointmentId)) {

            return res.status(400).json({
                status: "0",
                message: "Invalid appointmentId"
            })

        }

        if (!next_date || next_date.trim() === "") {
            return res.status(400).json({
                status: "0",
                message: "next_date is required",
            });
        }
        const oldAppointment = await BookAppoinment.findOne({ _id: appointmentId });
        if (!oldAppointment) {
            return res.status(400).json({
                status: "0",
                message: "Appointment not found",
            });
        }
        const patientId = oldAppointment.patient_id;
        const doctorId = oldAppointment.doctor_id;
        const parsedDate = moment(next_date, "YYYY-MM-DD").format("YYYY-MM-DD");
        const today = moment().tz("Asia/Kolkata").startOf("day").format("YYYY-MM-DD");

        if (parsedDate <= today) {
            return res.status(400).json({
                status: "0",
                message: "Appointment date must be in the future (not today or past)",
            });
        }

        const existingAppointment = await BookAppoinment.findOne({
            patient_id: patientId,
            doctor_id: doctorId,
            appointmentDate: parsedDate,
        });

        if (existingAppointment) {
            return res.status(400).json({
                status: "0",
                message: "Patient already has an appointment with this doctor on given date",
            });
        }

        let code = await getAppoinmentNextCode();

        const newAppointment = new BookAppoinment({
            code: code,
            patient_id: patientId,
            doctor_id: doctorId,
            appointmentDate: parsedDate,
            timeSlot: oldAppointment.timeSlot,
            status: "Pending",
            appointment_type: oldAppointment.appointment_type,
            reason: oldAppointment.reason,
            createdBy: createdBy,
            updatedBy: createdBy,
            createdAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
            updatedAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
        });


        await newAppointment.save();

        return res.status(200).json({
            status: "1",
            message: "Next appointment created successfully",
            data: newAppointment,
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}


exports.appoinmentsAcceptCancelled = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "400",
                message: "Request body is empty.Please provide required field(s)"
            })
        }
        const { appointmentId, action } = req.body;

        if (!appointmentId || !mongoose.Types.ObjectId.isValid(appointmentId)) {
            return res.status(400).json({ status: "0", message: "Invalid appointment ID" });
        }

        if (!["accept", "decline"].includes(action)) {
            return res.status(400).json({ status: "0", message: "Action must be 'accept' or 'decline'" });
        }

        const appointment = await BookAppoinment.findById(appointmentId).populate("patient_id", "name email");

        if (!appointment) {
            return res.status(404).json({ status: "0", message: "Appointment not found" });
        }

        if (appointment.status !== "Pending") {
            return res.status(400).json({ status: "0", message: `Appointment already ${appointment.status}` });
        }

        appointment.status = action === "accept" ? "Confirmed" : "Cancelled";
        appointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
        appointment.updatedBy = req.userId;
        await appointment.save();

        if (appointment.patient_id && appointment.patient_id.email) {
            const subject = `Appointment ${appointment.status}`;
            mailQueue.add({
                to: appointment.patient_id.email,
                subject,
                text: `Dear ${appointment.patient_id.name},\n\nYour appointment on ${appointment.appointmentDate} has been ${appointment.status.toLowerCase()} by the doctor.`,
            });
            console.log(`📩 Mail job queued for ${appointment.patient_id.email}: ${subject}`);

        }

        return res.status(200).json({
            status: "1",
            message: `Appointment ${appointment.status.toLowerCase()} successfully`,
            data: appointment
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({ status: "0", message: error.message });
    }
};
// last working code
// exports.searchPatientsByPhone = async (req, res) => {
//   try {
//     const { phone } = req.body;
//     const role = req.role;
//     const userId = req.userId;

//     if (!phone) {
//       return res.status(400).json({
//         status: "0",
//         message: "Phone number is required"
//       });
//     }

//     let patientFilter = { phone, role: "patient" };

//     if (role === "nurse") {
//       const nurseUser = await User.findById(userId);
//       if (!nurseUser)
//         return res.status(404).json({ status: "0", message: "Nurse not found" });

//       const hospitalId = nurseUser.hospital_id;

//       // All nurses in this hospital
//       const nursesInHospital = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
//       const nurseIds = nursesInHospital.map(n => n._id);

//       // All hospital users in this hospital
//       const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
//       const hospitalUserIds = hospitalUsers.map(h => h._id);

//       // Patients created by nurses OR hospital users
//       patientFilter.$or = [
//         { createdBy: { $in: nurseIds } },
//         { createdBy: { $in: hospitalUserIds } }
//       ];

//     } else if (role === "hospital") {
//       const hospitalUser = await User.findById(userId);
//       if (!hospitalUser)
//         return res.status(404).json({ status: "0", message: "Hospital user not found" });

//       const hospitalId = hospitalUser.hospital_id;

//       // Find all nurses + hospital users of this hospital
//       const nursesInHospital = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
//       const nurseIds = nursesInHospital.map(n => n._id);

//       const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
//       const hospitalUserIds = hospitalUsers.map(h => h._id);

//       patientFilter.$or = [
//         { createdBy: { $in: nurseIds } },
//         { createdBy: { $in: hospitalUserIds } }
//       ];
//     }

//     const patients = await User.find(patientFilter)
//       .select("-password")
//       .populate("doctor_id", "name")
//       .sort({ createdAt: -1 });

//     if (!patients.length) {
//       return res.status(404).json({
//         status: "0",
//         message: "No patients found for this number"
//       });
//     }

//     const BASE_URL = process.env.BASE_URL;
//     const finalPatients = patients.map(p => {
//       const obj = p.toObject();
//       obj.certificate = obj.certificate ? `${BASE_URL}${obj.certificate}` : null;
//       return obj;
//     });

//     return res.status(200).json({
//       status: "1",
//       message: "Patients fetched successfully",
//       total: finalPatients.length,
//       data: finalPatients
//     });

//   } catch (error) {
//     console.error("Error searching patients:", error);
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     });
//   }
// };

exports.searchPatientsByPhone = async (req, res) => {
  try {
    const { phone } = req.body;
    const role = req.role;
    const userId = req.userId;

    if (!phone) {
      return res.status(400).json({
        status: "0",
        message: "Phone number is required"
      });
    }

    // Use regex for partial matching (case-insensitive)
    const phoneRegex = new RegExp(phone, "i");
    let patientFilter = { phone: phoneRegex, role: "patient" };

    if (role === "nurse") {
      const nurseUser = await User.findById(userId);
      if (!nurseUser)
        return res.status(404).json({ status: "0", message: "Nurse not found" });

      const hospitalId = nurseUser.hospital_id;

      const nursesInHospital = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
      const nurseIds = nursesInHospital.map(n => n._id);

      const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
      const hospitalUserIds = hospitalUsers.map(h => h._id);

      patientFilter.$or = [
        { createdBy: { $in: nurseIds } },
        { createdBy: { $in: hospitalUserIds } }
      ];

    } else if (role === "hospital") {
      const hospitalUser = await User.findById(userId);
      if (!hospitalUser)
        return res.status(404).json({ status: "0", message: "Hospital user not found" });

      const hospitalId = hospitalUser.hospital_id;

      const nursesInHospital = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
      const nurseIds = nursesInHospital.map(n => n._id);

      const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
      const hospitalUserIds = hospitalUsers.map(h => h._id);

      patientFilter.$or = [
        { createdBy: { $in: nurseIds } },
        { createdBy: { $in: hospitalUserIds } }
      ];
    }

    const patients = await User.find(patientFilter)
      .select("-password")
      .populate("doctor_id", "name")
      .sort({ createdAt: -1 });

    if (!patients.length) {
      return res.status(404).json({
        status: "0",
        message: "No patients found for this number"
      });
    }

    const BASE_URL = process.env.BASE_URL;
    const finalPatients = patients.map(p => {
      const obj = p.toObject();
      obj.certificate = obj.certificate ? `${BASE_URL}${obj.certificate}` : null;
      return obj;
    });

    return res.status(200).json({
      status: "1",
      message: "Patients fetched successfully",
      total: finalPatients.length,
      data: finalPatients
    });

  } catch (error) {
    console.error("Error searching patients:", error);
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};


//Last working code

// exports.getDashboardStats = async (req, res) => {
//   try {
//     const role = req.role;
//     const userId = req.userId;

//     const todayStart = moment().tz("Asia/Kolkata").startOf("day").toDate();
//     const todayEnd = moment().tz("Asia/Kolkata").endOf("day").toDate();
  
//     const todayStr = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
// const tomorrowStr = moment().tz("Asia/Kolkata").add(1, "day").format("YYYY-MM-DD");
//     let filter = {};

   
//    if (role === "hospital" || role === "nurse") {
//   const user = await User.findById(userId);
//   if (!user)
//     return res.status(404).json({ status: "0", message: "User not found" });

//   // Step 1: Find hospitalId
//   const hospitalId = role === "hospital" ? user.hospital_id : user.hospital_id;

//   // Step 2: Find all doctors linked to this hospital
//   const doctors = await User.find(
//     { hospital_id: hospitalId, role: "doctor" },
//     "_id"
//   );
//   const doctorIds = doctors.map((doc) => doc._id);

//   // Step 3: Filter appointments where doctor_id is one of these
//   filter.doctor_id = { $in: doctorIds };
// }
//  else if (role === "doctor") {
//       filter.doctor_id = userId;
//     } else if (role === "patient") {
//       filter.patient_id = userId;
//     }

//     // 📊 Appointment counts
//     const [
//       todayAppointments,
//       upcomingAppointments,
//       completedAppointments,
//       cancelledAppointments,
//       confirmedAppointments,
//       pendingAppointments,
//       totalAppointments,
//     ] = await Promise.all([
//       // ✅ Today appointments (any status)
//       BookAppoinment.countDocuments({
//         ...filter,
//         appointmentDate: { $gte: todayStart, $lte: todayEnd },
//       }),

 

// BookAppoinment.countDocuments({
//   ...filter,
//   appointmentDate: { $gte: tomorrowStart },
// }),

//       // ✅ Completed
//       BookAppoinment.countDocuments({
//         ...filter,
//         status: "Completed",
//       }),

//       // ❌ Cancelled
//       BookAppoinment.countDocuments({
//         ...filter,
//         status: "Cancelled",
//       }),

//       // ✅ Confirmed
//       BookAppoinment.countDocuments({
//         ...filter,
//         status: "Confirmed",
//       }),

//       // ⏳ Pending
//       BookAppoinment.countDocuments({
//         ...filter,
//         status: "Pending",
//       }),

//       // 🔢 Total
//       BookAppoinment.countDocuments(filter),
//     ]);

//     // 🗓️ Last 7 Days chart
//     const last7Days = [];
//     for (let i = 6; i >= 0; i--) {
//       const start = moment().tz("Asia/Kolkata").subtract(i, "days").startOf("day").toDate();
//       const end = moment(start).endOf("day").toDate();
//       const count = await BookAppoinment.countDocuments({
//         ...filter,
//         appointmentDate: { $gte: start, $lte: end },
//       });
//       last7Days.push({
//         date: moment(start).format("DD MMM"),
//         count,
//       });
//     }

//     // 🍰 Pie chart by status
//     const statusData = await BookAppoinment.aggregate([
//       { $match: filter },
//       { $group: { _id: "$status", count: { $sum: 1 } } },
//     ]);

//     // 🏥 Extra counts
//     let totalDoctors = 0,
//       totalNurses = 0,
//       totalHospitals = 0;
//     if (role === "admin") {
//       totalDoctors = await User.countDocuments({ role: "doctor" });
//       totalNurses = await User.countDocuments({ role: "nurse" });
//       totalHospitals = await Hospital.countDocuments();
//     } else if (role === "hospital") {
//       const user = await User.findById(userId);
//       if (!user)
//         return res.status(404).json({ status: "0", message: "User not found" });

//       const hospitalId = user.hospital_id || user._id;

//       totalDoctors = await User.countDocuments({
//         role: "doctor",
//         hospital_id: hospitalId,
//       });
//       totalNurses = await User.countDocuments({
//         role: "nurse",
//         hospital_id: hospitalId,
//       });
//     }

//     // ✅ Send response
//     return res.status(200).json({
//       status: "1",
//       message: "Dashboard stats fetched successfully",
//       data: {
//         todayAppointments,
//         upcomingAppointments,
//         confirmedAppointments,
//         completedAppointments,
//         cancelledAppointments,
//         pendingAppointments,
//         totalAppointments,
//         totalDoctors,
//         totalNurses,
//         totalHospitals,
//         last7Days,
//         statusData,
//       },
//     });
//   } catch (error) {
//     console.error("Dashboard error:", error);
//     return res.status(500).json({ status: "0", message: error.message });
//   }
// };

exports.getDashboardStats = async (req, res) => {
  try {
    const role = req.role;
    const userId = req.userId;

    // Dates as strings in YYYY-MM-DD format
    const todayStr = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
    const tomorrowStr = moment().tz("Asia/Kolkata").add(1, "day").format("YYYY-MM-DD");

    let filter = {};

    if (role === "hospital" || role === "nurse") {
      const user = await User.findById(userId);
      if (!user)
        return res.status(404).json({ status: "0", message: "User not found" });

      const hospitalId = user.hospital_id;

      const doctors = await User.find(
        { hospital_id: hospitalId, role: "doctor" },
        "_id"
      );
      const doctorIds = doctors.map((doc) => doc._id);

      filter.doctor_id = { $in: doctorIds };
    } else if (role === "doctor") {
      filter.doctor_id = userId;
    } else if (role === "patient") {
      filter.patient_id = userId;
    }

    // Appointment counts
    const [
      todayAppointments,
      upcomingAppointments,
      completedAppointments,
      cancelledAppointments,
      confirmedAppointments,
      pendingAppointments,
      totalAppointments,
    ] = await Promise.all([
      // Today appointments
      BookAppoinment.countDocuments({
        ...filter,
        appointmentDate: todayStr,
      }),

      // Upcoming appointments (future dates)
      BookAppoinment.countDocuments({
        ...filter,
        appointmentDate: { $gt: todayStr },
      }),

      // Completed
      BookAppoinment.countDocuments({
        ...filter,
        status: "Completed",
      }),

      // Cancelled
      BookAppoinment.countDocuments({
        ...filter,
        status: "Cancelled",
      }),

      // Confirmed
      BookAppoinment.countDocuments({
        ...filter,
        status: "Confirmed",
      }),

      // Pending
      BookAppoinment.countDocuments({
        ...filter,
        status: "Pending",
      }),

      // Total
      BookAppoinment.countDocuments(filter),
    ]);

    // Last 7 Days chart
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const dateStr = moment().tz("Asia/Kolkata").subtract(i, "days").format("YYYY-MM-DD");
      const count = await BookAppoinment.countDocuments({
        ...filter,
        appointmentDate: dateStr,
      });
      last7Days.push({
        date: moment().tz("Asia/Kolkata").subtract(i, "days").format("DD MMM"),
        count,
      });
    }

    // Pie chart by status
    const statusData = await BookAppoinment.aggregate([
      { $match: filter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    // Extra counts
    let totalDoctors = 0,
      totalNurses = 0,
      totalHospitals = 0;

    if (role === "admin") {
      totalDoctors = await User.countDocuments({ role: "doctor" });
      totalNurses = await User.countDocuments({ role: "nurse" });
      totalHospitals = await Hospital.countDocuments();
    } else if (role === "hospital") {
      const user = await User.findById(userId);
      const hospitalId = user.hospital_id || user._id;

      totalDoctors = await User.countDocuments({
        role: "doctor",
        hospital_id: hospitalId,
      });
      totalNurses = await User.countDocuments({
        role: "nurse",
        hospital_id: hospitalId,
      });
    }

    // Send response
    return res.status(200).json({
      status: "1",
      message: "Dashboard stats fetched successfully",
      data: {
        todayAppointments,
        upcomingAppointments,
        confirmedAppointments,
        completedAppointments,
        cancelledAppointments,
        pendingAppointments,
        totalAppointments,
        totalDoctors,
        totalNurses,
        totalHospitals,
        last7Days,
        statusData,
      },
    });
  } catch (error) {
    console.error("Dashboard error:", error);
    return res.status(500).json({ status: "0", message: error.message });
  }
};


exports.getAppointmentsByStatus = async (req, res) => {
  try {
    const { status } = req.query;
    const userId = req.userId;
    const role = req.role;

    let filter = {};

    // User filter
    if (role === "doctor") {
      filter.doctor_id = userId;
    } else if (role === "patient") {
      filter.patient_id = userId;
    } else if (role === "hospital" || role === "nurse") {
      const user = await User.findById(userId);
      if (!user) return res.status(404).json({ status: "0", message: "User not found" });

      const hospitalId = user.hospital_id;
      const relatedDoctors = await User.find({ hospital_id: hospitalId, role: "doctor" }, "_id");
      const doctorIds = relatedDoctors.map(d => d._id);
      filter.doctor_id = { $in: doctorIds };
    }

    // Date filter for Today / Upcoming / Previous
    const todayStr = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");

    if (status === "Today") {
      filter.appointmentDate = todayStr;
    } else if (status === "Upcoming") {
      filter.appointmentDate = { $gt: todayStr };
    } else if (status === "Previous") {
      filter.appointmentDate = { $lt: todayStr };
    } else if (status && status !== "All") {
      // Only actual statuses like Confirmed, Pending, Completed, etc.
      filter.status = status;
    }

    const appointments = await BookAppoinment.find(filter)
      .populate('patient_id', 'name email phone')
      .populate('doctor_id', 'name email')
      .sort({ appointmentDate: 1, timeSlot: 1 });

    res.status(200).json({ status: "1", data: appointments });
  } catch (error) {
    console.error("Error fetching appointments:", error);
    res.status(500).json({ status: "0", message: error.message });
  }
};


//Last working code
// exports.getAppointmentsByStatus = async (req, res) => {
//   try {
//     const { status } = req.query;
//     const userId = req.userId;
//     const role = req.role;

//     let filter = {};

//     if (role === "doctor") {
//       filter.doctor_id = userId;
//     } else if (role === "patient") {
//       filter.patient_id = userId;
//     } else if (role === "hospital" || role === "nurse") {
//       const user = await User.findById(userId);
//       if (!user) return res.status(404).json({ status: "0", message: "User not found" });

//       const hospitalId = role === "hospital" ? user.hospital_id : user.hospital_id;


//       const relatedDoctors = await User.find({ hospital_id: hospitalId, role: "doctor" }, "_id");
//       const doctorIds = relatedDoctors.map(d => d._id);
//       filter.doctor_id = { $in: doctorIds };
//     }


//     if (status && status !== "All") {
//       filter.status = status;
//     }


//     const appointments = await BookAppoinment.find(filter)
//       .populate('patient_id', 'name email phone')
//       .populate('doctor_id', 'name email')
//       .sort({ appointmentDate: 1, timeSlot: 1 });

//     res.status(200).json({ status: "1", data: appointments });
//   } catch (error) {
//     console.error("Error fetching appointments:", error);
//     res.status(500).json({ status: "0", message: error.message });
//   }
// };





