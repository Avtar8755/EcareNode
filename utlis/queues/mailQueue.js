const mailQueue = require("../../config/queue");
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

mailQueue.process(async (job) => {
  const { to, subject, text } = job.data;
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to,
      subject,
      text,
    });
    console.log(`✅ Mail sent to ${to}`);
  } catch (err) {
    console.error("❌ Mail failed:", err.message, job.data);
  }
});

