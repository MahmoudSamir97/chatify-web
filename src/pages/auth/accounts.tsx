import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, ErrorText, Field } from '@/shared/ui';
import { passwordHint, session } from '@/entities/session';
import { HttpError } from '@/shared/http';
import { registration, signup, recover, recovery, resetForm, reset, verify } from './api';
import { Screen } from './screen';

export function Signup() {
  const submit = useMutation({ mutationFn: signup, gcTime: 0 });
  const {
    register,
    handleSubmit,
    formState: { errors, touchedFields, isSubmitted },
  } = useForm({ mode: 'onTouched', resolver: zodResolver(registration) });
  return (
    <Screen title="Create an account">
      {submit.data ? (
        <p role="status">Check your inbox for your verification link.</p>
      ) : (
        <form
          className="stack"
          noValidate
          onChange={() => {
            if (submit.isError) submit.reset();
          }}
          onSubmit={handleSubmit((data) => submit.mutate(data))}
        >
          <Field
            label="Full name"
            autoComplete="name"
            required
            {...register('fullname')}
            error={errors.fullname?.message}
          />
          <Field
            label="Username"
            autoComplete="username"
            placeholder="ExampleName1"
            required
            {...register('username')}
            error={errors.username?.message}
          />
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
            hint={passwordHint}
            type="password"
            autoComplete="new-password"
            required
            {...register('password', {
              deps:
                isSubmitted || touchedFields.confirmPassword ? 'confirmPassword' : undefined,
            })}
            error={errors.password?.message}
          />
          <Field
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            required
            {...register('confirmPassword')}
            error={errors.confirmPassword?.message}
          />
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            {submit.isPending ? 'Creating account…' : 'Create account'}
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
  const submit = useMutation({ mutationFn: recover, gcTime: 0 });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ mode: 'onTouched', resolver: zodResolver(recovery) });
  return (
    <Screen title={submit.data ? 'Check your inbox' : 'Forgot password?'}>
      {submit.data ? (
        <>
          <p role="status">
            If this email is registered, we'll send a password reset link. Use the latest link
            within 10 minutes.
          </p>
          <p>Check your spam folder if the email hasn’t arrived.</p>
          <button type="button" className="link self-start" onClick={submit.reset}>
            Try another email
          </button>
        </>
      ) : (
        <form
          className="stack"
          noValidate
          onChange={() => {
            if (submit.isError) submit.reset();
          }}
          onSubmit={handleSubmit((data) => submit.mutate(data))}
        >
          <p>
            Enter the email you used for Chatify. We’ll send you a link to reset your password.
          </p>
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            required
            {...register('email')}
            error={errors.email?.message}
          />
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            {submit.isPending ? 'Sending…' : 'Send reset link'}
          </Button>
        </form>
      )}
    </Screen>
  );
}

function InvalidResetLink() {
  return (
    <Screen title="Request a new link">
      <p role="alert" className="error">
        This reset link is invalid or has expired.
      </p>
      <Link className="btn" to="/forget-password" replace>
        Request another reset link
      </Link>
    </Screen>
  );
}
export function Reset() {
  const { id = '', token = '' } = useParams();
  if (!/^[a-f0-9]{24}$/.test(id) || !/^[a-f0-9]{64}$/.test(token)) return <InvalidResetLink />;
  return <ResetPassword key={id + token} id={id} token={token} />;
}
function ResetPassword({ id, token }: { id: string; token: string }) {
  const client = useQueryClient();
  const submit = useMutation({
    mutationFn: (data: Parameters<typeof reset>[2]) => reset(id, token, data),
    gcTime: 0,
    onSuccess: () => {
      if (client.getQueryData(session.queryKey)?._id === id)
        client.setQueryData(session.queryKey, null);
    },
  });
  const {
    register,
    handleSubmit,
    formState: { errors, touchedFields, isSubmitted },
  } = useForm({ mode: 'onTouched', resolver: zodResolver(resetForm) });
  if (submit.error instanceof HttpError && [401, 404].includes(submit.error.status))
    return <InvalidResetLink />;
  return (
    <Screen title={submit.data ? 'Password updated' : 'Reset password'}>
      {submit.data ? (
        <p role="status">Your password was updated. Sign in again with your new password.</p>
      ) : (
        <form
          className="stack"
          noValidate
          onSubmit={handleSubmit((data) => submit.mutate(data))}
        >
          <p>Choose a new password. This will sign you out on all devices.</p>
          <Field
            label="New password"
            hint={passwordHint}
            type="password"
            autoComplete="new-password"
            required
            {...register('newPassword', {
              deps:
                isSubmitted || touchedFields.confirmNewPassword
                  ? 'confirmNewPassword'
                  : undefined,
            })}
            error={errors.newPassword?.message}
          />
          <Field
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            required
            {...register('confirmNewPassword')}
            error={errors.confirmNewPassword?.message}
          />
          <ErrorText error={submit.error} />
          <Button type="submit" disabled={submit.isPending}>
            {submit.isPending ? 'Updating…' : 'Update password'}
          </Button>
        </form>
      )}
    </Screen>
  );
}
