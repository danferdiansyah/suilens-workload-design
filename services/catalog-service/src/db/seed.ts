import { db } from "./index";
import { lenses } from "./schema";

const seedData = [
  {
    modelName: "Summilux-M 35mm f/1.4 ASPH.",
    manufacturerName: "Leica",
    minFocalLength: 35,
    maxFocalLength: 35,
    maxAperture: "1.4",
    mountType: "Leica M",
    dayPrice: "450000.00",
    weekendPrice: "750000.00",
    description: "Lensa legendaris Leica dengan kualitas optik luar biasa untuk street photography dan reportase.",
  },
  {
    modelName: "Art 24-70mm f/2.8 DG DN",
    manufacturerName: "Sigma",
    minFocalLength: 24,
    maxFocalLength: 70,
    maxAperture: "2.8",
    mountType: "Sony E",
    dayPrice: "200000.00",
    weekendPrice: "350000.00",
    description: "Lensa zoom serbaguna berkualitas tinggi dengan ketajaman luar biasa di seluruh rentang fokal.",
  },
  {
    modelName: "NIKKOR Z 70-200mm f/2.8 VR S",
    manufacturerName: "Nikon",
    minFocalLength: 70,
    maxFocalLength: 200,
    maxAperture: "2.8",
    mountType: "Nikon Z",
    dayPrice: "350000.00",
    weekendPrice: "600000.00",
    description: "Lensa telefoto profesional dengan stabilisasi gambar dan autofokus cepat untuk olahraga dan wildlife.",
  },
  {
    modelName: "CN-E 50mm T1.3 L F",
    manufacturerName: "Canon",
    minFocalLength: 50,
    maxFocalLength: 50,
    maxAperture: "1.3",
    mountType: "Canon EF (Cinema)",
    dayPrice: "500000.00",
    weekendPrice: "850000.00",
    description: "Lensa sinema Canon dengan build quality premium, ideal untuk produksi film profesional.",
  },
  {
    modelName: "Vario-Tessar T* FE 16-35mm f/4 ZA OSS",
    manufacturerName: "Sony",
    minFocalLength: 16,
    maxFocalLength: 35,
    maxAperture: "4.0",
    mountType: "Sony E",
    dayPrice: "175000.00",
    weekendPrice: "300000.00",
    description: "Lensa ultra-wide angle yang kompak dengan stabilisasi optik untuk landscape dan arsitektur.",
  },
];

async function seed() {
  console.log("Seeding catalog database...");

  // Check if data already exists to prevent duplicates on re-run
  const existing = await db.select().from(lenses);
  if (existing.length > 0) {
    console.log(`Catalog already has ${existing.length} lenses, skipping seed.`);
    process.exit(0);
  }

  await db.insert(lenses).values(seedData);
  console.log("Catalog seed complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
