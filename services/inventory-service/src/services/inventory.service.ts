import { eq, and, sql } from "drizzle-orm";
import { db } from "../db";
import { inventory } from "../db/schema";

export const InventoryService = {
  async getStockByLensId(lensId: string) {
    return db.select().from(inventory).where(eq(inventory.lensId, lensId));
  },

  async reserveStock(orderId: string, lensId: string, branchCode: string, quantity: number) {
    // Use a conditional update to atomically decrement availableQuantity
    const result = await db
      .update(inventory)
      .set({
        availableQuantity: sql`${inventory.availableQuantity} - ${quantity}`,
      })
      .where(
        and(
          eq(inventory.lensId, lensId),
          eq(inventory.branchCode, branchCode),
          sql`${inventory.availableQuantity} >= ${quantity}`
        )
      )
      .returning();

    if (result.length === 0) {
      return null; // Stock not available
    }

    return result[0];
  },

  async releaseStock(lensId: string, branchCode: string, quantity: number) {
    // Use LEAST to cap availableQuantity at totalQuantity (prevents over-release)
    const result = await db
      .update(inventory)
      .set({
        availableQuantity: sql`LEAST(${inventory.availableQuantity} + ${quantity}, ${inventory.totalQuantity})`,
      })
      .where(
        and(
          eq(inventory.lensId, lensId),
          eq(inventory.branchCode, branchCode)
        )
      )
      .returning();

    return result[0] || null;
  },
};
