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
        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body must not be empty. Please provide required field(s)"
            });
        }

        const { date } = req.body; // format: YYYY-MM-DD

        if (!date) {
            return res.status(400).json({ success: false, message: "Date is required" });
        }

        const dayName = moment(date, "YYYY-MM-DD").tz("Asia/Kolkata").format("dddd");

        // Doctors on leave
        const leaveDoctorIds = await DoctorLeave.find({ leave_date: date }).distinct("doctor_id");

        const schedules = await DoctorSchedule.find({
            day_of_week: dayName,
            doctor_id: { $nin: leaveDoctorIds }
        })
            .populate({
                path: "doctor_id",
                select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
                populate: [
                    { path: "specialization", select: "name" },
                    { path: "qualification", select: "name" },
                    { path: "department", select: "name" }
                ]
            })
            .populate("hospital_id", "name address");

        // Group doctors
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

            // Merge slots
            doctorMap[doctorId].slots.push(...slots);
        }

        const result = Object.values(doctorMap);

        if (result.length === 0) {
            return res.status(400).json({
                status: "0",
                message: "No doctors available (either no schedule or on leave)"
            });
        }

        return res.status(200).json({
            success: true,
            date,
            day: dayName,
            count: result.length,
            doctors: result
        });


    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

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
            .populate("doctor_id")
            .populate("patient_id")
            .lean()
            .sort({ appointmentDate: -1 });

        if (!allAppointment.length) {
            return res.status(400).json({
                status: "0",
                message: "Appointment not found"
            });
        }

        for (let app of allAppointment) {
            const prescription = await AppointmentPrescription.findOne({ appointmentId: app._id })
                .select("nextScheduleDate");
            app.nextScheduleDate = prescription ? prescription.nextScheduleDate : null;
        }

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


// exports.getDoctorsByDate = async (req, res) => {
//     try {
//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body must be empty.Please provide required filed(s)"
//             })
//         }
//         const { date } = req.body;

//         if (!date) {
//             return res.status(400).json({ success: false, message: "Date is required" });
//         }




//         const dayName = moment(date, "YYYY-MM-DD").tz("Asia/Kolkata").format("dddd");

//         const schedules = await DoctorSchedule.find({ day_of_week: dayName })
//             .populate("doctor_id", "name email phone role qualification specialization consultationPrice appointmentPrice department")
//             .populate("hospital_id", "name address");

//         // Generate slots for each doctor
//         const result = schedules.map(schedule => {
//             const slots = [];
//             const start = moment(`${date} ${schedule.available_from}`, "YYYY-MM-DD HH:mm");
//             const end = moment(`${date} ${schedule.available_to}`, "YYYY-MM-DD HH:mm");

//             while (start < end) {
//                 slots.push(start.format("HH:mm"));
//                 start.add(schedule.slot_duration, "minutes");
//             }

//             return {
//                 doctor: schedule.doctor_id,
//                 hospital: schedule.hospital_id,
//                 day: dayName,
//                 appointment_type: schedule.appointment_type,
//                 slot_duration: schedule.slot_duration,
//                 location: schedule.location,
//                 slots
//             };
//         });

//         if (result.length === 0) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Doctor not available"
//             })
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


// exports.getAppoinmentBasedOnPatient = async (req, res) => {
//     try {

//         if (!req.body) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Request body is empty.Please provide required filed(s)"
//             })
//         }
//         if (!req.body.patientId) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient ID is required"
//             });
//         }


//         const { patientId, doctorId } = req.body;
//         //const doctorId=req.userId;

//         if (!mongoose.Types.ObjectId.isValid(patientId)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: 'Invalid patient id format'
//             })
//         }
//         if (!mongoose.Types.ObjectId.isValid(doctorId)) {
//             return res.status(400).json({
//                 status: "0",
//                 message: 'Invalid doctor id format'
//             })
//         }

//         const exitsUser = await User.findOne({ _id: patientId, role: 'patient' });

//         if (!exitsUser) {
//             return res.status(400).json({
//                 status: "0",
//                 message: "Patient not found"
//             })
//         }


//         const allAppointment = await BookAppoinment.find({ patient_id: patientId, doctor_id: doctorId })
//         .populate("doctor_id")
//         .populate("patient_id")
//         .lean().sort({ appointmentDate: -1 });

//         if (!allAppointment.length) {
//             return res.status(400).json({
//                 status: '0',
//                 message: "Appoinment not found"
//             })
//         }
//         for (let app of allAppointment) {
//             const prescription = await AppointmentPrescription.findOne({ appointmentId: app._id }).select("nextScheduleDate");
//             app.nextScheduleDate = prescription ? prescription.nextScheduleDate : null;
//         }

