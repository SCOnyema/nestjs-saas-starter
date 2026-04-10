export const resetPasswordTemplate = (firstName: string, resetUrl: string) => ({
  subject: 'Reset your password',
  html: `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Hi ${firstName},</h2>
      <p>Click the button below to reset your password. This link expires in 1 hour.</p>
      <a href="${resetUrl}" style="
        display: inline-block;
        padding: 12px 24px;
        background: #000;
        color: #fff;
        border-radius: 6px;
        text-decoration: none;
        font-weight: 600;
        margin: 16px 0;
      ">Reset Password</a>
      <p style="color: #666; font-size: 13px;">If you didn't request this, ignore this email.</p>
    </div>
  `,
});
