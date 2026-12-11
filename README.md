# 山海食单 · Shanhai Shidan

国风肉鸽游戏：游方厨子进山打异兽、采食材、现做菜，集齐失传食单残页，重开天上食肆。

- Slay the Spire 式地图节点推进 + 回合制卡牌战斗
- 菜就是技能和装备：做出来的菜进牌组，决定打法
- 两卷：青丘山、雁荡山；Boss 九尾狐、毕方
- 奇遇带选项，永久成长（好评、图鉴、开局加成）

在线试玩：http://3.25.146.179.nip.io/ss-a91f4c7e2b6d8043/

## 这个仓库是什么

不只是游戏源代码，还是一份**国风肉鸽通用搭建模板**：拿这份代码当起点，换数据、换立绘、换主题，就能搭一款自己的国风肉鸽。搭建方法与心得见 [docs/国风肉鸽搭建指南.md](docs/国风肉鸽搭建指南.md)。

## 目录

- `client/src/App.tsx` —— 界面与流程（约 7000 行）
- `client/src/game.ts` —— 全部游戏数据与规则：牌、菜、敌人、奇遇、地图
- `client/src/api.ts`、`sound.ts`、`theme.css` —— 服务端调用、音效、主题
- `server/src/actions.ts`、`schema.ts` —— 服务端动作与数据表
- `drizzle/` —— 数据库迁移
- `client/src/assets/media-generation-*.json` —— 异兽立绘的生成记录

## 本地运行

需要 Bun 1.3+。

```bash
bun install
bun run typecheck   # 类型检查
bun run build       # 构建 server 与 client
```

注意：服务端动作跑在 Muse Space 运行时上，依赖 `@hatch/space-sdk`；`game.ts` 是纯逻辑与纯数据，不依赖运行时，拿走就能改、就能复用。想在别处直接跑起来，把 `server/src` 换成你自己的后端即可。

## 立绘

异兽立绘（`.webp`）是 AI 生成图，因本仓库快照只收文本文件未包含。生成记录在 `client/src/assets/media-generation-*.json` 里，按里面的记录可重新生成；也可以直接放自己的图，文件名与 `client/src/App.tsx` 里引用的一致即可。立绘加载失败时游戏有兜底图，不会黑屏。

## 许可证

MIT，见 [LICENSE](LICENSE)。
