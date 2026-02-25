import * as z from "zod";
import { createTRPCRouter, publicProcedure } from "../create-context";

const friendSchema = z.object({
  id: z.string(),
  username: z.string(),
  profileImage: z.string().nullable(),
});

const friendRequestSchema = z.object({
  id: z.string(),
  fromUserId: z.string(),
  toUserId: z.string(),
  fromUsername: z.string(),
  fromProfileImage: z.string().nullable(),
  timestamp: z.number(),
  status: z.enum(["pending", "accepted", "rejected"]),
});

type Friend = z.infer<typeof friendSchema>;
type FriendRequest = z.infer<typeof friendRequestSchema>;

const friendships = new Map<string, Friend[]>();
let friendRequests: FriendRequest[] = [];

export const friendsRouter = createTRPCRouter({
  list: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(({ input }) => {
      return friendships.get(input.userId) ?? [];
    }),

  add: publicProcedure
    .input(z.object({ userId: z.string(), friend: friendSchema }))
    .mutation(({ input }) => {
      const existing = friendships.get(input.userId) ?? [];
      if (!existing.find((f) => f.id === input.friend.id)) {
        existing.push(input.friend);
        friendships.set(input.userId, existing);
      }
      return existing;
    }),

  remove: publicProcedure
    .input(z.object({ userId: z.string(), friendId: z.string() }))
    .mutation(({ input }) => {
      const existing = friendships.get(input.userId) ?? [];
      const updated = existing.filter((f) => f.id !== input.friendId);
      friendships.set(input.userId, updated);
      return updated;
    }),

  listRequests: publicProcedure
    .input(z.object({ userId: z.string() }))
    .query(({ input }) => {
      return friendRequests.filter(
        (r) => r.toUserId === input.userId && r.status === "pending"
      );
    }),

  sendRequest: publicProcedure
    .input(friendRequestSchema)
    .mutation(({ input }) => {
      friendRequests.push(input);
      return input;
    }),

  acceptRequest: publicProcedure
    .input(z.object({ requestId: z.string() }))
    .mutation(({ input }) => {
      const request = friendRequests.find((r) => r.id === input.requestId);
      if (request) {
        request.status = "accepted";
      }
      return request ?? null;
    }),

  rejectRequest: publicProcedure
    .input(z.object({ requestId: z.string() }))
    .mutation(({ input }) => {
      friendRequests = friendRequests.filter((r) => r.id !== input.requestId);
      return { success: true };
    }),
});
