import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
process.chdir(root)

for (const k of ['HTTP_PROXY', 'HTTPS_PROXY', 'http_proxy', 'https_proxy', 'ALL_PROXY', 'all_proxy']) {
  delete process.env[k]
}

const vite = join(root, 'node_modules/vite/bin/vite.js')
if (!existsSync(vite)) {
  console.error('缺少 node_modules。请先在本目录执行：')
  console.error('  npm install --registry=https://registry.npmmirror.com')
  process.exit(1)
}

console.log('==> 启动备考控制台 http://localhost:5173')
const child = spawn(process.execPath, [vite, '--host', '0.0.0.0', '--port', '5173'], {
  stdio: 'inherit',
  env: process.env,
})
child.on('exit', (code) => process.exit(code ?? 0))
