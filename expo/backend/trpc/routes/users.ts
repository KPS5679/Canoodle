import * as z from "zod";
import { createTRPCRouter, publicProcedure } from "../create-context";

const starRatingsSchema = z.object({
  one: z.number(),
  two: z.number(),
  three: z.number(),
  four: z.number(),
  five: z.number(),
});

const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string(),
  bio: z.string(),
  profileImage: z.string().nullable(),
  shagsCount: z.number(),
  singlePlayerCount: z.number(),
  starRatings: starRatingsSchema,
  isPrivate: z.boolean(),
});

let users: z.infer<typeof userSchema>[] = [];

export const usersRouter = createTRPCRouter({
  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) => {
      const user = users.find((u) => u.id === input.id);
      return user ?? null;
    }),

  upsert: publicProcedure
    .input(userSchema)
    .mutation(({ input }) => {
      const index = users.findIndex((u) => u.id === input.id);
      if (index >= 0) {
        users[index] = input;
      } else {
        users.push(input);
      }
      return input;
    }),

  update: publicProcedure
    .input(z.object({ id: z.string(), updates: userSchema.partial() }))
    .mutation(({ input }) => {
      const index = users.findIndex((u) => u.id === input.id);
      if (index >= 0) {
        users[index] = { ...users[index], ...input.updates };
        return users[index];
      }
      return null;
    }),

  list: publicProcedure.query(() => {
    return users;
  }),

  search: publicProcedure
    .input(z.object({ query: z.string(), excludeIds: z.array(z.string()).optional() }))
    .query(({ input }) => {
      const q = input.query.toLowerCase().trim();
      if (!q) return [];
      const excludeSet = new Set(input.excludeIds ?? []);
      return users
        .filter(
          (u) =>
            !excludeSet.has(u.id) &&
            (u.username.toLowerCase().includes(q) ||
              u.email.toLowerCase().includes(q))
        )
        .slice(0, 20)
        .map((u) => ({
          id: u.id,
          username: u.username,
          profileImage: u.profileImage,
          bio: u.bio,
        }));
    }),
});
