import { lazy, Suspense, useCallback, useEffect, useState, useRef } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import {
  QueryClient,
  QueryClientProvider,
  QueryCache,
  MutationCache,
  useQuery,
  useQueryClient,
  useMutation,
} from '@tanstack/react-query';
import { session, signOut, type Account } from '@/entities/session';
import { Login, Signup, Forgot, Reset, Verify } from '@/pages/auth';

import { HttpError, retryRead } from '@/shared/http';
import { Button, ErrorText } from '@/shared/ui';

const Chat = lazy(() => import('@/pages/chat').then(({ Chat }) => ({ default: Chat })));

function Workspace({
  user,
  expire,
  signedOut,
}: {
  user: Account;
  expire: () => void;
  signedOut: () => void;
}) {
  const root = useQueryClient();
  const active = useRef(true);
  const [cache] = useState(() => {
    const handle = (error: Error) => {
      if (active.current && error instanceof HttpError && error.status === 401) expire();
    };
    return new QueryClient({
      queryCache: new QueryCache({ onError: handle }),
      mutationCache: new MutationCache({ onError: handle }),
      defaultOptions: {
        queries: { retry: retryRead },
        mutations: { retry: false, networkMode: 'always' },
      },
    });
  });
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      cache.clear();
    };
  }, [cache]);
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      if (active.current) signedOut();
    },
  });
  return (
    <QueryClientProvider client={cache}>
      <ErrorText error={logout.error} />
      <Suspense fallback={<main role="status">Opening your chats…</main>}>
        <Chat
          user={user}
          saved={(account) => {
            if (!active.current || root.getQueryData(session.queryKey)?._id !== account._id)
              return;
            void root.cancelQueries({ queryKey: session.queryKey });
            root.setQueryData(session.queryKey, account);
            void cache.invalidateQueries();
          }}
          logout={() => {
            if (!logout.isPending) logout.mutate();
          }}
          expire={expire}
        />
      </Suspense>
    </QueryClientProvider>
  );
}
export function Router() {
  const client = useQueryClient();
  const current = useQuery(session);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const announce = () => channelRef.current?.postMessage('changed');
  const [expired, setExpired] = useState(false);
  const reset = useCallback(
    (account: Account | null) => {
      void client.cancelQueries({ queryKey: session.queryKey });
      client.setQueryData(session.queryKey, account);
    },
    [client],
  );
  const expire = useCallback(() => {
    reset(null);
    setExpired(true);
  }, [reset]);
  useEffect(() => {
    const channel = new BroadcastChannel('chatify-session');
    channelRef.current = channel;
    channel.onmessage = () => {
      reset(null);
      void client.invalidateQueries({ queryKey: session.queryKey });
    };
    return () => {
      channelRef.current = null;
      channel.close();
    };
  }, [reset, client]);
  if (current.isPending) return <main role="status">Checking your session…</main>;
  if (current.isError && !current.data)
    return (
      <main>
        <ErrorText error={current.error} />
        <Button onClick={() => void current.refetch()}>Try again</Button>
      </main>
    );
  const user = current.data;
  return (
    <Routes>
      <Route path="/signup" element={<Signup />} />
      <Route path="/auth/:id/verify/:token" element={<Verify />} />
      <Route path="/forget-password" element={<Forgot />} />
      <Route path="/auth/reset-password/:id/:token" element={<Reset />} />
      <Route path="/auth/reset-password/*" element={<Reset />} />
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/" replace />
          ) : (
            <>
              {expired && <p role="status">Session ended. Please sign in.</p>}
              <Login
                onLogin={(account) => {
                  reset(account);
                  setExpired(false);
                  announce();
                }}
              />
            </>
          )
        }
      />
      <Route
        path="/"
        element={
          user ? (
            <Workspace
              key={user._id}
              user={user}
              expire={expire}
              signedOut={() => {
                reset(null);
                announce();
              }}
            />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  );
}
