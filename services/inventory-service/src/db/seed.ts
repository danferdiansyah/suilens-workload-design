import { db } from "./index";
import { inventory } from "./schema";

const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || "http://localhost:3001";

const branches = ["KB-JKT-S", "KB-JKT-E", "KB-JKT-N"];

async function seed() {
  console.log("Fetching lenses from catalog service...");

  // Check if data already exists to prevent duplicates on re-run
  const existing = await db.select().from(inventory);
  if (existing.length > 0) {
    console.log(`Inventory already has ${existing.length} records, skipping seed.`);
    process.exit(0);
  }

  let lenses: any[];
  try {
    const res = await fetch(`${CATALOG_SERVICE_URL}/api/lenses`);
    lenses = await res.json();
  } catch {
    console.log("Could not reach catalog service. Using hardcoded lens IDs from seed.");
    // Fallback: seed will be called after catalog is ready in docker-compose
    console.log("Please ensure catalog-service is running and seeded first.");
    process.exit(1);
  }

  console.log(`Found ${lenses.length} lenses. Distributing stock across ${branches.length} branches...`);

  const seedData = [];
  for (const lens of lenses) {
    for (const branch of branches) {
      const qty = Math.floor(Math.random() * 5) + 3; // 3-7 units per branch
      seedData.push({
        lensId: lens.id,
        branchCode: branch,
        totalQuantity: qty,
        availableQuantity: qty,
      });
    }
  }

  await db.insert(inventory).values(seedData);
  console.log(`Inventory seed complete! ${seedData.length} records created.`);
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
