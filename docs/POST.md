# 午夜邮局 · 双人版

本地预览已连接 midnight-post，项目已初始化，不要重复执行下方建表和绑定步骤。post-config.js 两项都为空时只用 IndexedDB。云端模式不会导入本机试寄数据，也不改变书信。

## 专用空项目的配置顺序

1. 在 Supabase Dashboard 登录并创建 Free 项目。数据库密码保存在自己的密码管理器。此密码与乘车密码无关。
2. 在 Authentication 关闭公开注册，保留邮箱密码登录。管理员从 Users 创建两位乘客各自的账号并确认邮箱。分别设置独立密码，不将邮箱、密码、验证码、secret 或 service_role 写入前端或仓库。默认邮件服务对非团队地址有限制，先不依赖邀请邮件或自动找回。
3. 在 SQL Editor 一次性执行 [post.sql](../db/post.sql)。默认无人获准读写。复制 Users 中对应的两个用户 UUID，在后台替换下方占位符后执行。顺序不能互换。

```sql
insert into public.rail_passengers(id,seat) values
  ('果儿的用户UUID',1),
  ('泉儿的用户UUID',2);
```

4. post-config.js 只填项目 URL 与 sb_publishable_ 前缀的公开密钥。执行 node build.mjs。在本机独立浏览器会话分别登录两人账号，核实寄件人、照片、便签、未读与断网副本。退出登录清除本机邮局副本。再测匿名与第三账号拒绝、私有图片直链、PWA 更新。用户同意发布后再推送。
5. 检查项目暂停提醒。照片另留原件。云端发送需要联网，提交未确认时先刷新核对，避免重复寄送。上传成功而写入失败可能留有孤立图片，维护时可比对 storage 与 rail_cards。缓存仅含同步过的文字和已看过的图片，受浏览器配额和会话有效期影响，不能替代备份。

## 实现

vendor/supabase.js 是 @supabase/supabase-js 2.121.0 的 UMD 构建，附 MIT 许可。post-cloud.js 使用邮箱密码验证，用户 UID 决定乘客编号，禁止客户端指定作者。Storage 使用私有 rail-post 桶。post.js 展示、筛选和逐张追加便签。railway.js 在未读时临时显示明信片，不写入摆件偏好。打开网页、回到前台、恢复网络时检查未读，打开邮局或点刷新时获取内容。没有后台推送。离线副本存入按项目和账号区分的 Cache Storage，浏览器配置文件需由本人保管。

## 已有午夜邮局增加晨间来信

在已绑定两位乘客的项目中，只运行 [letters.sql](../db/letters.sql) 一次。不要重跑 post.sql 或重复绑定账号。使用 SQL Editor 执行完整脚本。返回 passengers 为 2、delivery 为 06:00 Asia/Shanghai、per_passenger 为 1 / day。保持 rail_morning 为非公开 schema。脚本不会更改明信片、照片或旧草稿。
发布前，用乘客账号确认可以打开信箱。实机验证需要两位乘客发送意愿，测试信会计入当天限额。收件人于次日北京时间六点后登录或回到前台即可收信。无系统级推送。
