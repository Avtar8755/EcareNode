require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env") });
const mailQueue = require("../../config/queue");
const nodemailer = require("nodemailer");
const {mailLogger} = require("../../utlis/logger")
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

console.log("🔧 Mail worker started with config:", {
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  user: process.env.EMAIL_USER,
});

mailLogger.info(`🔧 Mail worker started with config: ${{
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  user: process.env.EMAIL_USER,
}}`);

mailQueue.process(async (job) => {
  const { to, subject, text } = job.data;
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      text,
    });
     mailLogger.info(`✅ Mail sent to ${to}`);
    console.log(`✅ Mail sent to ${to}`);
  } catch (err) {
      mailLogger.info(`❌ Mail failed ${err.message} on ${job.data}`);
    console.error("❌ Mail failed:", err.message, job.data);
  }
});
