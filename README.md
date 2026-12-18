# TVBox 配置助手 · Cloudflare Workers

解压后在含 wrangler.jsonc 的目录打开终端，使用 Node.js 22。首次部署运行以下命令。

    npx wrangler@4 login
    npx wrangler@4 deploy

也可以将此目录作为 Git 仓库根目录连接 Workers Builds，部署命令为 npx wrangler@4 deploy。需要同时部署 worker.mjs 和 public，不能只上传静态资源。

打开网站首页或 /editor.html。工作台只将草稿保存在浏览器，不会自动发布个人配置。迁移时先从本地下载配置，再到新域名导入。public 里的资源会公开，请勿放入私人令牌。

直播源各自保留原始订阅地址、UA 和请求头。频道预览按来源分别统计，不改写导出文件。配置导入仍可智能去重、追加或覆盖。独立 TVLive 服务可以作为一个外部直播源使用。

在线导入和列表预览优先直连，跨域失败时向本站 /api/read 发送完整链接。请只使用可信站点。服务端不转发私人请求头，预览结果可能与电视实际播放不同。
