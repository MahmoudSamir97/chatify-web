import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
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
const Chat = lazy(() => import('@/pages/chat').then(({ Chat }) => ({ default: Chat })));
import { HttpError, retryRead } from '@/shared/http';
import { Button, ErrorText } from '@/shared/ui';

function Workspace({ user, expire }: { user: Account; expire: () => void }) {
  const root = useQueryClient();
  const [cache] = useState(() => {
    const handle = (error: Error) => {
      if (error instanceof HttpError && error.status === 401) expire();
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
  useEffect(() => () => cache.clear(), [cache]);
  const logout = useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      expire();
      announce();
    },
  });
  return (
    <QueryClientProvider client={cache}>
      <ErrorText error={logout.error} />
      <Suspense fallback={<main role="status">Opening your chats…</main>}>
        <Chat
          user={user}
          saved={(account) => {
            root.setQueryData(session.queryKey, account);
            void cache.invalidateQueries();
          }}
          logout={() => logout.mutate()}
          expire={expire}
        />
      </Suspense>
    </QueryClientProvider>
  );
}
function announce() {
  const channel = new BroadcastChannel('chatify-session');
  channel.postMessage('changed');
  channel.close();
}
export function Router() {
  const client = useQueryClient();
  const current = useQuery(session);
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
    channel.onmessage = () => {
      reset(null);
      void client.invalidateQueries({ queryKey: session.queryKey });
    };
    return () => channel.close();
  }, [reset, client]);
  if (current.isPending) return <main role="status">Checking your session…</main>;
  if (current.isError)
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
            <Workspace key={user._id} user={user} expire={expire} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="*" element={<Navigate replace to="/" />} />
    </Routes>
  );
}
