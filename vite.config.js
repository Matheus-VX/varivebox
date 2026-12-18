import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync, existsSync } from 'node:fs'
import { resolve, basename } from 'node:path'

// Os dados do modo teste ficam em ./dados-teste (fora de public/ e fora do git).
// Só o servidor de desenvolvimento os entrega em /varivebox/teste/*; o build nunca os inclui.
const dadosDeTeste = () => ({
  name: 'dados-de-teste',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/varivebox/teste/', (req, res, next) => {
      const arq = resolve(__dirname, 'dados-teste', basename(decodeURIComponent(req.url.split('?')[0])))
      if (!existsSync(arq)) return next()
      res.end(readFileSync(arq))
    })
  }
})

export default defineConfig({
  base: '/varivebox/',
  plugins: [react(), dadosDeTeste()],
})
