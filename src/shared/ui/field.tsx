import { useId, useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type FieldProps = ComponentProps<'input'> & {
  label: string;
  error?: string;
  hint?: string;
};

export function Field({
  label,
  error,
  hint,
  type = 'text',
  className,
  id: suppliedId,
  ...input
}: FieldProps) {
  const generatedId = useId();
  const id = suppliedId ?? generatedId;
  const [visible, setVisible] = useState(false);
  const password = type === 'password';
  const message = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-control">
        <input
          {...input}
          id={id}
          type={password && visible ? 'text' : type}
          className={password ? 'password-input ' + (className ?? '') : className}
          aria-invalid={!!error}
          aria-describedby={message ? id + '-note' : undefined}
        />
        {password && (
          <button
            type="button"
            className="password-toggle"
            aria-controls={id}
            aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </button>
        )}
      </div>
      {message && (
        <small
          id={id + '-note'}
          className={error ? 'error' : undefined}
          role={error ? 'alert' : undefined}
        >
          {message}
        </small>
      )}
    </div>
  );
}
