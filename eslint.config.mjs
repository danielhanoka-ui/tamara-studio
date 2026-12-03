import next from "eslint-config-next";

const config = [
  { ignores: [".next/**", "node_modules/**", "docs/**", "graphics/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  ...next,
];

export default config;
