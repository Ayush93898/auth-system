import crypto from "crypto";

// generate OTP
export const generateOTP = () => {
  return crypto.randomInt(100000, 999999).toString();
};

export const getOtpHTML = (otp, username) => {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>OTP Verification</title>
</head>
<body style="margin:0; padding:0; background-color:#0f0f0f; font-family: 'Segoe UI', sans-serif;">

  <table width="100%" cellpadding="0" cellspacing="0" style="padding: 40px 0;">
    <tr>
      <td align="center">
        <table width="520" cellpadding="0" cellspacing="0" style="background: linear-gradient(145deg, #1a1a2e, #16213e); border-radius: 20px; overflow: hidden; border: 1px solid #ffffff10;">

          <!-- header -->
          <tr>
            <td align="center" style="padding: 40px 40px 20px;">
              <div style="background: linear-gradient(135deg, #667eea, #764ba2); width: 64px; height: 64px; border-radius: 16px; display: inline-block; line-height: 64px; font-size: 28px; text-align: center;">
                🔐
              </div>
              <h1 style="color: #ffffff; font-size: 24px; margin: 20px 0 6px; font-weight: 700; letter-spacing: -0.5px;">
                Verify Your Identity
              </h1>
              <p style="color: #8892a4; font-size: 14px; margin: 0;">
                Hey <span style="color: #a78bfa; font-weight: 600;">${username}</span>, use the OTP below to continue
              </p>
            </td>
          </tr>

          <!-- otp box -->
          <tr>
            <td align="center" style="padding: 10px 40px 30px;">
              <div style="background: #0f0f1a; border: 1px solid #ffffff15; border-radius: 16px; padding: 30px 20px;">

                <p style="color: #8892a4; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; margin: 0 0 16px;">
                  One Time Password
                </p>

                <!-- otp digits -->
                <div style="display: inline-flex; gap: 10px;">
                  ${otp.split('').map(digit => `
                    <span style="
                      display: inline-block;
                      width: 48px;
                      height: 56px;
                      line-height: 56px;
                      background: linear-gradient(135deg, #667eea20, #764ba220);
                      border: 1px solid #667eea50;
                      border-radius: 12px;
                      font-size: 26px;
                      font-weight: 700;
                      color: #ffffff;
                      text-align: center;
                      letter-spacing: 0;
                    ">${digit}</span>
                  `).join('')}
                </div>

                <!-- expiry -->
                <p style="color: #8892a4; font-size: 12px; margin: 20px 0 0;">
                  ⏱ Expires in <span style="color: #f59e0b; font-weight: 600;">10 minutes</span>
                </p>

              </div>
            </td>
          </tr>

          <!-- warning -->
          <tr>
            <td style="padding: 0 40px 30px;">
              <div style="background: #ff000010; border: 1px solid #ff000025; border-radius: 12px; padding: 14px 18px;">
                <p style="color: #f87171; font-size: 12px; margin: 0; line-height: 1.6;">
                  🚨 <strong>Never share this OTP</strong> with anyone. Our team will never ask for it.
                  If you didn't request this, please ignore this email.
                </p>
              </div>
            </td>
          </tr>

          <!-- footer -->
          <tr>
            <td align="center" style="padding: 20px 40px 40px; border-top: 1px solid #ffffff08;">
              <p style="color: #4a5568; font-size: 12px; margin: 0; line-height: 1.8;">
                This is an automated email — please do not reply.<br/>
                © 2026 Auth System. All rights reserved.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>

</body>
</html>
    `
}
