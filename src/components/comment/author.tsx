import type { ReactNode } from 'react';

import { useApp } from '@/app/app-context';
import { AddTagButton } from '@/components/base/add-tag-button';
import { Icon } from '@/components/base/icon';
import { CMD, eventBus } from '@/core/event-bus';
import type { Reply } from '@/core/types';
import { clickable } from '@/utils/a11y';

import styles from './author.module.scss';
import common from './common.module.scss';

interface AuthorProps {
  comment: Reply;
  parentReply?: Pick<Reply, 'username' | 'floor'>;
  actions?: ReactNode;
}

export function Author({ comment, parentReply, actions }: AuthorProps) {
  const { isLogin, tags, config } = useApp();
  const myTags = tags[comment.username] ?? [];
  return (
    <div className={styles.author} data-reply-author>
      <div className={styles.authorLeft}>
        {config.viewType !== 'simple' && (
          <a className={`avatar ${styles.avatar}`} href={`/member/${comment.username}`}>
            <img src={comment.avatar} alt={comment.username} />
          </a>
        )}
        <div className={styles.texts}>
          <div className={styles.identity}>
            <strong>
              <a
                href={`/member/${comment.username}`}
                className={`${common.username} ${styles.username}`}
              >
                {comment.username}
              </a>
            </strong>
            {comment.isOp && <span className={`${common.owner} ${styles.badge}`}>OP</span>}
            {comment.isDup && <span className={styles.dup}>DUP</span>}
            {comment.isMod && <span className={`${common.mod} ${styles.badge}`}>MOD</span>}
            {parentReply && (
              <button
                type="button"
                className={styles.replyTo}
                aria-label={`跳转到 ${parentReply.username} 的第 ${parentReply.floor} 楼回复`}
                onClick={(e) => {
                  e.stopPropagation();
                  eventBus.emit(CMD.JUMP, parentReply.floor);
                }}
              >
                <Icon icon="ph:caret-right" />
                <span>{parentReply.username}</span>
              </button>
            )}
            {isLogin && config.openTag && (
              <>
                {myTags.map((tag) => (
                  <span key={tag} className={styles.tag}>
                    <span>{tag}</span>
                    <Icon
                      icon="ph:x"
                      onClick={(e) => {
                        e.stopPropagation();
                        eventBus.emit(CMD.REMOVE_TAG, { username: comment.username, tag });
                      }}
                      {...clickable(`删除标签 ${tag}`)}
                    />
                  </span>
                ))}
                <AddTagButton
                  username={comment.username}
                  iconOnly
                  className={`${common.addTag} ${styles.addTag}`}
                />
              </>
            )}
          </div>
        </div>
      </div>
      <div className={styles.authorRight}>
        {actions}
        <span className={styles.floor} data-reply-floor>
          #{comment.floor}
        </span>
      </div>
    </div>
  );
}
