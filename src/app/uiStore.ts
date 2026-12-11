import { create } from 'zustand';

type UIState = {
  pending: boolean;
  error: string;
  setPending: (pending: boolean) => void;
  setError: (error: string) => void;
};
export const useUI = create<UIState>((set) => ({
  pending: false,
  error: '',
  setPending: (pending) => set({ pending }),
  setError: (error) => set({ error }),
}));
