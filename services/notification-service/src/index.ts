import amqplib from "amqplib";
import { db } from "./db";
import { notifications } from "./db/schema";

const RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
const EXCHANGE = "suilens.events";
const QUEUE_PLACED = "notification.order.placed";
const QUEUE_CANCELLED = "notification.order.cancelled";

async function startConsumer() {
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

  // Queue for order.placed events
  await channel.assertQueue(QUEUE_PLACED, { durable: true });
  await channel.bindQueue(QUEUE_PLACED, EXCHANGE, "order.placed");

  // Queue for order.cancelled events
  await channel.assertQueue(QUEUE_CANCELLED, { durable: true });
  await channel.bindQueue(QUEUE_CANCELLED, EXCHANGE, "order.cancelled");

  console.log(`Notification service listening on queues: ${QUEUE_PLACED}, ${QUEUE_CANCELLED}`);

  // Handle order.placed
  channel.consume(QUEUE_PLACED, async (msg) => {
    if (!msg) return;

    try {
      const event = JSON.parse(msg.content.toString());
      console.log("Received order.placed event:", event);

      await db.insert(notifications).values({
        orderId: event.orderId,
        type: "order_placed",
        recipient: event.customerEmail,
        message: `Halo ${event.customerName}, pesanan Anda (${event.orderId}) telah diterima. Lensa: ${event.lensSnapshot?.modelName || "N/A"}. Total: Rp ${event.totalPrice}. Terima kasih!`,
      });

      console.log(`Notification saved for order ${event.orderId}`);
      channel.ack(msg);
    } catch (err) {
      console.error("Error processing order.placed message:", err);
      channel.nack(msg, false, true);
    }
  });

  // Handle order.cancelled
  channel.consume(QUEUE_CANCELLED, async (msg) => {
    if (!msg) return;

    try {
      const event = JSON.parse(msg.content.toString());
      console.log("Received order.cancelled event:", event);

      await db.insert(notifications).values({
        orderId: event.orderId,
        type: "order_cancelled",
        recipient: event.customerEmail || event.orderId,
        message: `Halo ${event.customerName || "Pelanggan"}, pesanan Anda (${event.orderId}) telah dibatalkan. Stok lensa di cabang ${event.branchCode} akan dikembalikan.`,
      });

      console.log(`Cancellation notification saved for order ${event.orderId}`);
      channel.ack(msg);
    } catch (err) {
      console.error("Error processing order.cancelled message:", err);
      channel.nack(msg, false, true);
    }
  });
}

startConsumer().catch((err) => {
  console.error("Notification service failed to start:", err);
  process.exit(1);
});

