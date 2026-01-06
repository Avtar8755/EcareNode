const admin = require("../config/firebase");

async function sendNotification({ tokens, title, body, data = {} }) {
  try {
    if (!Array.isArray(tokens) || tokens.length === 0) {
      console.warn("⚠️ No FCM tokens provided");
      return;
    }

    const message = {
      notification: {
        title,
        body,
      },
      data: Object.keys(data).reduce((acc, key) => {
        acc[key] = String(data[key]); // FCM data MUST be string
        return acc;
      }, {}),
      tokens,
    };

    const response = await admin.messaging().sendEachForMulticast(message);

    console.log(
      `✅ Push sent | Success: ${response.successCount} | Failed: ${response.failureCount}`
    );

    return response;
  } catch (error) {
    console.error("❌ Error sending notification:", error.message);
    throw error;
  }
}

module.exports = { sendNotification };


// const admin = require("../config/firebase");

// async function sendNotification({ tokens, title, body, data = {} }) {
//   try {
//     if (!Array.isArray(tokens) || tokens.length === 0) {
//       throw new Error("At least one token is required");
//     }

//     const message = {
//       notification: { title, body },
//       data,
//       tokens,
//     };

//     const response = await admin.messaging().sendEachForMulticast(message);
//     console.log("✅ Notification sent:", response.successCount, "success");

//     return {
//       success: true,
//       successCount: response.successCount,
//       failureCount: response.failureCount,
//       responses: response.responses,
//     };
//   } catch (error) {
//     console.error("❌ Error sending notification:", error);
//     return { success: false, error: error.message };
//   }
// }

// module.exports = { sendNotification };
