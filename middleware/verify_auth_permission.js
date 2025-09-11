const Role = require("../models/users/role");
const jwt = require("jsonwebtoken");
require("dotenv").config();
const User = require("../models/users/users_model");
const Permission = require("../models/users/permission")

const verifyToken = async (req, res, next) => {
  try {
    let token = req.headers["authorization"];
    if (!token) {
      return res.status(401).json({ status: "0", message: "Unauthorized user" });
    }

    token = token.replace("Bearer ", "");
    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(400).json({ status: "0", message: "User not found" });
    }

    if (!user.isActive) {
      return res.status(403).json({ status: "0", message: "Your account is not active." });
    }

    req.userId = user._id;
    req.role = user.role;
    console.log(`user Id : ${user._id}`)
    console.log(`user role : ${user.role}`)
    next();
  } catch (error) {
    console.error(error);
    return res.status(401).json({ status: "0", message: "Invalid or expired token" });
  }
};

const checkPermission = (...requiredPermissions) => {
  return async (req, res, next) => {
    try {
      const user = await User.findById(req.userId).populate({
        path: "role",
        populate: { path: "permissions" },
      });
       console.log("USer:", user);

      if (!user) {
        return res.status(400).json({ message: "User not found" });
      }
      const role = await Role.findOne({ name: user.role }).populate("permissions");

       const userPermissions = role?.full_access
        ? ["full_access"]
        : (role?.permissions || []).map((perm) => perm.name);

      console.log("Role Permissions:", role?.permissions || []);
      console.log("User Permissions:", userPermissions);
      console.log("Required Permissions:", requiredPermissions);

      const hasPermission = requiredPermissions.some((perm) =>
        userPermissions.includes(perm)
      );

      if (!hasPermission) {
        return res.status(403).json({ message: "Access Denied. Permission missing." });
      }

      next();
    } catch (err) {
      console.error("Permission Middleware Error:", err);
      return res.status(500).json({ message: "Internal Server Error" });
    }
  };
};


// const checkPermission = (...requiredPermissions) => {
//   return async (req, res, next) => {
//     try {
//       const user = await User.findById(req.userId).populate({
//         path: "role",
//         populate: { path: "permissions" }
//       });

//       if (!user) {
//         return res.status(400).json({ message: "User not found" });
//       }

//       const userPermissions =
//         user.role && user.role.full_access
//           ? ["full_access"]
//           : Array.isArray(user.role?.permissions)
//             ? user.role.permissions.map((perm) => perm.name)
//             : [];


//       const hasPermission = requiredPermissions.some((perm) =>
//         userPermissions.includes(perm)
//       );

//       if (!hasPermission) {
//         return res.status(403).json({ message: "Access Denied. Permission missing." });
//       }

//       next();
//     } catch (err) {
//       console.error(err);
//       return res.status(500).json({ message: "Internal Server Error" });
//     }
//   };
// };

module.exports = { verifyToken, checkPermission };
