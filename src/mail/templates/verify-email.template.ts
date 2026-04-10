export const verifyEmailTemplate = (firstName: string, verifyUrl: string) => ({
  subject: 'Verify your email address',
  html: `
    <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
      <h2>Welcome, ${firstName}!</h2>
      <p>Click the button below to verify your email. This link expires in 24 hours.</p>
      <a href="${verifyUrl}" style="
        display: inline-block;
        padding: 12px 24px;
        background: #000;
        color: #fff;
        border-radius: 6px;
        text-decoration: none;
        font-weight: 600;
        margin: 16px 0;
      ">Verify Email</a>
      <p style="color: #666; font-size: 13px;">If you didn't create an account, you can safely ignore this email.</p>
    </div>
  `,
});
