import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { createPortal } from 'react-dom';

import { useApp } from '@/app/app-context';
import { AddTagButton } from '@/components/base/add-tag-button';
import { BaseLoading } from '@/components/base/base-loading';
import { BaseSelect } from '@/components/base/base-select';
import { Icon } from '@/components/base/icon';
import { Tooltip } from '@/components/base/tooltip';
import { BaseHtmlRender } from '@/components/comment/base-html-render';
import { Comment } from '@/components/comment/comment';
import { Point } from '@/components/comment/point';
import { PostEditor } from '@/components/comment/post-editor';
import { Toolbar } from '@/components/comment/toolbar';
import { CMD, eventBus } from '@/core/event-bus';
import { session } from '@/core/session';
import { CommentDisplayType, PageType, type Reply } from '@/core/types';
import { ExportDialog } from '@/features/post-export/export-dialog';
import { clickable } from '@/utils/a11y';
import { functions } from '@/utils/functions';
import { slideToggle } from '@/utils/slide';

import styles from './post-detail.module.scss';
import { useImagePreview } from './use-image-preview';

export interface PostDetailProps {
  modelValue?: boolean;
  loading?: boolean;
  refreshLoading?: boolean;
  displayType?: CommentDisplayType;
  onUpdateModelValue?: (value: boolean) => void;
  onUpdateDisplayType?: (value: CommentDisplayType) => void;
  onRefresh?: () => void;
}

function isOlderThan(date: string, ms: number): boolean {
  return Date.now() - new Date(date).valueOf() > ms;
}

function isYoungerThan(date: string, ms: number): boolean {
  return Date.now() - new Date(date).valueOf() < ms;
}

function getFilterCallList(show: boolean, text: string, allReplyUsers: string[]): string[] {
  if (!show) return [];
  const list = ['管理员', '所有人'].concat(allReplyUsers);
  if (!text) return list;
  return list.filter((i) => {
    try {
      return i.search(text) > -1;
    } catch {
      return false;
    }
  });
}

// 原模板里的 href="javascript:" + onclick="upVoteTopic(id)" 调用的是 V2EX 页面自己的函数，React 不允许直接写这两个属性
function VoteLink({
  fn,
  postId,
  icon,
}: {
  fn: 'upVoteTopic' | 'downVoteTopic';
  postId: string;
  icon: string;
}) {
  const setup = useCallback(
    (el: HTMLAnchorElement | null) => {
      if (!el) return;
      el.setAttribute('href', 'javascript:');
      el.setAttribute('onclick', `${fn}(${postId});`);
    },
    [fn, postId],
  );
  return (
    <a ref={setup} className="vote" aria-label={fn === 'upVoteTopic' ? '赞同主题' : '不赞同主题'}>
      <Icon icon={icon} />
    </a>
  );
}

