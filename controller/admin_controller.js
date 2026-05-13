const mongoose = require('mongoose')
const User = require('../models/users/users_model')
const Permission = require('../models/users/permission')
const Role = require('../models/users/role')
const Hospital = require('../models/admin/hospital_models')
const Department = require('../models/admin/department_model')
const MedicineCategory = require('../models/admin/medicine_cata')
const Medicine = require('../models/admin/medicine')
const GVRReports = require('../models/admin/gvr_models')
const DoctorSchedule = require('../models/admin/doctor_slot')
const Counter = require('../models/admin/code_genrater')
const Qualification = require('../models/admin/qualification_model')
const Specialization = require("../models/admin/specialization_model");
const moment = require("moment-timezone")
const fs = require('fs');
const path = require('path');
const { sendEmail } = require('../utlis/send_email')
require('dotenv').config();
const bcrypt = require("bcryptjs");


async function getNextCode() {
  const counter = await Counter.findOneAndUpdate(
    { name: 'doctor_slot' },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const paddedNumber = String(counter.seq).padStart(6, '0');
  return `SCHD-${paddedNumber}`;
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

exports.createPermission = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Permission name is required' });
    }

    const existing = await Permission.findOne({ name });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Permission already exists' });
    }

    const newPermission = await Permission.create({ name });
    res.status(200).json({ success: true, permission: newPermission });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Something went wrong', error: error.message });
  }
}

exports.createRole = async (req, res) => {
  try {
    const { name, permissionIds } = req.body;

    let role = await Role.findOne({ name });
    if (role) return res.status(400).json({ message: 'Role already exists' });

    role = await Role.create({ name, permissions: permissionIds });
    return res.status(200).json({ success: true, data: role });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

exports.assignPermissionsToRole = async (req, res) => {
  try {
    const { roleId, permissionIds } = req.body;

    if (!roleId || !Array.isArray(permissionIds) || permissionIds.length === 0) {
      return res.status(400).json({ success: false, message: "Role ID and at least one permission ID are required." });
    }

    const role = await Role.findById(roleId);
    if (!role) {
      return res.status(404).json({ success: false, message: "Role not found." });
    }

    // Merge and remove duplicates
    const existingPermissions = role.permissions.map(id => id.toString());
    const newPermissions = permissionIds.filter(id => !existingPermissions.includes(id));
    role.permissions.push(...newPermissions);

    await role.save();

    return res.status(200).json({
      success: true,
      message: "Permissions assigned successfully.",
      data: role
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error.",
      error: error.message
    });
  }
};

exports.addHospital = async (req, res) => {
  try {

    if (!req.body) {
      return req.status(400).json({
        status: "0", message: "Request body is empty. Please provide required field(s)"
      })
    }
    const userId = req.userId;
    console.log(`kya id aayi ${userId}`);
    const { hospital_code, hospital_name, working_hours_start,
      working_hours_end, contact_number, email, website, timezone, address, description } = req.body;

    if (!hospital_code || hospital_code.trim() === "") {
      return res.status(400).json({ status: "0", message: "Hospital code is required" });
    }
    if (!hospital_name || hospital_name.trim() === "") {
      return res.status(400).json({ status: "0", message: "Hospital name is required" });
    }
    if (!contact_number || contact_number.trim() === "") {
      return res.status(400).json({ status: "0", message: "Hospital contact number is required" });
    }
    if (!email || email.trim() === "") {
      return res.status(400).json({ status: "0", message: "Hospital email is required" });
    }

    if (!address || address.trim() === "") {
      return res.status(400).json({ status: "0", message: "Hospital address is required" });
    }

    // if (saturday_policy && !["all", "alternate", "1st_3rd", "none"].includes(saturday_policy)) {
    //   return res.status(400).json({ status: "0", message: "Invalid saturday policy" });
    // }

    const logoPath = req.file ? `/uploads/hospital_logos/${req.file.filename}` : null;

    const existingHospital = await Hospital.findOne({ $or: [{ hospital_code }, { hospital_name }, { contact_number }], });
    if (existingHospital) {
      if (req.file) {
        const filePath = path.join(__dirname, '..', 'uploads', 'hospital_logos', req.file.filename);
        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
      let duplicateField = '';
      if (existingHospital.hospital_code === hospital_code) {
        duplicateField = 'hospital code';
      } else if (existingHospital.hospital_name === hospital_name) {
        duplicateField = 'hospital name';
      } else if (existingHospital.contact_number === contact_number) {
        duplicateField = 'contact number';
      }

      return res.status(400).json({
        success: false,
        message: `Hospital with the same ${duplicateField} already exists.`,
      });
    }


    const hospital = new Hospital({
      hospital_code,
      hospital_name,
      contact_number,
      email,
      website,
      logo: logoPath,
      working_hours: {
        start: working_hours_start,
        end: working_hours_end
      },
      // saturday_policy,
      timezone,
      address,
      description,
      createdBy: userId,
      isActive: true,
    });

    await hospital.save();

    // await hospital.save();

    // Step 2: create a user account for hospital login
    const plainPassword = "12345678";
    const hashedPassword = await bcrypt.hash(plainPassword, 10);

    // Create hospital user
    const hospitalUser = new User({
      role: "hospital",
      code: hospital.hospital_code,
      name: hospital_name,
      email: email,
      phone: contact_number,
      password: hashedPassword,
      hospital_id: hospital._id,
      certificate: hospital.logo,
      createdBy: userId, // admin ID
      isActive: true
    });

    await hospitalUser.save();

    // Send credentials
    const subject = 'Your Hospital Account Has Been Created on EHMR';
    const text = `Hi ${hospital_name},\n\nYour login credentials:\nEmail: ${email}\nPassword: ${plainPassword}`;
    const html = `
  <p>Hi <strong>${hospital_name}</strong>,</p>
  <p>Your hospital account has been created on <strong>EHMR</strong>.</p>
  <p><strong>Login credentials:</strong></p>
  <ul>
    <li>Email: ${email}</li>
    <li>Password: ${plainPassword}</li>
  </ul>
  <p>Please change your password after first login.</p>
`;

    sendEmail(email, null, subject, text, html);

    return res.status(200).json({
      success: true,
      message: "Hospital and hospital user created successfully",
      data: { hospital, hospitalUser }
    });



  } catch (error) {
    console.error("Hospital creation error:", error);
    return res.status(500).json({ success: false, message: error.message });
  }

}

exports.inactiveHospitals = async (req, res) => {
  try {
    const { ids, isActive } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No hospital IDs provided",
      });
    }

    const updatedAt = moment()
      .tz("Asia/Kolkata")
      .format("YYYY-MM-DD HH:mm:ss");

    // 1. Update hospitals collection
    await Hospital.updateMany(
      { _id: { $in: ids } },
      {
        $set: {
          isActive,
          updatedAt,
        },
      }
    );

    // 2. Find hospital users
    const hospitalUsers = await User.find({
      role: "hospital",
      hospital_id: { $in: ids },
    });

    const hospitalUserIds = hospitalUsers.map((u) => u._id);

    // 3. Update hospital users
    await User.updateMany(
      {
        role: "hospital",
        hospital_id: { $in: ids },
      },
      {
        $set: {
          isActive,
          updatedAt,
        },
      }
    );

    // 4. Find doctors & nurses
    const staffUsers = await User.find({
      hospital_id: { $in: ids },
      role: { $in: ["doctor", "nurse"] },
    });

    const staffIds = staffUsers.map((u) => u._id);

    // 5. Update doctors & nurses
    await User.updateMany(
      {
        _id: { $in: staffIds },
      },
      {
        $set: {
          isActive,
          updatedAt,
        },
      }
    );

    // 6. Update patients created by those staff
    await User.updateMany(
      {
        role: "patient",
        createdBy: { $in: staffIds },
      },
      {
        $set: {
          isActive,
          updatedAt,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: `Hospital and related users ${
        isActive ? "activated" : "deactivated"
      } successfully.`,
    });

  } catch (error) {
    console.error("Toggle active status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update hospital status",
      error: error.message,
    });
  }
};



