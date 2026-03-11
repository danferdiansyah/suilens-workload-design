import { eq } from "drizzle-orm";
import { db } from "../db";
import { lenses } from "../db/schema";

export const CatalogService = {
  async getAllLenses() {
    return db.select().from(lenses);
  },

  async getLensById(id: string) {
    const result = await db.select().from(lenses).where(eq(lenses.id, id));
    return result[0] || null;
  },
};
