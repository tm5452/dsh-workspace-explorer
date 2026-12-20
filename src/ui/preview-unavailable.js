const h = react.createElement;
export const RecoveryContext = react.createContext(null);

export function PreviewUnavailable({ error } = {}) {
  const actions = react.useContext(RecoveryContext);
  const [feedback, setFeedback] = react.useState('');
  const unavailable = error?.status === 404;
  const denied = error?.status === 403;
  const oversized = error?.status === 413;
  const unsupported = /此格式没有可用|不支持此格式|不支持的格式/.test(error?.message ?? '');
  const reason = unavailable ? '文件已移动或不存在' : denied ? '没有访问权限或文件不在当前工作区'
    : unsupported ? '暂不支持预览此文件格式'
    : oversized ? error.message || '文件超出预览大小限制'
    : error?.message || '无法读取文件或暂不支持此格式';
  const button = (label, action) => action && h('button', { type: 'button', onClick: async () => {
    setFeedback('');
    try { await action(); } catch (e) { setFeedback(e.message || '操作未完成'); }
  } }, label);
  return h('div', { className: 'dwe-preview-hint dwe-preview-unavailable', role: 'status' },
    h('span', null, reason),
    actions && h('div', { className: 'dwe-recovery' },
      !oversized && !unsupported && !denied && button('重试', actions.retry),
      !denied && button('在系统中定位', actions.locate),
      !denied && !unavailable && button('用默认应用打开', actions.open)),
    feedback && h('span', { role: 'alert', className: 'dwe-error' }, feedback));
}
