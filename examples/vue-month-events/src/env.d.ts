/// <reference types="vite/client" />

// For tools that see .vue files through plain TypeScript (ESLint); vue-tsc uses the real SFC types.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent
  export default component
}
