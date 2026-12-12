# 界面主题

在「脚本设置 → 外观 → 界面主题」中切换。主题共用紧凑布局、回复连接线、右栏间距与阅读功能。

| 主题         | 浅色 / 深色风格                            | 配置                                     |
| ------------ | ------------------------------------------ | ---------------------------------------- |
| GitHub       | 中性灰 / Dark Dimmed，淡蓝光晕与工程点阵   | [github.json](./github.json)             |
| Nord         | 雾灰 / 极地深灰，冰蓝极光与远山轮廓        | [nord.json](./nord.json)                 |
| 纸间         | 宣纸底色、层叠山峦与流云水纹，搭配统一宋体 | [zyunt-paper.json](./zyunt-paper.json)   |
| Butter Hatch | 奶油纸 / 暖墨色，手绘节点、波浪线和书签    | [butter-hatch.json](./butter-hatch.json) |

「紧凑 A」是默认外观。GitHub、Nord、纸间按需从 [theme-configs 分支](https://github.com/Yofun/v2ex-enhancement/tree/theme-configs) 加载。Butter Hatch 的基础配色和插画随脚本内置，首次选择无需联网；手动更新成功后优先使用缓存。

每套主题的背景独立于内容，固定在视口中，长页面和弹框首次滚动时保持稳定。卡片维持实色背景。所有纹理都由本地 CSS / 内嵌 SVG 绘制，无外部图片请求、无持续动画；设置中的缩略图也展示对应背景。「紧凑 A」沿用原有的靛蓝层叠波浪。

## 从 GitHub 加载

1. 复制 [zyunt-paper.json](./zyunt-paper.json)，修改名称、配色和外观选项。
2. 将 JSON 放入任意公开 GitHub 仓库。
3. 在设置中展开「自定义主题」，粘贴文件链接，点击「加载并应用」。

支持下面三种地址（无需 GitHub Token）：

```text
https://github.com/OWNER/REPO/blob/main/themes/custom.json
https://raw.githubusercontent.com/OWNER/REPO/main/themes/custom.json
https://cdn.jsdelivr.net/gh/OWNER/REPO@main/themes/custom.json
```

首次选择时下载并校验配置，成功后即时生效、保存选择并缓存。再次打开页面或切回已经加载的主题直接使用缓存，不重复下载；需要最新配置时点击「更新主题」。「查看配置」可以直接打开当前主题的 JSON。最多缓存 8 个主题，加载失败保留原主题和缓存。旧版已选纸间的本地快照会自动迁移，可继续离线使用。

## 发布官方配置

在项目的 `themes/` 目录修改 JSON 后运行：

```sh
yarn themes:publish
```

命令先校验三套主题的格式和文字对比度，再将配置和本说明单独提交到 `origin/theme-configs`。配色更新可以独立发布，无需发布新版用户脚本；用户点击「更新主题」即可获取。发布使用普通 Git 推送，远程有并发更新时会拒绝覆盖。

## 配置格式（schemaVersion: 1）

- `id`：1～48 个小写字母、数字或 `-`，以字母开头。
- `name`：1～40 个字符。
- `description`：最多 160 个字符。
- `reference`：可选，设计参考网站的 HTTPS 地址。
- `appearance.texture`：`paper`（纸张纹理）、`waves`（原有波浪）或 `none`。
- `appearance.background`：可选，`paper`（宣纸山水）、`grid`（蓝光点阵）、`aurora`（极光远山）、`waves`（波浪）或 `none`（纯色）。优先于 `texture`；未配置时沿用 `texture`，旧 GitHub / Nord 缓存分别迁移为 `grid` / `aurora`。新字段不影响旧版脚本读取配置，但新增背景需要新版脚本支持。
- `appearance.radius`：0～16，卡片圆角，单位 px。
- `appearance.headingFont`：`serif`（本地可用的思源宋体、宋体或衬线字体）或 `sans`（系统无衬线字体）。不下载网络字体。
- `appearance.bodyFont`：可选，`serif` 或 `sans`，统一正文、回复、导航、表单与其他界面文字。纸间与标题共用衬线字体栈：英文优先 Georgia，中文回退本地宋体；代码块、行内代码和代码输入区保留等宽字体；旧版纸间缓存会自动迁移。
- `light` / `dark`：必须提供完整的两套配色。由 V2EX 原生夜间模式决定使用哪一套。

所有颜色使用 `#RRGGBB`。完整字段见示例文件：

| 字段                                      | 用途                                 |
| ----------------------------------------- | ------------------------------------ |
| `background` / `header`                   | 页面 / 顶栏背景                      |
| `surface` / `surfaceAlt` / `surfaceHover` | 卡片 / 次级表面 / hover              |
| `text` / `textSecondary` / `muted`        | 主要文字 / 次要文字 / 时间等辅助文字 |
| `border`                                  | 分隔线和边框                         |
| `accent` / `onAccent` / `accentSoft`      | 强调色 / 主按钮文字 / 轻量选中背景   |
| `danger` / `success` / `warning`          | 语义状态色                           |
| `wave`                                    | 背景的辅助色（波浪、光晕和纸面阴影） |

建议分别检查深浅主题的文字对比度（正文至少 4.5:1）。Nord 浅色模式的强调色经过适当加深，以确保链接与按钮文字清晰可读。主题作用于首页、列表、独立帖子页、预览弹框、回复、设置和通知等共用样式。主题不改变页面结构和帖子宽度；已有「自定义背景」仍按原配置处理。

配置只包含数据，不接受 JavaScript、任意 CSS、`url()` 或外部图片，单份 JSON 最大 64 KB。主题选择按原有设置机制保存，缓存仅保存在当前浏览器。
