import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const config = [
  { ignores: ['.next/**', 'build/**', 'next-env.d.ts'] },
  ...nextCoreWebVitals,
  {
    // New in eslint-config-next 16. Five existing effects trip it, two of them in sign-in code.
    // Kept visible as warnings so the framework upgrade does not also change how they behave.
    rules: { 'react-hooks/set-state-in-effect': 'warn' },
  },
];

export default config;
