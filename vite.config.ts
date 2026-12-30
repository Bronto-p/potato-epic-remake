import { defineConfig } from 'vite'
import { stencils } from './src/art/stencils.ts'

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'windport-shaders',
      enforce: 'pre',
      apply: 'build',
      transform(source, id) {
        if (!id.includes('/src/art/') || !id.endsWith('.ts')) return
        // JS minification keeps every space in a shader literal. Remove
        // indentation only, leaving line boundaries for GLSL directives.
        return source.replace(/(?:vertex|fragment)Shader:\s*`[^`$]*`/g, (shader) =>
          shader.replace(/\n[ \t]+/g, '\n'),
        )
      },
    },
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
    // The Toy ZIP inlines its sole script and has no module-preload links.
    modulePreload: false,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 760,
    assetsInlineLimit: 4096,
  },
})
