/** 原地增强原站表单，不重建控件，保留值、事件、文件选择和提交协议。 */
export function enhanceSettingsPage(): () => void {
  const main = document.getElementById('Main');
  if (!main) return () => {};
  const cleanup: (() => void)[] = [];
  const attr = (el: Element, name: string, value: string) => {
    const old = el.getAttribute(name);
    el.setAttribute(name, value);
    cleanup.push(() => {
      if (old === null) el.removeAttribute(name);
      else el.setAttribute(name, old);
    });
  };
  const root = document.documentElement;
  const hadPageClass = root.classList.contains('v2n-settings-page');
  root.classList.add('v2n-settings-page');
  cleanup.push(() => {
    if (!hadPageClass) root.classList.remove('v2n-settings-page');
  });

  const tabs = main.querySelector('.box > .cell:has(> a.tab_current[href^="/settings"])');
  if (tabs) {
    attr(tabs, 'data-v2n-settings-tabs', '');
    attr(tabs, 'role', 'navigation');
    attr(tabs, 'aria-label', '站点设置分类');
    const active = tabs.querySelector('a.tab_current');
    if (active) attr(active, 'aria-current', 'page');
  }

  let labelIndex = 0;
  main.querySelectorAll<HTMLTableElement>('form > table').forEach((table) => {
    attr(table, 'data-v2n-settings-table', '');
    // 分组标题跨两列；显式列宽避免 fixed table 被第一行的 colspan 均分为两半。
    if (
      !table.querySelector(':scope > colgroup') &&
      [...table.rows].every(
        (row) => [...row.cells].reduce((total, cell) => total + cell.colSpan, 0) === 2,
      )
    ) {
      const columns = document.createElement('colgroup');
      columns.append(document.createElement('col'), document.createElement('col'));
      table.prepend(columns);
      cleanup.push(() => columns.remove());
    }
    for (const row of table.rows) {
      if (row.cells.length !== 2) continue;
      const [label, content] = row.cells;
      const fields = content.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >('input:not([type="hidden"]):not([type="submit"]),select,textarea');
      if (label.textContent?.trim() && fields.length === 1) {
        if (!label.id) attr(label, 'id', `v2n-settings-label-${labelIndex++}`);
        const field = fields[0];
        if (!field.hasAttribute('aria-labelledby') && !field.hasAttribute('aria-label'))
          attr(field, 'aria-labelledby', label.id);
        // Select2 的可见组合框也需要对应的字段名称，保留原有当前值说明。
        const combobox = content.querySelector('[role="combobox"]');
        if (combobox)
          attr(
            combobox,
            'aria-labelledby',
            `${label.id} ${combobox.getAttribute('aria-labelledby') ?? ''}`.trim(),
          );
      }
      if (
        !label.textContent?.trim() &&
        !label.children.length &&
        !fields.length &&
        !content.querySelector('input,img')
      )
        attr(row, 'data-v2n-settings-note', '');
      if (content.querySelector('input[type="submit"],button[type="submit"]'))
        attr(row, 'data-v2n-settings-actions', '');
    }
  });

  const form = main.querySelector<HTMLFormElement>('form[action="/settings"]');
  if (form?.querySelector('[name="reply_thread_style"]')) {
    const first = form.querySelector<HTMLTableRowElement>('table > tbody > tr');
    const groups: [HTMLTableRowElement | null, string][] = [
      [first, '账号信息'],
      [form.querySelector('[name="reply_thread_style"]')!.closest('tr'), '阅读偏好'],
      [form.querySelector('[name="list_rich"]')?.closest('tr') ?? null, '显示与隐私'],
      [form.querySelector('[name="my_home"]')?.closest('tr') ?? null, '个性化'],
      [form.querySelector('[name="timezone"]')?.closest('tr') ?? null, '地区与时间'],
    ];
    for (const [before, title] of groups) {
      if (!before) continue;
      const row = document.createElement('tr');
      row.className = 'v2n-settings-section';
      const cell = row.insertCell();
      cell.colSpan = 2;
      const heading = document.createElement('h3');
      heading.textContent = title;
      cell.append(heading);
      before.before(row);
      cleanup.push(() => row.remove());
    }
  }
  return () => cleanup.reverse().forEach((undo) => undo());
}
