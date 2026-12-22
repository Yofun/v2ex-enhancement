# V2EX Enhancement

一款用于 [V2EX 桌面网页版](https://www.v2ex.com/) 的非官方油猴脚本。点开帖子就能在当前列表上方阅读正文，顺着楼中楼看完一段对话，关掉浮层就能从原来的位置继续浏览。

**[安装最新版](https://github.com/Yofun/v2ex-enhancement/releases/latest/download/v2ex-enhancement.user.js)** · [版本下载](https://github.com/Yofun/v2ex-enhancement/releases) · [更新记录](CHANGELOG.md) · [主题配置](themes/README.md)

![纸间主题首页，宣纸色背景上有远山和流云，三栏分别展示常用节点、主题列表和今日热议](docs/images/paper-home.png)

_上图为「纸间」主题。[对比其他四套主题](#切换主题)。所有截图均在离线环境中生成，账号、头像、帖子和回复均为虚构示例。_

## 安装与更新

1. 在桌面浏览器中安装 [Tampermonkey](https://www.tampermonkey.net/) 或 [Violentmonkey](https://violentmonkey.github.io/)。
2. 打开 [v2ex-enhancement.user.js](https://github.com/Yofun/v2ex-enhancement/releases/latest/download/v2ex-enhancement.user.js)，在脚本管理器中确认安装。
3. 打开或刷新 [V2EX](https://www.v2ex.com/)，点击右上角的齿轮进入「脚本设置」。

在「脚本设置 → 外观 → 字号设置」中，可分别调整网页的列表标题、帖子标题、正文与附言、回复与楼中楼、编辑器字号。导出长图的标题、正文和回复有独立设置。调整会自动保存，点击「恢复默认」仅重置当前分组。

脚本只在带有右侧栏的桌面页面生效。若已安装 V2Next 或本项目的开发版，请先停用它们，避免重复加载。脚本管理器会按自己的更新策略检查新版本，安装地址保持不变。

## 浏览与回复

- **浏览首页**　左侧固定常用入口和收藏节点。点击列表右上角的刷新图标，只更新主题列表。切到「最热」还能回看过去几天的热门讨论。
- **导出长图**　在帖子弹框或独立详情页点击「导出长图」，选择独立于网页的「朝晖」或「星野」主题。默认仅导出主帖和附言，也可包含全部评论或指定楼层。评论过多时按评论边界自动分图，可逐张预览、复制、下载 PNG，或一次下载全部图片的 ZIP 包。
- **阅读长帖**　在浮层或独立页面中阅读。多页回复可以合并，楼中楼用连线标出对话关系，点击「收起」即可跳过一段讨论。也可以按感谢数排序、只看楼主或切回原版排列。
- **参与讨论**　回复时可引用楼层、补全 `@` 用户、选择表情或粘贴图片。给用户添加标签，方便下次认出对方。
- **手动加载图片**　正文、附言和回复里的图片加载失败时，可原地重试或查看原图。Imgur 相册每批加载 12 张，点击「加载更多图片」继续查看。关闭自动解析后，仍可手动展开 Imgur 图片和相册。
- **查看提醒**　顶栏显示未读数，个人卡片显示签到状态和今日活跃度。可以按需开启自动签到和钉钉提醒。

![Nord 深色模式下的帖子详情浮层，两组楼中楼对话保留楼层号、回复连线和感谢数](docs/images/nord-thread.png)

## 切换主题

打开「脚本设置 → 外观 → 界面主题」，点击主题卡片即可切换。每套主题都有深浅两种配色，跟随 V2EX 的夜间模式。

首页示例使用 [纸间](docs/images/paper-home.png)，搭配宋体和宣纸山水背景。下面是同一页内容在另外四套主题下的效果，点击图片可查看大图。

|                               紧凑 A（默认）· 靛蓝波浪                               |                                        GitHub · 蓝光点阵                                         |
| :----------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: |
| [![紧凑 A 主题首页](docs/images/compact-a-home.png)](docs/images/compact-a-home.png) |          [![GitHub 主题首页](docs/images/github-home.png)](docs/images/github-home.png)          |
|                                 **Nord · 极光远山**                                  |                                   **Butter Hatch · 手绘插画**                                    |
|       [![Nord 主题首页](docs/images/nord-home.png)](docs/images/nord-home.png)       | [![Butter Hatch 主题首页](docs/images/butter-hatch-home.png)](docs/images/butter-hatch-home.png) |

<details>
<summary>查看主题设置面板</summary>

![纸间主题下的外观设置，展示五套主题、自定义主题入口和列表显示方式](docs/images/theme-picker.png)

</details>

紧凑 A 和 Butter Hatch 随脚本提供。其他三套主题首次选择时从 GitHub 下载，之后使用浏览器缓存。点击「更新主题」可获取最新配色。要制作自己的主题，请参阅[主题配置说明](themes/README.md)。

## 数据与隐私

- 脚本按账号在浏览器本地保存设置。登录后，设置和启用的用户标签会同步到 V2EX 记事本。分享截图或配置前，请遮盖账号、头像、标签和 Webhook 地址。
- 脚本管理器通过 jsDelivr 加载 React 和 React DOM。使用自定义主题时，浏览器会请求你填写的配置地址。
- 回复编辑器通过 Imgur 上传图片。钉钉 Webhook 地址会随设置同步到 V2EX 记事本。有新的未读提醒时，脚本会向该地址发送未读数和时间。

## 开发

项目基于 [V2Next](https://github.com/zyronon/V2Next) 10.31，以 React、TypeScript 和 Sass 实现，通过 Vite 和 `vite-plugin-monkey` 构建为单个用户脚本。

### 本地调试

使用 Node.js 20.19+ 或 22.12+，项目通过 Corepack 指定 Yarn 4.9.2。

```sh
corepack enable
yarn install
yarn start
```

服务启动后，打开 [开发脚本安装地址](http://127.0.0.1:5173/__vite-plugin-monkey.install.user.js)，只启用 `dev: V2EX Enhancement`。保持 Vite 运行，修改源码后即可在 V2EX 页面查看效果。若端口 5173 已被本项目占用，直接复用正在运行的服务即可。

版本号或 `vite.config.ts` 中的 `userscript` 配置变更后，请重新安装开发脚本。开发环境按脚本头生成标识，旧标识会导致 `GM_xmlhttpRequest` 等接口失效。

### 构建

```sh
yarn build
```

生产构建开启 JavaScript 压缩，产物仍为 `dist/v2ex-enhancement.user.js`（已 gitignore），安装和自动更新地址保持不变，可直接拖入脚本管理器安装。

### 质量检查

```sh
yarn typecheck
yarn lint
yarn format:check
yarn test   # vitest 单测（自动下载 fixture）
yarn e2e    # Playwright：以原版 V2Next 10.31 为基线做对照验证
```

`yarn test` 和 `yarn e2e` 会先通过 `scripts/fetch-fixtures.mjs` 下载公开的 V2EX 页面快照到 `e2e/fixtures/`（已 gitignore，不入库）。

紧凑主题另有独立回归用例，加载快照配套的 V2EX 原站 CSS，验证列表密度、节点面板、通知数、收藏和投票图标，以及弹层滚动。

```sh
yarn fixtures
yarn build
yarn playwright test e2e/compact-theme.spec.ts e2e/preview-scroll.spec.ts
```

视觉方案源稿保留在 `design/alternatives/`，正式运行使用 `src/app/compact-shell.tsx` 与 Sass 样式，不加载演示页面或其示例数据。

<details>
<summary>目录结构与原版差异</summary>

### 目录结构

```text
src/
  main.ts          脚本入口：DOM 就绪后调用 app/bootstrap
  app/             应用外壳：bootstrap（按页面类型解析并挂载）、App、AppContext、通知/日历等
  components/      React 组件：base（通用 UI）、comment、post-detail、setting
  core/            类型、常量、session 状态、事件总线、host 消息总线、JSX 运行时垫片
  hooks/           通用 hooks
  parsers/         V2EX 页面/回复的 DOM 解析
  services/        网络请求、记事本数据同步、自动签到
  utils/           纯工具（回复楼层树、DOM、GM 封装、邮箱解码等）
  styles/          全局样式与按配置生成的动态样式
  test/            单测替身与对照基准（仅 vitest 使用）
e2e/               Playwright 对照测试
scripts/           fixture 下载脚本
.github/workflows/ 发布流水线
.agents/skills/    项目内的 agent 工作流（release）
```

约定：同目录用相对路径，跨目录用 `@/` 别名；组件样式用同名 `*.module.scss`。

### 与原版的差异

- 未移植 `loadAndRunScript`（会下载第三方 URL 的代码并 `eval`）及依赖它的「v2新帖挂件」，设置里对应的「插件」tab 一并省略
- 钉钉通知改为通过 `GM_xmlhttpRequest` 直连钉钉 Webhook，不再经由第三方转发服务器
- 修复了原脚本的几处 bug（请求挂起、`https://https://` 拼接、取消感谢计数等）
- 去掉了安卓 App、官网等与本项目无关的入口

</details>

### 发布流程

<details>
<summary>查看本地发版与 GitHub Actions 流程</summary>

| 步骤                                  | 位置 | 工具                                                   |
| ------------------------------------- | ---- | ------------------------------------------------------ |
| 类型检查 + lint                       | 本地 | release-it `before:init` 钩子                          |
| 升级 `package.json` 版本              | 本地 | [release-it](https://github.com/release-it/release-it) |
| 构建产物                              | 本地 | `yarn build`（`after:bump` 钩子）                      |
| 生成 `CHANGELOG.md`                   | 本地 | `@release-it/conventional-changelog`                   |
| 提交 `chore: release vX.Y.Z` 并打 tag | 本地 | release-it                                             |
| 推送提交和 tag                        | 本地 | `git push --follow-tags origin main`                   |
| 创建 GitHub Release 并上传产物        | CI   | `.github/workflows/release.yml`（tag 触发）            |

```sh
# 1. 提交信息遵循 Conventional Commits（feat / fix / perf / refactor / docs ...），changelog 据此生成
# 2. 在 main 分支、工作区干净时执行：
yarn release -- patch      # 或 minor / major / 具体版本号，如 yarn release -- 1.0.0
# 3. 推送提交和 tag，触发 CI
git push --follow-tags origin main
```

`yarn release:dry -- patch` 可以预览版本号和 changelog 而不做任何修改。

CI 会校验 tag 与 `package.json` 版本一致，执行 `typecheck`、`lint`、`format:check` 和构建，然后用 `CHANGELOG.md` 里该版本的内容作为 Release 说明，并上传 `dist/v2ex-enhancement.user.js`。release-it 本身不会访问 GitHub API（`github.release = false`）。详细步骤见 [.agents/skills/release/SKILL.md](.agents/skills/release/SKILL.md)。

</details>

## 致谢与许可

感谢 [V2Next](https://github.com/zyronon/V2Next) 提供原始实现。原脚本采用 GPL 许可，本仓库尚未单独声明许可证。
