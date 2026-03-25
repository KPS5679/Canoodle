import * as z from "zod";
import { createTRPCRouter, publicProcedure } from "../create-context";

const commentSchema = z.object({
  id: z.string(),
  userId: z.string(),
  username: z.string(),
  profileImage: z.string().nullable(),
  content: z.string(),
  timestamp: z.number(),
});

const postSchema = z.object({
  id: z.string(),
  userId: z.string(),
  username: z.string(),
  profileImage: z.string().nullable(),
  content: z.string(),
  image: z.string().nullable(),
  timestamp: z.number(),
  likes: z.number(),
  likedBy: z.array(z.string()),
  comments: z.array(commentSchema),
});

let posts: z.infer<typeof postSchema>[] = [];

export const postsRouter = createTRPCRouter({
  list: publicProcedure.query(() => {
    return posts.sort((a, b) => b.timestamp - a.timestamp);
  }),

  create: publicProcedure
    .input(postSchema)
    .mutation(({ input }) => {
      posts.unshift(input);
      return input;
    }),

  like: publicProcedure
    .input(z.object({ postId: z.string(), userId: z.string() }))
    .mutation(({ input }) => {
      const post = posts.find((p) => p.id === input.postId);
      if (!post) return null;

      const hasLiked = post.likedBy.includes(input.userId);
      if (hasLiked) {
        post.likes -= 1;
        post.likedBy = post.likedBy.filter((id) => id !== input.userId);
      } else {
        post.likes += 1;
        post.likedBy.push(input.userId);
      }
      return post;
    }),

  addComment: publicProcedure
    .input(z.object({ postId: z.string(), comment: commentSchema }))
    .mutation(({ input }) => {
      const post = posts.find((p) => p.id === input.postId);
      if (!post) return null;
      post.comments.push(input.comment);
      return post;
    }),

  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(({ input }) => {
      return posts.find((p) => p.id === input.id) ?? null;
    }),
});
