import { Screen } from './screen';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { signIn, type Account } from '@/entities/session';
import { Button, ErrorText, Field } from '@/shared/ui';
import { credentials } from './api';

export function Login({ onLogin }: { onLogin: (account: Account) => void }) {
  const login = useMutation({ mutationFn: signIn, gcTime: 0, onSuccess: onLogin });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ mode: 'onTouched', resolver: zodResolver(credentials) });
  return (
    <Screen title="Welcome back">
      <form
        className="stack"
        noValidate
        onChange={() => {
          if (login.isError) login.reset();
        }}
        onSubmit={handleSubmit((data) => login.mutate(data))}
      >
        <p>Sign in to pick up your conversations.</p>
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          required
          {...register('email')}
          error={errors.email?.message}
        />
        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          {...register('password')}
          error={errors.password?.message}
        />
        <Link to="/forget-password">Forgot password?</Link>
        <ErrorText error={login.error} />
        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      <p>
        New to Chatify? <Link to="/signup">Create an account</Link>
      </p>
    </Screen>
  );
}
