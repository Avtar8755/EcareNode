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
            .populate({ path: 'parameter_id', select: 'parameter_name global_range normal_range' }).sort({health_code:-1})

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
        const { page = 1, limit = 10 } = req.query;

        const pageNumber = parseInt(page) || 1;
        const limitNumber = parseInt(limit) || 10;
        const skip = (pageNumber - 1) * limitNumber;

        const totalPatients = await User.countDocuments({ role: "patient" });

        let fetchPatient = await User.find({ role: "patient" })
            .sort({ createdAt: -1 })
            .select("-password")
            .skip(skip)
            .limit(limitNumber)
            .populate("doctor_id", "name");

        // ensure doctor_id is always present (null if not assigned)
        fetchPatient = fetchPatient.map(patient => {
            const obj = patient.toObject();
            if (!obj.doctor_id) {
                obj.doctor_id = null;
            }
            return obj;
        });

        if (fetchPatient.length === 0) {
            return res.status(404).json({
                status: "0",
                message: "No patients found",
            });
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
        return res.status(500).json({
            status: "0",
            message: error.message,
        });
    }
};



// exports.getPatientList = async (req, res) => {
//     try {

//         const fetchPatient = await User.find({
//             role: "patient"
//         }).sort({createdAt:-1}).select("-password");

//         if (fetchPatient.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient not found"
//             })
//         }

//         return res.status(200).json({
//             status: "1",
//             message: "Patient fetch succesfully",
//             data: fetchPatient
//         });

//     } catch (error) {

//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         })

//     }
// }

exports.bookAppoinmentForPatient = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body must be empty. Please provide required filed(s)"
            })
        }

        const createdBy = req.userId;
        const { doctor_id, patient_number, timeSlot, appointmentDate, status, appointment_type, reason } = req.body;
        if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid doctor id format"
            })
        }


        const checkDoctor = await User.findOne({ _id: doctor_id, role: 'doctor' });
        const checkPatient = await User.findOne({ phone: patient_number, role: 'patient' });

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

        return res.status(200).json({
            status: "1",
            message: "Appointment book schdule successfully"
        })

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}
exports.getAllDoctorAppoinment = async (req, res) => {
    try {
        const { doctor_id, appointmentDate, page = 1, limit = 10 } = req.body || {};
        let filter = {};

        if (doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
            filter.doctor_id = doctor_id;
        }

        if (appointmentDate) {
            filter.appointmentDate = appointmentDate;
        }

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const totalAppointments = await BookAppoinment.countDocuments(filter);

        const fetchAllAppointments = await BookAppoinment.find(filter)
            .populate({
                path: "doctor_id",
                select:
                    "name email phone role qualification specialization consultationPrice appointmentPrice department",
                populate: [
                    { path: "specialization", select: "name" },
                    { path: "qualification", select: "name" },
                    { path: "department", select: "name" },
                ],
            })
            .populate("patient_id", "name email phone code relation age dob bloodGroup gender")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        const validAppointments = fetchAllAppointments.filter(
            (app) => app.doctor_id && app.doctor_id._id
        );

        if (validAppointments.length === 0) {
            return res.status(400).json({
                status: "0",
                message:
                    "No valid appointments found. Doctor does not exist in User table.",
            });
        }

        // 🔹 Add lastVisitDate for each patient
        const transformedAppointments = await Promise.all(
            validAppointments.map(async (app) => {
                const doctor = app.doctor_id;

                // Find patient's last visit (excluding current appointment)
                const lastVisit = await BookAppoinment.findOne({
                    patient_id: app.patient_id._id,
                    _id: { $ne: app._id }, // exclude current record
                })
                    .sort({ appointmentDate: -1 })
                    .select("appointmentDate");

                return {
                    ...app.toObject(),
                    doctor_id: {
                        ...doctor.toObject(),
                        specialization: doctor.specialization?.map((s) => s.name) || [],
                        qualification: doctor.qualification?.map((q) => q.name) || [],
                        department: doctor.department?.name || null,
                    },
                    lastVisitDate: lastVisit ? lastVisit.appointmentDate : null,
                };
            })
        );

        return res.status(200).json({
            status: "1",
            message: "Appointment(s) fetched successfully",
            totalCount: totalAppointments,
            page: parseInt(page),
            limit: parseInt(limit),
            totalPages: Math.ceil(totalAppointments / limit),
            data: transformedAppointments,
        });
    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message,
        });
    }
};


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
//                     "name email phone role qualification specialization consultationPrice appointmentPrice department",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" },
//                 ],
//             })
//             .populate("patient_id", "name email phone code")
//             .sort({ createdAt: -1 })
//             .skip(skip)
//             .limit(parseInt(limit));

