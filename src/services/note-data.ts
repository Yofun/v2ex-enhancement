import { sendHostMessage } from '@/core/host-bus';
import { session } from '@/core/session';
import { parse } from '@/parsers';
import { fetchBody } from '@/utils/dom';
import { functions } from '@/utils/functions';
const log = createLogger('note');

import { createLogger } from '@/utils/logger';

/** 读取记事本子条目里 prefix 之后的 JSON */
async function getNoteItemContent<T>(
  id: string,
  prefix: string,
): Promise<T | Record<string, never>> {
  try {
    const body = await fetchBody(`${location.origin}/notes/edit/${id}`);
    const text = body.querySelector('.note_editor')?.textContent ?? '';
    if (text === prefix) return {};
    return JSON.parse(text.substring(prefix.length)) as T;
  } catch (e) {
    log.warn('读取记事本条目失败', id, e);
    return {};
  }
}

/** 从 V2EX 记事本读取 用户标签 / 配置 条目（不存在则创建），完成后通知 App */
export async function initNoteData(): Promise<void> {
  const initialConfig = functions.clone(session.config);
  log.debug('读取记事本');
  const body = await fetchBody(`${location.origin}/notes`);
  const items = Array.from(
    body.querySelectorAll<HTMLAnchorElement>('#Main .box .note_item_title a'),
  );
  const findItem = (prefix: string): HTMLAnchorElement | undefined =>
    items.find((v) => (v.innerText ?? v.textContent ?? '').includes(prefix));
  const { user, config } = session;

  if (config.openTag) {
    const tagItem = findItem(user.tagPrefix);
    if (tagItem) {
      user.tagsId = tagItem.href.slice(-5);
      user.tags = await getNoteItemContent<Record<string, string[]>>(user.tagsId, user.tagPrefix);
      log.info('已读取用户标签', Object.keys(user.tags).length);
    } else {
      const id = await parse.createNoteItem(user.tagPrefix);
      if (id) user.tagsId = id;
      log.info('记事本里没有标签条目，已创建', Boolean(id));
    }
  }

  const configItem = findItem(user.configPrefix);
  if (configItem) {
    user.configNoteId = configItem.href.slice(-5);
    const remote = await getNoteItemContent<Partial<typeof config>>(
      user.configNoteId,
      user.configPrefix,
    );
    // 请求期间用户可能已经切换主题或修改设置；云端只覆盖尚未编辑的项目。
    const localChanges = Object.fromEntries(
      Object.entries(session.config).filter(
        ([key, value]) =>
          JSON.stringify(value) !==
          JSON.stringify(initialConfig[key as keyof typeof initialConfig]),
      ),
    );
    session.config = Object.assign(
      functions.deepAssign(functions.clone(session.config), remote),
      localChanges,
    );
    log.info('已读取云端配置');
  } else {
    const id = await parse.createNoteItem(user.configPrefix);
    if (id) user.configNoteId = id;
    log.info('记事本里没有配置条目，已创建', Boolean(id));
  }

  void sendHostMessage({ type: 'syncData' });
  void sendHostMessage({ type: 'getConfigSuccess' });
}
