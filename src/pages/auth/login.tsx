import { Screen } from './screen';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { signIn, type Account } from '@/entities/session';
import { Button, ErrorText } from '@/shared/ui';

const credentials = z.object({ email: z.email(), password: z.string().min(1) });
export function Login({ onLogin }: { onLogin: (account: Account) => void }) {
  const login = useMutation({ mutationFn: signIn, gcTime: 0, onSuccess: onLogin });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(credentials) });
  return (
    <Screen title="Welcome back">
      <form className="stack" onSubmit={handleSubmit((data) => login.mutate(data))}>
        <p>Sign in to pick up your conversations.</p>
        <label>
          Email
          <input type="email" autoComplete="email" required {...register('email')} />
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            {...register('password')}
          />
        </label>
        {errors.email && <p role="alert">Enter a valid email.</p>}
        <Link to="/forget-password">Forgot password?</Link>
        <ErrorText error={login.error} />
        <Button type="submit" disabled={login.isPending}>
          Sign in
        </Button>
      </form>
      <p>
        New to Chatify? <Link to="/signup">Create an account</Link>
      </p>
    </Screen>
  );
}
