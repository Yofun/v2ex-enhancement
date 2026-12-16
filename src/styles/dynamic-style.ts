import { fontSize } from '@/core/font-sizes';
import { session } from '@/core/session';
import type { Config } from '@/core/types';
import { PageType } from '@/core/types';
import { injectStyle } from '@/utils/style';

/** 依赖 config / 当前页面的样式模板（原 initStyle 里的 style2） */
export function buildDynamicStyle(config: Config): string {
  const isSimple = config.viewType === 'simple';
  const { pathname, href } = location;
  return `
html, body {
  font-size: 62.5%;
}

:root{
  --box-border-radius:8px;
  --v2n-custom-bg: ${config.customBgColor || 'transparent'};
  --v2n-size-list: ${fontSize(config.fontSizes, 'list')}px;
  --v2n-size-title: ${fontSize(config.fontSizes, 'title')}px;
  --v2n-size-body: ${fontSize(config.fontSizes, 'body')}px;
  --v2n-size-reply: ${fontSize(config.fontSizes, 'reply')}px;
  --v2n-size-editor: ${fontSize(config.fontSizes, 'editor')}px;
}

#Main .item_title, #Main .item_title a {
  font-size: var(--v2n-size-list);
  line-height: 1.4;
}

.page_current, .page_normal {
  --box-border-radius: 5px;
  padding: .6rem 0.8rem!important;
}
.box{
  box-shadow:rgba(0, 0, 0, 0.08) 0px 4px 12px;
}

#Tabs{
  border-top-left-radius: var(--box-border-radius) !important;
  border-top-right-radius: var(--box-border-radius) !important;
}

#Main .cell .count_livid {
  font-size: 14px;
  font-weight: bold;
  padding: 3px 10px;
  border-radius: 5px;
}

#Wrapper {
  height: unset !important;
  width: unset !important;
}

#Wrapper > .content {
  height: unset !important;
  width: unset !important;
  max-width:1100px !important;
}

${
  pathname.includes('wow') || pathname.includes('tokyo')
    ? ''
    : `
.post-item {
  background: var(--v2n-card-bg);
}
`
}

${
  href.includes('wow')
    ? ''
    : `
html.dark .post-item {
  background: var(--v2n-card-bg) !important;
}
`
}

${
  isSimple
    ? `
${
  session.pageType !== PageType.Member
    ? `
/* 只留标题和回复数：隐藏头像、节点、作者、时间 */
.item table tr td:first-child{display:none;}
.v2n-topic-gap{display:none;}
.item table tr td .sep5{display:none;}
.item table tr td .topic_info{display:none;}
.avatar,#avatar{display:none;}

/* 一行只剩标题了，内边距跟着收紧。分隔线保留宿主自带的那条（主题会重新着色），
   去掉它整列就没有任何分隔，很难扫视。 */
.cell.item{padding-top:10px!important;padding-bottom:10px!important;}
`
    : ''
}

#Rightbar .cell table:first-child tr td:first-child{display:none;}
`
    : ''
}

${
  config.customBgColor
    ? `#Wrapper {
  background: ${config.customBgColor} !important;
  background-image: unset !important;
}`
    : ''
}

.top{
  position:relative;
}

.new{
  position: absolute;
  background: var(--v2n-danger);
  font-size: 10px;
  border-radius: 4px;
  padding: 0px 2px;
  color: white;
  right: -9px;
  top: -3px;
}

/*解决hdr头像太亮的问题——只作用于头像，不要波及帖子正文配图*/
.avatar, #avatar{filter: brightness(0.95) contrast(0.95) saturate(0.95);}
`;
}

let styleEl: HTMLStyleElement | null = null;

/** 根据 config 生成并注入动态样式；config 变化时再次调用即可刷新 */
export function applyDynamicStyle(config: Config): void {
  const css = buildDynamicStyle(config);
  if (styleEl?.isConnected) {
    styleEl.textContent = css;
  } else {
    styleEl = injectStyle(css);
  }
}

export function removeDynamicStyle(): void {
  styleEl?.remove();
  styleEl = null;
}
