import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const projectRoot = process.cwd()
const srcDir = resolve(projectRoot, 'src')

/**
 * Inline SVG sprite loader.
 * Builds `virtual:svg-icons` module from every .svg file under src/icons/svg
 * and exposes each file as a <symbol id="icon-<name>"> (same convention the old
 * webpack svg-sprite-loader used), so <svg-icon icon-class="dashboard"/> still
 * renders <use href="#icon-dashboard"/>.
 */
function svgSpritePlugin() {
  const iconsDir = resolve(srcDir, 'icons/svg')
  const virtualModuleId = 'virtual:svg-icons'

  return {
    name: 'svg-sprite',
    resolveId(id) {
      return id === virtualModuleId ? virtualModuleId : null
    },
    load(id) {
      if (id !== virtualModuleId) return null

      const files = readdirSync(iconsDir).filter(file => file.endsWith('.svg'))
      const symbols = files.map(file => {
        const raw = readFileSync(resolve(iconsDir, file), 'utf8')
          .replace(/<\?xml[\s\S]*?\?>/g, '')
          .replace(/<!DOCTYPE[\s\S]*?>/g, '')
        const openTag = /<svg([^>]*)>/.exec(raw)
        if (!openTag) return ''
        const attrs = openTag[1]
        const viewBox = /viewBox="([^"]+)"/.exec(attrs)
        const width = /width="([^"]+)"/.exec(attrs)
        const height = /height="([^"]+)"/.exec(attrs)
        const vb = viewBox
          ? viewBox[1]
          : width && height
            ? `0 0 ${width[1]} ${height[1]}`
            : '0 0 1024 1024'
        const inner = raw
          .replace(/^[\s\S]*?<svg[^>]*>/, '')
          .replace(/<\/svg>\s*$/, '')
        const name = file.replace(/\.svg$/, '')
        return `<symbol id="icon-${name}" viewBox="${vb}">${inner}</symbol>`
      }).join('')

      return (
        `const sprite = '<svg xmlns="http://www.w3.org/2000/svg" ` +
        `xmlns:xlink="http://www.w3.org/1999/xlink" style="display:none">${symbols}</svg>'\n` +
        `const holder = document.createElement('div')\n` +
        `holder.innerHTML = sprite\n` +
        `document.body.insertBefore(holder.firstChild, document.body.firstChild)\n` +
        `export default {}`
      )
    }
  }
}

/**
 * Element Plus 组件按需解析。
 * 官方 ElementPlusResolver 会从 `element-plus/es` 全量入口引入，dev 下会把整个
 * 组件库预构建成一个 2MB+ 的 chunk；这里改为直接指向 `element-plus/es/components/<dir>`
 * 子路径，只加载页面真正用到的组件及其样式。
 */

// 少数组件没有独立目录，由父组件模块导出
const EP_PARENT_DIR = {
  option: 'select',
  'radio-button': 'radio',
  'radio-group': 'radio',
  step: 'steps'
}

function elementPlusResolver() {
  const componentsDir = resolve(projectRoot, 'node_modules/element-plus/es/components')
  const dirs = new Set(readdirSync(componentsDir))

  return {
    type: 'component',
    resolve(name) {
      if (!name.startsWith('El')) return null
      const partial = name.slice(2)
      const dir = partial.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
      const moduleDir = EP_PARENT_DIR[dir] || dir
      if (!dirs.has(moduleDir)) return null
      return {
        name,
        from: `element-plus/es/components/${moduleDir}/index`,
        sideEffects: `element-plus/es/components/${dir}/style/css`
      }
    }
  }
}

/**
 * 收集模板里用到的 el-* 组件，提前加入 optimizeDeps，
 * 避免首次打开页面时再触发“发现新依赖 → 重新预构建 → 刷新”。
 */
function collectElementPlusDeps() {
  const deps = new Set([
    'element-plus/es/components/base/style/css',
    // 通过 JS 直接调用的 API（不在模板标签里，扫描不到）
    'element-plus/es/components/message/index',
    'element-plus/es/components/message/style/css',
    'element-plus/es/components/message-box/index',
    'element-plus/es/components/message-box/style/css'
  ])

  const scan = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = resolve(dir, entry.name)
      if (entry.isDirectory()) {
        scan(file)
      } else if (entry.name.endsWith('.vue')) {
        const code = readFileSync(file, 'utf8')
        for (const [, tag] of code.matchAll(/<(el-[a-z0-9-]+)/g)) {
          const dirName = tag.slice(3)
          deps.add(`element-plus/es/components/${EP_PARENT_DIR[dirName] || dirName}/index`)
          deps.add(`element-plus/es/components/${dirName}/style/css`)
        }
      }
    }
  }
  scan(srcDir)

  return [...deps]
}

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [
    vue(),
    svgSpritePlugin(),
    // Element Plus 按需引入：模板里的 el-* 组件自动按需加载
    Components({
      resolvers: [elementPlusResolver()],
      dts: false
    })
  ],
  resolve: {
    alias: {
      '@': srcDir
    },
    // vue-cli/webpack 默认会解析 .vue；vite 需要显式声明
    extensions: ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json', '.vue']
  },
  // 固定预构建的依赖，避免首次打开页面时再触发一次“发现新依赖 → 重新预构建 → 刷新”
  optimizeDeps: {
    // 依赖已全部显式声明，跳过启动时的源码扫描，冷启动更快
    noDiscovery: true,
    include: [
      'vue',
      'vue-router',
      'axios',
      'nprogress',
      'viewerjs',
      'v-viewer',
      '@element-plus/icons-vue',
      ...collectElementPlusDeps()
    ]
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
        silenceDeprecations: ['legacy-js-api', 'import']
      }
    }
  },
  server: {
    port: 9001,
    // DSH_NO_OPEN=1 时(如 CI/无头冒烟测试)不自动打开浏览器
    open: !process.env.DSH_NO_OPEN,
    overlay: {
      warnings: false,
      errors: true
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'static',
    sourcemap: false
  }
})
