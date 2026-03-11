import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { inventoryRoutes } from "./routes/inventory.routes";
import { startCancellationConsumer } from "./services/cancellation.consumer";

const app = new Elysia()
  .use(cors())
  .use(inventoryRoutes)
  .get("/health", () => ({ status: "ok", service: "inventory-service" }))
  .listen(3003);

console.log(`Inventory service running on http://localhost:3003`);

// Start RabbitMQ consumer for order.cancelled events
startCancellationConsumer().catch((err) => {
  console.error("Failed to start cancellation consumer:", err);
});
