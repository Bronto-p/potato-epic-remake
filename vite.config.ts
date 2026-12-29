import { defineConfig } from 'vite'
import { stencils } from './src/art/stencils.ts'

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'windport-illustrations',
      transformIndexHtml() {
        return [
          {
            tag: 'svg',
            attrs: {
              'aria-hidden': 'true',
              width: '0',
              height: '0',
              style: 'position:absolute;pointer-events:none;overflow:hidden',
            },
            children: stencils(),
            injectTo: 'body-prepend',
          },
        ]
      },
    },
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 760,
    assetsInlineLimit: 4096,
  },
})
