const mongoose = require('mongoose');
const moment = require('moment-timezone')
const PrescriptionParent = require('../models/doctor/prescription_parent_model')
const PrescriptionMedicine = require('../models/doctor/prescription_medicine_model')
const User = require('../models/users/users_model')
const Counter = require('../models/admin/code_genrater')
const DoctorSchedule = require('../models/admin/doctor_slot')
const BookAppoinment = require('../models/doctor/appoinments_model')
const AppointmentPrescription = require('../models/patient_nurse/appointment_prescription_model')
const DoctorLeave = require('../models/doctor/doctor_leave')
const Payment = require('../models/doctor/payments_schema');
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");
const { sendEmail } = require("../utlis/send_email");
require('dotenv').config();

async function getNextCode() {
    const counter = await Counter.findOneAndUpdate(
        { name: 'prescriptions' },
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
    );

    const paddedNumber = String(counter.seq).padStart(6, '0');
    return `PRES-${paddedNumber}`;
};

exports.createPrescriptionParent = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.Please provide required field(s)."
            })
        }
        const createdBy = req.userId;
        const { patientId } = req.body;
        if (!mongoose.Types.ObjectId.isValid(patientId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient id"
            })
        }

        const existsPatient = await User.findOne({
            _id: patientId,
            role: "patient"
        });

        if (!existsPatient) {

            return res.status(400).json({
                status: "0",
                message: "Patient not found"
            })

        }
        const prescriptionCode = await getNextCode();

        const newPrescription = new PrescriptionParent({
            prescriptionCode,
            patientId,
            createdBy,
        });

        await newPrescription.save();

        res.status(200).json({
            status: 1,
            message: "Prescription parent created",
            parentId: newPrescription._id,
            prescriptionCode: prescriptionCode,
        });
    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }


};

exports.addMedicineToPrescription = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.Please provide required field(s)."
            })
        }
        const createdBy = req.userId;

        const { medicines, parentId, gernal_notes } = req.body;

        if (!mongoose.Types.ObjectId.isValid(parentId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid prescription ID format"
            })
        }
        const parent = await PrescriptionParent.findById(parentId);
        if (!parent) {
            return res.status(400).json({ status: 0, message: "Invalid prescription ID" });
        }


        if (!Array.isArray(medicines) || medicines.length === 0) {
            return res.status(400).json({ status: 0, message: "Medicines array is required" });
        }

        const prescriptionDoc = await PrescriptionMedicine.create({
            parentId,
            medicines,
            createdBy,
            gernal_notes,
            updatedBy: createdBy,
        });


        res.status(200).json({
            status: 1,
            message: "Medicines added successfully",
            data: prescriptionDoc,
        });
    } catch (err) {
        console.error("Error adding medicines:", err);
        res.status(500).json({ status: "0", message: err.message });
    }
};

exports.getPrescriptionHeaderBasedOnPatient = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.Please provide required field(s)."
            })
        }

        const { patientId } = req.body;
        if (!mongoose.Types.ObjectId.isValid(patientId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient ID format"
            })
        }

        const exitsPatient = await User.findOne({
            _id: patientId,
            role: "patient"
        })
        if (!exitsPatient) {
            return res.status(400).json({
                status: "0",
                message: "Patient not found."
            })
        }

        const exitsPrescription = await PrescriptionParent.find({
            patientId
        }).populate({
            path: "createdBy",
            select: "name"
        })
        if (!exitsPrescription) {
            return res.status(400).json({
                status: "0",
                message: "Prescription not found for this patient"
            });
        }

        const finalResponse = await exitsPrescription.map(res => {
            const prescriptionObj = res.toObject();
            return {
                ...prescriptionObj,
                createdBy: prescriptionObj.createdBy?._id || '',
                doctor_name: prescriptionObj.createdBy?.name || ''
            }
        })

        // Uncomment If data needed in single api prescription and medicines
        //         const prescriptionIds = exitsPrescription.map(p => p._id);

        //         const exitsMedicine = await PrescriptionMedicine.find({
        //             parentId: { $in: prescriptionIds }

        //         });

        //         if (!exitsMedicine) {
        //             return res.status(400).json({
        //                 status: "0",
        //                 message: "Medicine not found for this patient"
        //             })
        //         }

        //    const prescriptions = exitsPrescription.map(prescription => {
        //     const medicineData = exitsMedicine.filter(med => med.parentId.toString() === prescription._id.toString());
        //     return {
        //         ...prescription.toObject(),
        //         medicines: medicineData
        //     };
        // });

        return res.status(200).json({
            status: "1",
            message: "Prescription fetched successfully",
            data: finalResponse
        });


    } catch (err) {
        return res.status(500).
            json({
                status: "0",
                message: err.message
            });
    }
}

