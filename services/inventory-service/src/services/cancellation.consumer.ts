import amqplib from "amqplib";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../db";
import { processedEvents, inventory } from "../db/schema";

const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
const EXCHANGE = "suilens.events";
const QUEUE = "inventory.order.cancelled";

export async function startCancellationConsumer() {
  let connection;
  const maxRetries = 10;

  for (let i = 0; i < maxRetries; i++) {
    try {
      connection = await amqplib.connect(RABBITMQ_URL);
      break;
    } catch (err) {
      console.log(`RabbitMQ connection attempt ${i + 1}/${maxRetries} failed, retrying in 3s...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  if (!connection) {
    throw new Error("Failed to connect to RabbitMQ after retries");
  }

  const channel = await connection.createChannel();
  await channel.assertExchange(EXCHANGE, "topic", { durable: true });
  await channel.assertQueue(QUEUE, { durable: true });
  await channel.bindQueue(QUEUE, EXCHANGE, "order.cancelled");

  console.log(`Inventory service listening for order.cancelled on queue: ${QUEUE}`);

  channel.consume(QUEUE, async (msg) => {
    if (!msg) return;

    try {
      const event = JSON.parse(msg.content.toString());
      console.log("Received order.cancelled event:", event);

      const eventId = event.eventId;

      // Idempotency check: has this event been processed already?
      const existing = await db
        .select()
        .from(processedEvents)
        .where(eq(processedEvents.eventId, eventId));

      if (existing.length > 0) {
        console.log(`Event ${eventId} already processed, skipping.`);
        channel.ack(msg);
        return;
      }

      // Atomic: release stock + mark event as processed in one transaction
      await db.transaction(async (tx) => {
        // Release stock with LEAST cap to prevent over-release
        await tx
          .update(inventory)
          .set({
            availableQuantity: sql`LEAST(${inventory.availableQuantity} + ${event.quantity}, ${inventory.totalQuantity})`,
          })
          .where(
            and(
              eq(inventory.lensId, event.lensId),
              eq(inventory.branchCode, event.branchCode)
            )
          );

        // Mark event as processed
        await tx.insert(processedEvents).values({ eventId });
      });

      console.log(`Stock released for order ${event.orderId} (event: ${eventId})`);
      channel.ack(msg);
    } catch (err) {
      console.error("Error processing order.cancelled:", err);
      channel.nack(msg, false, true);
    }
  });
}

