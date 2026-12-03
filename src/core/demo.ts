/**
 * Demo mode: the site runs without a database, on the sample catalog. It exists so the design and the
 * WhatsApp flow can be seen before the Google Cloud project is set up. The real site runs on Firebase App
 * Hosting; a Vercel deployment is therefore always a demo unless DEMO_DATA=0 says otherwise.
 *
 * In demo mode nothing is persisted: inquiries live in the memory of the server instance that received
 * them, and the admin area cannot sign anyone in.
 */
export function isDemoData(env: Record<string, string | undefined> = process.env): boolean {
  if (env.DEMO_DATA === "1") return true;
  if (env.DEMO_DATA === "0") return false;
  return env.VERCEL === "1";
}
