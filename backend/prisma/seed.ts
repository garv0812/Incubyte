import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminPasswordHash = await bcrypt.hash("Admin@123", 10);

  await prisma.user.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      name: "System Admin",
      email: "admin@example.com",
      password: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const sampleEvents = [
    {
      eventCode: "EVT-CONF-2027",
      name: "Global Tech Summit 2027",
      description: "Annual conference on distributed systems and cloud architecture.",
      venue: "Bengaluru Convention Center",
      category: "conference",
      date: new Date("2027-03-15T09:00:00.000Z"),
      price: 149.99,
      capacity: 250,
      availableSeats: 250,
    },
    {
      eventCode: "EVT-WORKSHOP-2027",
      name: "TypeScript & TDD Masterclass",
      description: "Hands-on workshop covering clean architecture and automated testing.",
      venue: "Pune Innovation Hub",
      category: "conference",
      date: new Date("2027-04-10T10:30:00.000Z"),
      price: 49.0,
      capacity: 60,
      availableSeats: 60,
    },
    {
      eventCode: "EVT-MUSIC-2027",
      name: "Indie Acoustic Night",
      description: "Live evening showcase featuring independent acoustic artists.",
      venue: "Mumbai Amphitheatre",
      category: "concert",
      date: new Date("2027-05-05T18:00:00.000Z"),
      price: 25.0,
      capacity: 150,
      availableSeats: 150,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
