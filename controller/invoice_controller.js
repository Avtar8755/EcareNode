const puppeteer = require("puppeteer");
const path = require("path");
const fs = require("fs");
require('dotenv').config();
const nodemailer = require("nodemailer");

exports.generateInvoicePDF = async (req, res) => {
    try {
        const { html, patientEmail, invoiceId } = req.body;
        const baseUrl = process.env.BASE_URL;
        const filePath = path.join(__dirname, `../pdf/invoice-${invoiceId}.pdf`);
        const publicUrl = `${baseUrl}/pdf/invoice-${invoiceId}.pdf`;

        const browser = await puppeteer.launch({
            headless: "new",
            args: ["--no-sandbox", "--disable-setuid-sandbox"],
        });

        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "networkidle0" });

        await page.pdf({
            path: filePath,
            format: "A4",
            printBackground: true,
            margin: {
                top: "20px",
                bottom: "20px",
                left: "20px",
                right: "20px",
            },
        });

        await browser.close();

        return res.json({
            status: true,
            message: "PDF generated successfully",
            pdfLink: publicUrl,
        });

    } catch (error) {
        console.log("PDF Error:", error);
        return res.status(500).json({ status: false, error });
    }
};



exports.sendInvoiceMail = async (email, pdfLink) => {
    let transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });

    await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "Your Invoice Receipt",
        html: `
      <p>Hello,</p>
      <p>Your invoice is ready. Click the link below:</p>
      <a href="${pdfLink}">Download Your Invoice</a>
    `
    });
};

