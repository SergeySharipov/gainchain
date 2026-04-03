import nodemailer from "nodemailer";

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`[DEV] Password reset link for ${email}: ${resetUrl}`);
    return;
  }

  const transporter = createTransport();
  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: email,
    subject: "Reset your GainChain password",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h1 style="color:#00e5ff;font-size:24px;margin-bottom:8px">GainChain</h1>
        <p style="color:#666;margin-bottom:24px">You requested a password reset. Click the button below to set a new password. This link expires in 1 hour.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#00e5ff;color:#050d1a;font-weight:700;padding:12px 24px;border-radius:8px;text-decoration:none">Reset Password</a>
        <p style="color:#999;font-size:12px;margin-top:24px">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}
