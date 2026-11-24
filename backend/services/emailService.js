
const { Resend } = require("resend");

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const sendPasswordResetCode = async (email, code) => {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM || "onboarding@resend.dev",
    to: [email],
    subject: "Your FinTrack password reset code",
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: auto; color: #171717;">
        <h2 style="color: #7c6cff;">Reset your FinTrack password</h2>
        <p>We received a request to reset your FinTrack password.</p>
        <p>Your verification code is:</p>
        <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; padding: 16px 0;">
          ${code}
        </div>
        <p>This code expires in 10 minutes.</p>
        <p>If you didn't request this, you can safely ignore this email.</p>
        <p style="color: #777; font-size: 12px;">FinTrack Security</p>
      </div>
    `,
  });

  if (error) {
    console.error("Resend email error:", error.message);
    throw new Error("Unable to send the password reset email.");
  }

  return data;
};

module.exports = { sendPasswordResetCode };
