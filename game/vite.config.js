import { defineConfig, loadEnv } from 'vite';
import handler from './server/ai.js';
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  const use = s => { s.middlewares.use('/api/ai', handler); };
  return { plugins: [{ name: 'ai-api', configureServer: use, configurePreviewServer: use }] };
});
