import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir:'./tests',testMatch:'backend.spec.js',fullyParallel:true,
  use:{baseURL:'http://127.0.0.1:5174',browserName:'chromium',viewport:{width:1440,height:1100}},
  webServer:{command:'node scripts/test-backend-server.mjs',url:'http://127.0.0.1:5174',reuseExistingServer:false},
});
