import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages 會放在 https://<帳號>.github.io/camping/ 底下
export default defineConfig({
  plugins: [react()],
  base: '/camping/',
});
