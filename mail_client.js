import "dotenv/config";
import nodemailer from "nodemailer";

// Create a transporter
const transporter = nodemailer.createTransport({
  service: "gmail", // Use your email service provider
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // Gmail app password
  },
});

// Function to send email
async function sendMarketingEmail({
  scheduledTime,
  subject,
  content,
  clientIds,
  senderName,
}) {
  const htmlTemplate = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
                body {
                    font-family: Arial, sans-serif;
                    margin: 0;
                    padding: 0;
                    background-color: #f4f4f4;
                }
                .email-container {
                    max-width: 600px;
                    margin: 20px auto;
                    background: #ffffff;
                    border-radius: 8px;
                    overflow: hidden;
                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);
                }
                .header {
                    background-color: #007bff;
                    color: #ffffff;
                    text-align: center;
                    padding: 20px;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                }
                .content {
                    padding: 20px;
                    color: #333333;
                    line-height: 1.6;
                }
                .footer {
                    background-color: #f4f4f4;
                    text-align: center;
                    padding: 10px;
                    font-size: 12px;
                    color: #777777;
                }
                .button {
                    display: inline-block;
                    background-color: #007bff;
                    color: #ffffff;
                    padding: 10px 20px;
                    text-decoration: none;
                    border-radius: 4px;
                    margin-top: 20px;
                }
                .button:hover {
                    background-color: #0056b3;
                }
            </style>
        </head>
        <body>
            <div class="email-container">
                <div class="header">
                    <h1>Travme Marketing Campaign</h1>
                </div>
                <div class="content">
                    <p>Dear Client,</p>
                    <p>${content}</p>
                    <p>Best regards,</p>
                    <p><strong>${senderName}</strong></p>
                    <a href="https://travclan.com" class="button">Visit TravClan</a>
                </div>
                <div class="footer">
                    <p>&copy; ${new Date().getFullYear()} TravClan. All rights reserved.</p>
                </div>
            </div>
        </body>
        </html>
    `;

  const mailOptions = {
    from: `"${senderName}" <${process.env.EMAIL_USER}>`,
    to: clientIds.join(","), // List of recipient emails
    subject: subject,
    html: htmlTemplate,
  };

  // Schedule email sending
  const delay = new Date(scheduledTime || "") - new Date();
  if (delay > 0) {
    setTimeout(async () => {
      try {
        await transporter.sendMail(mailOptions);
        console.log("Email sent successfully!");
      } catch (error) {
        console.error("Error sending email:", error);
      }
    }, delay);
  } else {
    console.error(
      "Scheduled time is in the past. Please provide a valid future time."
    );
  }
}

export { sendMarketingEmail };
