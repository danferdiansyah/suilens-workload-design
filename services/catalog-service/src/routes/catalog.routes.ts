import { Elysia, t } from "elysia";
import { CatalogService } from "../services/catalog.service";

export const catalogRoutes = new Elysia({ prefix: "/api/lenses" })
  .get("/", async () => {
    const lenses = await CatalogService.getAllLenses();
    return lenses;
  })
  .get("/:id", async ({ params, set }) => {
    const lens = await CatalogService.getLensById(params.id);
    if (!lens) {
      set.status = 404;
      return { error: "Lens not found" };
    }
    return lens;
  }, {
    params: t.Object({
      id: t.String({ format: "uuid" }),
    }),
  });
