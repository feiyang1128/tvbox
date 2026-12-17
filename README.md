# TVBox 配置助手 · Cloudflare Workers

解压后在含 wrangler.jsonc 的目录打开终端，使用 Node.js 22。首次部署运行以下命令。

    npx wrangler@4 login
    npx wrangler@4 deploy

也可以将此目录作为 Git 仓库根目录连接 Workers Builds，部署命令为 npx wrangler@4 deploy。需要同时部署 worker.mjs 和 public，不能只上传静态资源。

打开部署网址下的 /editor.html。工作台只将草稿保存在浏览器，不会自动发布个人配置。迁移时先从本地下载配置，再到新域名导入。public 里的资源会公开，请勿放入私人令牌。

/box.json 动态返回本站两份示例配置。/api/live/iptv 与 

## 自动读取
浏览器直连发生跨域、网络错误或 HTTP 403 时自动请求同源 /api/read。无需口令。完整链接（含查询参数）会发送给本站 Worker，不转发 Cookie 和自定义请求头。支持标准端口的 HTTP(S) 公网域名直链，最大 5 MB，不跟随重定向。使用 wrangler.jsonc 部署以启用 READ_LIMITER，每个边缘节点每个 IP 每分钟约 60 次。来源校验和限流不能替代身份认证，私人站点可通过 Cloudflare Access 限制访问。请勿绑定私有网络。

## 电视端只显示一个直播源

勾选合并后，下载最终配置将多个列表合为一个内嵌 groups 的「全部直播」。只支持读取成功的频道，适合支持内嵌分组的客户端。临时播放地址可能过期。编辑源码仍显示原始订阅地址。

需要动态更新时，在 Worker 设置中添加两个 Secret，重新部署。不要提交个人订阅或口令到 GitHub。

- LIVE_CONFIG 填写包含原始 lives 数组的 JSON，或单独填写该数组。用编辑源码中的原始链接，保留 ua。若提供完整配置，会同时返回点播和解析。
- LIVE_KEY 填写至少 24 位随机英文字母和数字。订阅地址是 https://你的域名/live/你的LIVE_KEY.json 。链接本身等同口令，不要公开或写入日志。

电视使用该地址替换旧配置。每次客户端重新请求时，Worker 读取上游并返回一份合并配置。客户端缓存未刷新时需重新加载。此方式只适用于自己管理的可信列表，不会自动同步浏览器草稿。公开示例 /config.json 不会读取个人配置。
