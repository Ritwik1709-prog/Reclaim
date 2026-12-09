import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, type ReactNode } from 'react';
import { authService } from '../services/authService';
import type { User } from '../types/api';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  refetchUser: () => Promise<void>;
  setUserInCache: (user: User | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        const res = await authService.me();
        return res.user;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000
  });

  const setUserInCache = (user: User | null) => {
    queryClient.setQueryData(['auth', 'me'], user);
  };

  const logout = async () => {
    await authService.logout();
    queryClient.setQueryData(['auth', 'me'], null);
    queryClient.clear();
  };

  const refetchUser = async () => {
    await refetch();
  };

  return (
    <AuthContext.Provider
      value={{
        user: data ?? null,
        isLoading,
        refetchUser,
        setUserInCache,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
