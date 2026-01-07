import createContextHook from '@nkzw/create-context-hook';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import type { User } from '@/types';
import { trpc } from '@/lib/trpc';

interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token?: string | null;
}

interface LoginCredentials {
  email: string;
  password: string;
}

interface SignupCredentials {
  email: string;
  username: string;
  password: string;
}

export const [AuthProvider, useAuth] = createContextHook(() => {
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    user: null,
  });

  const authQuery = useQuery({
    queryKey: ['authState'],
    queryFn: async () => {
      try {
        const token = await AsyncStorage.getItem('authToken');
        if (token) {
          return { isAuthenticated: true, user: null, token };
        }
      } catch (error) {
        console.log('Error reading auth token:', error);
        await AsyncStorage.removeItem('authToken');
      }
      return { isAuthenticated: false, user: null, token: null };
    },
    staleTime: Infinity,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (authQuery.data) {
      setAuthState(authQuery.data);
    }
  }, [authQuery.data]);

  const saveTokenMutation = useMutation({
    mutationFn: async (token: string | null) => {
      if (token) {
        await AsyncStorage.setItem('authToken', token);
      } else {
        await AsyncStorage.removeItem('authToken');
      }
      return token;
    },
  });

  const loginMutation = trpc.auth.login.useMutation();

  const signupMutation = trpc.auth.signup.useMutation();

  const userQuery = trpc.auth.getCurrentUser.useQuery(
    { token: authQuery.data?.token || '' },
    { 
      enabled: !!authQuery.data?.token && authQuery.data.isAuthenticated,
      retry: false,
    }
  );

  useEffect(() => {
    if (userQuery.data && authQuery.data?.isAuthenticated) {
      setAuthState(prev => ({
        ...prev,
        user: userQuery.data,
      }));
    }
  }, [userQuery.data, authQuery.data?.isAuthenticated]);

  const login = async (credentials: LoginCredentials) => {
    const result = await loginMutation.mutateAsync(credentials);
    await saveTokenMutation.mutateAsync(result.token);
    setAuthState({
      isAuthenticated: true,
      user: result.user,
      token: result.token,
    });
    await authQuery.refetch();
  };

  const signup = async (credentials: SignupCredentials) => {
    const result = await signupMutation.mutateAsync(credentials);
    await saveTokenMutation.mutateAsync(result.token);
    setAuthState({
      isAuthenticated: true,
      user: result.user,
      token: result.token,
    });
    await authQuery.refetch();
  };

  const logout = async () => {
    await saveTokenMutation.mutateAsync(null);
    setAuthState({ isAuthenticated: false, user: null, token: null });
    await authQuery.refetch();
  };

  return {
    isAuthenticated: authState.isAuthenticated,
    user: authState.user,
    isLoading: authQuery.isLoading,
    login,
    signup,
    logout,
    loginError: loginMutation.error as Error | null,
    signupError: signupMutation.error as Error | null,
    isLoggingIn: loginMutation.isPending,
    isSigningUp: signupMutation.isPending,
  };
});
