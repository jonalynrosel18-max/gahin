import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'

/** Writes sw.js with the list of everything the app needs to open offline. */
function offline(): Plugin {
  return {
    name: 'gahin-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => f !== 'index.html')
      const files = ['/', ...[...built, ...readdirSync('public')].map((f) => `/${f}`)].sort()
      // Names cover the hashed files; the contents of the rest are hashed too.
      const hash = createHash('sha256').update(files.join())
      for (const f of readdirSync('public')) hash.update(readFileSync(`public/${f}`))
      hash.update(readFileSync('index.html'))
      const source = readFileSync('sw.template.js', 'utf8')
        .replace('__CACHE__', `gahin-${hash.digest('hex').slice(0, 12)}`)
        .replace('__FILES__', JSON.stringify(files, null, 2))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
})
