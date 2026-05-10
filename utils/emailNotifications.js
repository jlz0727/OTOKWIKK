const EMAILJS_SEND_URL = 'https://api.emailjs.com/api/v1.0/email/send';
const DEFAULT_ADMIN_EMAIL = 'zambrano.johnlord@ue.edu.ph';

function getAdminEmail() {
  return String(
    process.env.ADMIN_NOTIFICATION_EMAIL ||
    process.env.EMAILJS_TO_EMAIL ||
    DEFAULT_ADMIN_EMAIL
  ).trim();
}

function getEmailJSConfig() {
  const config = {
    serviceId: process.env.EMAILJS_SERVICE_ID,
    templateId: process.env.EMAILJS_TEMPLATE_ID,
    publicKey: process.env.EMAILJS_PUBLIC_KEY,
    privateKey: process.env.EMAILJS_PRIVATE_KEY
  };

  const missing = [];
  if (!config.serviceId) missing.push('EMAILJS_SERVICE_ID');
  if (!config.templateId) missing.push('EMAILJS_TEMPLATE_ID');
  if (!config.publicKey) missing.push('EMAILJS_PUBLIC_KEY');

  return { ...config, missing };
}

function uniqueItems(items) {
  return [...new Set(items.map((item) => String(item || '').trim()).filter(Boolean))];
}

function buildVehicleSummary(vehicles = []) {
  return vehicles.map((vehicle, index) => {
    const selections = [
      ...(Array.isArray(vehicle.services) ? vehicle.services : []),
      vehicle.bundle
    ].map((item) => String(item || '').trim()).filter(Boolean);

    return `Vehicle ${index + 1}: ${vehicle.vehicleType || 'N/A'} - ${selections.join(', ') || 'No service selected'}`;
  }).join('\n');
}

async function sendEmailJSNotification(templateParams, label) {
  const { serviceId, templateId, publicKey, privateKey, missing } = getEmailJSConfig();
  if (missing.length) {
    console.log(`EmailJS not configured for ${label}: missing ${missing.join(', ')}`);
    return false;
  }

  const adminEmail = getAdminEmail();
  const body = {
    service_id: serviceId,
    template_id: templateId,
    user_id: publicKey,
    template_params: {
      to_email: adminEmail,
      recipient_email: adminEmail,
      admin_email: adminEmail,
      to_name: 'Otokwikk Admin',
      ...templateParams
    }
  };

  if (privateKey) body.accessToken = privateKey;

  try {
    const response = await fetch(EMAILJS_SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (response.ok) {
      console.log(`EmailJS ${label} notification sent to ${adminEmail}`);
      return true;
    }

    const errorText = await response.text().catch(() => '');
    console.log(`EmailJS ${label} notification failed: ${response.status} ${errorText}`);
    return false;
  } catch (error) {
    console.log(`EmailJS ${label} notification error:`, error.message);
    return false;
  }
}

function sendBookingEmail(booking) {
  const vehicles = Array.isArray(booking.vehicles) ? booking.vehicles : [];
  const requestedServices = uniqueItems(
    vehicles.flatMap((vehicle) => [
      ...(Array.isArray(vehicle.services) ? vehicle.services : []),
      vehicle.bundle
    ])
  );

  return sendEmailJSNotification({
    notification_type: 'booking',
    subject: `New Service Booking: ${booking.fullName}`,
    title: 'New Service Booking',
    from_name: booking.fullName,
    customer_name: booking.fullName,
    name: booking.fullName,
    customer_contact: booking.contactNo,
    contact: booking.contactNo,
    booking_date: booking.date,
    date: booking.date,
    booking_time: booking.time,
    time: booking.time,
    services: requestedServices.join(', ') || 'Service requested',
    vehicles_count: vehicles.length,
    vehicles_summary: buildVehicleSummary(vehicles),
    booking_id: String(booking._id || ''),
    status: booking.status,
    message: `${booking.fullName} booked ${requestedServices.join(', ') || 'a service'} for ${booking.date} at ${booking.time}.`
  }, 'booking');
}

function sendMeetingEmail(meeting) {
  return sendEmailJSNotification({
    notification_type: 'meeting',
    subject: `New Meeting Request: ${meeting.fullName}`,
    title: 'New Meeting Request',
    from_name: meeting.fullName,
    customer_name: meeting.fullName,
    name: meeting.fullName,
    customer_email: meeting.gmail,
    email: meeting.gmail,
    reply_to: meeting.gmail,
    customer_contact: meeting.contactNo,
    contact: meeting.contactNo,
    meeting_date: meeting.date,
    date: meeting.date,
    meeting_time: meeting.time,
    time: meeting.time,
    meeting_id: String(meeting._id || ''),
    status: meeting.status,
    message: meeting.message || 'No message provided'
  }, 'meeting');
}

module.exports = {
  DEFAULT_ADMIN_EMAIL,
  getAdminEmail,
  sendBookingEmail,
  sendMeetingEmail
};
