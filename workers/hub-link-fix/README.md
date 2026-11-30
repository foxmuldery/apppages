# hub-link-fix

这个 Worker 同时处理 Android 热更新网关，并把 `apps.foxlaoy.com` 首页里的旧卡片系统域名
`cards.laoyuanyingshi.com` 替换为 `cards.foxlaoy.com`。

背景：Cloudflare Pages 项目 `apppages` 的 Git 构建没有触发，整站手动部署
又被 `tusun-film-center/downloads/` 下 6 个 32MB 安装包挡住（Pages 单文件
25MB 限制）。

```bash
# 部署（需要 pages/workers 权限）
wrangler deploy --config workers/hub-link-fix/wrangler.toml

# 路由（只作用于该 host）
# apps.foxlaoy.com/*  -> apppages-link-fix
```

Android 底包使用这个网关地址，发布 Pages 网站时应保留 Worker 路由。

## Android 热更新下载

补丁检查继续返回稳定下载地址。同一客户端的同一补丁有一次 Fastly 镜像机会，此后 20 分钟内，重新下载和断点续传都通过 Worker 访问 Shorebird 下载源。重试窗口由配置中的 SQLite Durable Object 跨入口保存。无法确认窗口状态或请求没有客户端令牌时，也通过 Worker 访问 Shorebird。探活结果和补丁内容保存在边缘缓存中。

发布时使用本目录完整的 `wrangler.toml`，让 Worker 绑定和 SQLite 迁移一起生效。本地回归和打包预检使用 Node.js 22.15 或以上版本。

```bash
node --test workers/hub-link-fix/worker.test.mjs
wrangler deploy --dry-run --config workers/hub-link-fix/wrangler.toml
```
