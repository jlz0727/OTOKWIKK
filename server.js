const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

require('dotenv').config({ path: path.join(process.cwd(), 'frontend', '.env') });

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Prevent mongoose buffering timeouts when DB is offline
mongoose.set('bufferCommands', false);

// Serve static frontend files
app.use(express.static(path.join(process.cwd(), 'frontend')));

// MongoDB Connection
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/otokwikk';
mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => {
    console.log('⚠️ MongoDB connection failed, running with in-memory store:', err.message);
  });

// Import Routes
const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/bookings');
const meetingRoutes = require('./routes/meetings');
const promoRoutes = require('./routes/promos');
const analyticsRoutes = require('./routes/analytics');
const chatRoutes = require('./routes/chat');
const staffRoutes = require('./routes/staff');
const serviceRoutes = require('./routes/services');
const bundleRoutes = require('./routes/bundles');
const notificationRoutes = require('./routes/notifications');

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/promos', promoRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/staff', staffRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bundles', bundleRoutes);
app.use('/api/notifications', notificationRoutes);

// Serve frontend pages
app.get('/', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'index.html')));
app.get('/login', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'login.html')));
app.get('/login.html', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'login.html')));
app.get('/customer-dashboard*', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'customer.html')));
app.get('/staff-dashboard*', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'staff.html')));
app.get('/admin-dashboard*', (req, res) => res.sendFile(path.join(process.cwd(), 'frontend', 'admin.html')));

// Seed default admin account
const User = require('./models/User');
const Service = require('./models/Service');
const Bundle = require('./models/Bundle');
async function seedAdmin() {
  try {
    const exists = await User.findOne({ username: 'admin' });
    if (!exists) {
      const bcrypt = require('bcryptjs');
      const hash = await bcrypt.hash('admin123', 10);
      await User.create({
        username: 'admin',
        password: hash,
        fullName: 'System Administrator',
        role: 'admin',
        contactNo: '0000000000'
      });
      console.log('✅ Default admin created (admin / admin123)');
    }
  } catch (e) {
    console.log('Admin seed skipped:', e.message);
  }
}

const DEFAULT_SERVICES = [
  'Acid Rain Removal',
  'All Shine',
  'Buffing',
  'Ceramic Coating',
  'Change Oil',
  'Diagnostic Scanning',
  'Engine Steamed Wash',
  'Exterior Detailing',
  'Headlight Restoration',
  'Interior Detailing',
  'PMS',
  'PPF',
  'Premium Carwash',
  'Premium Hand Wax'
];

async function seedServices() {
  try {
    for (const name of DEFAULT_SERVICES) {
      const exists = await Service.findOne({ name });
      if (!exists) {
        await Service.create({ name, category: 'General', isActive: true });
      }
    }
  } catch (e) {
    console.log('Service seed skipped:', e.message);
  }
}

const DEFAULT_BUNDLES = [
  { name: 'Daily Bundle', subtitle: 'Perfect for frequent riders', items: ['Premium Carwash', 'All Shine', 'Premium Hand Wax'], order: 0, isFeatured: false },
  { name: 'Weekly Bundle', subtitle: 'Keep it consistently clean', items: ['Premium Carwash', 'All Shine', 'Premium Hand Wax', 'Engine Steam Cleaning', 'Car Scent'], order: 1, isFeatured: false },
  { name: 'Monthly Bundle', subtitle: 'Deep monthly refresh', items: ['Premium Carwash', 'All Shine', 'Asphalt Removal', 'Engine Steam Cleaning', 'Mags Deep Cleaning', 'Acid Rain Removal'], order: 2, isFeatured: false },
  { name: 'Otokwikk Special', subtitle: 'The ultimate package', items: ['Premium Carwash', 'All Shine', 'Engine Steam Cleaning', 'Acid Rain Removal', 'Interior Detailing', 'Exterior Detailing', 'Headlight Restoration', 'Car Scent'], order: 3, isFeatured: true }
];

async function seedBundles() {
  try {
    for (const bundle of DEFAULT_BUNDLES) {
      const exists = await Bundle.findOne({ name: bundle.name });
      if (!exists) await Bundle.create(bundle);
    }
  } catch (e) {
    console.log('Bundle seed skipped:', e.message);
  }
}

mongoose.connection.once('open', () => {
  seedAdmin();
  seedServices();
  seedBundles();
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Otokwikk Server running on port ${PORT}`);
  console.log(`📍 Frontend: http://localhost:${PORT}`);
  console.log(`📍 API: http://localhost:${PORT}/api`);
});
