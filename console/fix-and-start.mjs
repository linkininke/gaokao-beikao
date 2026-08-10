import { spawnSync } from 'node:child_process'
import { rmSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
process.chdir(root)

function run(cmd, args) {
  console.log(`\n==> ${cmd} ${args.join(' ')}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: process.env, shell: false })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

// 避免 WSL 里 127.0.0.1:7890 代理指空导致卡死
delete process.env.HTTP_PROXY
delete process.env.HTTPS_PROXY
delete process.env.http_proxy
delete process.env.https_proxy
delete process.env.ALL_PROXY
delete process.env.all_proxy

console.log('==> 清理旧依赖')
if (existsSync(join(root, 'node_modules'))) rmSync(join(root, 'node_modules'), { recursive: true, force: true })
if (existsSync(join(root, 'package-lock.json'))) rmSync(join(root, 'package-lock.json'), { force: true })

run('npm', ['install', '--registry=https://registry.npmmirror.com', '--fetch-timeout=60000', '--loglevel=info'])

console.log('\n==> 启动 http://localhost:5173')
run('node', ['./node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', '5173'])
