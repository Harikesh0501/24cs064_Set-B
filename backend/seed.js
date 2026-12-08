require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const Doctor = require('./models/Doctor');
const User = require('./models/User');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Mehta',
    specialization: 'Cardiology',
    consultationFee: 800,
    isAvailable: true,
  },
  {
    name: 'Dr. Priya Nair',
    specialization: 'Dermatology',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Orthopedics',
    consultationFee: 650,
    isAvailable: true,
  },
  {
    name: 'Dr. Kavita Iyer',
    specialization: 'Pediatrics',
    consultationFee: 450,
    isAvailable: false,
  },
];

const SEED_USERS = [
  {
    name: 'Harikesh Patel',
    email: 'patient@medislot.in',
    password: 'Password@123',
    phone: '9876543210',
    role: 'patient',
  },
  {
    name: 'Dr. Aarav Mehta',
    email: 'doctor@medislot.in',
    password: 'Password@123',
    phone: '9876501234',
    role: 'doctor',
  },
];

async function runSeed() {
  try {
    await connectDB();

    for (const docData of SEED_DOCTORS) {
      const existing = await Doctor.findOne({ name: docData.name });
      if (!existing) {
        await Doctor.create(docData);
        console.log(`[SEED] Created doctor: ${docData.name} (available: ${docData.isAvailable})`);
      } else {
        console.log(`[SEED] Doctor already exists: ${docData.name}`);
      }
    }

    for (const userData of SEED_USERS) {
      const existingUser = await User.findOne({ email: userData.email });
      if (!existingUser) {
        await User.create(userData);
        console.log(`[SEED] Created ${userData.role} account: ${userData.email}`);
      } else {
        console.log(`[SEED] User already exists: ${userData.email}`);
      }
    }

    console.log('[SEED] Database seeding completed successfully.');
  } catch (err) {
    console.error('[SEED] Failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

runSeed();
