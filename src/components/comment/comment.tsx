import { useEffect, useId, useRef, useState } from 'react';

import { useApp } from '@/app/app-context';
import { Icon } from '@/components/base/icon';
import { DefaultVal } from '@/core/constants';
import { CMD, eventBus } from '@/core/event-bus';
import type { Reply } from '@/core/types';
import { CommentDisplayType } from '@/core/types';
import { postForText } from '@/services/request';

import { Author } from './author';
import { BaseHtmlRender } from './base-html-render';
import styles from './comment.module.scss';
import { PostEditor } from './post-editor';
import { ReplyActions } from './reply-actions';

const MAX_INDENT_LEVEL = 5;

interface CommentProps {
  modelValue: Reply;
  type?: 'list' | 'top';
  depth?: number;
  parentReply?: Pick<Reply, 'username' | 'floor'>;
}

export function Comment({ modelValue, type = 'list', depth = 0, parentReply }: CommentProps) {
  const { post, show, config } = useApp();
  const [edit, setEdit] = useState(false);
  const [expand, setExpand] = useState(true);
  const [expandWrong, setExpandWrong] = useState(false);
  const commentRef = useRef<HTMLDivElement>(null);
  const foldRef = useRef<HTMLButtonElement>(null);
  const childrenId = useId();
  const floor = modelValue.floor;
  const hasChildren = modelValue.children.length > 0;
  const [prevShow, setPrevShow] = useState(show);
  if (show !== prevShow) {
    setPrevShow(show);
    if (show) setEdit(false);
  }

  // 子树保留挂载，重新展开时保留后代的折叠状态；跳楼时展开目标的所有祖先。
  useEffect(() => {
    if (expand) return;
    const reveal = (target: number) => {
      if (commentRef.current?.querySelector(`[data-floor="${target}"]`)) setExpand(true);
    };
    eventBus.on(CMD.REVEAL_REPLY, reveal);
    return () => eventBus.offOne(CMD.REVEAL_REPLY, reveal);
  }, [expand]);

  const hide = () => {
    const url = `${location.origin}/ignore/reply/${modelValue.id}?once=${post.once}`;
    eventBus.emit(CMD.REMOVE, floor);
    postForText(url).then(
      () => {
        eventBus.emit(CMD.REFRESH_ONCE);
        eventBus.emit(CMD.SHOW_MSG, { type: 'success', text: '隐藏成功' });
      },
      () =>
        eventBus.emit(CMD.SHOW_MSG, {
          type: 'warning',
          text: '隐藏成功,仅本次有效（接口调用失败！）',
        }),
    );
  };
  const className = [
    styles.comment,
    depth === 0 && styles.isLevelOne,
    depth >= MAX_INDENT_LEVEL && styles.deep,
    hasChildren && expand && styles.expanded,
    modelValue.isOp && 'isOp',
    config.viewType === 'simple' && styles.isSimple,
    type !== 'top' && `c_${floor}`,
  ]
    .filter(Boolean)
    .join(' ');
  const hideCallUser =
    [CommentDisplayType.Like, CommentDisplayType.FloorInFloorNoCallUser].includes(
      config.commentDisplayType,
    ) && type !== 'top';
  const showReplyPrefix =
    parentReply &&
    !modelValue.isWrong &&
    modelValue.replyUsers.length === 1 &&
    modelValue.replyUsers[0] === parentReply.username &&
    modelValue.hideCallUserReplyContent !== modelValue.reply_content;

  return (
    <div className={className} ref={commentRef} data-floor={floor}>
      <div className={styles.entry} data-reply-entry>
        <Author
          comment={modelValue}
          parentReply={showReplyPrefix ? undefined : parentReply}
          actions={
            hasChildren && (
              <button
                ref={foldRef}
                type="button"
                className={styles.foldButton}
                data-reply-fold
                aria-label={`${expand ? '收起' : '展开'}第 ${floor} 楼的 ${modelValue.replyCount} 条子回复`}
                aria-expanded={expand}
                aria-controls={childrenId}
                onClick={(e) => {
                  e.stopPropagation();
                  setExpand((value) => !value);
                }}
              >
                <Icon icon={expand ? 'ph:caret-down' : 'ph:caret-right'} />
                <span>{`${expand ? '收起' : '展开'} ${modelValue.replyCount}`}</span>
              </button>
            )
          }
        />
        <div className={styles.w} data-reply-body>
          {modelValue.isWrong && (
            <div className={styles.wrongWrapper}>
              <button
                type="button"
                className={styles.wrongButton}
                onClick={() => setExpandWrong((v) => !v)}
                aria-expanded={expandWrong}
              >
                <span>
                  @{modelValue.replyUsers[0]} <del>#{modelValue.replyFloor}</del>
                </span>
                <Icon icon="ph:question" />
              </button>
              {expandWrong && (
                <div className={styles.warning}>
                  这条回复指定的楼层号与 @
                  的用户不一致。可能是屏蔽、忽略回复导致楼层变化，或作者指定了错误楼层。若解析有误，可在{' '}
                  <a href={DefaultVal.issue} target="_blank" rel="noreferrer">
                    这里反馈
                  </a>
                  。
                </div>
              )}
            </div>
          )}
          <BaseHtmlRender
            prefix={
              showReplyPrefix && (
                <>
                  <span className={styles.replyLabel}>回复 </span>
                  <button
                    type="button"
                    className={styles.replyTo}
                    aria-label={`跳转到 ${parentReply.username} 的第 ${parentReply.floor} 楼回复`}
                    onClick={(e) => {
                      e.stopPropagation();
                      eventBus.emit(CMD.JUMP, parentReply.floor);
                    }}
                  >
                    @{parentReply.username}
                  </button>
                  ：
                </>
              )
            }
            className={
              type === 'top' && depth > 0 ? 'top-reply_content reply_content' : 'reply_content'
            }
            html={
              showReplyPrefix || hideCallUser || (type === 'top' && depth > 0)
                ? modelValue.hideCallUserReplyContent
                : modelValue.reply_content
            }
          />
          <ReplyActions
            comment={modelValue}
            type={type}
            onReply={() => setEdit((value) => !value)}
            onHide={hide}
          />
          {edit && (
            <PostEditor
              className={styles.editor}
              onClose={() => setEdit(false)}
              replyUser={modelValue.username}
              replyFloor={floor}
            />
          )}
        </div>
      </div>
      {hasChildren && (
        <div id={childrenId} className={styles.children} hidden={!expand}>
          {depth < MAX_INDENT_LEVEL && (
            <button
              type="button"
              className={styles.railButton}
              aria-label={`通过连接线收起第 ${floor} 楼的 ${modelValue.replyCount} 条子回复`}
              aria-controls={childrenId}
              title="收起这段回复"
              onClick={(e) => {
                e.stopPropagation();
                setExpand(false);
                foldRef.current?.focus({ preventScroll: true });
              }}
            />
          )}
          {modelValue.children.map((item) => (
            <Comment
              key={item.floor}
              modelValue={item}
              type={type}
              depth={depth + 1}
              parentReply={modelValue}
            />
          ))}
        </div>
      )}
    </div>
  );
}
