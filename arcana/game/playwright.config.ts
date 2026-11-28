import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'tests/e2e',use:{baseURL:'http://127.0.0.1:4173',browserName:'chromium',launchOptions:{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}},webServer:{command:'python3 -m http.server 4173 --bind 127.0.0.1 --directory ../..',url:'http://127.0.0.1:4173/arcana/',reuseExistingServer:!process.env.CI}});
