const Role = require("../models/users/role");
const Permission = require("../models/users/permission");

const rolesWithPermissions = {
  admin: ["full_access"],
  doctor: ["view_patients", "write_prescription", "schedule_appointment"],
  nurse: ["view_patients", "record_vitals","add_patient"],
  patient: ["book_appointment", "view_prescription"],
  hospital: ["manage_hospital", "view_reports",'full_access','view_patients']
};

async function seedRolesAndPermissions() {
  for (const [roleName, permissions] of Object.entries(rolesWithPermissions)) {
    let role = await Role.findOne({ name: roleName });

    if (!role) {
      const permissionDocs = [];

      for (const perm of permissions) {
        let permission = await Permission.findOne({ name: perm });
        if (!permission) {
          permission = await Permission.create({ name: perm });
        }
        permissionDocs.push(permission._id);
      }
      role = await Role.create({
        name: roleName,
        permissions: permissionDocs
      });

      console.log(`✅ Role '${roleName}' created with permissions`);
    } else {
      console.log(`ℹ️ Role '${roleName}' already exists`);
    }
  }
}

module.exports = seedRolesAndPermissions;