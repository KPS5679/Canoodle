import * as z from "zod";
import { createTRPCRouter, publicProcedure } from "../create-context";

const pinSchema = z.object({
  id: z.string(),
  userId: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  rating: z.number(),
  description: z.string(),
  locationName: z.string(),
  timestamp: z.number(),
  isSinglePlayer: z.boolean(),
  position: z.string(),
  image: z.string().nullable(),
});

let pins: z.infer<typeof pinSchema>[] = [];

export const pinsRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(({ input }) => {
      return pins.filter((p) => p.userId === input.userId);
    }),

  create: publicProcedure
    .input(pinSchema)
    .mutation(({ input }) => {
      pins.push(input);
      return input;
    }),

  delete: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(({ input }) => {
      pins = pins.filter((p) => p.id !== input.id);
      return { success: true };
    }),
});
