const nodemailer = require('nodemailer');
require('dotenv').config();

const sendEmail = async (to, cc, subject, text, html) => {
    try {
        const transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: Number(process.env.EMAIL_PORT),
            secure: Number(process.env.EMAIL_PORT) === 465,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to,
            cc,
            subject,
            text,
            html
        };
        //       const mailOptions = {
        //   from: process.env.EMAIL_USER,
        //   to: process.env.EMAIL_USER,   // Only shows your app email
        //   bcc: to,                      // Everyone receives the email, but hidden
        //   cc: cc && cc.length > 0 ? cc : undefined,
        //   subject,
        //   text,
        //   html
        // };

        await transporter.sendMail(mailOptions);
    } catch (error) {
        console.error('Error sending email:', error);
    }
};

module.exports = { sendEmail };
