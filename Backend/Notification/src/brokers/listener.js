import SendEmail from '../utils/email.js'
import { SubscribeToQueue } from './rabbitmq.js'

const emailLayout = (content) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <title>JobLystic</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f4f2fb;font-family:Arial,Helvetica,sans-serif;color:#211b37">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f2fb" style="width:100%;background-color:#f4f2fb">
      <tr>
        <td align="center" style="padding:32px 16px">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0">
            <tr>
              <td bgcolor="#211b37" style="padding:26px 32px;border-radius:16px 16px 0 0">
                <div style="color:#fff;font-size:24px;font-weight:700;letter-spacing:-.4px">JobLystic</div>
                <div style="margin-top:5px;color:#d9d2f3;font-size:11px;font-weight:700;letter-spacing:1.6px">AI CAREER INTELLIGENCE</div>
              </td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="padding:36px 32px;background-color:#ffffff">
                ${content}
              </td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="padding:0 32px">
                <div style="height:1px;background-color:#ece9f4;font-size:1px;line-height:1px">&nbsp;</div>
              </td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="padding:20px 32px 26px;border-radius:0 0 16px 16px;color:#777287;font-size:12px;line-height:1.6">
                JobLystic helps you understand your career readiness and prepare for your next opportunity.<br>
                © JobLystic · Career readiness, interview preparation, and resume insights
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character])

async function StartListener() {
  await SubscribeToQueue('user_registered', async ({ email, Fullname }) => {
    const name = `${Fullname.firstname} ${Fullname.lastname}`
    const safeName = escapeHtml(name)
    const template = emailLayout(`
      <div style="display:inline-block;padding:7px 11px;border-radius:20px;background-color:#f0ebff;color:#5638d5;font-size:11px;font-weight:700;letter-spacing:1px">ACCOUNT READY</div>
      <h1 style="margin:20px 0 12px;color:#211b37;font-size:30px;line-height:1.2;letter-spacing:-.6px">Welcome to JobLystic,<br>${safeName}!</h1>
      <p style="margin:0 0 28px;color:#5e596f;font-size:16px;line-height:1.7">Your next career move starts here. We’ll help you turn your experience into a clear, practical plan.</p>
      <h2 style="margin:0 0 16px;color:#211b37;font-size:18px;line-height:1.4">Make the most of your account</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse">
        <tr>
          <td width="42" valign="top" style="width:42px;padding:12px 0;border-bottom:1px solid #ece9f4;color:#6848e8;font-size:13px;font-weight:700">01</td>
          <td valign="top" style="padding:12px 0;border-bottom:1px solid #ece9f4">
            <strong style="color:#211b37;font-size:14px">Check your career readiness</strong><br>
            <span style="color:#6b667b;font-size:13px;line-height:1.6">Compare your resume with the role you want.</span>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="width:42px;padding:12px 0;border-bottom:1px solid #ece9f4;color:#6848e8;font-size:13px;font-weight:700">02</td>
          <td valign="top" style="padding:12px 0;border-bottom:1px solid #ece9f4">
            <strong style="color:#211b37;font-size:14px">Get a focused action plan</strong><br>
            <span style="color:#6b667b;font-size:13px;line-height:1.6">Find skill gaps and get practical next steps.</span>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="width:42px;padding:12px 0;border-bottom:1px solid #ece9f4;color:#6848e8;font-size:13px;font-weight:700">03</td>
          <td valign="top" style="padding:12px 0;border-bottom:1px solid #ece9f4">
            <strong style="color:#211b37;font-size:14px">Prepare with confidence</strong><br>
            <span style="color:#6b667b;font-size:13px;line-height:1.6">Practice interview questions tailored to your goals.</span>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="width:42px;padding:12px 0;color:#6848e8;font-size:13px;font-weight:700">04</td>
          <td valign="top" style="padding:12px 0">
            <strong style="color:#211b37;font-size:14px">Showcase your experience</strong><br>
            <span style="color:#6b667b;font-size:13px;line-height:1.6">Build an ATS-friendly resume and review your projects.</span>
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin-top:26px">
        <tr>
          <td bgcolor="#f4f1ff" style="padding:18px 20px;border-radius:12px;background-color:#f4f1ff">
            <strong style="color:#4930bd;font-size:14px">Your first step</strong>
            <p style="margin:6px 0 0;color:#514b67;font-size:13px;line-height:1.6">Sign in, add your resume, and include a target job description to get your personalized career-readiness report.</p>
          </td>
        </tr>
      </table>
      <p style="margin:28px 0 0;color:#5e596f;font-size:14px;line-height:1.6">We’re glad you’re here.<br><strong style="color:#211b37">The JobLystic Team</strong></p>
    `)

    await SendEmail(
      email,
      'Welcome to JobLystic',
      `Welcome to JobLystic, ${name}!\n\nYour next career move starts here. Sign in, add your resume, and include a target job description to get your personalized career-readiness report, skill-gap action plan, interview practice, and resume insights.\n\nThe JobLystic Team`,
      template,
    )
  })

  await SubscribeToQueue('user_logged_in', async ({ email, Fullname }) => {
    const safeName = escapeHtml(Fullname.firstname)
    const safeEmail = escapeHtml(email)
    const template = emailLayout(`
      <h1 style="font-size:24px">New sign-in to your account</h1>
      <p style="line-height:1.6;color:#52525b">Hi ${safeName}, your JobLystic account was just accessed.</p>
      <p style="padding:16px;background:#f4f4f5;border-radius:10px;line-height:1.6">
        <strong>Account:</strong> ${safeEmail}<br>
        <strong>Service:</strong> JobLystic
      </p>
      <p style="line-height:1.6;color:#52525b">If this was you, no action is needed. If you don't recognize this sign-in, reset your password and secure your account.</p>
      <p style="margin-top:28px">Stay safe,<br><strong>The JobLystic Team</strong></p>
    `)

    await SendEmail(
      email,
      'New sign-in to your JobLystic account',
      `Hi ${Fullname.firstname}, your JobLystic account (${email}) was just accessed. If this was you, no action is needed. If you don't recognize this sign-in, reset your password and secure your account.`,
      template,
    )
  })
}

export default StartListener