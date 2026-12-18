import { useEffect, type RefObject } from 'react';

export type MarkRead = (chatId: string, id: string) => void;

// Observe the timestamp at the end of the bubble so even a message taller
// than the viewport can be read. A selection alone never clears unread.
export function useVisibleReads(list: RefObject<HTMLDivElement | null>, markRead: MarkRead) {
  useEffect(() => {
    const root = list.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    const visible = new Set<Element>();
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const active = () =>
      document.visibilityState === 'visible' &&
      document.hasFocus() &&
      !document.querySelector('[role="dialog"]');
    function cancel(node: Element) {
      clearTimeout(timers.get(node));
      timers.delete(node);
    }
    function check(node: Element) {
      if (!active()) {
        cancel(node);
        return;
      }
      if (timers.has(node)) return;
      timers.set(
        node,
        setTimeout(() => {
          const id = node.getAttribute('data-unread');
          const chat = node.getAttribute('data-chat');
          if (id && chat && node.isConnected && active() && visible.has(node))
            markRead(chat, id);
          else timers.delete(node);
        }, 350),
      );
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.95) {
            visible.add(entry.target);
            check(entry.target);
          } else {
            visible.delete(entry.target);
            cancel(entry.target);
          }
        }
      },
      { root, threshold: 0.95 },
    );
    // Reconcile nodes without resetting dwell timers during a busy conversation.
    let observed = new Set<Element>();
    function refresh() {
      const nodes = new Set(root?.querySelectorAll('[data-unread]'));
      for (const node of observed) {
        if (!nodes.has(node)) {
          observer.unobserve(node);
          visible.delete(node);
          cancel(node);
        }
      }
      for (const node of nodes) if (!observed.has(node)) observer.observe(node);
      observed = nodes;
    }
    refresh();
    const changes = new MutationObserver(refresh);
    changes.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-unread'],
      childList: true,
    });
    function attention() {
      visible.forEach(check);
    }
    const dialogs = new MutationObserver(attention);
    dialogs.observe(document.body, { childList: true });
    window.addEventListener('focus', attention);
    window.addEventListener('blur', attention);
    document.addEventListener('visibilitychange', attention);
    document.addEventListener('focusin', attention);
    return () => {
      dialogs.disconnect();
      changes.disconnect();
      observer.disconnect();
      timers.forEach((_, node) => cancel(node));
      window.removeEventListener('focus', attention);
      window.removeEventListener('blur', attention);
      document.removeEventListener('visibilitychange', attention);
      document.removeEventListener('focusin', attention);
    };
  }, [list, markRead]);
}
