import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  {
    // Artefactos generados: no se lintean (antes `npm run lint` fallaba con
    // ~10k problemas que venían del build en `.next/`).
    ignores: [
      ".next/**",
      ".next-e2e/**",
      "test-results/**",
      "playwright-report/**",
      "out/**",
      "build/**",
      "node_modules/**",
      "next-env.d.ts",
    ],
  },
  ...nextVitals,
  ...nextTs,
  {
    // eslint-plugin-react-hooks v7 (llega con Next 16) trae reglas pensadas
    // para el React Compiler, que este proyecto no usa. Marcan patrones que ya
    // existían y funcionan (leer localStorage al montar, Date.now() en
    // componentes que solo se pintan en el navegador, el patrón de «último
    // callback» en un ref). Quedan como aviso, no como error: revisarlas si se
    // activa el compilador (ver docs/STATUS.md).
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
    },
  },
]);

export default eslintConfig;
