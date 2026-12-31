import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Seed Super Admin User (supports personal ADMIN_EMAIL & ADMIN_PASSWORD env vars)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@hallbooking.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';
  const adminName = process.env.ADMIN_NAME || 'Super Admin';
  const existingAdmin = await prisma.adminUser.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.create({
      data: {
        email: adminEmail,
        passwordHash,
        name: adminName,
        role: 'SUPER_ADMIN',
      },
    });
    console.log(`✅ Admin user created: ${adminEmail}`);
  } else if (process.env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    await prisma.adminUser.update({
      where: { email: adminEmail },
      data: { passwordHash, role: 'SUPER_ADMIN', name: adminName },
    });
    console.log(`✅ Admin credentials synced from environment for: ${adminEmail}`);
  } else {
    console.log('ℹ️ Admin user already exists');
  }

  // 2. Seed Time Slots
  const timeSlotsData = [
    { label: 'Morning', startTime: '09:00', endTime: '14:00', defaultPrice: 20000 },
    { label: 'Evening', startTime: '18:00', endTime: '23:00', defaultPrice: 35000 },
    { label: 'Full Day', startTime: '09:00', endTime: '23:00', defaultPrice: 50000 },
  ];

  const createdTimeSlots = [];
  for (const slot of timeSlotsData) {
    let s = await prisma.timeSlot.findFirst({ where: { label: slot.label } });
    if (!s) {
      s = await prisma.timeSlot.create({ data: slot });
    }
    createdTimeSlots.push(s);
  }
  console.log(`✅ ${createdTimeSlots.length} Time slots ready`);

  // 3. Seed Halls
  const hallsData = [
    {
      name: 'Grand Imperial Ballroom',
      description:
        'A magnificent luxury ballroom featuring crystal chandeliers, Italian marble flooring, and grand stage lighting. Ideal for grand weddings, receptions, and premium galas.',
      capacity: 850,
      location: 'Victoria Boulevard, Central City',
      pricePerSlot: 45000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Central Air Conditioning',
        'Bridal Suite with Dressing Room',
        'Stage & Ambient Lighting',
        'In-house Sound System',
        'Valet Parking (250+ cars)',
        'Backup Generator',
        'Live Buffet Kitchen Area',
      ]),
      isActive: true,
    },
    {
      name: 'Royal Crystal Banquet',
      description:
        'An elegant contemporary banquet hall suited for engagement ceremonies, corporate celebrations, anniversary dinners, and family milestones.',
      capacity: 450,
      location: 'Lakefront Enclave, North Avenue',
      pricePerSlot: 28000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Central AC',
        'LED Projection Screen',
        'Dedicated Buffet Area',
        'Sound & DJ Booth',
        'Ample Free Parking',
        'VIP Green Room',
      ]),
      isActive: true,
    },
    {
      name: 'Emerald Blossom Lawn & Glass Pavilion',
      description:
        'A stunning open-air landscaped lawn paired with a climate-controlled glass pavilion. Perfect for dream fairy-tale weddings, sangeet nights, and open sky receptions.',
      capacity: 1200,
      location: 'Green Valley Hills, Ring Road',
      pricePerSlot: 65000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1525268771113-32d9e9021a97?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Lush Manicured Green Lawn',
        'Weatherproof Glass Pavilion',
        'Fairy Light Canopy',
        'Gazebo for Mandap / Stage',
        'Dedicated Firework Zone',
        'Private Valet Parking (400 cars)',
        '2 Luxury Changing Rooms',
      ]),
      isActive: true,
    },
    {
      name: 'Sapphire Heritage Convention Hall',
      description:
        'A traditional yet modern hall featuring handcrafted wooden decor, spacious seating, and acoustics tuned for weddings, cultural festivals, and ceremonies.',
      capacity: 350,
      location: 'Heritage Square, Old Town Crossing',
      pricePerSlot: 22000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1522413452208-996ff3f3e740?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Traditional Floral Stage Setup',
        'Dining Hall for 200 seating',
        'Air Conditioning',
        'Audio Equipment & Mics',
        'Spacious Kitchen Facility',
      ]),
      isActive: true,
    },
    {
      name: 'Palace Grounds - Gayatri Vihar',
      description:
        'A regal heritage wedding and grand event venue inside Bangalore Palace Grounds, featuring expansive royal lawns, grand mandap setups, and massive banquet spaces for lavish weddings and receptions.',
      capacity: 1500,
      location: 'Palace Road, Vasanth Nagar, Bengaluru',
      pricePerSlot: 75000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Royal Courtyard & Heritage Lawn',
        'Central Air Conditioning',
        'Bridal & Groom Luxury Suites',
        'Valet Parking (500+ cars)',
        'In-house Catering & Live Counters',
        'Full Power Backup',
      ]),
      isActive: true,
    },
    {
      name: 'TempleTree Leisure',
      description:
        'A serene, nature-inspired luxury wedding and party venue in Bellandur with lush greenery, open-air courtyard, and modern indoor banquet facilities. Ideal for weddings, sangeet nights, and private parties.',
      capacity: 500,
      location: 'Bellandur, Outer Ring Road, Bengaluru',
      pricePerSlot: 45000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Open-Air Courtyard & Lawn',
        'Pro DJ Booth & Sound System',
        'AC Banquet Hall',
        'Ambient Fairy Lights',
        'Valet Parking',
        'Bridal Dressing Suite',
      ]),
      isActive: true,
    },
    {
      name: 'The Tamarind Tree',
      description:
        'An iconic heritage-style luxury venue in South Bangalore surrounded by centuries-old tamarind trees, antique pillars, and a tranquil pond. Perfect for intimate weddings, receptions, and celebratory gatherings.',
      capacity: 600,
      location: 'Avalahalli, JP Nagar 9th Phase, Bengaluru',
      pricePerSlot: 55000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Heritage Courtyard & Pond',
        'Floral Stage & Mandap Decor',
        '2 VIP Dressing Rooms',
        'Dedicated Buffet & Dining Area',
        'Ample Parking (200 cars)',
        'Backup Generator',
      ]),
      isActive: true,
    },
    {
      name: 'The Leela Palace Ballroom',
      description:
        'An opulent royal ballroom inspired by Mysore Palace architecture, featuring gold-leaf domes, crystal chandeliers, and lush gardens. Ideal for grand weddings, receptions, and luxury galas.',
      capacity: 750,
      location: 'HAL Old Airport Road, Kodihalli, Bengaluru',
      pricePerSlot: 95000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Royal Ballroom & Garden',
        'Central Air Conditioning',
        'Luxury Bridal Suite',
        'Valet Parking (300+ cars)',
        '5-Star In-house Catering',
        'Full Power Backup',
      ]),
      isActive: true,
    },
    {
      name: 'ITC Windsor - Raj Pavilion',
      description:
        'A classic Regency-style luxury venue in central Bangalore with Victorian glasshouse charm, manicured lawns, and timeless elegance for weddings, engagements, and milestone celebrations.',
      capacity: 500,
      location: 'Golf Course Road, Sankey Road, Bengaluru',
      pricePerSlot: 80000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Victorian Glasshouse & Lawn',
        'Central AC',
        'Dedicated Buffet & Bar Area',
        'Valet Parking',
        'VIP Green Rooms',
        'Backup Generator',
      ]),
      isActive: true,
    },
    {
      name: 'Taj West End - Prince of Wales Lawn',
      description:
        'Set amidst 20 acres of heritage gardens in the heart of Bangalore, this iconic outdoor-indoor venue is renowned for royal weddings, sangeet nights, and grand receptions.',
      capacity: 900,
      location: 'Race Course Road, High Grounds, Bengaluru',
      pricePerSlot: 90000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        '20-Acre Heritage Gardens',
        'Grand Mandap & Stage Space',
        'Luxury Bridal & Groom Suites',
        'Valet Parking (400 cars)',
        'In-house Gourmet Catering',
      ]),
      isActive: true,
    },
    {
      name: 'Sheraton Grand - Brigade Gateway Ballroom',
      description:
        'A contemporary pillarless grand ballroom overlooking Orion Mall lakefront, perfect for modern weddings, corporate galas, cocktail parties, and receptions.',
      capacity: 700,
      location: 'Brigade Gateway, Rajajinagar, Bengaluru',
      pricePerSlot: 65000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Pillarless Grand Ballroom',
        'LED Wall & AV Setup',
        'Central Air Conditioning',
        'Valet Parking',
        'Pre-function Foyer Area',
      ]),
      isActive: true,
    },
    {
      name: 'Jade 735',
      description:
        'A serene luxury retreat in North Bangalore featuring poolside decks, lush lawns, and minimalist architecture. Popular for intimate weddings, mehendi functions, and private parties.',
      capacity: 400,
      location: 'Yelahanka New Town, Bengaluru',
      pricePerSlot: 50000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1525268771113-32d9e9021a97?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Poolside Party Deck',
        'Manicured Garden Lawn',
        'Sound & DJ Setup',
        'Private Suites',
        'Ample Parking',
      ]),
      isActive: true,
    },
    {
      name: 'Miraya Greens',
      description:
        'A spacious eco-luxury wedding and banquet destination on Bannerghatta Road with sprawling green lawns and a grand AC convention hall for weddings and receptions.',
      capacity: 1100,
      location: 'Bannerghatta Road, Gottigere, Bengaluru',
      pricePerSlot: 60000,
      images: JSON.stringify([
        'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1200&q=80',
      ]),
      amenities: JSON.stringify([
        'Sprawling Green Lawn + AC Hall',
        'Floral Mandap & Stage',
        '2 VIP Dressing Rooms',
        'Dedicated Dining Area',
        'Parking (300+ cars)',
        'Backup Generator',
      ]),
      isActive: true,
    },
  ];

  for (const hallData of hallsData) {
    let hall = await prisma.hall.findFirst({ where: { name: hallData.name } });
    if (!hall) {
      hall = await prisma.hall.create({ data: hallData });
      console.log(`✅ Hall created: ${hall.name}`);

      // Link all time slots
      for (const slot of createdTimeSlots) {
        let price = hall.pricePerSlot;
        if (slot.label === 'Full Day') price = hall.pricePerSlot * 1.8;
        if (slot.label === 'Evening') price = hall.pricePerSlot * 1.2;

        await prisma.hallTimeSlot.create({
          data: {
            hallId: hall.id,
            timeSlotId: slot.id,
            price,
          },
        });
      }
    }
  }

  // 4. Seed a few sample bookings for upcoming dates
  const hall1 = await prisma.hall.findFirst({ where: { name: 'Grand Imperial Ballroom' } });
  const eveningSlot = createdTimeSlots.find((s) => s.label === 'Evening');
  const morningSlot = createdTimeSlots.find((s) => s.label === 'Morning');

  if (hall1 && eveningSlot && morningSlot) {
    const existingSample = await prisma.booking.findFirst({ where: { hallId: hall1.id } });
    if (!existingSample) {
      // 3 days from now
      const date1 = new Date();
      date1.setDate(date1.getDate() + 3);
      date1.setHours(0, 0, 0, 0);

      await prisma.booking.create({
        data: {
          bookingRef: 'HALL-2026-EXMP1',
          hallId: hall1.id,
          timeSlotId: eveningSlot.id,
          date: date1,
          status: 'CONFIRMED',
          customerName: 'Rahul Sharma',
          customerEmail: 'rahul.sharma@example.com',
          customerPhone: '9876543210',
          guestCount: 450,
          specialRequests: 'Need stage decorated with white lilies and golden backdrop.',
          totalAmount: 54000,
          paymentStatus: 'PAID',
          paymentId: 'pay_sample_101',
        },
      });

      // 7 days from now (Pending)
      const date2 = new Date();
      date2.setDate(date2.getDate() + 7);
      date2.setHours(0, 0, 0, 0);

      await prisma.booking.create({
        data: {
          bookingRef: 'HALL-2026-EXMP2',
          hallId: hall1.id,
          timeSlotId: morningSlot.id,
          date: date2,
          status: 'PENDING',
          customerName: 'Priya Patel',
          customerEmail: 'priya.patel@example.com',
          customerPhone: '9812345678',
          guestCount: 200,
          specialRequests: 'Vegetarian catering area setup requested.',
          totalAmount: 45000,
          paymentStatus: 'UNPAID',
        },
      });

      console.log('✅ Sample bookings created');
    }
  }

  console.log('🎉 Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
