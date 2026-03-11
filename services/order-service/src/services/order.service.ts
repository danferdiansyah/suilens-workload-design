import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db";
import { orders } from "../db/schema";
import { publishEvent } from "./rabbitmq";

const CATALOG_SERVICE_URL = process.env.CATALOG_SERVICE_URL || "http://localhost:3001";
const INVENTORY_SERVICE_URL = process.env.INVENTORY_SERVICE_URL || "http://localhost:3003";

interface CreateOrderInput {
  customerName: string;
  customerEmail: string;
  lensId: string;
  branchCode: string;
  startDate: string;
  endDate: string;
}

export const OrderService = {
  async createOrder(input: CreateOrderInput) {
    // Fetch lens from catalog service (sync HTTP call)
    const lensRes = await fetch(`${CATALOG_SERVICE_URL}/api/lenses/${input.lensId}`);
    if (!lensRes.ok) {
      throw new Error("Lens not found in catalog service");
    }
    const lens = await lensRes.json() as any;

    const start = new Date(input.startDate);
    const end = new Date(input.endDate);
    const days = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    if (days <= 0) {
      throw new Error("End date must be after start date");
    }

    const totalPrice = (days * parseFloat(lens.dayPrice)).toFixed(2);
    const lensSnapshot = {
      modelName: lens.modelName,
      manufacturerName: lens.manufacturerName,
      dayPrice: lens.dayPrice,
    };

    // Pre-generate orderId so we can use it in the reserve call
    const orderId = randomUUID();

    // Reserve inventory (sync call to inventory-service)
    const reserveRes = await fetch(`${INVENTORY_SERVICE_URL}/api/inventory/reserve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        lensId: input.lensId,
        branchCode: input.branchCode,
        quantity: 1,
      }),
    });

    if (reserveRes.status === 409) {
      const err = await reserveRes.json() as any;
      throw new Error(err.error || "Stok tidak tersedia di cabang yang dipilih");
    }

    if (!reserveRes.ok) {
      throw new Error("Failed to reserve inventory");
    }

    // Insert order — if this fails, release the reserved stock as compensation
    let order;
    try {
      const [inserted] = await db.insert(orders).values({
        id: orderId,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        lensId: input.lensId,
        lensSnapshot,
        branchCode: input.branchCode,
        startDate: start,
        endDate: end,
        totalPrice,
      }).returning();
      order = inserted;
    } catch (dbErr) {
      // Compensating action: release the reserved stock
      console.error("Order insert failed after reservation, releasing stock:", dbErr);
      try {
        await fetch(`${INVENTORY_SERVICE_URL}/api/inventory/release`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lensId: input.lensId,
            branchCode: input.branchCode,
            quantity: 1,
          }),
        });
      } catch (releaseErr) {
        console.error("Failed to release stock after order insert failure:", releaseErr);
      }
      throw new Error("Failed to create order");
    }

    // Publish order.placed event to RabbitMQ
    await publishEvent("suilens.events", "order.placed", {
      orderId: order.id,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      lensSnapshot,
      branchCode: order.branchCode,
      totalPrice,
      createdAt: order.createdAt,
    });

    return order;
  },

  async getAllOrders() {
    return db.select().from(orders);
  },

  async getOrderById(id: string) {
    const result = await db.select().from(orders).where(eq(orders.id, id));
    return result[0] || null;
  },

  async cancelOrder(id: string) {
    const order = await this.getOrderById(id);
    if (!order) {
      throw new Error("Order not found");
    }
    if (order.status === "cancelled") {
      throw new Error("Order is already cancelled");
    }
    if (order.status !== "pending" && order.status !== "confirmed") {
      throw new Error("Only pending or confirmed orders can be cancelled");
    }

    const [updated] = await db
      .update(orders)
      .set({ status: "cancelled" })
      .where(eq(orders.id, id))
      .returning();

    // Publish order.cancelled event to RabbitMQ for compensating action
    await publishEvent("suilens.events", "order.cancelled", {
      eventId: `cancel-${updated.id}-${Date.now()}`,
      orderId: updated.id,
      customerName: updated.customerName,
      customerEmail: updated.customerEmail,
      lensId: updated.lensId,
      branchCode: updated.branchCode,
      quantity: 1,
    });

    return updated;
  },
};