exports.getLinesBasedOnPrescription = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.please provide required field(s)."
            })
        }

        const { prescription_id } = req.body;
        if (!mongoose.Types.ObjectId.isValid(prescription_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid prescription_id format"
            })
        }

        const exitsprescription = await PrescriptionParent.findById(prescription_id);

        if (!exitsprescription) {
            return res.status(400).json({
                status: "0",
                message: "Prescription not found"
            })
        }

        const exitsPrescriptionMedicine = await PrescriptionMedicine.find({
            parentId: prescription_id
        }).populate({
            path: 'createdBy', select: 'createdBy name qualification specialist department',
            populate: {
                path: 'hospital_id',
                select: 'hospital_name hospital_code'
            }
        })
            .populate('parentId', 'prescriptionCode');

        if (exitsPrescriptionMedicine.length === 0) {
            return res.status(400).json({
                status: "0",
                message: "Medicine not found against this prescription"
            });
        }

        // const finalResponse = await exitsPrescriptionMedicine.map(res=>{
        //     const medicineDataObj = res.toObject();
        //     return{
        //         ...medicineDataObj,
        //         createdBy:medicineDataObj?.createdBy._id||'',
        //         prescriptionCode:medicineDataObj?.createdBy.prescriptionCode||''
        //     }
        // })
        const finalResponse = exitsPrescriptionMedicine.map(res => {
            const medicineDataObj = res.toObject();
            return {
                _id: medicineDataObj._id,
                parentId: medicineDataObj.parentId?._id || '',
                gernal_notes: medicineDataObj.gernal_notes || '',
                prescriptionCode: medicineDataObj.parentId?.prescriptionCode || '',
                medicines: medicineDataObj.medicines,
                createdBy: medicineDataObj.createdBy?._id || '',
                doctorName: medicineDataObj.createdBy?.name || '',
                qualification: medicineDataObj.createdBy?.qualification || '',
                specialist: medicineDataObj.createdBy?.specialist || '',
                department: medicineDataObj.createdBy?.department || '',
                hospitalId: medicineDataObj.createdBy?.hospital_id?._id || '',
                hospitalName: medicineDataObj.createdBy?.hospital_id?.hospital_name || '',
                hospitalCode: medicineDataObj.createdBy?.hospital_id?.hospital_code || '',
                createdAt: medicineDataObj.createdAt,
                updatedAt: medicineDataObj.updatedAt,
                __v: medicineDataObj.__v
            };
        });


        return res.status(200).json({
            status: "1",
            message: "Medicine Prescription fecthed successfully",
            ...finalResponse.length === 1 ? finalResponse[0] : finalResponse
            //...exitsPrescriptionMedicine[0]?._doc
        })


    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        })
    }
}

exports.getDoctorsByDate = async (req, res) => {
    try {
        const { date } = req.body;
        const role = req.role;
        const userId = req.userId;

        if (!date) {
            return res.status(400).json({ status: "0", message: "Date is required" });
        }

        const dayName = moment(date, "YYYY-MM-DD").tz("Asia/Kolkata").format("dddd");

        // 1️⃣ Get hospital_id for nurse or hospital roles
        let hospitalIdFilter = {};
        if (role === "hospital" || role === "nurse") {
            const user = await User.findById(userId);
            if (!user) return res.status(404).json({ status: "0", message: "User not found" });
            hospitalIdFilter.hospital_id =

                user.hospital_id;
        }

        const activeDoctorIds = await User.find({
            role: "doctor",
            isActive: true,
        }).distinct("_id");
        // 2️⃣ Get doctors on leave
        const leaveDoctorIds = await DoctorLeave.find({ leave_date: date }).distinct("doctor_id");

        // 3️⃣ Fetch schedules filtered by day and hospital (if hospitalIdFilter exists)
        const schedules = await DoctorSchedule.find({
            day_of_week: dayName,
            doctor_id: { $in: activeDoctorIds, $nin: leaveDoctorIds },
            isActive: true,
            ...hospitalIdFilter
        })
            .populate({
                path: "doctor_id",
                select: "name email phone role qualification specialization consultationPrice appointmentPrice department hospital_id",
                populate: [
                    { path: "specialization", select: "name" },
                    { path: "qualification", select: "name" },
                    { path: "department", select: "name" }
                ]
            })
            .populate("hospital_id", "hospital_name address");

        // 4️⃣ Group doctors and generate slots
        const doctorMap = {};

        for (const schedule of schedules) {
            const slots = [];
            const start = moment(`${date} ${schedule.available_from}`, "YYYY-MM-DD hh:mm A");
            const end = moment(`${date} ${schedule.available_to}`, "YYYY-MM-DD hh:mm A");

            while (start < end) {
                slots.push(start.format("HH:mm"));
                start.add(schedule.slot_duration, "minutes");
            }

            const doctorId = schedule.doctor_id._id.toString();

            if (!doctorMap[doctorId]) {
                doctorMap[doctorId] = {
                    doctor: {
                        ...schedule.doctor_id.toObject(),
                        specialization: schedule.doctor_id.specialization.map(s => s.name),
                        qualification: schedule.doctor_id.qualification.map(q => q.name),
                        department: schedule.doctor_id.department?.name || null
                    },
                    hospital: schedule.hospital_id,
                    day: dayName,
                    appointment_type: schedule.appointment_type,
                    slot_duration: schedule.slot_duration,
                    location: schedule.location,
                    slots: []
                };
            }

            doctorMap[doctorId].slots.push(...slots);
        }

        const result = Object.values(doctorMap);

        if (result.length === 0) {
            return res.status(400).json({ status: "0", message: "No doctors available (either no schedule or on leave)" });
        }

        return res.status(200).json({
            success: true,
            date,
            day: dayName,
            count: result.length,
            doctors: result
        });

    } catch (error) {
        return res.status(500).json({ status: "0", message: error.message });
    }
};


