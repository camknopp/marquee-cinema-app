import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 60000,  // Test A fires 50 parallel DB transactions
    hookTimeout: 30000,  // beforeAll/afterAll hit Supabase
    reporters: ['verbose'],
  },
})
