import type { Config } from "@react-router/dev/config";

export default {
  // Generate the homepage as static HTML at build time. Vercel only serves
  // the contents of build/client; no serverless function is deployed.
  ssr: true,
  prerender: ["/"],
} satisfies Config;