// exports.getDoctorsByDate = async (req, res) => {
//     try {
//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body must not be empty. Please provide required field(s)"
//             });
//         }

//         const { date } = req.body; // format: YYYY-MM-DD

//         if (!date) {
//             return res.status(400).json({ success: false, message: "Date is required" });
//         }

//         const dayName = moment(date, "YYYY-MM-DD").tz("Asia/Kolkata").format("dddd");

//         // Doctors on leave
//         const leaveDoctorIds = await DoctorLeave.find({ leave_date: date }).distinct("doctor_id");

//         const schedules = await DoctorSchedule.find({
//             day_of_week: dayName,
//             doctor_id: { $nin: leaveDoctorIds }
//         })
//             .populate({
//                 path: "doctor_id",
//                 select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" }
//                 ]
//             })
//             .populate("hospital_id", "name address");

//         // Group doctors
//         const doctorMap = {};

//         for (const schedule of schedules) {
//             const slots = [];
//             const start = moment(`${date} ${schedule.available_from}`, "YYYY-MM-DD hh:mm A");
//             const end = moment(`${date} ${schedule.available_to}`, "YYYY-MM-DD hh:mm A");

//             while (start < end) {
//                 slots.push(start.format("HH:mm"));
//                 start.add(schedule.slot_duration, "minutes");
//             }

//             const doctorId = schedule.doctor_id._id.toString();

//             if (!doctorMap[doctorId]) {
//                 doctorMap[doctorId] = {
//                     doctor: {
//                         ...schedule.doctor_id.toObject(),
//                         specialization: schedule.doctor_id.specialization.map(s => s.name),
//                         qualification: schedule.doctor_id.qualification.map(q => q.name),
//                         department: schedule.doctor_id.department?.name || null
//                     },
//                     hospital: schedule.hospital_id,
//                     day: dayName,
//                     appointment_type: schedule.appointment_type,
//                     slot_duration: schedule.slot_duration,
//                     location: schedule.location,
//                     slots: []
//                 };
//             }

//             // Merge slots
//             doctorMap[doctorId].slots.push(...slots);
//         }

//         const result = Object.values(doctorMap);

//         if (result.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "No doctors available (either no schedule or on leave)"
//             });
//         }

//         return res.status(200).json({
//             success: true,
//             date,
//             day: dayName,
//             count: result.length,
//             doctors: result
//         });


//     } catch (error) {
//         return res.status(500).json({ success: false, message: error.message });
//     }
// };

