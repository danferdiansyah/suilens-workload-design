import { Elysia, t } from "elysia";
import { InventoryService } from "../services/inventory.service";

export const inventoryRoutes = new Elysia({ prefix: "/api/inventory" })
  .get("/lenses/:lensId", async ({ params }) => {
    const stock = await InventoryService.getStockByLensId(params.lensId);
    return stock;
  }, {
    params: t.Object({
      lensId: t.String({ format: "uuid" }),
    }),
  })
  .post("/reserve", async ({ body, set }) => {
    const result = await InventoryService.reserveStock(
      body.orderId,
      body.lensId,
      body.branchCode,
      body.quantity
    );

    if (!result) {
      set.status = 409;
      return { error: "Stok tidak tersedia di cabang yang dipilih" };
    }

    set.status = 201;
    return { message: "Stock reserved", inventory: result };
  }, {
    body: t.Object({
      orderId: t.String(),
      lensId: t.String({ format: "uuid" }),
      branchCode: t.String(),
      quantity: t.Number({ minimum: 1 }),
    }),
  })
  .post("/release", async ({ body, set }) => {
    const result = await InventoryService.releaseStock(
      body.lensId,
      body.branchCode,
      body.quantity
    );

    if (!result) {
      set.status = 404;
      return { error: "Inventory record not found" };
    }

    return { message: "Stock released", inventory: result };
  }, {
    body: t.Object({
      lensId: t.String({ format: "uuid" }),
      branchCode: t.String(),
      quantity: t.Number({ minimum: 1 }),
    }),
  });

