import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({ plugins:[react(), VitePWA({ registerType:'autoUpdate', includeAssets:['nile-mark.svg','nile-192.png','nile-512.png'], manifest:false, workbox:{ globPatterns:['**/*.{js,css,html,svg,webmanifest}'], navigateFallbackDenylist:[/^\/api\//] } })], test:{environment:'node'} });
