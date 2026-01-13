import 'dotenv/config';

async function run() {
  try {
    console.log("Starting full database seeding...");

    const { seedDatabase } = await import("./seed");
    const { seedUsers } = await import("./userSeed");
    const { createIndexes } = await import("./db-indexes");
    const { seedAiRules } = await import("./seed-ai-log");

    console.log("Seeding main data...");
    await seedDatabase();

    console.log("Seeding users...");
    await seedUsers();

    console.log("Creating indexes...");
    await createIndexes();

    console.log("Seeding AI rules...");
    await seedAiRules();

    console.log("Full seeding completed ✅");
    process.exit(0);
  } catch (err) {
    console.error("Seeding failed:", err);
    process.exit(1);
  }
}

run();
