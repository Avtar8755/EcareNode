const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer");

exports.generateInvoicePDF = async (data) => {
  const templatePath = path.join(__dirname, "invoice.html");
  let html = fs.readFileSync(templatePath, "utf8");

  // Inject data into template
  html = html
    .replace("{{hospitalName}}", data.hospitalName)
    .replace("{{receiptNo}}", data.receiptNo)
    .replace("{{appointmentCode}}", data.appointmentCode)
    .replace("{{patientName}}", data.patientName)
    .replace("{{doctorName}}", data.doctorName)
    .replace("{{method}}", data.method)
    .replace("{{amount}}", data.amount)
    .replace("{{date}}", data.date)
    .replace("{{transactionSection}}",
      data.method !== "Cash"
        ? `<div class="info-row"><span class="label">Transaction ID:</span><span>${data.transactionId}</span></div>`
        : ""
    );

  const browser = await puppeteer.launch({ headless: "new" });
  const page = await browser.newPage();

  await page.setContent(html, { waitUntil: "networkidle0" });

  const pdfBuffer = await page.pdf({
    format: "A4",
    printBackground: true,
    margin: { top: "20px", bottom: "20px" }
  });

  await browser.close();
  return pdfBuffer;
};
