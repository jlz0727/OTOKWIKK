const EMAILJS_SERVICE_ID = 'service_x8z81kz';
const EMAILJS_TEMPLATE_ID = 'template_0kbrgzh';
const EMAILJS_PUBLIC_KEY = 'B-4q_sWQPxCC9GXgT';
const ADMIN_NOTIFICATION_EMAIL = 'zambrano.johnlord@ue.edu.ph';
const EMAILJS_BROWSER_SRC = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';

let emailJsLoadPromise = null;

function loadEmailJSBrowser() {
  if (window.emailjs) return Promise.resolve(window.emailjs);
  if (emailJsLoadPromise) return emailJsLoadPromise;

  emailJsLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = EMAILJS_BROWSER_SRC;
    script.async = true;
    script.onload = () => {
      if (!window.emailjs) {
        reject(new Error('EmailJS browser SDK did not load.'));
        return;
      }
      window.emailjs.init({
        publicKey: EMAILJS_PUBLIC_KEY,
        blockHeadless: false
      });
      resolve(window.emailjs);
    };
    script.onerror = () => reject(new Error('Failed to load EmailJS browser SDK.'));
    document.head.appendChild(script);
  });

  return emailJsLoadPromise;
}

async function sendMeetingNotificationEmail(meeting) {
  const emailjsClient = await loadEmailJSBrowser();
  const date = meeting.date || meeting.meeting_date || '';
  const time = meeting.time || meeting.meeting_time || '';
  const name = meeting.fullName || meeting.customer_name || meeting.name || '';
  const email = meeting.gmail || meeting.customer_email || meeting.email || '';
  const contact = meeting.contactNo || meeting.customer_contact || meeting.contact || '';
  const message = meeting.message || 'No message provided';

  return emailjsClient.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    to_email: ADMIN_NOTIFICATION_EMAIL,
    recipient_email: ADMIN_NOTIFICATION_EMAIL,
    admin_email: ADMIN_NOTIFICATION_EMAIL,
    to_name: 'Otokwikk Admin',
    notification_type: 'meeting',
    subject: `New Meeting Request: ${name}`,
    title: 'New Meeting Request',
    from_name: name,
    customer_name: name,
    name,
    customer_email: email,
    email,
    reply_to: email,
    customer_contact: contact,
    contact,
    meeting_date: date,
    date,
    meeting_time: time,
    time,
    status: meeting.status || 'pending',
    message
  });
}
