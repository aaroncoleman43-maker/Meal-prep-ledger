import next from "eslint-config-next";

const config = [
  { ignores: [".next/**", ".next-e2e/**", ".next-*/**", "node_modules/**", "reference/**", "lib/generated/**", "playwright-report/**", "test-results/**", "next-env.d.ts"] },
  ...next,
];

export default config;
