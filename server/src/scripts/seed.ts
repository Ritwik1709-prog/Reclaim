import crypto from 'node:crypto';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { PrivateEvidenceModel } from '../models/PrivateEvidence.js';
import { ReportModel } from '../models/Report.js';
import { UserModel } from '../models/User.js';
import { evaluateMatchesForReport } from '../services/matchingService.js';
import { encryptEvidence, hashPassword, hmacVerificationAnswer } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

async function seed() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Development seed script must never be run in production.');
  }

  await connectDatabase(env.MONGODB_URI);

  const existingUsers = await UserModel.countDocuments({});
  if (existingUsers > 0) {
    logger.info('Database already contains users; seed script skipped to preserve existing data.');
    await disconnectDatabase();
    return;
  }

  const demoPasswordHash = await hashPassword('ReclaimDemo!2026');
  const adminPasswordHash = await hashPassword(
    env.SEED_ADMIN_PASSWORD ?? 'ReclaimAdmin!2026'
  );

  const [alice, bob, carol] = await UserModel.create([
    {
      fullName: 'Aarav Mehta',
      email: 'aarav.student@atria.edu',
      passwordHash: demoPasswordHash,
      role: 'user',
      affiliation: 'student',
      campusIdNumber: 'STU-2026-104',
      department: 'Computer Science',
      phoneNumber: '+919876543210',
      status: 'active'
    },
    {
      fullName: 'Priya Nair',
      email: 'priya.finder@atria.edu',
      passwordHash: demoPasswordHash,
      role: 'user',
      affiliation: 'student',
      campusIdNumber: 'STU-2026-289',
      department: 'Electrical Engineering',
      phoneNumber: '+919876543211',
      status: 'active'
    },
    {
      fullName: 'Dr. Rohan Kapoor',
      email: 'rohan.faculty@atria.edu',
      passwordHash: demoPasswordHash,
      role: 'user',
      affiliation: 'faculty',
      campusIdNumber: 'FAC-2026-019',
      department: 'Physics',
      phoneNumber: '+919876543212',
      status: 'active'
    },
    {
      fullName: 'Campus Security Admin',
      email: env.SEED_ADMIN_EMAIL ?? 'admin@atria.edu',
      passwordHash: adminPasswordHash,
      role: 'admin',
      affiliation: 'security',
      campusIdNumber: 'SEC-001',
      department: 'Campus Security Office',
      phoneNumber: '+919876543200',
      status: 'active'
    }
  ]);

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000);

  const [lostHeadphones, foundHeadphones, lostWallet, foundWallet, lostCalculator] =
    await ReportModel.create([
      {
        reporterId: alice!._id,
        type: 'lost',
        category: 'electronics',
        title: 'Sony WH-1000XM5 Wireless Headphones',
        description:
          'Matte black over-ear noise cancelling headphones inside a dark grey fabric zip case. Left near the silent study desks on level 2.',
        primaryColor: 'black',
        secondaryColor: 'gray',
        brand: 'Sony',
        modelName: 'WH-1000XM5',
        locationZone: 'Main Library',
        locationDetail: 'Second floor silent reading wing desk 14',
        incidentDate: hoursAgo(20),
        status: 'active'
      },
      {
        reporterId: bob!._id,
        type: 'found',
        category: 'electronics',
        title: 'Black Sony Noise Cancelling Headphones in Case',
        description:
          'Found matte black Sony over-ear wireless headphones in a charcoal carrying case near the Main Library reading tables.',
        primaryColor: 'matte black',
        secondaryColor: 'charcoal',
        brand: 'Sony',
        modelName: 'WH-1000XM5',
        locationZone: 'Main Library',
        locationDetail: 'Level 2 study tables near window',
        incidentDate: hoursAgo(16),
        custodyLocation: 'Main Library Circulation Desk',
        status: 'active'
      },
      {
        reporterId: carol!._id,
        type: 'lost',
        category: 'wallets',
        title: 'Brown Leather Bifold Wallet',
        description:
          'Slim brown leather wallet containing campus transit card and lab access keycard. Possibly dropped near cafeteria checkout.',
        primaryColor: 'brown',
        brand: 'Bellroy',
        modelName: 'Hide & Seek',
        locationZone: 'Cafeteria & Dining Hall',
        locationDetail: 'North beverage counter',
        incidentDate: hoursAgo(36),
        status: 'active'
      },
      {
        reporterId: alice!._id,
        type: 'found',
        category: 'wallets',
        title: 'Chocolate Leather Bifold Wallet Found',
        description:
          'Found a slim leather bifold wallet on a dining table near the coffee counter. Turned in to Student Center lost desk.',
        primaryColor: 'chocolate',
        brand: 'Bellroy',
        locationZone: 'Student Center',
        locationDetail: 'Coffee kiosk seating area',
        incidentDate: hoursAgo(30),
        custodyLocation: 'Campus Security & Admin Building',
        status: 'active'
      },
      {
        reporterId: bob!._id,
        type: 'lost',
        category: 'electronics',
        title: 'Casio fx-991EX Scientific Calculator',
        description:
          'Black scientific calculator with protective slide cover lost after Tuesday morning circuit analysis quiz.',
        primaryColor: 'black',
        brand: 'Casio',
        modelName: 'fx-991EX',
        locationZone: 'Engineering Block',
        locationDetail: 'Room E-204',
        incidentDate: hoursAgo(48),
        status: 'active'
      }
    ]);

  // Create confidential verification prompts for found items
  const hpPrompt1 = crypto.randomUUID();
  const hpPrompt2 = crypto.randomUUID();
  await PrivateEvidenceModel.create({
    reportId: foundHeadphones!._id,
    ownerId: bob!._id,
    confidentialNotesEncrypted: encryptEvidence(
      'Small silver spacecraft sticker inside the mesh pocket of the case; USB-C cable wrapped with green velcro tie.'
    ),
    verificationPrompts: [
      {
        promptId: hpPrompt1,
        question: 'What small sticker is placed inside the carrying case mesh pocket?',
        answerHash: hmacVerificationAnswer(foundHeadphones!._id.toString(), hpPrompt1, 'spacecraft')
      },
      {
        promptId: hpPrompt2,
        question: 'What colour velcro tie wraps the charging cable inside the case?',
        answerHash: hmacVerificationAnswer(foundHeadphones!._id.toString(), hpPrompt2, 'green')
      }
    ]
  });

  const walletPrompt = crypto.randomUUID();
  await PrivateEvidenceModel.create({
    reportId: foundWallet!._id,
    ownerId: alice!._id,
    confidentialNotesEncrypted: encryptEvidence(
      'Contains a Physics department lab access card with initials R.K.'
    ),
    verificationPrompts: [
      {
        promptId: walletPrompt,
        question: 'Which academic department is printed on the lab access card inside?',
        answerHash: hmacVerificationAnswer(foundWallet!._id.toString(), walletPrompt, 'physics')
      }
    ]
  });

  // Evaluate deterministic matches
  await evaluateMatchesForReport(lostHeadphones!);
  await evaluateMatchesForReport(lostWallet!);
  await evaluateMatchesForReport(lostCalculator!);

  logger.info('Seeded RECLAIM development dataset successfully', {
    users: 4,
    reports: 5
  });

  await disconnectDatabase();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
