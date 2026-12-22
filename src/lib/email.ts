const MAILEROO_ENDPOINT = "https://smtp.maileroo.com/send";

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  const apiKey = process.env.MAILEROO_API_KEY;

  if (!apiKey) {
    // A working link must not end up in production logs.
    if (process.env.NODE_ENV === "production") throw new Error("MAILEROO_API_KEY is not set");
    console.log(`[DEV] Password reset link for ${email}: ${resetUrl}`);
    return;
  }

  const from =
    process.env.MAILEROO_FROM ?? "GainChain <noreply@gainchain.app>";

  const body = new FormData();
  body.append("from", from);
  body.append("to", email);
  body.append("subject", "Reset your GainChain password");
  body.append(
    "html",
    `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h1 style="color:#111111;font-size:24px;margin-bottom:8px">GainChain</h1>
      <p style="color:#666;margin-bottom:24px">You requested a password reset. Click the button below to set a new password. This link expires in 1 hour.</p>
      <a href="${resetUrl}" style="display:inline-block;background:#00e5ff;color:#000000;font-weight:700;padding:12px 24px;border-radius:999px;text-decoration:none">Reset Password</a>
      <p style="color:#999;font-size:12px;margin-top:24px">If you didn't request this, you can safely ignore this email.</p>
    </div>
  `,
  );

  const res = await fetch(MAILEROO_ENDPOINT, {
    method: "POST",
    headers: { "X-API-Key": apiKey },
    body,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Maileroo error ${res.status}: ${text}`);
  }
}
