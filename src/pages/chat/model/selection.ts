import { create } from 'zustand';
type Inbox = {
  selected: string | null;
  sounds: boolean;
  select: (id: string | null) => void;
  toggleSound: () => void;
};
export const useInbox = create<Inbox>((set) => ({
  selected: null,
  sounds: true,
  select: (id) => set({ selected: id }),
  toggleSound: () => set((state) => ({ sounds: !state.sounds })),
}));
