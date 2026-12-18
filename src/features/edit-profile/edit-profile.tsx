import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Avatar, Button, ErrorText, Modal, PhotoInput, Field } from '@/shared/ui';
import { type Account, names, updateAccount, updatePhoto } from '@/entities/session';

const fields = z.object({ ...names, phoneNumber: z.string(), bio: z.string() });
export function EditProfile({
  user,
  close,
  saved,
}: {
  user: Account;
  close: () => void;
  saved: (user: Account) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    mode: 'onTouched',
    resolver: zodResolver(fields),
    defaultValues: {
      fullname: user.fullname,
      username: user.username,
      bio: user.bio ?? '',
      phoneNumber: user.phoneNumber ?? '',
    },
  });
  const update = useMutation({
    mutationFn: updateAccount,
    onSuccess: (account) => {
      saved(account);
      close();
    },
  });
  const image = useMutation({ mutationFn: updatePhoto, onSuccess: saved });
  const pending = update.isPending || image.isPending;
  return (
    <Modal title="Your profile" close={close}>
      <div className="row">
        <Avatar name={user.fullname} photo={user.profileImage?.secure_url} />
        <div>
          <strong>{user.fullname}</strong>
          <p>{user.email}</p>
        </div>
      </div>
      <PhotoInput
        label="Change photo"
        disabled={pending}
        onFile={(file) => image.mutate(file)}
      />
      {user.profileImage?.secure_url && (
        <button className="link" disabled={pending} onClick={() => image.mutate(null)}>
          Remove photo
        </button>
      )}
      <ErrorText error={image.error} />
      <form noValidate className="stack" onSubmit={handleSubmit((data) => update.mutate(data))}>
        <Field
          label="Full name"
          required
          {...register('fullname')}
          error={errors.fullname?.message}
        />
        <Field
          label="Username"
          required
          {...register('username')}
          error={errors.username?.message}
        />
        <label>
          Phone number
          <input type="tel" {...register('phoneNumber')} />
        </label>
        <label>
          Bio
          <textarea {...register('bio')} />
        </label>
        <ErrorText error={update.error} />
        <Button type="submit" disabled={pending}>
          Save changes
        </Button>
      </form>
    </Modal>
  );
}
