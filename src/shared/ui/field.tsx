import { useId, useState, type ComponentProps } from 'react';
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { IconButton } from './icon-button';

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
  required,
  onBlur,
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
          onBlur={(event) => {
            // A pointer press on Submit blurs the input before click. Let the
            // submit handler validate so a new error cannot move the button.
            const next = event.relatedTarget;
            if (
              next instanceof HTMLButtonElement &&
              next.type === 'submit' &&
              next.matches(':active')
            )
              return;
            onBlur?.(event);
          }}
          type={password && visible ? 'text' : type}
          className={password ? 'password-input ' + (className ?? '') : className}
          aria-required={required}
          aria-invalid={!!error}
          aria-describedby={message ? id + '-note' : undefined}
        />
        {password && (
          <IconButton
            type="button"
            className="password-toggle"
            aria-controls={id}
            label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
          </IconButton>
        )}
      </div>
      {message && (
        <small
          id={id + '-note'}
          className={error ? 'error field-error' : undefined}
          role={error ? 'alert' : undefined}
        >
          {error && <CircleAlert aria-hidden size={15} />}
          {message}
        </small>
      )}
    </div>
  );
}
