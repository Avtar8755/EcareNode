const Role = require("../models/users/role");
const Permission = require("../models/users/permission");

const rolesWithPermissions = {
  admin: ["full_access", "access_chat"],
  doctor: ["view_patients", "write_prescription", "schedule_appointment", "access_chat"],
  nurse: ["view_patients", "record_vitals", "add_patient", "access_chat"],
  patient: ["book_appointment", "view_prescription", "access_chat"],
  hospital: ["manage_hospital", "view_reports", "full_access", "view_patients", "access_chat"]
};

async function seedRolesAndPermissions() {
  for (const [roleName, permissions] of Object.entries(rolesWithPermissions)) {
    let role = await Role.findOne({ name: roleName });

    const permissionDocs = [];

    for (const perm of permissions) {
      let permission = await Permission.findOne({ name: perm });
      if (!permission) {
        permission = await Permission.create({ name: perm });
        console.log(`🆕 Permission '${perm}' created`);
      }
      permissionDocs.push(permission._id);
    }

    if (!role) {
      await Role.create({
        name: roleName,
        permissions: permissionDocs
      });
      console.log(`✅ Role '${roleName}' created with permissions`);
    } else {
  
      const currentPermIds = role.permissions.map(p => p.toString());
      const newPermIds = permissionDocs.map(p => p.toString());

      const missingPerms = newPermIds.filter(p => !currentPermIds.includes(p));

      if (missingPerms.length > 0) {
        role.permissions.push(...missingPerms);
        await role.save();
        console.log(`🔄 Role '${roleName}' updated with new permissions`);
      } else {
        console.log(`ℹ️ Role '${roleName}' already has all permissions`);
      }
    }
  }
}

module.exports = seedRolesAndPermissions;