exports.getAppoinmentBasedOnPatient = async (req, res) => {
    try {
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty. Please provide required field(s)"
            });
        }

        const { patientId, doctorId } = req.body;

        if (!patientId) {
            return res.status(400).json({
                status: "0",
                message: "Patient ID is required"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(patientId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient id format"
            });
        }

        if (doctorId && !mongoose.Types.ObjectId.isValid(doctorId)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid doctor id format"
            });
        }

        const exitsUser = await User.findOne({ _id: patientId, role: 'patient' });
        if (!exitsUser) {
            return res.status(400).json({
                status: "0",
                message: "Patient not found"
            });
        }

        // Query condition banayenge
        let query = { patient_id: patientId };
        if (doctorId) {
            query.doctor_id = doctorId;
        }



        const allAppointment = await BookAppoinment.find(query)
            .populate("doctor_id", "-password -__v -createdBy -updatedBy")
            .populate("patient_id", "-password -__v -createdBy -updatedBy")
            .lean().sort({ appointmentDate: -1 });

        if (!allAppointment.length) {
            return res.status(400).json({
                status: "0",
                message: "Appointment not found"
            });
        }
        const BASE_URL = process.env.BASE_URL || "http://localhost:5000";
        for (let app of allAppointment) {
            const prescription = await AppointmentPrescription.findOne({ appointmentId: app._id })
                .select("nextScheduleDate");
            app.nextScheduleDate = prescription ? prescription.nextScheduleDate : null;

            if (app.doctor_id && app.doctor_id.certificate) {
                app.doctor_id.certificate = `${BASE_URL}${app.doctor_id.certificate}`;
            } else {
                app.doctor_id.certificate = null;
            }

            if (app.patient_id && app.patient_id.certificate) {
                app.patient_id.certificate = `${BASE_URL}${app.patient_id.certificate}`;
            } else {
                app.patient_id.certificate = null;
            }
        }

        // for (let app of allAppointment) {
        //     const prescription = await AppointmentPrescription.findOne({ appointmentId: app._id })
        //         .select("nextScheduleDate");
        //     app.nextScheduleDate = prescription ? prescription.nextScheduleDate : null;
        // }

        return res.status(200).json({
            status: "1",
            message: "Appointment fetch successfully",
            data: allAppointment
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};
exports.getPaymentsForDoctorWise = async (req, res) => {
    try {
        const doctorId = req.userId;
        console.log(`${doctorId}`)


        const doctor = await User.findOne({ _id: doctorId, role: "doctor" });
        if (!doctor) {
            return res
                .status(400)
                .json({ success: false, message: "Doctor not found or not a doctor" });
        }

        const appointments = await BookAppoinment.find({
            doctor_id: doctorId,
            status: "Completed",
        });

        const totalTillNow = appointments.length * (doctor.appointmentPrice || 0);

        const today = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
        const todayAppointments = appointments.filter(
            (appt) => appt.appointmentDate === today
        );
        const todayTotal = todayAppointments.length * (doctor.appointmentPrice || 0);

        const datewiseMap = {};
        appointments.forEach((appt) => {
            const date = appt.appointmentDate;
            if (!datewiseMap[date]) {
                datewiseMap[date] = 0;
            }
            datewiseMap[date] += doctor.appointmentPrice || 0;
        });

        const datewiseSummary = Object.entries(datewiseMap).map(([date, total]) => ({
            date,
            totalPayment: total,
        }));

        res.status(200).json({
            success: true,
            doctorId,
            doctorName: doctor.name,
            appointment_fees: doctor.appointmentPrice || 0,
            totalTillNow,
            today: {
                date: today,
                appointments: todayAppointments.length,
                totalPayment: todayTotal,
            },
            datewiseSummary,
        });
    } catch (error) {
        console.error("Error in getDoctorPayments:", error);
        res.status(500).json({ success: false, message: "Server Error" });
    }
};

//Commented worked on 06/jan/2026
// exports.addPaymentFromAppointment = async (req, res) => {
//     try {
//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body is empty.Please provide require field(s)"
//             })
//         }

//         const { payment_method, transaction_number, amount, patient_id, doctor_id, appointment_id } = req.body;

//         if (!payment_method || !amount || !doctor_id || !patient_id || !appointment_id) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Please provide payment_method, amount, patient_id, doctor_id, appointment_id"
//             });
//         }

//         // const oldAppointment = await BookAppoinment.findById(appointment_id).populate("patient_id doctor_id");
//         const oldAppointment = await BookAppoinment.findById(appointment_id)
//             .populate({
//                 path: "doctor_id",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "name" },
//                     { path: "hospital_id", select: "hospital_name" }
//                 ]
//             })
//             .populate("patient_id");


//         console.log(`appoinment details ${oldAppointment}`);

//         if (!oldAppointment) {
//             return res.status(404).json({ status: "0", message: "Appointment not found" });
//         }

//         if (oldAppointment.status !== "Pending") {
//             return res.status(400).json({
//                 status: "0",
//                 message: "This appointment already has a payment"
//             });
//         }

//         const newPayment = new Payment({
//             payment_method,
//             transaction_number: transaction_number || null,
//             amount,
//             patient_id,
//             doctor_id,
//             appointment_id,
//         });

//         await newPayment.save();

//         oldAppointment.status = "Confirmed";
//         oldAppointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
//         oldAppointment.updatedBy = req.userId;
//         await oldAppointment.save();
//         const receiptData = {
//             // Clinic Details
//             clinicName: oldAppointment.doctor_id?.hospital_id?.hospital_name || "Clinic",
//             clinicAddress1: "Shop no. 37, S2S Square",
//             clinicAddress2: "Near Sohrab Gate Bus Stand",
//             clinicAddress3: "Garh Road, Meerut, Uttar Pradesh",
//             clinicPhone: "9259679607",
//             clinicEmail: "gastrohealclinic@gmail.com",

//             // Bill Details
//             billNumber: oldAppointment.code,
//             receiptNo: newPayment._id.toString(),
//             billDate: moment().format("DD MMM YYYY, hh:mm A"),

//             // Patient Details
//             patientName: oldAppointment.patient_id?.name || "N/A",
//             patientID: oldAppointment.patient_id?.code || "N/A",
//             patientMobile: oldAppointment.patient_id?.phone || "N/A",

//             // Doctor Details
//             doctorName: oldAppointment.doctor_id?.name || "N/A",
//             specialization:
//                 oldAppointment.doctor_id?.specialization?.[0]?.name || "N/A",
//             qualification:
//                 oldAppointment.doctor_id?.qualification?.[0]?.name || "N/A",
//             department: oldAppointment.doctor_id?.department?.name || "N/A",

//             // Payment Details
//             itemName: "Consultation Fee",
//             qty: 1,
//             amount: amount,
//             discount: 0,
//             gst: 0,
//             totalAmount: amount,
//             payableAmount: amount,
//             paidVia: payment_method,
//             transactionId: transaction_number || "N/A",

//             // Footer
//             createdBy: "Reception",
//             createdOn: moment().format("DD/MM/YYYY"),
//         };




//         const templatePath = path.join(__dirname, "../pdf/invoice.html");

//         if (!fs.existsSync(templatePath)) {
//             console.log("❌ invoice.html not found at:", templatePath);
//         }

//         let html = "";
//         try {
//             html = fs.readFileSync(templatePath, "utf8");
//         } catch (err) {
//             html = "<h1>Invoice</h1><p>Template file missing</p>";
//         }

//         Object.keys(receiptData).forEach(key => {
//             html = html.replace(`{{${key}}}`, receiptData[key]);
//         });

//         // const browser = await puppeteer.launch({ headless: "new" });
//         const browser = await puppeteer.launch({
//   headless: true,
//   args: [
//     "--no-sandbox",
//     "--disable-setuid-sandbox",
//     "--disable-dev-shm-usage",
//     "--disable-gpu",
//     "--single-process"
//   ]
// });
//         const page = await browser.newPage();
//         await page.setContent(html, { waitUntil: "networkidle0" });

//         const pdfBuffer = await page.pdf({
//             format: "A4",
//             printBackground: true,
//             margin: { top: "20px", bottom: "20px" },
//         });

//         await browser.close();


//         const invoiceDir = path.join(__dirname, "../uploads/invoices");

//         if (!fs.existsSync(invoiceDir)) {
//             fs.mkdirSync(invoiceDir, { recursive: true });
//             console.log("📁 invoices folder created");
//         }

//         const fileName = `invoice_${Date.now()}.pdf`;
//         const filePath = path.join(invoiceDir, fileName);

//         fs.writeFileSync(filePath, pdfBuffer);

//         const baseUrl = process.env.BASE_URL;
//         const pdfUrl = `${baseUrl}/uploads/invoices/${fileName}`;


//         if (receiptData.email) {
//             (async () => {
//                 try {
//                     sendEmail(
//                         "dheeraj.sh@amysoftech.in",
//                         null,
//                         "Your Appointment Payment Invoice",
//                         "",
//                         `
//   <p>Hello ${receiptData.patientName},</p>
//   <p>Thank you for your payment.</p>
//   <p>You can download your invoice here:</p>
//   <a href="${pdfUrl}">${pdfUrl}</a>
//   `
//                     );

//                 } catch (mailErr) {
//                     console.log("❌ Email send failed:", mailErr.message);
//                 }
//             })();
//         }

//         return res.status(200).json({
//             status: "1",
//             message: "Payment successful, invoice emailed",
//             data: newPayment,
//             pdfUrl: pdfUrl
//         });

//     } catch (error) {
//         console.log(error);
//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         });
//     }
// };

const fs = require("fs");
const path = require("path");
const moment = require("moment-timezone");
const puppeteer = require("puppeteer");

exports.addPaymentFromAppointment = async (req, res) => {
  try {
    /* ================= BASIC VALIDATION ================= */

    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty"
      });
    }

    const {
      payment_method,
      transaction_number,
      amount,
      patient_id,
      doctor_id,
      appointment_id
    } = req.body;

    if (!payment_method || !amount || !doctor_id || !patient_id || !appointment_id) {
      return res.status(400).json({
        status: "0",
        message: "Missing required fields"
      });
    }

    /* ================= FETCH APPOINTMENT ================= */

    const oldAppointment = await BookAppoinment.findById(appointment_id)
      .populate({
        path: "doctor_id",
        populate: [
          { path: "specialization", select: "name" },
          { path: "qualification", select: "name" },
          { path: "department", select: "name" },
          { path: "hospital_id", select: "hospital_name" }
        ]
      })
      .populate("patient_id");

    if (!oldAppointment) {
      return res.status(404).json({ status: "0", message: "Appointment not found" });
    }

    if (oldAppointment.status !== "Pending") {
      return res.status(400).json({
        status: "0",
        message: "Payment already completed for this appointment"
      });
    }

    /* ================= SAVE PAYMENT ================= */

    const newPayment = new Payment({
      payment_method,
      transaction_number: transaction_number || null,
      amount,
      patient_id,
      doctor_id,
      appointment_id
    });

    await newPayment.save();

    /* ================= CONFIRM APPOINTMENT ================= */

    oldAppointment.status = "Confirmed";
    oldAppointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
    oldAppointment.updatedBy = req.userId;
    await oldAppointment.save();

    console.log("✅ Payment saved & appointment confirmed");

    /* ================= RECEIPT DATA ================= */

    const receiptData = {
      clinicName: oldAppointment.doctor_id?.hospital_id?.hospital_name || "Clinic",
      clinicAddress1: "Shop no. 37, S2S Square",
      clinicAddress2: "Near Sohrab Gate Bus Stand",
      clinicAddress3: "Garh Road, Meerut, Uttar Pradesh",
      clinicPhone: "9259679607",
      clinicEmail: "gastrohealclinic@gmail.com",

      billNumber: oldAppointment.code,
      receiptNo: newPayment._id.toString(),
      billDate: moment().format("DD MMM YYYY, hh:mm A"),

      patientName: oldAppointment.patient_id?.name || "N/A",
      patientID: oldAppointment.patient_id?.code || "N/A",
      patientMobile: oldAppointment.patient_id?.phone || "N/A",

      doctorName: oldAppointment.doctor_id?.name || "N/A",
      specialization: oldAppointment.doctor_id?.specialization?.[0]?.name || "N/A",
      qualification: oldAppointment.doctor_id?.qualification?.[0]?.name || "N/A",
      department: oldAppointment.doctor_id?.department?.name || "N/A",

      itemName: "Consultation Fee",
      qty: 1,
      amount,
      discount: 0,
      gst: 0,
      totalAmount: amount,
      payableAmount: amount,
      paidVia: payment_method,
      transactionId: transaction_number || "N/A",

      createdBy: "Reception",
      createdOn: moment().format("DD/MM/YYYY")
    };

    /* ================= LOAD HTML TEMPLATE ================= */

    const templatePath = path.join(__dirname, "../pdf/invoice.html");
    let html = "<h1>Invoice</h1>";

    if (fs.existsSync(templatePath)) {
      html = fs.readFileSync(templatePath, "utf8");
    }

    for (const [key, value] of Object.entries(receiptData)) {
      const regex = new RegExp(`{{${key}}}`, "g");
      html = html.replace(regex, value ?? "");
    }

    /* ================= PDF GENERATION (SAFE) ================= */

    let pdfUrl = null;

    try {
      const browser = await puppeteer.launch({
        headless: true,
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
          "--single-process"
        ]
      });

      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });

      const pdfBuffer = await page.pdf({
        format: "A4",
        printBackground: true
      });

      await browser.close();

      const invoiceDir = path.join(__dirname, "../uploads/invoices");
      if (!fs.existsSync(invoiceDir)) {
        fs.mkdirSync(invoiceDir, { recursive: true });
      }

      const fileName = `invoice_${Date.now()}.pdf`;
      const filePath = path.join(invoiceDir, fileName);

      fs.writeFileSync(filePath, pdfBuffer);

      pdfUrl = `${process.env.BASE_URL}/uploads/invoices/${fileName}`;
      console.log("📄 Invoice generated:", pdfUrl);

    } catch (pdfErr) {
      console.error("❌ PDF generation failed:", pdfErr.message);
    }

    /* ================= EMAIL (SAFE) ================= */

    try {
      const patientEmail = oldAppointment.patient_id?.email;
      if (patientEmail && pdfUrl) {
        sendEmail(
          patientEmail,
          null,
          "Your Appointment Payment Invoice",
          "",
          `
            <p>Hello ${receiptData.patientName},</p>
            <p>Thank you for your payment.</p>
            <p>Download your invoice:</p>
            <a href="${pdfUrl}">${pdfUrl}</a>
          `
        );
        console.log("📩 Invoice email sent");
      }
    } catch (mailErr) {
      console.error("❌ Email failed:", mailErr.message);
    }

    /* ================= FINAL RESPONSE ================= */

    return res.status(200).json({
      status: "1",
      message: pdfUrl
        ? "Payment successful, invoice generated"
        : "Payment successful, invoice pending",
      data: newPayment,
      pdfUrl
    });

  } catch (error) {
    console.error("🔥 Critical error:", error);
    return res.status(500).json({
      status: "0",
      message: "Internal server error"
    });
  }
};


