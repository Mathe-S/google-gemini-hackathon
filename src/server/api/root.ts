import { postRouter } from "~/server/api/routers/post";
import { todoRouter } from "~/server/api/routers/todo";
import { userRouter } from "~/server/api/routers/user";
import { telegramRouter } from "~/server/api/routers/telegram";
import { meetingRouter } from "~/server/api/routers/meeting";
import { personRouter } from "~/server/api/routers/person";
import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  post: postRouter,
  todo: todoRouter,
  user: userRouter,
  telegram: telegramRouter,
  meeting: meetingRouter,
  person: personRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
