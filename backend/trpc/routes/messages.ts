import * as z from "zod";
import { createTRPCRouter, publicProcedure } from "../create-context";

const messageSchema = z.object({
  id: z.string(),
  fromUserId: z.string(),
  toUserId: z.string(),
  content: z.string(),
  timestamp: z.number(),
  read: z.boolean(),
});

let messages: z.infer<typeof messageSchema>[] = [];

export const messagesRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(({ input }) => {
      return messages
        .filter(
          (m) => m.fromUserId === input.userId || m.toUserId === input.userId
        )
        .sort((a, b) => a.timestamp - b.timestamp);
    }),

  send: publicProcedure
    .input(messageSchema)
    .mutation(({ input }) => {
      messages.push(input);
      return input;
    }),

  markRead: publicProcedure
    .input(
      z.object({ userId: z.string(), conversationUserId: z.string() })
    )
    .mutation(({ input }) => {
      messages = messages.map((m) =>
        m.fromUserId === input.conversationUserId &&
        m.toUserId === input.userId &&
        !m.read
          ? { ...m, read: true }
          : m
      );
      return { success: true };
    }),

  conversation: publicProcedure
    .input(z.object({ userId: z.string(), otherUserId: z.string() }))
    .query(({ input }) => {
      return messages
        .filter(
          (m) =>
            (m.fromUserId === input.userId &&
              m.toUserId === input.otherUserId) ||
            (m.fromUserId === input.otherUserId &&
              m.toUserId === input.userId)
        )
        .sort((a, b) => a.timestamp - b.timestamp);
    }),
});