//Before 06/jan/2026
// exports.addPaymentFromAppointment = async (req, res) => {
//     try {

//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body is empty.Please provide require field(s)"
//             })
//         }
//         const { payment_method, transaction_number, amount, patient_id, doctor_id, appointment_id } = req.body;

//         if (!payment_method || !amount || !doctor_id || !patient_id || !appointment_id) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Please provide payment_method, amount, patient_id, doctor_id, appointment_id"
//             });
//         }

//         const oldAppointment = await BookAppoinment.findById(appointment_id);
//         if (!oldAppointment) {
//             return res.status(404).json({ status: "0", message: "Appointment not found" });
//         }
//         if (oldAppointment.status !== "Pending") {
//             return res.status(400).json({
//                 status: "0",
//                 message: "This appointment already has a payment"
//             });
//         }

//         if (!mongoose.Types.ObjectId.isValid(patient_id) || !mongoose.Types.ObjectId.isValid(doctor_id)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Invalid patient_id or doctor_id"
//             });
//         }

//         const exitsPatient = await User.findOne({ _id: patient_id, role: "patient" });
//         const exitsDoctor = await User.findOne({ _id: doctor_id, role: "doctor" });

//         if (!exitsPatient) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient not found"
//             })
//         }

//         if (!exitsDoctor) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Doctor not found"
//             })
//         }

