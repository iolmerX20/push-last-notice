import {defineConfig} from 'vite'

export default defineConfig({
  server:{watch:{ignored:['**/.cache/**','**/qa/**','**/art/**','**/dist/**']}}
})
