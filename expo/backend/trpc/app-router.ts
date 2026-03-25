import { createTRPCRouter } from "./create-context";
import { usersRouter } from "./routes/users";
import { pinsRouter } from "./routes/pins";
import { postsRouter } from "./routes/posts";
import { friendsRouter } from "./routes/friends";
import { messagesRouter } from "./routes/messages";

export const appRouter = createTRPCRouter({
  users: usersRouter,
  pins: pinsRouter,
  posts: postsRouter,
  friends: friendsRouter,
  messages: messagesRouter,
});

export type AppRouter = typeof appRouter;
