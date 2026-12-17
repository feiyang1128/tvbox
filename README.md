# TVBox 配置助手 · Cloudflare Workers

解压后在含 wrangler.jsonc 的目录打开终端，使用 Node.js 22。首次部署运行以下命令。

    npx wrangler@4 login
    npx wrangler@4 deploy

也可以将此目录作为 Git 仓库根目录连接 Workers Builds，部署命令为 npx wrangler@4 deploy。需要同时部署 worker.mjs 和 public，不能只上传静态资源。

打开部署网址下的 /editor.html。工作台只将草稿保存在浏览器，不会自动发布个人配置。迁移时先从本地下载配置，再到新域名导入。public 里的资源会公开，请勿放入私人令牌。

/box.json 动态返回本站两份示例配置。/api/live/iptv 与 

## 自动读取
浏览器直连发生跨域、网络错误或 HTTP 403 时自动请求同源 /api/read。无需口令。完整链接（含查询参数）会发送给本站 Worker，不转发 Cookie 和自定义请求头。支持标准端口的 HTTP(S) 公网域名直链，最大 5 MB，不跟随重定向。使用 wrangler.jsonc 部署以启用 READ_LIMITER，每个边缘节点每个 IP 每分钟约 60 次。来源校验和限流不能替代身份认证，私人站点可通过 Cloudflare Access 限制访问。请勿绑定私有网络。
