// Next.js calls register() once when the server process starts.
export async function register() {
  // Not in the edge runtime: the database driver needs Node.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startup } = await import("@/lib/startup");
  // Not awaited: the server starts taking requests while the database is
  // still being reached, instead of hanging its own boot on it.
  void startup();
}
