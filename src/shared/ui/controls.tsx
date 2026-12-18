import { type ComponentProps, useId, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
export function Button({ className, type = 'button', ...props }: ComponentProps<'button'>) {
  return <button type={type} className={twMerge(clsx('btn', className))} {...props} />;
}
export function Avatar({ name, photo }: { name: string; photo?: string }) {
  const [failed, setFailed] = useState<string>();
  const valid = photo && photo !== failed && /^https:\/\//i.test(photo);
  return (
    <span className={'avatar hue' + ((name.codePointAt(0) ?? 0) % 5)} aria-hidden="true">
      {valid ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" onError={() => setFailed(photo)} />
      ) : (
        name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((word) => Array.from(word)[0])
          .join('')
          .toUpperCase()
      )}
    </span>
  );
}
export function ErrorText({ error }: { error: Error | null }) {
  return error ? (
    <p role="alert" className="error">
      {error.message}
    </p>
  ) : null;
}
export function PhotoInput({
  onFile,
  label,
  disabled,
}: {
  onFile: (file: File) => void;
  label: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [error, setError] = useState('');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        disabled={disabled}
        type="file"
        id={id}
        aria-invalid={!!error}
        aria-describedby={error ? id + '-error' : undefined}
        accept="image/*"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) {
            setError('Choose an image up to 5 MB.');
            event.target.value = '';
            return;
          }
          setError('');
          onFile(file);
        }}
      />
      {error && (
        <span id={id + '-error'} role="alert" className="error field-error">
          {error}
        </span>
      )}
    </div>
  );
}
