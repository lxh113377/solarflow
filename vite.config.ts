import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'

// GitHub Pages 项目站点：https://lxh113377.github.io/solarflow/
// vite build --mode offline 产出可双击打开的单文件离线版（hash 路由 + 资源全内联）。
const BASE = process.env.SOLARFLOW_BASE ?? '/solarflow/'

// 源码 index.html 要能被双击（file://）打开，所以不写死 module 入口；
// 这里只在 Vite 的 dev/build 管线里注入入口，并去掉仅用于 file:// 的跳转脚本。
function solarflowEntry(): Plugin {
  return {
    name: 'solarflow-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
      let out = html.replace(/[ \t]*<script>\n[\s\S]*?源码入口被直接双击[\s\S]*?<\/script>\n/, '')
      if (!out.includes('/src/main.ts')) {
        out = out.replace('</body>', '    <script type="module" src="/src/main.ts"></script>\n  </body>')
      }
      return out
      },
    },
  }
}

export default defineConfig(({ mode }) => {
  const OFFLINE = mode === 'offline'
  return {
    base: OFFLINE ? './' : BASE,
    define: { __SOLARFLOW_HASH__: OFFLINE ? 'true' : 'false' },
    plugins: [vue(), solarflowEntry(), ...(OFFLINE ? [viteSingleFile({ removeViteModuleLoader: true })] : [])],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    build: {
      outDir: OFFLINE ? 'dist-offline' : 'dist',
      target: 'es2022',
      sourcemap: false,
      assetsInlineLimit: OFFLINE ? 100000000 : 4096,
      cssCodeSplit: !OFFLINE,
      chunkSizeWarningLimit: OFFLINE ? 100000000 : 900,
      rollupOptions: {
        output: OFFLINE
          ? { inlineDynamicImports: true }
          : {
              manualChunks(id: string) {
                if (id.includes('node_modules/vue') || id.includes('node_modules/pinia') || id.includes('node_modules/@vue')) return 'vue-vendor'
                return undefined
              }
            }
      }
    },
    server: { port: 5173, host: "127.0.0.1" },
    preview: { port: 4173, host: "127.0.0.1" }
  }
})