'use strict';

const nodemailer = require('nodemailer');
const logger     = require('./logger');

// ── Lazy singleton transporter ─────────────────────────────────────────────
let _transporter = null;

const getTransporter = () => {
  if (_transporter) return _transporter;
  _transporter = nodemailer.createTransport({
    host:   process.env.EMAIL_HOST,
    port:   parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    auth:   { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    tls:    { rejectUnauthorized: process.env.NODE_ENV === 'production' },
    pool:   true,
    maxConnections: 5,
  });
  return _transporter;
};

// ── HTML shell ─────────────────────────────────────────────────────────────
const shell = (bodyHtml) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>UCampus</title>
</head>
<body style="margin:0;padding:0;background:#f5f0f0;font-family:'Segoe UI',Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 20px;">
<tr><td align="center">
<table width="520" cellpadding="0" cellspacing="0"
  style="background:#fff;border-radius:24px;overflow:hidden;box-shadow:0 8px 40px rgba(200,16,46,.12);">
  <tr>
    <td style="background:linear-gradient(135deg,#C8102E,#e8431a);padding:32px 40px;text-align:center;">
      <div style="font-size:36px;margin-bottom:6px;">🍽️</div>
      <h1 style="color:#fff;font-size:22px;font-weight:800;margin:0;">UCampus</h1>
      <p style="color:rgba(255,255,255,.75);font-size:12px;margin:4px 0 0;">Campus Food Ordering System</p>
    </td>
  </tr>
  <tr><td style="padding:36px 40px;">${bodyHtml}</td></tr>
  <tr>
    <td style="background:#fdf6f6;padding:18px 40px;border-top:1px solid #f0dada;text-align:center;">
      <p style="color:#9e7070;font-size:11px;margin:0;">
        © ${new Date().getFullYear()} UCampus · Chitkara University
      </p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>`;

// ── Email templates ────────────────────────────────────────────────────────
const otpHtml = (otp, expiryMinutes) => shell(`
  <h2 style="color:#1a0808;font-size:19px;font-weight:700;margin:0 0 8px;">Your Verification Code</h2>
  <p style="color:#9e7070;font-size:13px;line-height:1.6;margin:0 0 28px;">
    Use this OTP to log in to UCampus. Expires in <strong>${expiryMinutes} minutes</strong>.
    Never share it with anyone.
  </p>
  <div style="background:#fdf6f6;border:2px solid #f0dada;border-radius:16px;padding:24px;text-align:center;margin-bottom:24px;">
    <p style="color:#9e7070;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;margin:0 0 10px;">
      One-Time Password
    </p>
    <span style="font-size:44px;font-weight:900;letter-spacing:12px;color:#C8102E;font-family:monospace;">
      ${otp}
    </span>
    <p style="color:#9e7070;font-size:12px;margin:10px 0 0;">⏱️ Valid for <strong>${expiryMinutes} minutes</strong></p>
  </div>
  <div style="background:#fff7ed;border-left:4px solid #ff9f1c;border-radius:8px;padding:12px 16px;">
    <p style="color:#5a3030;font-size:12px;margin:0;">
      <strong>🔒 Security tip:</strong> UCampus will never ask for your OTP by phone or chat.
      If you didn't request this, you can safely ignore this email.
    </p>
  </div>
`);

const resetHtml = (resetUrl, expiryMinutes) => shell(`
  <h2 style="color:#1a0808;font-size:19px;font-weight:700;margin:0 0 8px;">Reset Your Password</h2>
  <p style="color:#9e7070;font-size:13px;line-height:1.6;margin:0 0 24px;">
    We received a request to reset your UCampus password.
    Click the button below within <strong>${expiryMinutes} minutes</strong>.
  </p>
  <div style="text-align:center;margin-bottom:24px;">
    <a href="${resetUrl}"
      style="display:inline-block;background:linear-gradient(135deg,#C8102E,#e8431a);
             color:#fff;text-decoration:none;padding:14px 36px;border-radius:12px;
             font-weight:800;font-size:14px;">
      Reset Password →
    </a>
  </div>
  <p style="color:#9e7070;font-size:12px;margin:0 0 8px;">Or copy this link:</p>
  <div style="background:#fdf6f6;border:1px solid #f0dada;border-radius:8px;padding:10px 14px;word-break:break-all;">
    <code style="color:#C8102E;font-size:11px;">${resetUrl}</code>
  </div>
  <div style="background:#fff7ed;border-left:4px solid #ff9f1c;border-radius:8px;padding:12px 16px;margin-top:20px;">
    <p style="color:#5a3030;font-size:12px;margin:0;">
      <strong>⚠️ Didn't request this?</strong> Your account is safe — ignore this email.
      The link expires in ${expiryMinutes} minutes.
    </p>
  </div>
`);

const welcomeHtml = (name, role) => shell(`
  <h2 style="color:#1a0808;font-size:19px;font-weight:700;margin:0 0 8px;">
    Welcome to UCampus, ${name}! 🎉
  </h2>
  <p style="color:#9e7070;font-size:13px;line-height:1.6;margin:0 0 20px;">
    Your account has been created as a <strong>${role}</strong>.
    ${role === 'student'
      ? 'You can now order food from all campus outlets in one transaction.'
      : role === 'vendor'
        ? 'You can now manage your outlet and track incoming orders.'
        : 'You now have full admin access to the UCampus platform.'}
  </p>
  <div style="background:rgba(10,143,60,.08);border:1.5px solid rgba(10,143,60,.2);border-radius:12px;padding:16px 20px;">
    <p style="color:#0a8f3c;font-size:13px;margin:0;font-weight:700;">✅ Account created & ready to use</p>
  </div>
`);

// ── Core send function with retry logic ────────────────────────────────────
const send = async (to, subject, html, text, retries = 2) => {
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      const info = await getTransporter().sendMail({
        from:    process.env.EMAIL_FROM || 'UCampus <noreply@ucampus.dev>',
        to,
        subject,
        html,
        text,
      });
      logger.info(`[EMAIL] Sent to ${to} | ${info.messageId}`);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      logger.warn(`[EMAIL] Attempt ${attempt} failed for ${to}: ${err.message}`);
      if (attempt > retries) {
        logger.error(`[EMAIL] All ${retries + 1} attempts failed for ${to}`);
        return { success: false, error: err.message };
      }
      // Exponential backoff: 500ms, 1000ms
      await new Promise((r) => setTimeout(r, 500 * attempt));
      // Reset transporter so next attempt gets a fresh connection
      _transporter = null;
    }
  }
};

// ── Public API ─────────────────────────────────────────────────────────────
const sendOtpEmail = (to, otp, expiryMinutes = 10) =>
  send(
    to,
    `${otp} — UCampus Verification Code`,
    otpHtml(otp, expiryMinutes),
    `Your UCampus OTP: ${otp}  (valid ${expiryMinutes} min)`
  );

const sendPasswordResetEmail = (to, resetUrl, expiryMinutes = 30) =>
  send(
    to,
    'UCampus — Reset Your Password',
    resetHtml(resetUrl, expiryMinutes),
    `Reset your UCampus password: ${resetUrl}  (expires in ${expiryMinutes} min)`
  );

const sendWelcomeEmail = (to, name, role) =>
  send(
    to,
    `Welcome to UCampus, ${name}!`,
    welcomeHtml(name, role),
    `Welcome to UCampus, ${name}!`
  );

const verifyEmailConfig = async () => {
  try {
    await getTransporter().verify();
    logger.info('[EMAIL] Transporter verified ✅');
    return true;
  } catch (err) {
    logger.warn(`[EMAIL] Transporter not ready: ${err.message}`);
    return false;
  }
};

// ── Generic email sender (used by authService for admin notifications) ─────
const sendEmail = async ({ email, subject, message }) =>
  send(
    email,
    subject,
    shell(`
      <h2 style="color:#1a0808;font-size:19px;font-weight:700;margin:0 0 12px;">${subject}</h2>
      <div style="color:#4a4a4a;font-size:14px;line-height:1.7;white-space:pre-line;">${message}</div>
    `),
    message
  );

module.exports = {
  sendOtpEmail,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  sendEmail,
  verifyEmailConfig,
};