//         const validAppointments = fetchAllAppointments.filter(
//             (app) => app.doctor_id && app.doctor_id._id
//         );

//         if (validAppointments.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message:
//                     "No valid appointments found. Doctor does not exist in User table.",
//             });
//         }

//         const transformedAppointments = validAppointments.map((app) => {
//             const doctor = app.doctor_id;
//             return {
//                 ...app.toObject(),
//                 doctor_id: {
//                     ...doctor.toObject(),
//                     specialization: doctor.specialization?.map((s) => s.name) || [],
//                     qualification: doctor.qualification?.map((q) => q.name) || [],
//                     department: doctor.department?.name || null,
//                 },
//             };
//         });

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





// exports.getAllDoctorAppoinment = async (req, res) => {
//     try {
//         const { doctor_id, appointmentDate,page = 1, limit = 10 } = req.body || {};
//         let filter = {};

//         if (doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
//             filter.doctor_id = doctor_id;
//         }

//         if (appointmentDate) {
//             filter.appointmentDate = appointmentDate;
//         }

//         const fetchAllAppointments = await BookAppoinment.find(filter)
//             .populate({
//                 path: "doctor_id",
//                 select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" }
//                 ]
//             })
//             .populate("patient_id", "name email phone").sort({ appointmentDate: -1 });


//         const validAppointments = fetchAllAppointments.filter(
//             (app) => app.doctor_id && app.doctor_id._id
//         );

//         if (validAppointments.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "No valid appointments found. Doctor does not exist in User table."
//             });
//         }


//         const transformedAppointments = validAppointments.map(app => {
//             const doctor = app.doctor_id;
//             return {
//                 ...app.toObject(),
//                 doctor_id: {
//                     ...doctor.toObject(),
//                     specialization: doctor.specialization?.map(s => s.name) || [],
//                     qualification: doctor.qualification?.map(q => q.name) || [],
//                     department: doctor.department?.name || null
//                 }
//             };
//         });

//         return res.status(200).json({
//             status: "1",
//             message: "Appointment(s) fetched successfully",
//             count: transformedAppointments.length,
//             data: transformedAppointments,
//         });

//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message,
//         });
//     }
// };


// exports.getAllDoctorAppoinment = async (req, res) => {
//     try {
//         const { doctor_id, appointmentDate } = req.body || {};
//         let filter = {};

//         if (doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
//             filter.doctor_id = doctor_id;
//         }

//         if (appointmentDate) {
//             filter.appointmentDate = appointmentDate;
//         }

//         const fetchAllAppointments = await BookAppoinment.find(filter).populate({
//                 path: "doctor_id",
//                 select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" }
//                 ]
//             })
//             .populate("patient_id", "name email phone");

//         if (fetchAllAppointments.length === 0) {
//             return res.status(200).json({
//                 status: "1",
//                 message: "No appointments found for the given criteria",
//                 data: []
//             });
//         }

//         return res.status(200).json({
//             status: "1",
//             message: "Appointment(s) fetched successfully",
//             count: fetchAllAppointments.length,
//             data: fetchAllAppointments,
//         });

//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message,
//         });
//     }
// };

// exports.addDoctorLeave = async (req, res) => {
//     try {
//         const { doctor_id, leave_date, reason } = req.body;
//         const existLeave = await DoctorLeave.findOne({ doctor_id, leave_date });
//         if (existLeave) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Leave already assigned for this date"
//             });
//         }

//         const newLeave = new DoctorLeave({
//             doctor_id,
//             leave_date,
//             reason,
//             createdBy: req.userId
//         });

//         await newLeave.save();

//         return res.status(200).json({
//             status: "1",
//             message: "Doctor leave added successfully"
//         });

//     } catch (error) {
//         return res.status(500).json({ status: "0", message: error.message });
//     }
// };


// 👉 sabse upar import karna hoga

exports.addDoctorLeave = async (req, res) => {
    try {
        const { doctor_id, leave_date, reason } = req.body;

        const existLeave = await DoctorLeave.findOne({ doctor_id, leave_date });
        if (existLeave) {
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

                }
            }
        }

        return res.status(200).json({
            status: "1",
            message: "Doctor leave added, appointments cancelled & patients notified"
        });

    } catch (error) {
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



