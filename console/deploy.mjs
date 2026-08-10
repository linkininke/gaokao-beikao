import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
process.chdir(root)

function run(cmd, args) {
  console.log(`\n==> ${cmd} ${args.join(' ')}`)
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: process.env, shell: false })
  if (r.status !== 0) process.exit(r.status ?? 1)
}

delete process.env.HTTP_PROXY
delete process.env.HTTPS_PROXY
delete process.env.http_proxy
delete process.env.https_proxy

if (!existsSync('./node_modules/vite')) {
  console.log('==> 缺少依赖，先安装')
  run('npm', ['install', '--registry=https://registry.npmmirror.com'])
}

run('npm', ['run', 'build'])
run('npx', ['--yes', 'wrangler@4', 'pages', 'deploy', 'dist', '--project-name=gaokao-console'])
