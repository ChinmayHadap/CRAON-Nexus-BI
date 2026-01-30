import { logger, logError } from './logger.mjs';
import nodemailer from 'nodemailer'

const SMTP_CONFIG = {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 465,
    secure: true,
    auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
    }
}

const FROM_EMAIL = process.env.SMTP_FROM || 'CRAON Nexus <noreply@craon.com>'

let transporter = null

function getTransporter() {
    if (!transporter) {
        transporter = nodemailer.createTransport(SMTP_CONFIG)
    }
    return transporter
}

/**
 * Send email with optional attachments
 */
export async function sendEmail(to, subject, html, attachments = []) {
    try {
        const transport = getTransporter()

        const mailOptions = {
            from: FROM_EMAIL,
            to: Array.isArray(to) ? to.join(', ') : to,
            subject,
            html,
            attachments
        }

        const info = await transport.sendMail(mailOptions)
        logger.info({ messageId: info.messageId, recipients: to }, 'Email sent successfully')
        return { success: true, messageId: info.messageId }
    } catch (error) {
        logError(error, { recipients: to, subject }, 'Email send error')
        return { success: false, error: error.message }
    }
}

/**
 * Generate HTML email template for report
 */
export function generateReportEmail(reportName, timestamp, attachmentName) {
    return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background: linear-gradient(135deg, #7C3AED 0%, #6366F1 100%);
          color: white;
          padding: 20px;
          border-radius: 8px 8px 0 0;
        }
        .content {
          background: #f9fafb;
          padding: 20px;
          border: 1px solid #e5e7eb;
        }
        .footer {
          background: #374151;
          color: #9ca3af;
          padding: 15px;
          text-align: center;
          font-size: 12px;
          border-radius: 0 0 8px 8px;
        }
        .info-row {
          margin: 10px 0;
        }
        .label {
          font-weight: 600;
          color: #6b7280;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2 style="margin: 0;">📊 CRAON Nexus Report</h2>
        </div>
        <div class="content">
          <p>Your scheduled report is ready and attached to this email.</p>
          <div class="info-row">
            <span class="label">Report:</span> ${reportName}
          </div>
          <div class="info-row">
            <span class="label">Generated:</span> ${timestamp}
          </div>
          <div class="info-row">
            <span class="label">Attachment:</span> ${attachmentName}
          </div>
          <p style="margin-top: 20px;">
            Please find the report attached as a ${attachmentName.split('.').pop().toUpperCase()} file.
          </p>
        </div>
        <div class="footer">
          This is an automated email from CRAON Nexus BI Platform.<br>
          Please do not reply to this email.
        </div>
      </div>
    </body>
    </html>
  `
}

/**
 * Test email configuration
 */
export async function testEmailConfig() {
    try {
        const transport = getTransporter()
        await transport.verify()
        return { success: true, message: 'SMTP configuration is valid' }
    } catch (error) {
        return { success: false, error: error.message }
    }
}
