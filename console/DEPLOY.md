# 部署到 Cloudflare Pages（备考控制台）

静态站点：Vite 构建后的 `dist/`，数据仍在你浏览器的 localStorage（换设备不同步）。

## 重要：国内网络说明

Cloudflare（含 `*.pages.dev`）在**部分国内网络下可能慢、不稳定或打不开**。  
可以先部署试用；若你常用网络打不开，再改用国内静态托管（腾讯云 / 阿里云 OSS+CDN 等）。

## 一键部署（WSL）

先停掉正在跑的 `npm run dev`（Ctrl+C），然后：

```bash
cd ~/projects/高考备考/console
unset HTTP_PROXY HTTPS_PROXY http_proxy https_proxy

# 首次需要登录 Cloudflare（浏览器授权）
npx --yes wrangler@4 login

# 构建并上传
npm run deploy
```

成功后终端会给出类似：

`https://gaokao-console.pages.dev`

用手机流量 / 家里宽带都打开试一下。

## 用 Git 连接（可选）

若仓库已推到 GitHub 私有库：

1. 打开 https://dash.cloudflare.com → Workers & Pages → Create → Pages → Connect to Git  
2. 选仓库，根目录填 `console`，构建命令 `npm run build`，输出目录 `dist`  
3. 保存后每次 push 自动发布  

## 换设备注意

控制台进度存在**本机浏览器**。换手机/电脑是空的，除非以后做云同步（当前未做）。
