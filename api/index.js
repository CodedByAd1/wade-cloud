// Vercel starts here for every address under /api. The pages, three.js and the fonts it serves by itself: see vercel.json and build.js.
const { env } = process;
if (!env.TURSO_DATABASE_URL) throw new Error("Vercel throws files away, so Wade needs an outside database there. Fill in TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the project's Environment Variables.");
env.NODE_ENV = 'production';
env.TRUST_PROXY = '1'; // Vercel always sits in front and overwrites the visitor's address, so nobody can make one up
env.HOSTED_BY ||= 'Vercel in India and other countries';
if (env.VERCEL_PROJECT_PRODUCTION_URL) env.BASE_URL = `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`; // also right after a change of domain
export default (await import('../server.js')).default; // only now, because server.js reads the settings above
