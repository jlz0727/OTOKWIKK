const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const MEM = require('../memoryStore');
const User = require('../models/User');
const { authMiddleware, roleMiddleware } = require('../middleware/auth');
const { sendBookingEmail: sendBookingNotificationEmail } = require('../utils/emailNotifications');

const BOOKING_HOURS = { start: 8, end: 22 };
const ACTIVE_STATUSES = ['pending', 'confirmed', 'waiting', 'washing', 'drying'];

function isDbOnline() {
  return mongoose.connection.readyState === 1;
}

function memId() {
  return `mem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function parseDateTime(dateStr, timeStr) {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  const timeMatch = String(timeStr || '').trim().match(/^(\d{1,2}):00\s?(AM|PM)$/i);
  if (!timeMatch) return null;

  let hour = Number(timeMatch[1]);
  const suffix = timeMatch[2].toUpperCase();
  if (hour < 1 || hour > 12) return null;
  if (suffix === 'PM' && hour !== 12) hour += 12;
  if (suffix === 'AM' && hour === 12) hour = 0;

  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, 0, 0, 0);
}

function isAllowedBookingHour(timeStr) {
  const schedule = parseDateTime(new Date().toDateString(), timeStr);
  if (!schedule) return false;
  const hour = schedule.getHours();
  return hour >= BOOKING_HOURS.start && hour <= BOOKING_HOURS.end;
}

function normalizeVehicles(vehicles) {
  if (!Array.isArray(vehicles)) return [];
  return vehicles
    .map((vehicle) => ({
      vehicleType: String(vehicle.vehicleType || '').trim(),
      bundle: String(vehicle.bundle || '').trim(),
      services: Array.isArray(vehicle.services)
        ? vehicle.services.map((service) => String(service).trim()).filter(Boolean)
        : []
    }))
    .filter((vehicle) => vehicle.vehicleType);
}

async function purgeExpiredBookings() {
  if (!isDbOnline()) {
    const now = new Date();
    MEM.bookings = MEM.bookings.filter((booking) => {
      if (!ACTIVE_STATUSES.includes(booking.status)) return true;
      const scheduleDate = parseDateTime(booking.date, booking.time);
      return !(scheduleDate && scheduleDate < now);
    });
    return;
  }

  const activeBookings = await Booking.find({ status: { $in: ACTIVE_STATUSES } });
  const now = new Date();
  const expiredIds = activeBookings
    .filter((booking) => {
      const scheduleDate = parseDateTime(booking.date, booking.time);
      return scheduleDate && scheduleDate < now;
    })
    .map((booking) => booking._id);

  if (expiredIds.length) {
    await Booking.deleteMany({ _id: { $in: expiredIds } });
  }
}

async function createBookingRecord(req, res, options = {}) {
  try {
    const { fullName, contactNo, vehicles, date, time } = req.body;
    if (!fullName || !contactNo || !date || !time) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    if (!/^\d{11}$/.test(String(contactNo || '').trim())) {
      return res.status(400).json({ error: 'Contact number must be exactly 11 digits.' });
    }

    const normalizedName = String(fullName).trim().toLowerCase();
    if (isDbOnline()) {
      const existingContact = await User.findOne({ contactNo });
      if (existingContact) {
        const sameName = String(existingContact.fullName).trim().toLowerCase() === normalizedName;
        if (!sameName || existingContact.role !== 'customer') {
          return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
        }
      } else {
        await User.create({ fullName: String(fullName).trim(), contactNo, role: 'customer' });
      }
    } else {
      const existingCustomer = MEM.customers.find((c) => c.contactNo === contactNo);
      if (existingCustomer && existingCustomer.fullName.toLowerCase() !== normalizedName) {
        return res.status(409).json({ error: 'Contact number already registered. Please use the number owner\'s name or use a different contact number.' });
      } else if (!existingCustomer) {
        MEM.customers.push({ id: `offline-${Date.now()}`, fullName: String(fullName).trim(), contactNo, role: 'customer' });
      }
    }

    await purgeExpiredBookings();
    const scheduleDate = parseDateTime(date, time);
    if (!scheduleDate) {
      return res.status(400).json({ error: 'Invalid date or time format.' });
    }
    if (scheduleDate < new Date()) {
      return res.status(400).json({ error: 'Past schedules are not allowed.' });
    }
    if (!isAllowedBookingHour(time)) {
      return res.status(400).json({ error: 'Booking time must be between 8:00 AM and 10:00 PM only.' });
    }

    const normalizedVehicles = normalizeVehicles(vehicles);
    if (!normalizedVehicles.length) {
      return res.status(400).json({ error: 'At least one vehicle is required.' });
    }
    const hasInvalidSelection = normalizedVehicles.some(
      (vehicle) => !vehicle.bundle && (!vehicle.services || vehicle.services.length === 0)
    );
    if (hasInvalidSelection) {
      return res.status(400).json({ error: 'Each vehicle must include at least one service or a bundle.' });
    }

    // Check slot availability (max 3 vehicles per hour)
    const slotSource = isDbOnline()
      ? await Booking.find({ date, time, status: { $nin: ['rejected', 'cancelled', 'completed'] } })
      : MEM.bookings.filter((b) => b.date === date && b.time === time && !['rejected', 'cancelled', 'completed'].includes(b.status));

    const existingVehicleCount = slotSource.reduce((sum, booking) => {
      const count = Array.isArray(booking.vehicles) && booking.vehicles.length ? booking.vehicles.length : 1;
      return sum + count;
    }, 0);
    const requestedVehicleCount = normalizedVehicles.length;
    if (existingVehicleCount + requestedVehicleCount > 3) {
      return res.status(400).json({ error: 'This time slot is full. Please choose another time.' });
    }

    let booking;
    if (isDbOnline()) {
      booking = await Booking.create({
        fullName,
        contactNo,
        vehicles: normalizedVehicles,
        date,
        time,
        type: req.body.type || 'service',
        status: options.forceStatus || 'pending'
      });
    } else {
      booking = {
        _id: memId(),
        fullName,
        contactNo,
        vehicles: normalizedVehicles,
        date,
        time,
        type: req.body.type || 'service',
        status: options.forceStatus || 'pending',
        emailSent: false,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      MEM.bookings.unshift(booking);
    }

    // Send email
    const emailSent = await sendBookingNotificationEmail(booking);
    booking.emailSent = emailSent;
    if (isDbOnline() && booking?.save) await booking.save();

    // Create notification
    const notifPayload = {
      type: 'booking',
      title: 'New Service Booking',
      message: `${fullName} booked a service for ${date} at ${time}`,
      targetRole: 'all',
      relatedId: booking._id
    };
    if (isDbOnline()) await Notification.create(notifPayload);
    else MEM.notifications.unshift({ ...notifPayload, _id: memId(), isRead: false, createdAt: new Date() });

    res.status(201).json(booking);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
}

// Create booking (public/customer) -> pending by default
router.post('/', async (req, res) => createBookingRecord(req, res));

// Create booking manually by admin/staff -> auto-confirmed
router.post('/internal', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) =>
  createBookingRecord(req, res, { forceStatus: 'confirmed' })
);

// Get all bookings (auth required)
router.get('/', authMiddleware, async (req, res) => {
  try {
    await purgeExpiredBookings();
    const { status, date, search } = req.query;
    let filter = {};

    if (req.user.role === 'customer') {
      filter.fullName = req.user.fullName;
      filter.contactNo = req.user.contactNo;
    }
    if (status && status !== 'all') filter.status = status;
    if (date) filter.date = date;
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { contactNo: { $regex: search, $options: 'i' } }
      ];
    }

    if (!isDbOnline()) {
      let items = [...MEM.bookings];
      if (req.user.role === 'customer') {
        items = items.filter((b) => b.fullName === req.user.fullName && b.contactNo === req.user.contactNo);
      }
      if (status && status !== 'all') items = items.filter((b) => b.status === status);
      if (date) items = items.filter((b) => b.date === date);
      if (search) {
        const q = String(search).toLowerCase();
        items = items.filter((b) => `${b.fullName} ${b.contactNo}`.toLowerCase().includes(q));
      }
      return res.json(items);
    }

    const bookings = await Booking.find(filter).sort({ createdAt: -1 });
    res.json(bookings);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Public completed-service history (for customer view)
router.get('/history/public', async (req, res) => {
  try {
    if (!isDbOnline()) return res.json([]);
    const completed = await Booking.find({ status: 'completed' })
      .sort({ updatedAt: -1 })
      .limit(30);

    const history = completed.map((booking) => ({
      id: booking._id,
      vehicleTypes: (booking.vehicles || []).map((vehicle) => vehicle.vehicleType).filter(Boolean),
      services: (booking.vehicles || []).flatMap((vehicle) => vehicle.services || []).filter(Boolean),
      accomplishedAt: booking.updatedAt,
      date: booking.date,
      time: booking.time
    }));

    res.json(history);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get slot availability for a date
router.get('/slots/:date', async (req, res) => {
  try {
    await purgeExpiredBookings();
    if (!isDbOnline()) {
      const slotMap = {};
      MEM.bookings
        .filter((b) => b.date === req.params.date && !['rejected', 'cancelled', 'completed'].includes(b.status))
        .forEach((b) => {
          const count = Array.isArray(b.vehicles) && b.vehicles.length ? b.vehicles.length : 1;
          slotMap[b.time] = (slotMap[b.time] || 0) + count;
        });
      return res.json(slotMap);
    }

    const slots = await Booking.aggregate([
      { $match: { date: req.params.date, status: { $nin: ['rejected', 'cancelled', 'completed'] } } },
      {
        $group: {
          _id: '$time',
          count: {
            $sum: {
              $cond: [
                { $gt: [{ $size: { $ifNull: ['$vehicles', []] } }, 0] },
                { $size: { $ifNull: ['$vehicles', []] } },
                1
              ]
            }
          }
        }
      }
    ]);
    const slotMap = {};
    slots.forEach(s => { slotMap[s._id] = s.count; });
    res.json(slotMap);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Update booking status
router.patch('/:id', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      const { status } = req.body;
      const idx = MEM.bookings.findIndex((b) => String(b._id) === String(req.params.id));
      if (idx === -1) return res.status(404).json({ error: 'Booking not found' });
      MEM.bookings[idx].status = status;
      MEM.bookings[idx].updatedAt = new Date();
      return res.json(MEM.bookings[idx]);
    }
    const { status } = req.body;
    const booking = await Booking.findByIdAndUpdate(req.params.id, { status, updatedAt: Date.now() }, { new: true });
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    res.json(booking);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Delete booking
router.delete('/:id', authMiddleware, roleMiddleware('admin', 'staff'), async (req, res) => {
  try {
    if (!isDbOnline()) {
      MEM.bookings = MEM.bookings.filter((b) => String(b._id) !== String(req.params.id));
      return res.json({ message: 'Booking deleted' });
    }
    await Booking.findByIdAndDelete(req.params.id);
    res.json({ message: 'Booking deleted' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
