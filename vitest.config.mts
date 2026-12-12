import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    // node, а не jsdom: Payload і sharp працюють на сервері; у jsdom падає визначення типу файлів.
    environment: 'node',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/unit/**/*.unit.spec.ts', 'tests/int/**/*.int.spec.ts'],
    // Усі файли ділять одну базу, тож запускаємо їх по черзі (задача очищення чіпає всі неактивні авто).
    fileParallelism: false,
  },
})