export function PostDetail({
  modelValue = false,
  loading = false,
  refreshLoading = false,
  displayType = CommentDisplayType.FloorInFloorNoCallUser,
  onUpdateModelValue,
  onUpdateDisplayType,
  onRefresh,
}: PostDetailProps) {
  const { allReplyUsers, post, tags, isLogin, config, pageType, isNight } = useApp();

  const [isSticky, setIsSticky] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [selectCallIndex, setSelectCallIndex] = useState(0);
  const [showCallList, setShowCallList] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [callStyle, setCallStyle] = useState<CSSProperties>({ top: 0, left: 0 });
  const [currentFloor, setCurrentFloor] = useState<string | number>('');
  // 详情区自带标题，顶部条的标题只在它滚出视野后才出现，避免同屏重复
  const titleRef = useRef<HTMLDivElement>(null);

  const detailRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const mainWrapperRef = useRef<HTMLDivElement>(null);
  const replyBoxRef = useRef<HTMLDivElement>(null);
  const topReplyRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!modelValue || !post.id) return;
    const id = `topic_${post.id}_votes`;
    // 原生首帖虽被隐藏，ID 仍存在；否则 V2EX 回调会把票数写到隐藏的旧按钮上。
    const nativeVotes = [...document.querySelectorAll<HTMLElement>(`[id="${id}"]`)].filter(
      (el) => !detailRef.current?.contains(el),
    );
    nativeVotes.forEach((el) => el.removeAttribute('id'));
    return () =>
      nativeVotes.forEach((el) => {
        if (!el.id) el.id = id;
      });
  }, [modelValue, post.id]);

  const {
    modalRef,
    maskRef,
    handleMainClick,
    closePreviewModal,
    zoomIn,
    zoomOut,
    zoomReset,
    scalePct,
  } = useImagePreview();

  const isPost = pageType === PageType.Post;
  const isMy = post.member.username === session.user.username;
  const myTags = tags[post.member.username] ?? [];
  const isSpecificArea =
    (pageType === PageType.Node || pageType === PageType.Post) &&
    ['东京', 'World of Warcraft'].includes(post.node.title);
  const canAppend = isMy && isOlderThan(post.createDate, 1000 * 60 * 30);
  const canEditMove = isMy && isYoungerThan(post.createDate, 1000 * 60 * 10);

  const filterCallList = useMemo(
    () => getFilterCallList(showCallList, replyText, allReplyUsers),
    [showCallList, replyText, allReplyUsers],
  );

  const opUsername = post.member?.username;
  const replyList = useMemo<Reply[]>(() => {
    if (
      displayType === CommentDisplayType.FloorInFloor ||
      displayType === CommentDisplayType.FloorInFloorNoCallUser
    ) {
      return post.nestedReplies;
    }
    if (displayType === CommentDisplayType.Like) {
      return (functions.clone(post.nestedReplies) as Reply[]).sort(
        (a, b) => b.thankCount - a.thankCount,
      );
    }
    if (displayType === CommentDisplayType.New) {
      return (functions.clone(post.replyList) as Reply[]).reverse();
    }
    if (displayType === CommentDisplayType.V2exOrigin) return post.replyList;
    if (displayType === CommentDisplayType.FloorInFloorNested) return post.nestedRedundReplies;
    if (displayType === CommentDisplayType.OnlyOp) {
      return post.replyList.filter((v) => v.username === opUsername);
    }
    return [];
  }, [displayType, post.nestedReplies, post.replyList, post.nestedRedundReplies, opUsername]);

  // watch post.id：清空回复框（由 PostEditor 的 key 完成）并把详情滚回顶部
  const prevPostId = useRef(post.id);
  useEffect(() => {
    if (prevPostId.current === post.id) return;
    prevPostId.current = post.id;
    setExportOpen(false);
    if (isLogin) {
      requestAnimationFrame(() => mainRef.current?.scrollTo({ top: 0 }));
    }
  }, [post.id, isLogin]);

  // watch modelValue（帖子页内嵌展示时不处理）
  const [prevModelValue, setPrevModelValue] = useState(modelValue);
  if (prevModelValue !== modelValue) {
    setPrevModelValue(modelValue);
    if (!isPost) {
      if (modelValue) {
        setCurrentFloor('');
      } else {
        setIsSticky(false);
        setExportOpen(false);
      }
    }
  }
  useEffect(() => {
    // 重新打开或切换主题时也同步标题；滚动不再触发整棵回复树的 React 更新。
    titleRef.current?.classList.toggle(styles.shown, (mainRef.current?.scrollTop ?? 0) > 140);
  }, [modelValue, post.id]);

  useEffect(() => {
    if (!isPost && modelValue) {
      const id = requestAnimationFrame(() => mainRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [modelValue, isPost]);

  useLayoutEffect(() => {
    const el = mainWrapperRef.current;
    if (!el) return;
    if (config.postWidth) el.style.setProperty('width', config.postWidth, 'important');
    else el.style.removeProperty('width');
    if (!isPost) return;
    const root = document.documentElement;
    const previousWidth = root.style.getPropertyValue('--v2n-post-width');
    if (config.postWidth) root.style.setProperty('--v2n-post-width', config.postWidth);
    else root.style.removeProperty('--v2n-post-width');
    return () => {
      if (previousWidth) root.style.setProperty('--v2n-post-width', previousWidth);
      else root.style.removeProperty('--v2n-post-width');
    };
  }, [config.postWidth, isPost]);

  // 独立页监听文档滚动，只切换摘要样式，避免滚动触发整棵回复树重渲染。
  useEffect(() => {
    if (!isPost || !modelValue) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const title = detailRef.current?.querySelector('h1');
      const bar = titleRef.current?.parentElement;
      if (title && bar)
        titleRef.current?.classList.toggle(
          styles.shown,
          title.getBoundingClientRect().bottom < bar.getBoundingClientRect().bottom,
        );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [isPost, modelValue, post.id, post.title]);

  useEffect(() => {
    const el = replyBoxRef.current;
    if (!isLogin || !el) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry.target.toggleAttribute('stuck', entry.intersectionRatio < 1),
      {
        threshold: [1],
      },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLogin]);

  const setCall = useCallback((name: string) => {
    eventBus.emit(CMD.SET_CALL, name);
    setShowCallList(false);
  }, []);

  useEffect(() => {
    if (!isLogin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!modelValue) return;
      if (!showCallList) return;
      const length = filterCallList.slice(0, 10).length;
      if (e.key === 'Enter') {
        setCall(filterCallList[selectCallIndex]);
        e.preventDefault();
      }
      if (e.key === 'ArrowUp') {
        setSelectCallIndex(selectCallIndex - 1 < 0 ? length - 1 : selectCallIndex - 1);
        e.preventDefault();
      }
      if (e.key === 'ArrowDown') {
        setSelectCallIndex(selectCallIndex + 1 > length - 1 ? 0 : selectCallIndex + 1);
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLogin, modelValue, showCallList, filterCallList, selectCallIndex, setCall]);

  useEffect(() => {
    const onShowCall = (val: { show: boolean; text: string; top: number; left: number }) => {
      if (val.show) {
        setShowCallList(true);
        setReplyText(val.text);
        const top = isPost
          ? `${val.top + window.scrollY - 40}px`
          : `${val.top + (mainRef.current?.scrollTop ?? 0) + 15}px`;
        const left = `${val.left - (mainRef.current?.getBoundingClientRect().left ?? 0) + 10}px`;
        setCallStyle({ top, left });
        if (selectCallIndex >= getFilterCallList(true, val.text, allReplyUsers).length) {
          setSelectCallIndex(0);
        }
      } else {
        setReplyText('');
        setShowCallList(false);
        setSelectCallIndex(0);
      }
    };
    eventBus.on(CMD.SHOW_CALL, onShowCall);
    return () => eventBus.offOne(CMD.SHOW_CALL, onShowCall);
  }, [isPost, selectCallIndex, allReplyUsers]);

  const jump = useCallback(
    (target: string | number) => {
      const lastItem = replyList[replyList.length - 1] ?? post.replyList[post.replyList.length - 1];
      const lastFloor = lastItem?.floor ?? 0;
      let floor: number;
      if (target === '') {
        floor = lastFloor;
      } else {
        floor = Number(target);
        if (floor === 0) floor = 1;
        if (floor > lastFloor) floor = lastFloor;
      }
      if (!post.replyList.length) {
        eventBus.emit(CMD.SHOW_MSG, { type: 'warning', text: '没有回复可跳转！' });
        return;
      }
      if (floor > post.replyList.length) {
        eventBus.emit(CMD.SHOW_MSG, { type: 'error', text: '没有找到对应回复！' });
        return;
      }
      const comments = document.querySelectorAll<HTMLElement>(`.c_${floor}`);
      if (!comments.length) {
        eventBus.emit(CMD.SHOW_MSG, { type: 'error', text: '没有找到对应回复！' });
        return;
      }
      eventBus.emit(CMD.REVEAL_REPLY, floor);
      requestAnimationFrame(() => {
        (comments[0].querySelector('[data-reply-author]') ?? comments[0]).scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'center',
        });
        comments.forEach((c) => c.classList.add('ding'));
      });
      setCurrentFloor(floor);
      window.setTimeout(() => comments.forEach((c) => c.classList.remove('ding')), 2000);
    },
    [replyList, post.replyList],
  );

  useEffect(() => {
    eventBus.on(CMD.JUMP, jump);
    return () => eventBus.offOne(CMD.JUMP, jump);
  }, [jump]);

  const close = (from?: 'space' | 'btn') => {
    if (isPost) return;
    if (from === 'space') {
      if (config.closePostDetailBySpace) onUpdateModelValue?.(false);
    } else {
      onUpdateModelValue?.(false);
    }
  };

  const stop = handleMainClick;

  const scrollTop = () => {
    if (isPost) window.scrollTo({ top: 0, behavior: 'smooth' });
    else mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBottom = () => {
    setIsSticky(false);
    window.setTimeout(() => {
      if (isPost) {
        window.scrollTo({ top: document.body.scrollHeight - 850, behavior: 'smooth' });
      } else {
        const el = mainRef.current;
        el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      }
    });
  };

  const focusReply = () => {
    setIsSticky(false);
    replyBoxRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    replyBoxRef.current?.querySelector('textarea')?.focus({ preventScroll: true });
  };

  const rootClass = [
    styles.postDetail,
    'post-detail',
    isPost ? styles.isPostPage : '',
    isNight ? styles.isNight : '',
    pageType ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  // 跳楼层 + 回到顶部，放在弹框顶部条里
  const jumpControls = (
    <>
      <div className={styles.jump} title="跳到指定楼层">
        <span className={styles.jumpLabel}>楼层</span>
        <input
          type="text"
          aria-label="跳转楼层"
          placeholder="—"
          value={currentFloor}
          onChange={(e) => setCurrentFloor(e.target.value)}
          onClick={stop}
          onKeyDown={(e) => {
            if (e.key === 'Enter') jump(currentFloor);
          }}
        />
        <div
          className={styles.toolBtn}
          onClick={() => jump(currentFloor)}
          {...clickable('跳到该楼层')}
        >
          <Icon icon="ph:arrow-down" />
        </div>
      </div>
      <div
        className={styles.toolBtn}
        title="回到顶部"
        onClick={scrollTop}
        {...clickable('回到顶部')}
      >
        <Icon icon="ph:arrow-up" />
      </div>
    </>
  );

  const headerHtml = post.headerTemplate || (post.jsonContent as string | undefined) || '';
  const showReplyHeader = post.replyList.length > 0 || loading;
  const showReplyList = replyList.length > 0 || loading;
  const firstReply = !showReplyHeader && post.replyCount === 0;
  const exportButton = (
    <button
      type="button"
      className={styles.exportButton}
      onClick={() => setExportOpen(true)}
      disabled={loading || refreshLoading || !post.id}
      title="导出长图"
    >
      <Icon icon="ph:image" />
      导出长图
    </button>
  );
  const breadcrumb = (
    <nav className={styles.breadcrumb} aria-label="帖子路径">
      <a href="/">V2EX</a>
      <span aria-hidden="true">›</span>
      <a href={post.node.url}>{post.node.title}</a>
    </nav>
  );

  return (
    <>
      {exportOpen && modelValue && <ExportDialog post={post} close={() => setExportOpen(false)} />}
      <div
        className={rootClass}
        ref={detailRef}
        style={modelValue ? undefined : { display: 'none' }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' || e.key === 'Esc') close();
        }}
        onClick={() => close('space')}
      >
        {!isPost && <div className={styles.backdrop} aria-hidden="true" />}
        <div className={`${styles.dialog} ${isSpecificArea ? styles.specificArea : ''}`}>
          {!isPost ? (
            <div className={styles.topbar} onClick={(e) => e.stopPropagation()}>
              <div className={styles.where} ref={titleRef}>
                {breadcrumb}
                <span className={styles.previewTitle}>{post.title}</span>
              </div>
              {jumpControls}
              <span className={styles.barDivider} />
              {exportButton}
              <div
                className={styles.barBtn}
                title="在新标签页打开"
                onClick={() =>
                  functions.openNewTab(`https://www.v2ex.com/t/${post.id}`, config.newTabOpenActive)
                }
                {...clickable('在新标签页打开')}
              >
                <Icon icon="ph:arrow-square-out" />
              </div>
              <div
                className={styles.barBtn}
                title="刷新"
                onClick={() => onRefresh?.()}
                {...clickable('刷新')}
              >
                {refreshLoading ? <BaseLoading /> : <Icon icon="ph:arrow-clockwise" />}
              </div>
              <div
                className={styles.barBtn}
                title="关闭 (Esc)"
                onClick={() => close('btn')}
                {...clickable('关闭')}
              >
                <Icon icon="ph:x" />
              </div>
            </div>
          ) : null}
          <div
            ref={mainRef}
            className={styles.main}
            tabIndex={1}
            onClick={stop}
            onScroll={(e) =>
              titleRef.current?.classList.toggle(styles.shown, e.currentTarget.scrollTop > 140)
            }
          >
            <div className={styles.mainWrapper} ref={mainWrapperRef}>
              {isPost && (
                <div
                  className={styles.pageBar}
                  role="toolbar"
                  aria-label="帖子阅读工具"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className={styles.where} ref={titleRef}>
                    {breadcrumb}
                    <span className={styles.previewTitle}>{post.title}</span>
                  </div>
                  {jumpControls}
                  {exportButton}
                  {isLogin && (
                    <>
                      <span className={styles.barDivider} />
                      <button type="button" className={styles.discussButton} onClick={focusReply}>
                        <Icon icon="ph:chat-circle" />
                        参与讨论
                      </button>
                    </>
                  )}
                </div>
              )}
              <div className={`${styles.myBox} ${styles.postWrapper} post-wrapper`}>
                <div className={`header ${styles.postHeader}`}>
                  <h1 className={styles.postTitle}>{post.title}</h1>
                  <div className={styles.postByline}>
                    {config.viewType !== 'simple' && post.member.avatar_large ? (
                      <a href={`/member/${post.member.username}`} className={styles.postAvatar}>
                        <img
                          src={post.member.avatar_large}
                          className="avatar"
                          alt={post.member.username}
                        />
                      </a>
                    ) : null}
                    <small className={`gray ${styles.postMetadata}`}>
                      <a href={`/member/${post.member.username}`}>{post.member.username}</a>
                      {' · '}
                      {post.member.createDate ? (
                        <>
                          <span className={post.member.isNew ? styles.danger : undefined}>
                            {post.member.createDate}
                          </span>
                          {' · '}
                        </>
                      ) : null}
                      {post.createDateAgo ? (
                        <>
                          <span title={post.createDate}>{post.createDateAgo}</span>
                        </>
                      ) : null}
                      {isMy ? (
                        <>
                          {'\u00a0\u00a0 '}
                          <a href={`/t/${post.id}/info`}>
                            <Icon icon="ph:info" />
                          </a>
                          {'\u00a0\u00a0 '}
                          {canAppend ? (
                            <a href={`/append/topic/${post.id}`} className="op">
                              APPEND
                            </a>
                          ) : null}
                          {canEditMove ? (
                            <>
                              <a href={`/move/topic/${post.id}`} className="op">
                                MOVE
                              </a>
                              {'\u00a0 '}
                              <a href={`/edit/topic/${post.id}`} className="op">
                                EDIT
                              </a>
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </small>
                    {isLogin && config.openTag ? (
                      <>
                        {myTags.map((tag) => (
                          <span className={styles.myTag} key={tag}>
                            <Icon icon="ph:tag" />
                            <span>{tag}</span>
                            <Icon
                              icon="ph:trash"
                              className={styles.remove}
                              onClick={(e) => {
                                e.stopPropagation();
                                eventBus.emit(CMD.REMOVE_TAG, {
                                  username: post.member.username,
                                  tag,
                                });
                              }}
                            />
                          </span>
                        ))}
                        <AddTagButton username={post.member.username} className={styles.addTag} />
                      </>
                    ) : null}
                  </div>
                </div>
                <BaseHtmlRender html={headerHtml} />
                <Toolbar onReply={() => setIsSticky((v) => !v)}>
                  <div
                    key={post.id}
                    id={`topic_${post.id}_votes`}
                    className={`votes ${styles.postVotes}`}
                  >
                    <VoteLink fn="upVoteTopic" postId={post.id} icon="ph:thumbs-up" />
                    <VoteLink fn="downVoteTopic" postId={post.id} icon="ph:thumbs-down" />
                  </div>
                  <Point
                    onAddThank={() =>
                      eventBus.emit(CMD.CHANGE_POST_THANK, { id: post.id, type: 'add' })
                    }
                    onRecallThank={() =>
                      eventBus.emit(CMD.CHANGE_POST_THANK, { id: post.id, type: 'recall' })
                    }
                    item={{
                      isThanked: post.isThanked,
                      thankCount: post.thankCount,
                      username: post.username,
                    }}
                    apiUrl={`topic/${post.id}`}
                  />
                </Toolbar>
              </div>

              {post.topReplyList.length > 0 && config.showTopReply ? (
                <div className={styles.myBox}>
                  <div
                    className={`${styles.myCell} ${styles.flex}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (topReplyRef.current) slideToggle(topReplyRef.current);
                    }}
                  >
                    <span>高赞回复</span>
                    <div className={styles.topReply}>
                      <Tooltip title="收起高赞回复">
                        <div className={styles.tool}>
                          <Icon icon="ph:arrows-in-line-vertical" />
                        </div>
                      </Tooltip>
                    </div>
                  </div>
                  <div className={styles.comments} ref={topReplyRef}>
                    {post.topReplyList.map((item) => (
                      <Comment key={item.floor} type="top" modelValue={item} />
                    ))}
                  </div>
                </div>
              ) : null}

              {showReplyHeader && (
                <div className={`${styles.myBox} comment-wrapper`}>
                  <div className={`${styles.myCell} ${styles.flex} ${styles.sectionHeader}`}>
                    <div className={styles.replySummary}>
                      <span>{`${post.replyCount} 条回复`}</span>
                      {post.lastReplyDate ? (
                        <span className={styles.replyDate}>{post.lastReplyDate}</span>
                      ) : null}
                    </div>
                    {config.showToolbar ? (
                      <BaseSelect
                        displayType={displayType}
                        onUpdateDisplayType={onUpdateDisplayType}
                      />
                    ) : (
                      <div className="fr" dangerouslySetInnerHTML={{ __html: post.fr }} />
                    )}
                  </div>
                  {showReplyList ? (
                    loading ? (
                      <div className={styles.loadingWrapper}>
                        <BaseLoading size="large" />
                      </div>
                    ) : (
                      <div className={styles.comments}>
                        {modelValue
                          ? replyList.map((item) => <Comment key={item.floor} modelValue={item} />)
                          : null}
                      </div>
                    )
                  ) : null}
                </div>
              )}
              {!showReplyList && !(firstReply && isLogin) ? (
                <div role="status" className={styles.noComments}>
                  <Icon icon="ph:chat-circle" aria-hidden="true" />
                  {firstReply
                    ? '暂无回复'
                    : displayType === CommentDisplayType.OnlyOp
                      ? '楼主还没有回复'
                      : '暂无可显示的回复'}
                </div>
              ) : null}
              {isLogin ? (
                <div
                  className={`${styles.myBox} ${isSticky ? styles.sticky : ''}`}
                  ref={replyBoxRef}
                >
                  <div
                    className={`${styles.myCell} ${styles.flex} ${firstReply ? styles.firstReply : ''}`}
                  >
                    {firstReply ? (
                      <button type="button" onClick={focusReply}>
                        <Icon icon="ph:chat-text" aria-hidden="true" />
                        写下第一条回复
                      </button>
                    ) : (
                      <span>添加一条新回复</span>
                    )}
                    <div className="notice-right gray">
                      {isSticky ? (
                        <a
                          style={{ marginRight: '2rem' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSticky(false);
                          }}
                        >
                          取消回复框停靠
                        </a>
                      ) : null}
                      <a
                        onClick={(e) => {
                          e.stopPropagation();
                          scrollTop();
                        }}
                      >
                        回到顶部
                      </a>
                    </div>
                  </div>
                  <div className={styles.editorBody}>
                    <PostEditor
                      key={post.id}
                      onClose={goBottom}
                      useType="reply-post"
                      firstReply={firstReply}
                      onClick={(e) => {
                        e.stopPropagation();
                        // 聚焦时不再自动悬浮（会遮住评论），只把回复框滚到可见位置；需要停靠请点工具栏的“回复”
                        replyBoxRef.current?.scrollIntoView({
                          block: 'nearest',
                          behavior: 'smooth',
                        });
                      }}
                    />
                  </div>
                </div>
              ) : null}
              <div className={styles.bottomSpacer} />
            </div>

            {showCallList && filterCallList.length ? (
              <div className={styles.callList} style={callStyle}>
                {filterCallList.map((item, index) => (
                  <div
                    key={item}
                    className={`${styles.callItem} ${index === selectCallIndex ? styles.select : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCall(item);
                    }}
                  >
                    <a>{item}</a>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        {createPortal(
          <div className={styles.previewModal} ref={modalRef} onClick={(e) => e.stopPropagation()}>
            <div className={styles.mask} ref={maskRef} onClick={closePreviewModal} />
            <Icon className={styles.close} icon="ph:x" onClick={closePreviewModal} />
            <div className={styles.zoomBar} onClick={(e) => e.stopPropagation()}>
              <span className={styles.zoomBtn} title="缩小" onClick={zoomOut}>
                −
              </span>
              <span className={styles.zoomPct} title="还原" onClick={zoomReset}>
                {scalePct}%
              </span>
              <span className={styles.zoomBtn} title="放大" onClick={zoomIn}>
                +
              </span>
            </div>
          </div>,
          document.body,
        )}
      </div>
    </>
  );
}
