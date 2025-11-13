const admin = require("firebase-admin");
const serviceAccount = require("../assets/ecare-firebase.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://ecare-bc328.firebaseio.com",
});

module.exports = admin;