//         return res.status(200).json({
//             status: "1",
//             message: "Appoinment fetch successfully",
//             data: allAppointment
//         })



//     } catch (error) {
//         return res.status(500).json({
//             status: "0",
//             message: error.message
//         })
//     }
// }


exports.getDoctorPayments = async (req, res) => {
    try {
        const doctorId = req.userId;
        console.log(`${doctorId}`)


        const doctor = await User.findOne({ _id: doctorId, role: "doctor" });
        if (!doctor) {
            return res
                .status(400)
                .json({ success: false, message: "Doctor not found or not a doctor" });
        }

        // 🔹 Fetch all completed appointments for this doctor
        const appointments = await BookAppoinment.find({
            doctor_id: doctorId,
            status: "Completed",
        });

        // 🔹 Total till now
        const totalTillNow = appointments.length * (doctor.appointmentPrice || 0);

        // 🔹 Current date ka total
        const today = moment().tz("Asia/Kolkata").format("YYYY-MM-DD");
        const todayAppointments = appointments.filter(
            (appt) => appt.appointmentDate === today
        );
        const todayTotal = todayAppointments.length * (doctor.appointmentPrice || 0);

        // 🔹 Datewise aggregation
        const datewiseMap = {};
        appointments.forEach((appt) => {
            const date = appt.appointmentDate; // already YYYY-MM-DD format hai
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


exports.addPaymentFromAppointment = async (req, res) => {
    try {

        if (!req.body) {
            return res.status(400).json({
                status: "0",
                message: "Request body is empty.Please provide require field(s)"
            })
        }
        const { payment_method, transaction_number, amount, patient_id, doctor_id, appointment_id } = req.body;

        if (!payment_method  || !amount || !doctor_id || !patient_id || !appointment_id) {
            return res.status(400).json({
                status: "0",
                message: "Please provide payment_method, amount, patient_id, doctor_id, appointment_id"
            });
        }

        const oldAppointment = await BookAppoinment.findById(appointment_id);
        if (!oldAppointment) {
            return res.status(404).json({ status: "0", message: "Appointment not found" });
        }
        if (oldAppointment.status !== "Pending") {
            return res.status(400).json({
                status: "0",
                message: "This appointment already has a payment"
            });
        }

        if (!mongoose.Types.ObjectId.isValid(patient_id) || !mongoose.Types.ObjectId.isValid(doctor_id)) {
            return res.status(400).json({
                status: "0",
                message: "Invalid patient_id or doctor_id"
            });
        }

        const exitsPatient = await User.findOne({_id:patient_id,role:"patient"});
        const exitsDoctor = await User.findOne({_id:doctor_id,role:"doctor"});

        if(!exitsPatient){
            return res.status(400).json({
                status:"0",
                message:"Patient not found"
            })
        }

        if(!exitsDoctor){
            return res.status(400).json({
                status:"0",
                message:"Doctor not found"
            })
        }

        const existingPayment = await Payment.findOne({ transaction_number });
        if (existingPayment) {
            return res.status(400).json({
                status: "0",
                message: "Transaction number already exists"
            });
        }

        const appointmentPayment = await Payment.findOne({ appointment_id });
        if (appointmentPayment) {
            return res.status(400).json({
                status: "0",
                message: "Payment already exists for this appointment"
            });
        }

        const newPayment = new Payment({
            payment_method,
            transaction_number,
            amount,
            patient_id,
            doctor_id,
            appointment_id,

        });

        await newPayment.save();


        oldAppointment.status = "Confirmed";
        oldAppointment.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");
        oldAppointment.updatedBy = req.userId;
        await oldAppointment.save();

        return res.status(200).json({
            status: "1",
            message: "Appointment payment successful & confirmed",
            data: newPayment
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};

exports.getPaymentsForDoctor = async (req, res) => {
    try {
        let doctor_id;

        if(req.role==="doctor"){
           doctor_id=  req.userId
        }else{
            doctor_id=  req.body.doctor_id
        }

        if (!doctor_id) {
            return res.status(400).json({
                status: "0",
                message: "doctor_id not found"
            });
        }

        const payments = await Payment.find({ doctor_id })
            .populate({ path: "patient_id", select: "name email phone" })
            .sort({ createdAt: -1 });

        if (!payments || payments.length === 0) {
            return res.status(404).json({
                status: "0",
                message: "No payment records found for this doctor"
            });
        }

        return res.status(200).json({
            status: "1",
            message: "Payments fetched successfully",
            data: payments
        });

    } catch (error) {
        return res.status(500).json({
            status: "0",
            message: error.message
        });
    }
};