//         if (transaction_number && transaction_number.trim() !== "") {
//             const existingPayment = await Payment.findOne({ transaction_number });
//             if (existingPayment) {
//                 return res.status(400).json({
//                     status: "0",
//                     message: "Transaction number already exists"
//                 });
//             }
//         }




//         const appointmentPayment = await Payment.findOne({ appointment_id });
//         if (appointmentPayment) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Payment already exists for this appointment"
//             });
//         }

//         const newPayment = new Payment({
//             payment_method,
//             transaction_number: transaction_number?.trim() || null,
//             amount,
//             patient_id,
//             doctor_id,
//             appointment_id,

//         });

//         await newPayment.save();


//         oldAppointment.status = "Confirmed";
//         oldAppointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
//         oldAppointment.updatedBy = req.userId;
//         await oldAppointment.save();

//         return res.status(200).json({
//             status: "1",
//             message: "Appointment payment successful & confirmed",
//             data: newPayment
//         });

//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         });
//     }
// };

exports.getDoctorPayments = async (req, res) => {
    try {
        let doctor_id;

        if (req.role === "doctor") {
            doctor_id = req.userId;
        } else {
            doctor_id = req.body.doctor_id;
        }

        if (!doctor_id) {
            return res.status(400).json({
                status: "0",
                message: "doctor_id not found"
            });
        }

        // Fetch payments
        const payments = await Payment.find({ doctor_id })
            .populate({ path: "patient_id", select: "name email phone" })
            .sort({ createdAt: -1 });

        if (!payments || payments.length === 0) {
            return res.status(404).json({
                status: "0",
                message: "No payment records found for this doctor"
            });
        }

        // Get doctor info
        const doctor = await User.findById(doctor_id).select("name appointment_fees code");
        const appointment_fees = doctor.appointment_fees || 0;

        // Total till now
        const totalTillNow = payments.reduce((sum, p) => sum + p.amount, 0);

        // Today summary
        const todayDate = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
        const todayPayments = payments.filter(p => moment(p.createdAt).tz("Asia/Kolkata").format("YYYY-MM-DD") === todayDate);
        const todaySummary = {
            date: todayDate,
            appointments: todayPayments.length,
            totalPayment: todayPayments.reduce((sum, p) => sum + p.amount, 0)
        };

        // Date-wise summary
        const datewiseSummaryMap = {};
        payments.forEach(p => {
            const date = moment(p.createdAt).tz("Asia/Kolkata").format("YYYY-MM-DD");
            if (!datewiseSummaryMap[date]) {
                datewiseSummaryMap[date] = { totalPayment: 0, appointments: 0 };
            }
            datewiseSummaryMap[date].totalPayment += p.amount;
            datewiseSummaryMap[date].appointments += 1;
        });
        const datewiseSummary = Object.keys(datewiseSummaryMap)
            .sort()
            .map(date => ({
                date,
                totalPayment: datewiseSummaryMap[date].totalPayment,
                appointments: datewiseSummaryMap[date].appointments
            }));

        // Response
        return res.status(200).json({
            success: "1",
            message: "Payments fetched successfully",
            doctorId: doctor._id,
            doctor_code: doctor.code,
            doctorName: doctor.name,
            appointment_fees,
            totalTillNow,
            today: todaySummary,
            datewiseSummary
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};


exports.getPaymentHistory = async (req, res) => {
    try {
        const { fromDate, toDate, doctor_id } = req.body;
        const userId = req.userId;
        const role = req.role;

        // Date strings
        const start = fromDate
            ? moment(fromDate).startOf("day").tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
            : moment().startOf("day").tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

        const end = toDate
            ? moment(toDate).endOf("day").tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss")
            : moment().endOf("day").tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

        let filter = { createdAt: { $gte: start, $lte: end } };

        if (role === "admin") {
            if (doctor_id) filter.doctor_id = doctor_id;
        } else if (role === "hospital") {
            const hospital = await User.findById(userId);
            if (!hospital || !hospital.hospital_id)
                return res.status(400).json({ success: false, message: "Hospital not found" });

            if (doctor_id) filter.doctor_id = doctor_id;
            else {
                const doctors = await User.find({ hospital_id: hospital.hospital_id, role: "doctor" }).select("_id");
                filter.doctor_id = { $in: doctors.map(d => d._id) };
            }
        } else if (role === "nurse") {
            const nurse = await User.findById(userId);
            if (!nurse || !nurse.hospital_id)
                return res.status(400).json({ success: false, message: "Nurse's hospital not found" });

            if (doctor_id) filter.doctor_id = doctor_id;
            else {
                const doctors = await User.find({ hospital_id: nurse.hospital_id, role: "doctor" }).select("_id");
                filter.doctor_id = { $in: doctors.map(d => d._id) };
            }
        } else if (role === "doctor") {
            filter.doctor_id = userId;
        } else if (role === "patient") {
            filter.patient_id = userId;
        } else {
            return res.status(403).json({ success: false, message: "Unauthorized role" });
        }

        const payments = await Payment.find(filter)
            .populate("doctor_id", "name code")
            .populate("patient_id", "name code")
            .populate("appointment_id", "appointmentDate code");

        return res.json({ success: true, data: payments });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ success: false, message: error.message });
    }
};




// exports.getPaymentHistory = async (req, res) => {
//   try {
//     const { fromDate, toDate, hospital_id, doctor_id } = req.body;
//     const user = req.userId; // Token se aaya hua user info
//     const role = user.role;

//     // Default date = current date if not provided
//     const start = fromDate
//       ? moment(fromDate).startOf("day").tz("Asia/Kolkata").toDate()
//       : moment().startOf("day").tz("Asia/Kolkata").toDate();
//     const end = toDate
//       ? moment(toDate).endOf("day").tz("Asia/Kolkata").toDate()
//       : moment().endOf("day").tz("Asia/Kolkata").toDate();

//     let filter = {
//       createdAt: {
//         $gte: moment(start).format("YYYY-MM-DD HH:mm:ss"),
//         $lte: moment(end).format("YYYY-MM-DD HH:mm:ss"),
//       },
//     };

//     // Role-based filtering
//     if (role === "admin") {
//       // Admin: can filter by hospital/doctor if provided
//       if (hospital_id) filter.hospital_id = hospital_id;
//       if (doctor_id) filter.doctor_id = doctor_id;
//     } else if (role === "doctor") {
//       // Doctor: only see own payments
//       filter.doctor_id = user;
//     } else if (role === "nurse") {
//       // Nurse: see all doctors in nurse's hospital
//       filter.hospital_id = user;
//       if (doctor_id) filter.doctor_id = doctor_id;
//     } else if (role === "hospital") {
//       // Hospital admin: see all doctors in hospital
//       filter.hospital_id = user.hospital_id;
//       if (doctor_id) filter.doctor_id = doctor_id;
//     } else {
//       return res.status(403).json({ success: false, message: "Unauthorized role" });
//     }

//     const payments = await Payment.find(filter)
//       .populate("doctor_id", "name code")
//       .populate("patient_id", "name code")
//       .populate("appointment_id", "appointmentDate code");

//     return res.json({ success: true, data: payments });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ success: false, message: error.message });
//   }
// };


// exports.getPaymentHistory = async (req, res) => {
//   try {
//     const { fromDate, toDate, hospital_id, doctor_id } = req.body;

//     if (!fromDate)
//       return res.status(400).json({ success: false, message: "From date is required" });

//     const start = moment(fromDate).startOf("day").tz("Asia/Kolkata").toDate();
//     const end = toDate
//       ? moment(toDate).endOf("day").tz("Asia/Kolkata").toDate()
//       : moment(fromDate).endOf("day").tz("Asia/Kolkata").toDate();

//     let filter = {
//   createdAt: {
//     $gte: moment(start).format("YYYY-MM-DD HH:mm:ss"),
//     $lte: moment(end).format("YYYY-MM-DD HH:mm:ss")
//   }
// };


//     if (hospital_id) filter.hospital_id = hospital_id;
//     if (doctor_id) filter.doctor_id = doctor_id;

//     const payments = await Payment.find(filter)
//       .populate("doctor_id", "name code")
//       .populate("patient_id", "name code")
//       .populate("appointment_id", "appointmentDate code");

//     return res.json({ success: true, data: payments });
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ success: false, message: error.message });
//   }
// };










