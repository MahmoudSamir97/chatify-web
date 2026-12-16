import { create } from 'zustand';
type Inbox = {
  selected: string | null;
  unread: Record<string, number>;
  sounds: boolean;
  select: (id: string | null) => void;
  notify: (id: string) => void;
  toggleSound: () => void;
};
export const useInbox = create<Inbox>((set) => ({
  selected: null,
  unread: {},
  sounds: true,
  select: (id) =>
    set((state) => ({
      selected: id,
      unread: id ? { ...state.unread, [id]: 0 } : state.unread,
    })),
  notify: (id) =>
    set((state) => ({ unread: { ...state.unread, [id]: (state.unread[id] ?? 0) + 1 } })),
  toggleSound: () => set((state) => ({ sounds: !state.sounds })),
}));
