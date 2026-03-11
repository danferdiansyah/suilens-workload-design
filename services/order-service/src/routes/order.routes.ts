import { Elysia, t } from "elysia";
import { OrderService } from "../services/order.service";

export const orderRoutes = new Elysia({ prefix: "/api/orders" })
  .post("/", async ({ body, set }) => {
    try {
      const order = await OrderService.createOrder(body);
      set.status = 201;
      return order;
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    body: t.Object({
      customerName: t.String(),
      customerEmail: t.String({ format: "email" }),
      lensId: t.String({ format: "uuid" }),
      branchCode: t.String(),
      startDate: t.String(),
      endDate: t.String(),
    }),
  })
  .get("/", async () => {
    return OrderService.getAllOrders();
  })
  .get("/:id", async ({ params, set }) => {
    const order = await OrderService.getOrderById(params.id);
    if (!order) {
      set.status = 404;
      return { error: "Order not found" };
    }
    return order;
  }, {
    params: t.Object({
      id: t.String({ format: "uuid" }),
    }),
  })
  .patch("/:id/cancel", async ({ params, set }) => {
    try {
      const order = await OrderService.cancelOrder(params.id);
      return order;
    } catch (err: any) {
      set.status = 400;
      return { error: err.message };
    }
  }, {
    params: t.Object({
      id: t.String({ format: "uuid" }),
    }),
  });
