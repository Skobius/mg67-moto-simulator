import {defineConfig} from 'vite'

// Chrome may still hold an exclusive file handle during a PNG download on Windows.
export default defineConfig(({command,isPreview})=>({
  base:command==='build'||isPreview?'/moto-simulator/':'/',
  build:{rollupOptions:{output:{manualChunks(id){
    if(id.includes('/three/build/three.core'))return 'core'
    if(id.includes('/node_modules/three/'))return 'three'
  }}}},
  server:{watch:{ignored:['**/screenshots/**','**/.temp/**']}}
}))