exports.getAllHospitals = async (req, res) => {
  try {
    let { page = 1, limit = 10, fromCreate = false } = req.query;
    const role = req.role;

    page = parseInt(page) || 1;
    limit = parseInt(limit) || 10;
    const skip = (page - 1) * limit;
    fromCreate = fromCreate === "true";

    let filter = {};

    if (fromCreate) {
      filter.isActive = true;
    }

    if (role === "hospital") {
      // Hospital role: sirf apne hospital ka data
      const user = await User.findById(req.userId);
      if (!user || !user.hospital_id) {
        return res.status(404).json({ status: "0", message: "Hospital user or hospital not found" });
      }
      filter._id = user.hospital_id;
    }

    const totalHospital = await Hospital.countDocuments(filter);

    let getHospital = await Hospital.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    if (!getHospital.length) {
      return res.status(404).json({
        status: "0",
        message: "No hospital found",
      });
    }

    const baseUrl = process.env.BASE_URL;
    getHospital = getHospital.map(hospital => ({
      ...hospital._doc,
      logo: hospital.logo ? `${baseUrl}${hospital.logo}` : null
    }));

    return res.status(200).json({
      status: "1",
      message: "Records fetched successfully",
      currentPage: page,
      totalPages: Math.ceil(totalHospital / limit),
      totalRecords: totalHospital,
      data: getHospital,
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};


exports.addDepartment = async (req, res) => {
  try {

    if (!req.body) {

      return res.status(400).json({
        status: "0",
        message: "Request body is empty. Please provide required filed(s)"
      })

    }
    const createdBy = req.userId;
    const { department_name, department_description, head_of_department_doc_id, hospital_id } = req.body;

    if (!department_name || department_name.trim() === "") {
      return res.status(400).json({
        status: "0",
        message: "Department name is required"
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        status: "0",
        message: "Hospital ID is required"
      });
    }

    const existDepartment = await Department.findOne({
      hospital_id: hospital_id,
      department_name: { $regex: new RegExp(`^${department_name}$`, "i") } 
    });

    if (existDepartment) {
      return res.status(400).json({
        status: "0",
        message: `Department with the same name already exists in this hospital.`,
      });
    }

    // const existDepartment = await Department.findOne({
    //   $or: [{ department_name }],
    // })

    // if (existDepartment) {
    //   return res.status(400).json({
    //     status: "0",
    //     message: `Department with same name already exists.`,
    //   })
    // }

    const department_code = await getUniqueCode('DEPT', 'department')
    const newDepartment = new Department({
      department_code,
      department_name,
      department_description,
      hospital_id,
      head_of_department: head_of_department_doc_id,
      createdBy
    })

    await newDepartment.save();

    return res.status(200).json({
      status: "1",
      message: "Department created successfully",
      data: newDepartment
    })
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

// exports.getAllDepartment = async (req, res) => {
//   try {
//     const role = req.role;
//     let { page = 1, limit = 10, hospital_id } = req.body;

//     page = parseInt(page) || 1;
//     limit = parseInt(limit) || 10;
//     const skip = (page - 1) * limit;

//     // ✅ Step 1: Pehle un sab documents ko update karo jisme isActive field nahi hai
//     await Department.updateMany(
//       { isActive: { $exists: false } },
//       { $set: { isActive: true } }
//     );

//     if (role === "hospital") {
//       const user = await User.findById(req.userId);
//       if (!user) {
//         return res.status(404).json({ status: "0", message: "Hospital user not found" });
//       }
//       hospital_id = user.hospital_id;
//     }

//     // ✅ Step 2: Filter me sirf active wale hi lao
//     let filter = { isActive: true };

//     if (hospital_id) {
//       if (!mongoose.Types.ObjectId.isValid(hospital_id)) {
//         return res.status(400).json({
//           status: "0",
//           message: "Invalid hospital_id",
//         });
//       }
//       filter.hospital_id = new mongoose.Types.ObjectId(hospital_id);
//     }

//     const totalDepartments = await Department.countDocuments(filter);

//     const getDepartments = await Department.find(filter)
//       .populate("head_of_department", "name")
//       .populate("hospital_id", "hospital_name")
//       .skip(skip)
//       .limit(limit);

//     if (!getDepartments.length) {
//       return res.status(404).json({
//         status: "0",
//         message: hospital_id
//           ? "No active departments found for this hospital"
//           : "No active departments found",
//       });
//     }

//     return res.status(200).json({
//       status: "1",
//       message: "Records fetched successfully",
//       currentPage: page,
//       totalPages: Math.ceil(totalDepartments / limit),
//       totalRecords: totalDepartments,
//       data: getDepartments,
//     });
//   } catch (error) {
//     console.error("Get Departments Error:", error);
//     return res.status(500).json({
//       status: "0",
//       message: error.message,
//     });
//   }
// };

exports.getAllDepartment = async (req, res) => {
  try {
    const role = req.role;
    let { page = 1, limit, hospital_id, fromCreate = false } = req.body;

    page = parseInt(page) || 1;
    limit = limit ? parseInt(limit) : null;
    const skip = (page - 1) * limit;
    fromCreate = fromCreate === true || fromCreate === "true";
    if (role === "hospital") {
      const user = await User.findById(req.userId);
      if (!user) {
        return res.status(404).json({ status: "0", message: "Hospital user not found" });
      }
      hospital_id = user.hospital_id;
    }

    let filter = {};

    if (fromCreate) {
      filter.isActive = true;
    }
    if (hospital_id) {
      if (!mongoose.Types.ObjectId.isValid(hospital_id)) {
        return res.status(400).json({
          status: "0",
          message: "Invalid hospital_id",
        });
      }
      filter.hospital_id = new mongoose.Types.ObjectId(hospital_id);
    }

    // Count with filter
    const totalDepartments = await Department.countDocuments(filter);

    let query = Department.find(filter)
      .populate("head_of_department", "name")
      .populate("hospital_id", "hospital_name");

    if (limit) {
      query = query.skip(skip).limit(limit);
    }

    const getDepartments = await query;

    // // Fetch with filter + pagination
    // const getDepartments = await Department.find(filter)
    //   .populate("head_of_department", "name").populate("hospital_id","hospital_name")
    //   .skip(skip)
    //   .limit(limit);

    if (!getDepartments.length) {
      return res.status(404).json({
        status: "0",
        message: hospital_id
          ? "No departments found for this hospital"
          : "No departments found",
      });
    }

    return res.status(200).json({
      status: "1",
      message: "Records fetched successfully",
      currentPage: page,
      totalPages: Math.ceil(totalDepartments / limit),
      totalRecords: totalDepartments,
      data: getDepartments,
    });
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};


exports.inactiveDepartments = async (req, res) => {
  try {
    const { ids, isActive } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No department IDs provided",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Invalid or missing isActive value (must be true/false)",
      });
    }

    const result = await Department.updateMany(
      { _id: { $in: ids } },
      {
        $set: {
          isActive: isActive,
          updatedAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
        },
      }
    );

    res.status(200).json({
      success: true,
      message: `${result.modifiedCount} department(s) ${isActive ? "activated" : "deactivated"
        } successfully.`,
    });
  } catch (error) {
    console.error("Toggle active status error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update department status",
      error: error.message,
    });
  }
};


exports.addMedicineCategory = async (req, res) => {
  try {


    const createdBy = req.userId;
    const { cata_code, category_name, category_description, hospital_id } = req.body;

    const exitsMedicineCata = await MedicineCategory.findOne({
      $or: [{ cata_code }, { category_name }]
    });

    if (exitsMedicineCata) {
      return res.status(400).json({
        status: "0",
        message: `Medicine Category with same ${exitsMedicineCata.cata_code === cata_code ? 'cata_code' : 'category_name'} already exists.`,
      })
    }

    const newMedicineCata = new MedicineCategory({
      cata_code,
      category_name,
      exitsMedicineCata,
      category_description,
      createdBy,
      hospital_id

    });

    await newMedicineCata.save();
    return res.status(200).json({
      status: "1",
      message: "Medicine Category added successfully"
    })


  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.getMedicineCategory = async (req, res) => {
  try {

    const getMedicineCata = await MedicineCategory.find();

    if (!getMedicineCata.length) {
      return res.status(400).json({
        status: "0",
        message: "Medicine category not found"
      });
    }

    return res.status(200).json({
      status: "1",
      message: "Medicine Category found successfully",
      data: getMedicineCata
    })

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.addMedicine = async (req, res) => {

  try {

    const createdBy = req.userId;

    const { medicine_code, medicine_name, medicine_description, medicine_category_id, hospital_id } = req.body;

    if (!mongoose.Types.ObjectId.isValid(medicine_category_id)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid category id"
      })
    }

    const exitsCategory = await MedicineCategory.findById(medicine_category_id);
    if (!exitsCategory) {
      return res.status(400).json({
        status: "0",
        message: "Medicine Category not found"
      })
    }

    const extisMedicine = await Medicine.findOne({
      $or: [{ medicine_code }, { medicine_name }]
    });

    if (extisMedicine) {
      return res.status(400).json({
        status: "0",
        message: `Medicine Category with same ${extisMedicine.medicine_code === medicine_code ? 'medicine_code' : 'medicine_name'} already exists.`,
      })
    }

    const newMedicine = new Medicine({
      medicine_code,
      medicine_name,
      medicine_description,
      medicine_category_id,
      hospital_id,
      createdBy
    })

    await newMedicine.save();

    return res.status(200).json({
      status: "1",
      message: "Medicine added successfully"
    })




  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }

}

exports.getMedicineBasedOnCategory = async (req, res) => {
  try {

    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty.Please provide required fields."
      })
    }
    const { category_id } = req.body;

    if (!mongoose.Types.ObjectId.isValid(category_id)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid category id"
      })
    }
    const exitsCategory = await MedicineCategory.findById(category_id);

    if (!exitsCategory) {
      return res.status(400).json({
        status: "0",
        message: "Medicine Category not found"
      })
    }

    const findMedicine = await Medicine.find({ medicine_category_id: category_id });

    if (!findMedicine.length) {
      return res.status(400).json({
        status: "0",
        message: "Medicine not found on this category"
      })
    }

    return res.status(200).json({
      status: "1",
      message: "Medicine found successfully",
      data: findMedicine
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.addGVRReports = async (req, res) => {
  try {

    const createdBy = req.userId;

    const { code, parameter_name, normal_range, global_range, unit } = req.body;
    if (!code) return res.status(400).json({ error: 'Code is required' });
    if (!parameter_name) return res.status(400).json({ error: 'Parameter Name is required' });
    if (!normal_range) return res.status(400).json({ error: 'Normal Range is required' });
    if (!global_range) return res.status(400).json({ error: 'Global Range is required' });
    if (!unit) return res.status(400).json({ error: 'Unit is required' });


    const exitsGVR = await GVRReports.findOne({
      $or: [{ code }, { parameter_name }]
    });

    if (exitsGVR) {
      return res.status(400).json({
        status: "0",
        message: `GVR with same ${exitsGVR.code === code ? 'code' : 'parameter_name'} already exists.`,
      })
    }

    const newGVR = new GVRReports({
      code,
      parameter_name,
      normal_range,
      global_range,
      unit,
      createdBy
    })

    await newGVR.save();

    return res.status(200).json({
      status: "1",
      message: "GVR record save successfuly"
    })


  } catch (error) {

    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.getGVRReports = async (req, res) => {
  try {

    const findGvrRecords = await GVRReports.find();

    if (!findGvrRecords.length) {
      return res.status(400).json({
        status: "0",
        message: "GVR records not found"
      })
    }

    return res.status(200).json({
      status: "1",
      message: "GVR not found",
      data: findGvrRecords
    })

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}
exports.addDoctorSlot = async (req, res) => {
  try {
    const createdBy = req.userId;
    const {
      hospital_id,
      doctor_id,
      day_of_week,
      available_from,
      available_to,
      slot_duration,
      appointment_type,
      location
    } = req.body;

    // ---------- Required field validation ----------
    const requiredFields = {
      hospital_id,
      doctor_id,
      day_of_week,
      available_from,
      available_to,
      slot_duration,
      appointment_type,
      location
    };

    for (let [key, value] of Object.entries(requiredFields)) {
      if (!value || (Array.isArray(value) && value.length === 0)) {
        return res.status(400).json({
          status: "0",
          message: `${key} is required`
        });
      }
    }

    // ---------- ID Validation ----------
    if (!mongoose.Types.ObjectId.isValid(hospital_id)) {
      return res.status(400).json({
        status: "0",
        message: "Hospital id format invalid"
      });
    }
    if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
      return res.status(400).json({
        status: "0",
        message: "Doctor id format invalid"
      });
    }

    // ---------- Hospital & Doctor Check ----------
    const exitsHospital = await Hospital.findById(hospital_id);
    if (!exitsHospital) {
      return res.status(400).json({
        status: "0",
        message: "Hospital not found"
      });
    }

    const exitsDoctor = await User.findOne({ _id: doctor_id, role: "doctor" });
    if (!exitsDoctor) {
      return res.status(400).json({
        status: "0",
        message: "Doctor not found"
      });
    }

    // ---------- Day validation ----------
    const validDays = [
      "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"
    ];
    const days = Array.isArray(day_of_week) ? day_of_week : [day_of_week];

    for (let d of days) {
      if (!validDays.includes(d)) {
        return res.status(400).json({
          status: "0",
          message: `Invalid day_of_week value: ${d}. Allowed: ${validDays.join(", ")}`
        });
      }
    }

    // ---------- Time Validation ----------
    const fromTime = moment(available_from, ["h:mm A"]);
    const toTime = moment(available_to, ["h:mm A"]);

    if (!fromTime.isValid() || !toTime.isValid()) {
      return res.status(400).json({
        status: "0",
        message: "Invalid time format. Use hh:mm AM/PM"
      });
    }

    if (fromTime.isSameOrAfter(toTime)) {
      return res.status(400).json({
        status: "0",
        message: "Available From time must be earlier than Available To time"
      });
    }

    // ---------- Slot Duration ----------
    if (isNaN(slot_duration) || slot_duration <= 0) {
      return res.status(400).json({
        status: "0",
        message: "slot_duration must be a positive number (in minutes)"
      });
    }

    // ---------- Appointment Type ----------
    const validTypes = ["virtual", "in-person", "both"];
    if (!validTypes.includes(appointment_type)) {
      return res.status(400).json({
        status: "0",
        message: `Invalid appointment_type. Allowed: ${validTypes.join(", ")}`
      });
    }

    // ---------- Helper: convert time to minutes ----------
    function toMinutes(timeStr) {
      const m = moment(timeStr, ["h:mm A"]);
      return m.hours() * 60 + m.minutes();
    }
    const newFrom = toMinutes(available_from);
    const newTo = toMinutes(available_to);

    // ---------- Overlap Check (per day) ----------
    for (let d of days) {
      const existingSlots = await DoctorSchedule.find({ doctor_id, day_of_week: d });

      for (let slot of existingSlots) {
        const slotFrom = toMinutes(slot.available_from);
        const slotTo = toMinutes(slot.available_to);

        // ✅ Exact same slot
        if (slotFrom === newFrom && slotTo === newTo) {
          return res.status(400).json({
            status: "0",
            message: `This exact slot already exists for ${d}`
          });
        }

        // ✅ Overlapping slot
        if (!(newTo <= slotFrom || newFrom >= slotTo)) {
          return res.status(400).json({
            status: "0",
            message: `Slot overlaps with existing slot on ${d} (${slot.available_from} - ${slot.available_to})`
          });
        }
      }
    }

    // ---------- Save Slot ----------
    const schedule_code = await getNextCode();

    const newSlot = new DoctorSchedule({
      schedule_code,
      hospital_id,
      doctor_id,
      day_of_week: days,
      available_from,
      available_to,
      slot_duration,
      appointment_type,
      location,
      createdBy
    });

    await newSlot.save();

    return res.status(200).json({
      status: "1",
      message: "Doctor slot added successfully"
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};


exports.editDoctorSlot = async (req, res) => {
  try {
    const updatedBy = req.userId;
    const { slotId, day_of_week, available_from, available_to, slot_duration, appointment_type } = req.body;

    if (!slotId || !mongoose.Types.ObjectId.isValid(slotId)) {
      return res.status(400).json({ status: "0", message: "Invalid or missing slot ID" });
    }

    const slot = await DoctorSchedule.findById(slotId);
    if (!slot) return res.status(404).json({ status: "0", message: "Slot not found" });

    // ---------- Required field validation ----------
    const requiredFields = { day_of_week, available_from, available_to, slot_duration, appointment_type };
    for (let [key, value] of Object.entries(requiredFields)) {
      if (!value || (Array.isArray(value) && value.length === 0)) {
        return res.status(400).json({ status: "0", message: `${key} is required` });
      }
    }

    // ---------- Day validation ----------
    const validDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
    const days = Array.isArray(day_of_week) ? day_of_week : [day_of_week];
    for (let d of days) {
      if (!validDays.includes(d)) {
        return res.status(400).json({ status: "0", message: `Invalid day_of_week value: ${d}` });
      }
    }

    // ---------- Time validation ----------
    const fromTime = moment(available_from, ["h:mm A"]);
    const toTime = moment(available_to, ["h:mm A"]);
    if (!fromTime.isValid() || !toTime.isValid()) {
      return res.status(400).json({ status: "0", message: "Invalid time format. Use hh:mm AM/PM" });
    }
    if (fromTime.isSameOrAfter(toTime)) {
      return res.status(400).json({ status: "0", message: "Available From must be earlier than Available To" });
    }

    // ---------- Slot duration ----------
    if (isNaN(slot_duration) || slot_duration <= 0) {
      return res.status(400).json({ status: "0", message: "slot_duration must be a positive number" });
    }

    // ---------- Appointment type ----------
    const validTypes = ["virtual", "in-person", "both"];
    if (!validTypes.includes(appointment_type)) {
      return res.status(400).json({ status: "0", message: "Invalid appointment_type" });
    }

    // ---------- Helper: convert time to minutes ----------
    function toMinutes(timeStr) {
      const m = moment(timeStr, ["h:mm A"]);
      return m.hours() * 60 + m.minutes();
    }
    const newFrom = toMinutes(available_from);
    const newTo = toMinutes(available_to);

    // ---------- Overlap check ----------
    for (let d of days) {
      const existingSlots = await DoctorSchedule.find({
        doctor_id: slot.doctor_id,
        day_of_week: d,
        _id: { $ne: slotId } // exclude current slot
      });

      for (let s of existingSlots) {
        const slotFrom = toMinutes(s.available_from);
        const slotTo = toMinutes(s.available_to);

        if (slotFrom === newFrom && slotTo === newTo) {
          return res.status(400).json({ status: "0", message: `This exact slot already exists for ${d}` });
        }

        if (!(newTo <= slotFrom || newFrom >= slotTo)) {
          return res.status(400).json({ status: "0", message: `Slot overlaps with existing slot on ${d} (${s.available_from} - ${s.available_to})` });
        }
      }
    }

    // ---------- Update only allowed fields ----------
    slot.day_of_week = days;
    slot.available_from = available_from;
    slot.available_to = available_to;
    slot.slot_duration = slot_duration;
    slot.appointment_type = appointment_type;
    slot.updatedBy = updatedBy;
    slot.updatedAt = moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss");

    await slot.save();

    return res.status(200).json({ status: "1", message: "Doctor slot updated successfully", data: slot });

  } catch (error) {
    return res.status(500).json({ status: "0", message: error.message });
  }
};



exports.toggleUserActiveStatus = async (req, res) => {
  try {
    const { userId, isActive } = req.body;

    if (!userId) {
      return res.status(400).json({
        status: "0",
        message: "User ID is required"
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        status: "0",
        message: "User not found"
      });
    }


    if (typeof isActive === "boolean") {
      user.isActive = isActive;
    } else {

      user.isActive = !user.isActive;
    }

    user.updatedAt = new Date().toISOString();

    await user.save();

    return res.status(200).json({
      status: "1",
      message: `User is now ${user.isActive ? "Active" : "Inactive"}`,
      data: user,
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};


exports.getDoctorSlots = async (req, res) => {
  try {
    const { doctor_id } = req.body;
    const role = req.role;
    const userId = req.userId;

    let query = {};

    if (doctor_id) {
      if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
        return res.status(400).json({ status: "0", message: "Invalid Doctor ID" });
      }

      const existsUser = await User.findById(doctor_id);
      if (!existsUser || existsUser.role !== "doctor") {
        return res.status(400).json({ status: "0", message: "Doctor id invalid" });
      }

      query.doctor_id = doctor_id;
    }
    if (role === "nurse" || role === "hospital") {
      const user = await User.findById(userId);
      if (!user) return res.status(404).json({ status: "0", message: "User not found" });

      const hospitalId = user.hospital_id || user._id;

      // Get all doctors in this hospital
      const doctorsInHospital = await User.find({ isActive: true, role: "doctor", hospital_id: hospitalId }).select("_id");
      const doctorIds = doctorsInHospital.map(d => d._id);

      if (doctorIds.length === 0) {
        return res.status(404).json({ status: "0", message: "No doctors found in this hospital" });
      }

      // If doctor_id is passed, keep intersection, else use all doctors in hospital
      if (query.doctor_id) {
        if (!doctorIds.includes(query.doctor_id)) {
          return res.status(404).json({ status: "0", message: "Doctor not found in your hospital" });
        }
      } else {
        query.doctor_id = { $in: doctorIds };
      }
    }


    if (role === "admin" && !query.doctor_id) {
      const activeDoctors = await User.find({ role: "doctor", isActive: true }).select("_id");
      query.doctor_id = { $in: activeDoctors.map(d => d._id) };
    }

    const findSlots = await DoctorSchedule.find(query)
      .populate({
        path: "doctor_id",
        select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
        populate: [
          { path: "specialization", select: "name" },
          { path: "qualification", select: "name" },
          { path: "department", select: "department_name" }
        ]
      })
      .populate("hospital_id", "hospital_name")
      .sort({ createdAt: -1 });

    if (!findSlots.length) {
      return res.status(404).json({ status: "0", message: "Doctor Slot not found" });
    }

    const transformedAppointments = findSlots.map(app => {
      const doctor = app.doctor_id;
      return {
        ...app.toObject(),
        doctor_id: {
          ...doctor.toObject(),
          specialization: doctor.specialization?.map(s => s.name) || [],
          qualification: doctor.qualification?.map(q => q.name) || [],
          department: doctor.department?.name || null
        }
      };
    });

    return res.status(200).json({
      status: "1",
      message: "Slot fetched successfully",
      data: transformedAppointments
    });

  } catch (error) {
    return res.status(500).json({ status: "0", message: error.message });
  }
};


exports.toggleScheduleStatus = async (req, res) => {
  try {
    const { scheduleId } = req.body;

    if (!scheduleId) {
      return res.status(400).json({ status: "0", message: "Schedule ID required" });
    }

    const schedule = await DoctorSchedule.findById(scheduleId);
    if (!schedule) {
      return res.status(400).json({ status: "0", message: "Doctor schedule not found" });
    }


    schedule.isActive = !schedule.isActive;
    await schedule.save();

    return res.status(200).json({
      status: "1",
      message: `Schedule marked as ${schedule.isActive ? "Active" : "Inactive"}`,
      data: schedule
    });
  } catch (error) {
    return res.status(500).json({ status: "0", message: error.message });
  }
};




// exports.getDoctorSlots = async (req, res) => {
//   try {
//     const { doctor_id } = req.body;

//     let query = {};

//     if (doctor_id) {
//       // check valid ObjectId
//       if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
//         return res.status(400).json({
//           status: "0",
//           message: "Invalid Doctor ID"
//         });
//       }

//       const existsUser = await User.findById(doctor_id);

//       if (!existsUser) {
//         return res.status(400).json({
//           status: "0",
//           message: "Doctor id invalid"
//         });
//       }

//       if (existsUser.role === 'doctor') {
//         query = { doctor_id };
//       }
//     }

//     const findSlots = await DoctorSchedule.find(query)
//       .populate({
//         path: "doctor_id",
//         select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
//         populate: [
//           { path: "specialization", select: "name" },
//           { path: "qualification", select: "name" },
//           { path: "department", select: "department_name" }
//         ]
//       })
//       .populate("hospital_id", "hospital_name")
//       .sort({ createdAt: -1 });

//     if (!findSlots.length) {
//       return res.status(400).json({
//         status: "0",
//         message: "Doctor Slot not found",
//       });
//     }

//     const transformedAppointments = findSlots.map(app => {
//       const doctor = app.doctor_id;
//       return {
//         ...app.toObject(),
//         doctor_id: {
//           ...doctor.toObject(),
//           specialization: doctor.specialization?.map(s => s.name) || [],
//           qualification: doctor.qualification?.map(q => q.name) || [],
//           department: doctor.department?.name || null
//         }
//       };
//     });

//     return res.status(200).json({
//       status: "1",
//       message: "Slot fetched successfully",
//       data: transformedAppointments
//     });

//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     });
//   }
// };

// exports.addDoctorSlot = async (req, res) => {
//   try {

//     const createdBy = req.userId;
//     const { hospital_id, doctor_id, day_of_week, available_from, available_to, slot_duration, appointment_type, location } = req.body;

//     const existDocSlot = await DoctorSchedule.findOne({
//       doctor_id,
//       day_of_week: { $in: day_of_week }, 
//       available_from: { $lt: available_to }, 
//       available_to: { $gt: available_from }  
//     });



//     if (existDocSlot) {
//       return res.status(400).json({
//         status: "0",
//         message: "This doctor slot already assign"
//       })
//     }

//     const schedule_code = await getNextCode();

//     const newSlot = new DoctorSchedule({
//       schedule_code,
//       hospital_id,
//       doctor_id,
//       day_of_week,
//       available_from,
//       available_to,
//       slot_duration,
//       appointment_type,
//       location,
//       createdBy
//     })

//     await newSlot.save();

//     return res.status(200).json({
//       status: "1",
//       message: "Doctor slot added successfully"
//     })

//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     })
//   }
// }

// exports.getDoctorSlots = async (req, res) => {

//   try {

//     let doco
//     const { doctor_id } = req.body;

//     if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
//       return res.status(400).json({
//         status: "0",
//         message: "Invalid Doctor ID"
//       })
//     }

//     const exitsUser = await User.findById(doctor_id);

//     if (!exitsUser) {
//       return res.status(400).json({
//         status: "0",
//         message: "Doctor id invalid"
//       })
//     }
//     if (exitsUser.role !== 'doctor') {
//       return res.status(400).json({
//         status: "0",
//         message: "User is not a doctor"
//       });
//     }

//     const findSlots = await DoctorSchedule.find().populate({
//                 path: "doctor_id",
//                 select: "name email phone role qualification specialization consultationPrice appointmentPrice department",
//                 populate: [
//                     { path: "specialization", select: "name" },
//                     { path: "qualification", select: "name" },
//                     { path: "department", select: "department_name" }
//                 ]
//             }).populate(
//               "hospital_id","hospital_name"
//             ).sort({createdAt:-1});



//     if (!findSlots.length) {
//       return res.status(400).json({
//         status: "0",
//         message: "Doctor Slot not found",

//       })
//     }

//       const transformedAppointments = findSlots.map(app => {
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

//     return res.status(200).json({
//       status: "1",
//       message: "Slot fetched successfully",
//       data: transformedAppointments
//     })

//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     })
//   }

// }

exports.getAllDoctorPatients = async (req, res) => {
  try {

    const { doctor_id } = req.body;

    if (!mongoose.Types.ObjectId.isValid(doctor_id)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid Doctor Id"
      })
    }

    const findPatients = await User.find({ doctor_id: doctor_id });

    if (!findPatients.length) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found"
      })
    }

    return res.status(200).json({
      status: "1",
      message: "Patient records found successfully",
      data: findPatients
    })




  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    })
  }
}

exports.getAllHospitalDoctor = async (req, res) => {
  try {
    const role = req.role;
    const userId = req.userId;
    const { hospital_id, doctor_id } = req.body; // destructure both

    let targetHospitalId;

    if (role === "admin") {
      targetHospitalId =
        typeof hospital_id === "object" && hospital_id.hospital_id
          ? hospital_id.hospital_id
          : hospital_id;

      //targetHospitalId = hospital_id;
    } else if (role === "hospital" || role === "nurse") {
      // Hospital/Nurse: get hospital_id from token
      const user = await User.findById(userId);
      if (!user || !user.hospital_id)
        return res.status(400).json({ status: "0", message: "Hospital not found for user" });

      targetHospitalId = user.hospital_id;
    } else {
      return res.status(403).json({ status: "0", message: "Unauthorized role" });
    }

    const existsHospital = await Hospital.findById(targetHospitalId);
    if (!existsHospital) {
      return res.status(404).json({ status: "0", message: "Hospital not found" });
    }

    // Build doctor filter
    const doctorFilter = { hospital_id: targetHospitalId, role: "doctor", isActive: true };

    // Admin can optionally filter by doctor_id
    if (role === "admin" && doctor_id && mongoose.Types.ObjectId.isValid(doctor_id)) {
      doctorFilter._id = doctor_id;
    }

    const doctors = await User.find(doctorFilter)
      .select('-password -__v')
      .populate({ path: 'hospital_id', select: 'hospital_name' })
      .populate({ path: 'qualification', select: 'name' })
      .populate({ path: 'specialization', select: 'name' })
      .populate({ path: 'createdBy', select: 'name' })
      .populate({ path: 'department', select: 'department_name' })
      .populate({ path: 'updatedBy', select: 'name' });

    if (!doctors || doctors.length === 0) {
      return res.status(404).json({ status: "0", message: "Doctors not found" });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const doctorsWithImageUrl = doctors.map(doc => ({
      ...doc._doc,
      certificate: doc.certificate ? `${baseUrl}${doc.certificate}` : null,
      qualification: doc.qualification.map(q => q.name),
      specialization: doc.specialization.map(s => s.name),
    }));

    return res.status(200).json({
      status: "1",
      message: "Doctors fetched successfully",
      data: doctorsWithImageUrl,
    });

  } catch (error) {
    console.error("Error fetching doctors:", error);
    return res.status(500).json({ status: "0", message: "Internal server error" });
  }
};


// exports.getAllHospitalDoctor = async (req, res) => {
//   try {
//     const role = req.role;
//     const userId = req.userId;
//     const { hospital_id } = req.body;

//     let targetHospitalId;

//     if (role === "admin") {
//       // Admin: hospital_id must be provided
//       if (!hospital_id || !mongoose.Types.ObjectId.isValid(hospital_id)) {
//         return res.status(400).json({ status: "0", message: "Invalid or missing Hospital ID" });
//       }
//       targetHospitalId = hospital_id;
//     } else if (role === "hospital" || role === "nurse") {
//       // Hospital/Nurse: get hospital_id from token
//       const user = await User.findById(userId);
//       if (!user || !user.hospital_id)
//         return res.status(400).json({ status: "0", message: "Hospital not found for user" });

//       targetHospitalId = user.hospital_id;
//     } else {
//       return res.status(403).json({ status: "0", message: "Unauthorized role" });
//     }

//     const existsHospital = await Hospital.findById(targetHospitalId);
//     if (!existsHospital) {
//       return res.status(404).json({ status: "0", message: "Hospital not found" });
//     }

//     // Build doctor filter
//     const doctorFilter = { hospital_id: targetHospitalId, role: "doctor", isActive: true };
//     if (role === "admin" && doctor_id) doctorFilter._id = doctor_id; // Admin can filter by doctor

//     const doctors = await User.find(doctorFilter)
//       .select('-password -__v')
//       .populate({ path: 'hospital_id', select: 'hospital_name' })
//       .populate({ path: 'qualification', select: 'name' })
//       .populate({ path: 'specialization', select: 'name' })
//       .populate({ path: 'createdBy', select: 'name' })
//       .populate({ path: 'department', select: 'department_name' })
//       .populate({ path: 'updatedBy', select: 'name' });

//     if (!doctors || doctors.length === 0) {
//       return res.status(404).json({ status: "0", message: "Doctors not found" });
//     }

//     const baseUrl = `${req.protocol}://${req.get('host')}`;
//     const doctorsWithImageUrl = doctors.map(doc => ({
//       ...doc._doc,
//       certificate: doc.certificate ? `${baseUrl}${doc.certificate}` : null,
//       qualification: doc.qualification.map(q => q.name),
//       specialization: doc.specialization.map(s => s.name),
//     }));

//     return res.status(200).json({
//       status: "1",
//       message: "Doctors fetched successfully",
//       data: doctorsWithImageUrl,
//     });
//   } catch (error) {
//     console.error("Error fetching doctors:", error);
//     return res.status(500).json({ status: "0", message: "Internal server error" });
//   }
// };


// exports.getAllHospitalDoctor = async (req, res) => {
//   try {

//     if (!req.body) {
//       return res.status(400).json({
//         status: "0",
//         message: "Request body is emplty.Please provide require fields"
//       })
//     }
//     const { hospital_id } = req.body;
//     if(hospital_id){
//  if (!hospital_id || !mongoose.Types.ObjectId.isValid(hospital_id)) {
//       return res.status(400).json({
//         status: "0",
//         message: "Invalid or missing Hospital ID",
//       });
//     }
//     }



//     const existsHospital = await Hospital.findById(hospital_id);
//     if (!existsHospital) {
//       return res.status(404).json({
//         status: "0",
//         message: "Hospital not found",
//       });
//     }

//     const doctors = await User.find({
//       hospital_id: hospital_id,
//       role: "doctor",
//       isActive: true,
//     }).select('-password -__v').populate({ path: 'hospital_id', select: 'hospital_name' })
//       .populate({ path: 'qualification', select: 'name' })
//       .populate({ path: 'specialization', select: 'name' })
//       .populate({ path: 'createdBy', select: 'name' })
//       .populate({ path: 'department', select: 'department_name' })
//       .populate({ path: 'updatedBy', select: 'name' });

//     if (!doctors) {
//       return res.status(400).json({
//         status: "0",
//         message: "Doctors not found",
//       })
//     }

//      const baseUrl = `${req.protocol}://${req.get('host')}`;
//     const doctorsWithImageUrl = doctors.map(doc => ({
//       ...doc._doc,
//       certificate: doc.certificate ? `${baseUrl}${doc.certificate}` : null,
//       qualification: doc.qualification.map(q => q.name),
//       specialization: doc.specialization.map(s => s.name),
//       // department: doc.department ? doc.department.name : null
//     }));

//     return res.status(200).json({
//       status: "1",
//       message: "Doctors fetched successfully",
//       data: doctorsWithImageUrl,
//     });
//   } catch (error) {
//     console.error("Error fetching doctors:", error);
//     return res.status(500).json({
//       status: "0",
//       message: "Internal server error",
//     });
//   }
// };

exports.getAllDoctorList = async (req, res) => {
  try {
    const role = req.role;
    const userId = req.userId;
    let { fromCreate = false } = req.query;
    fromCreate = fromCreate === "true" || fromCreate === true;

    const doctorFilter = { role: "doctor" };


    if (fromCreate) {
      doctorFilter.isActive = true;
    }


    if (role === "hospital" || role === "nurse") {

      const user = await User.findById(userId);
      if (!user) return res.status(404).json({ status: "0", message: "User not found" });

      const hospitalId = user.hospital_id || user._id;
      doctorFilter.hospital_id = hospitalId;
    }

    // Admin role: no filter, fetch all doctors

    const doctors = await User.find(doctorFilter)
      .select('-password -__v')
      .populate({ path: 'hospital_id', select: 'hospital_name' })
      .populate({ path: 'qualification', select: 'name' })
      .populate({ path: 'specialization', select: 'name' })
      .populate({ path: 'createdBy', select: 'name' })
      .populate({ path: 'department', select: 'department_name' })
      .populate({ path: 'updatedBy', select: 'name' });

    if (!doctors || doctors.length === 0) {
      return res.status(404).json({
        status: "0",
        message: "Doctors not found",
      });
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const doctorsWithImageUrl = doctors.map(doc => ({
      ...doc._doc,
      certificate: doc.certificate ? `${baseUrl}${doc.certificate}` : null,
      qualification: doc.qualification.map(q => q.name),
      specialization: doc.specialization.map(s => s.name),
    }));

    return res.status(200).json({
      status: "1",
      message: "Doctors fetched successfully",
      data: doctorsWithImageUrl
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};



exports.getDoctorBasedOnPatient = async (req, res) => {

  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty.Please provide require field(s)"
      })
    }

    const { patient_id } = req.body;

    if (!mongoose.Types.ObjectId.isValid(patient_id)) {
      return res.status(400).json({
        status: "0",
        message: "Patient id not found"
      })
    }

    const exitsPatient = await User.findById(patient_id);

    if (!exitsPatient) {
      return res.status(400).json({
        status: "0",
        message: "Patient not found"
      })
    }

    if (!exitsPatient.doctor_id) {
      return res.status(400).json({
        status: "0",
        message: "No doctor assigned to this patient"
      });
    }

    const findDoctor = await User.findById(exitsPatient.doctor_id);

    if (!findDoctor) {
      return res.status(400).json({
        status: "0",
        message: "Doctor not assigned"
      })
    }

    return res.status(200).json({
      status: "1",
      message: "Doctor fetch successfully",
      ...findDoctor.toObject()
    })

  } catch (error) {
    return res.status(500).json(
      {
        status: "0",
        message: error.message
      }
    )
  }

}

exports.addQualification = async (req, res) => {
  try {
    if (!req.body) {
      return res.status(400).json({
        status: "0",
        message: "Request body is empty.Please provide required field(s)"
      })
    }
    const { name, abbreviation, description } = req.body;
    const createdBy = req.userId;

    if (!name || name.trim() === "") {
      return res.status(400).json({ status: 0, message: "Qualification name is required" });
    }

    const existing = await Qualification.findOne({ name: { $regex: new RegExp("^" + name + "$", "i") } });
    if (existing) {
      return res.status(400).json({ status: 0, message: "Qualification already exists" });
    }


    const qualification_code = await getUniqueCode('QUAL', 'qualification')

    const newQualification = new Qualification({
      qualification_code,
      name: name.trim(),
      abbreviation,
      description,
      createdBy,
      updatedBy: createdBy
    });

    await newQualification.save();

    return res.status(200).json({
      status: 1,
      message: "Qualification created successfully",
      data: newQualification
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};

exports.getAllQualification = async (req, res) => {
  try {
    // const { isActive } = req.query; 

    // let filter = {};
    // if (isActive !== undefined) {
    //   filter.isActive = isActive === "true";
    // }

    const qualifications = await Qualification.find()
      .sort({ createdAt: -1 })
      .lean();
    if (!qualifications.length) {
      return res.status(400).json({
        status: "0",
        message: "Data not found"
      })
    }

    return res.status(200).json({
      status: 1,
      message: "Qualifications fetched successfully",
      count: qualifications.length,
      data: qualifications
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};
exports.getActiveQualification = async (req, res) => {
  try {
    const { isActive } = req.query;

    let filter = {};
    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    const qualifications = await Qualification.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    if (!qualifications.length) {
      return res.status(400).json({
        status: "0",
        message: "Data not found"
      })
    }

    return res.status(200).json({
      status: 1,
      message: "Qualifications fetched successfully",
      count: qualifications.length,
      data: qualifications
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};

exports.addSpecialization = async (req, res) => {
  try {
    const { name, description, department } = req.body;
    const createdBy = req.userId;


    if (!name || name.trim() === "") {
      return res.status(400).json({ status: 0, message: "Specialization name is required" });
    }
    if (!department) {
      return res.status(400).json({ status: 0, message: "Department is required" });
    }

    if (!mongoose.Types.ObjectId.isValid(department)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid department id format"
      })
    }

    const existing = await Specialization.findOne({
      name: { $regex: new RegExp("^" + name + "$", "i") },
      department
    });

    if (existing) {
      return res.status(400).json({ status: 0, message: "Specialization already exists in this department" });
    }

    const newSpecialization = new Specialization({
      name: name.trim(),
      description,
      department,
      createdBy,
      updatedBy: createdBy
    });

    await newSpecialization.save();

    return res.status(200).json({
      status: 1,
      message: "Specialization created successfully",
      data: newSpecialization
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};

exports.toggleSpecializationActiveStatus = async (req, res) => {
  try {
    const { ids, isActive } = req.body;
    const userId = req.userId;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        status: "0",
        message: "No specialization IDs provided",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        status: "0",
        message: "isActive field must be true or false",
      });
    }

    const result = await Specialization.updateMany(
      { _id: { $in: ids.map(id => new mongoose.Types.ObjectId(id)) } },
      {
        $set: {
          isActive,
          updatedBy: userId,
          updatedAt: moment().tz("Asia/Kolkata").format("YYYY-MM-DD HH:mm:ss"),
        },
      }
    );

    if (result.modifiedCount === 0) {
      return res.status(400).json({
        status: "0",
        message: "No specialization(s) updated. Please check IDs.",
      });
    }

    return res.status(200).json({
      status: "1",
      message: `Specialization(s) ${isActive ? "activated" : "deactivated"} successfully`,
      modifiedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Toggle specialization status error:", error);
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};

exports.getAllSpecializations = async (req, res) => {
  try {

    let { fromCreate = false } = req.body;
    fromCreate = fromCreate === true || fromCreate === "true";
    const filter = {};

    if (fromCreate) {
      filter.isActive = true;
    }

    const specializations = await Specialization.find(filter)
      .populate("department", "department_name")
      .sort({ createdAt: -1 })
      .lean();

    if (!specializations.length) {
      return res.status(400).json({
        status: "0",
        message: "Data not found"
      })
    }

    return res.status(200).json({
      status: 1,
      message: "Specializations fetched successfully",
      count: specializations.length,
      data: specializations
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};

exports.getAllActiveSpecializations = async (req, res) => {
  try {
    const { isActive, department } = req.query;
    let filter = {};
    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    if (department) {
      filter.department = department;
    }

    const specializations = await Specialization.find(filter)
      .populate("department", "department_name")
      .sort({ createdAt: -1 })
      .lean();

    if (!specializations.length) {
      return res.status(400).json({
        status: "0",
        message: "Data not found"
      })
    }

    return res.status(200).json({
      status: 1,
      message: "Specializations fetched successfully",
      count: specializations.length,
      data: specializations
    });

  } catch (error) {
    return res.status(500).json({ status: 0, message: error.message });
  }
};

exports.getAllNures = async (req, res) => {
  try {
    const { hospital_user_id, hospital_id } = req.body; // can be either
    const role = req.role;
    const userId = req.userId; // token user ID

    let query = { role: "nurse" };
    let finalHospitalId = null;

    if (role === "hospital") {
      if (!hospital_user_id) {
        return res.status(400).json({
          status: "0",
          message: "Hospital user ID required",
        });
      }
      // Get hospital ID from hospital user
      const hospitalUser = await User.findById(hospital_user_id);
      if (!hospitalUser) {
        return res.status(404).json({
          status: "0",
          message: "Hospital user not found",
        });
      }
      finalHospitalId = hospitalUser.hospital_id;
    } else if (role === "admin") {
      // Admin: optional hospital_id filter
      if (hospital_id && hospital_id !== "") {
        finalHospitalId = hospital_id;
      }
    }

    if (finalHospitalId) {
      query.hospital_id = finalHospitalId;
    }

    const nurses = await User.find(query)
      .select("-password")
      .populate("qualification", "name")
      .populate("department", "department_name")
      .populate("hospital_id", "hospital_name")
      .sort({ createdAt: -1 });

    if (!nurses.length) {
      return res.status(404).json({
        status: "0",
        message: "No nurses found",
      });
    }

    const baseUrl = `${req.protocol}://${req.get("host")}`;

    const nursesWithFullPath = nurses.map((nurse) => ({
      ...nurse._doc,
      certificate: nurse.certificate ? `${baseUrl}${nurse.certificate}` : null,
      qualification: nurse.qualification.map((q) => q.name),
    }));

    return res.status(200).json({
      status: "1",
      message: "Nurses fetched successfully",
      data: nursesWithFullPath,
    });
  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message,
    });
  }
};


// exports.getAllNures = async (req, res) => {
//   try {
//     const { hospital_user_id, hospital_id } = req.body; // can be either
//     const role = req.role;
//     const userId = req.userId; // token user ID

//     let query = { role: "nurse" };

//     if (role === "hospital") {
//       let finalHospitalId = null;

//       if (hospital_id && hospital_id !== "") {
//         finalHospitalId = hospital_id; // direct hospital ID
//       } else if (hospital_user_id && hospital_user_id !== "") {
//         const hospitalUser = await User.findById(hospital_user_id);
//         if (!hospitalUser) {
//           return res.status(404).json({
//             status: "0",
//             message: "Hospital user not found",
//           });
//         }
//         finalHospitalId = hospitalUser.hospital_id;
//       } else {
//         // If nothing provided, try from token
//         const hospitalUser = await User.findById(userId);
//         if (!hospitalUser) {
//           return res.status(404).json({
//             status: "0",
//             message: "Hospital user not found",
//           });
//         }
//         finalHospitalId = hospitalUser.hospital_id;
//       }

//       query.hospital_id = finalHospitalId;
//     }
//     // Admin: no filter, fetch all nurses

//     const nurses = await User.find(query)
//       .select("-password")
//       .populate("qualification", "name")
//       .populate("department", "department_name")
//       .populate("hospital_id", "hospital_name")
//       .sort({ createdAt: -1 });

//     if (!nurses.length) {
//       return res.status(404).json({
//         status: "0",
//         message: "No nurses found",
//       });
//     }

//     const baseUrl = `${req.protocol}://${req.get("host")}`;

//     const nursesWithFullPath = nurses.map((nurse) => ({
//       ...nurse._doc,
//       certificate: nurse.certificate ? `${baseUrl}${nurse.certificate}` : null,
//       qualification: nurse.qualification.map((q) => q.name),
//     }));

//     return res.status(200).json({
//       status: "1",
//       message: "Nurses fetched successfully",
//       data: nursesWithFullPath,
//     });
//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message,
//     });
//   }
// };




// exports.getAllNures = async (req, res) => {
//   try {
//     const { hospital_id } = req.body; 

//     let query = { role: "nurse" };

//     const findhospital = await User.findOne({_id:hospital_id});

//     if (findhospital) {
//       query.hospital_id = findhospital.hospital_id; 
//     }

//     const nurses = await User.find(query)
//       .select("-password")
//       .populate("qualification", "name")
//       .populate("department", "department_name")
//       .populate("hospital_id", "hospital_name")
//       .sort({ createdAt: -1 });

//     if (!nurses.length) {
//       return res.status(400).json({
//         status: "0",
//         message: "Nurse not found"
//       });
//     }

//     const baseUrl = `${req.protocol}://${req.get("host")}`;

//     const nursesWithFullPath = nurses.map(nurse => ({
//       ...nurse._doc,
//       certificate: nurse.certificate ? `${baseUrl}${nurse.certificate}` : null,
//       qualification: nurse.qualification.map(q => q.name)
//     }));

//     return res.status(200).json({
//       status: "1",
//       message: "Nurse fetch successfully",
//       data: nursesWithFullPath
//     });

//   } catch (error) {
//     return res.status(500).json({
//       status: "0",
//       message: error.message
//     });
//   }
// };

exports.getPatientsByHospital = async (req, res) => {
  try {
    const { hospitalId } = req.body;

    if (!hospitalId) {
      return res.status(400).json({
        status: "0",
        message: "Hospital ID is required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(hospitalId)) {
      return res.status(400).json({
        status: "0",
        message: "Invalid hospital ID format"
      });
    }

    // Get all nurses in this hospital
    const nurses = await User.find({ role: "nurse", hospital_id: hospitalId }).select("_id");
    const nurseIds = nurses.map(n => n._id.toString());

    // Get hospital users for this hospital
    const hospitalUsers = await User.find({ role: "hospital", hospital_id: hospitalId }).select("_id");
    const hospitalUserIds = hospitalUsers.map(h => h._id.toString());

    // Fetch patients created by nurses or hospital users
    const patients = await User.find({
      role: "patient",
      $or: [
        { createdBy: { $in: nurseIds } },
        { createdBy: { $in: hospitalUserIds } }
      ]
    })
      .select("-password")
      .populate("doctor_id", "name")
      .sort({ createdAt: -1 });

    if (!patients.length) {
      return res.status(404).json({
        status: "0",
        message: "No patients found for this hospital"
      });
    }

    return res.status(200).json({
      status: "1",
      message: "Patients fetched successfully",
      total: patients.length,
      data: patients
    });

  } catch (error) {
    return res.status(500).json({
      status: "0",
      message: error.message
    });
  }
};




// exports.getAllNures = async (req, res) => {
//   try {
//     const nurses = await User.find({ role: "nurse" })
//       .select("-password")
//       .populate("qualification", "name")
//       .populate("department", "department_name")
//       .populate("hospital_id", "hospital_name")
//       .sort({ createdAt: -1 });

//     if (!nurses.length) {
//       return res.status(400).json({
//         status: "0",
//         message: "Nurse not found"
//       });
//     }

//     const baseUrl = `${req.protocol}://${req.get("host")}`;

//     const nursesWithFullPath = nurses.map(nurse => ({
//       ...nurse._doc,
//       certificate: nurse.certificate ? `${baseUrl}${nurse.certificate}` : null,
//       qualification: nurse.qualification.map(q => q.name) // array of qualification names
//     }));

//     return res.status(200).json({
//       status: "1",
//       message: "Nurse fetch successfully",
//       data: nursesWithFullPath
//     });

//   } catch (error) {
//     return res.status(400).json({
//       status: "0",
//       message: error.message
//     });
//   }
// };






