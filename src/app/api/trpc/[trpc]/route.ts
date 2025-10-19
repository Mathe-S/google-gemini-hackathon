import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { type NextRequest } from "next/server";

import { env } from "~/env";
import { appRouter } from "~/server/api/root";
import { createTRPCContext } from "~/server/api/trpc";

/**
 * This wraps the `createTRPCContext` helper and provides the required context for the tRPC API when
 * handling a HTTP request (e.g. when you make requests from Client Components).
 */
const createContext = async (
  req: NextRequest,
  rawBodyJson?: unknown,
) => {
  return createTRPCContext({
    headers: req.headers,
    rawBody: rawBodyJson,
  });
};

const handler = async (req: NextRequest) => {
  // Read the request body once for both logging and context creation
  // This prevents "Body has already been read" errors
  let rawBody: string | undefined;
  let rawBodyJson: unknown = undefined;

  if (req.method === "POST") {
    try {
      rawBody = await req.text();
      if (rawBody) {
        rawBodyJson = JSON.parse(rawBody);
      }
    } catch {
      // Ignore parse errors - not all requests are JSON
    }

    // Log raw request body in development mode
    if (env.NODE_ENV === "development" && rawBody) {
      const contentType = req.headers.get("content-type") ?? "unknown";

      console.log("=".repeat(80));
      console.log("📥 RAW HTTP REQUEST BODY (before tRPC parsing)");
      console.log("=".repeat(80));
      console.log(`Content-Type: ${contentType}`);
      console.log(`Body Length: ${rawBody.length} bytes`);
      console.log("\nRaw Body:");
      console.log(rawBody);
      console.log("=".repeat(80));
    }
  }

  // Create a new Request with the same properties but a fresh body
  // This is necessary because the original request body has been consumed
  const freshReq = new Request(req.url, {
    method: req.method,
    headers: req.headers,
    body: rawBody,
  });

  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: freshReq,
    router: appRouter,
    createContext: () => createContext(req, rawBodyJson),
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
