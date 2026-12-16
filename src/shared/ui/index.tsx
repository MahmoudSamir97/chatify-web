import { type ComponentProps, useState } from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X } from 'lucide-react';
import * as Dialog from '@radix-ui/react-dialog';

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
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const [trigger] = useState(() => document.activeElement);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (trigger instanceof HTMLElement && trigger.isConnected) {
              event.preventDefault();
              trigger.focus();
            }
          }}
        >
          <div className="row">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="icon ml-auto">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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
  const [error, setError] = useState('');
  return (
    <label>
      {label}
      <input
        disabled={disabled}
        type="file"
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
      {error && <span role="alert">{error}</span>}
    </label>
  );
}
