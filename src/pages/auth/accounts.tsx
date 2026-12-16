import { useMutation, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, ErrorText } from '@/shared/ui';
import { registration, signup, recover, recovery, resetForm, reset, verify } from './api';
import { Screen } from './screen';

export function Signup() {
  const submit = useMutation({ mutationFn: signup, gcTime: 0 });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(registration) });
  return (
    <Screen title="Create an account">
      {submit.data ? (
        <p role="status">Check your inbox for your verification link.</p>
      ) : (
        <form className="stack" onSubmit={handleSubmit((data) => submit.mutate(data))}>
          <label>
            Full name
            <input autoComplete="name" required {...register('fullname')} />
            {errors.fullname?.message}
          </label>
          <label>
            Username
            <input
              autoComplete="username"
              placeholder="ExampleName1"
              required
              {...register('username')}
            />
            {errors.username?.message}
          </label>
          <label>
            Email
            <input type="email" autoComplete="email" required {...register('email')} />
            {errors.email?.message}
          </label>
          <label>
            Password
            <input
              type="password"
              autoComplete="new-password"
              required
              {...register('password')}
            />
            {errors.password?.message}
          </label>
          <label>
            Confirm password
            <input
              type="password"
              autoComplete="new-password"
              required
              {...register('confirmPassword')}
            />
            {errors.confirmPassword?.message}
          </label>
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            Create account
          </Button>
        </form>
      )}
    </Screen>
  );
}
export function Verify() {
  const { id = '', token = '' } = useParams();
  const result = useQuery({
    queryKey: ['verify', id, token],
    queryFn: ({ signal }) => verify(id, token, signal),
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  });
  return (
    <Screen title="Email verification">
      <p role="status">{result.isPending ? 'Verifying…' : result.data?.message}</p>
      <ErrorText error={result.error} />
    </Screen>
  );
}
export function Forgot() {
  const submit = useMutation({ mutationFn: recover });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(recovery) });
  return (
    <Screen title="Forgot password?">
      {submit.data ? (
        <p role="status">{submit.data.message}</p>
      ) : (
        <form className="stack" onSubmit={handleSubmit((data) => submit.mutate(data))}>
          <label>
            Email
            <input type="email" required {...register('email')} />
            {errors.email?.message}
          </label>
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            Send reset link
          </Button>
        </form>
      )}
    </Screen>
  );
}
export function Reset() {
  const { id = '', token = '' } = useParams();
  const submit = useMutation({
    mutationFn: (data: Parameters<typeof reset>[2]) => reset(id, token, data),
    gcTime: 0,
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(resetForm) });
  return (
    <Screen title="Reset password">
      {submit.data ? (
        <p role="status">Your password was updated. You can sign in now.</p>
      ) : (
        <form className="stack" onSubmit={handleSubmit((data) => submit.mutate(data))}>
          <label>
            New password
            <input
              type="password"
              autoComplete="new-password"
              required
              {...register('newPassword')}
            />
            {errors.newPassword?.message}
          </label>
          <label>
            Confirm new password
            <input
              type="password"
              autoComplete="new-password"
              required
              {...register('confirmNewPassword')}
            />
            {errors.confirmNewPassword?.message}
          </label>
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            Update password
          </Button>
        </form>
      )}
    </Screen>
  );
}
