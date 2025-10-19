import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";

import { env } from "~/env";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";

/**
 * This wraps the `createTRPCContext` helper and provides the required context for the tRPC API when
 * handling a HTTP request (e.g. when you make requests from Client Components).
 */
const createContext = async (req: NextRequest) => {
  // For webhook endpoints, we need to parse the raw body
  // This is needed because webhooks POST raw JSON, not tRPC protocol format
  let rawBodyJson: unknown = undefined;
  if (req.method === "POST") {
    try {
      const clonedReq = req.clone();
      const rawBody = await clonedReq.text();
      if (rawBody) {
        rawBodyJson = JSON.parse(rawBody);
      }
    } catch {
      // Ignore parse errors - not all requests are JSON
    }
  }

  return createTRPCContext({
    headers: req.headers,
    rawBody: rawBodyJson,
  });
};

const handler = async (req: NextRequest) => {
  // Clone and log raw request body in development mode (before tRPC parsing)
  if (env.NODE_ENV === "development" && req.method === "POST") {
    try {
      const clonedReq = req.clone();
      const contentType = clonedReq.headers.get("content-type") ?? "unknown";
      const rawBody = await clonedReq.text();

      console.log("=".repeat(80));
      console.log("📥 RAW HTTP REQUEST BODY (before tRPC parsing)");
      console.log("=".repeat(80));
      console.log(`Content-Type: ${contentType}`);
      console.log(`Body Length: ${rawBody.length} bytes`);
      console.log("\nRaw Body:");
      console.log(rawBody || "(empty)");
      console.log("=".repeat(80));
    } catch (err) {
      console.error("Failed to read raw request body:", err);
    }
  }

  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req,
    router: appRouter,
    createContext: () => createContext(req),
    onError:
      env.NODE_ENV === "development"
        ? ({ path, error, type, input }) => {
            console.error("=".repeat(80));
            console.error(`❌ tRPC ERROR on ${path ?? "<no-path>"}`);
            console.error("=".repeat(80));

            // Log error type
            console.error(`\nError Type: ${type}`);
            console.error(`Error Code: ${error.code}`);
            console.error(`Error Message: ${error.message}`);

            // Log the input that caused the error
            if (input !== undefined) {
              console.error("\nInput Data:");
              try {
                console.error(JSON.stringify(input, null, 2));
              } catch {
                // eslint-disable-next-line @typescript-eslint/no-base-to-string
                console.error(String(input));
              }
            }

            // Log Zod validation errors if present
            if (
              error.cause instanceof Error &&
              error.cause.name === "ZodError"
            ) {
              console.error("\nValidation Errors:");
              try {
                console.error(JSON.stringify(error.cause, null, 2));
              } catch {
                console.error(String(error.cause));
              }
            }

            // Log full error stack trace
            // if (error.stack) {
            //   console.error("\nStack Trace:");
            //   console.error(error.stack);
            // }

            // Log the original cause if different
            if (error.cause && error.cause !== error) {
              console.error("\nOriginal Cause:");
              console.error(error.cause);
            }

            console.error("=".repeat(80));
            console.error(
              "💡 Note: Raw HTTP body was logged above (if POST request)",
            );
            console.error("=".repeat(80));
          }
        : undefined,
  });
};

export { handler as GET, handler as POST };
