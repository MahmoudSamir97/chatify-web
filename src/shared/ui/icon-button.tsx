import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
} from 'react';
import { createPortal } from 'react-dom';

type Props = Pick<
  ComponentProps<'button'>,
  | 'onClick'
  | 'onMouseDown'
  | 'aria-controls'
  | 'aria-expanded'
  | 'aria-label'
  | 'children'
  | 'disabled'
  | 'type'
  | 'className'
> & { label: string };

export function IconButton({ label, type = 'button', children, ...props }: Props) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();

  function show() {
    clearTimeout(timer.current);
    setOpen(true);
  }
  function hide() {
    clearTimeout(timer.current);
    setOpen(false);
  }
  function leave() {
    clearTimeout(timer.current);
    timer.current = setTimeout(hide, 120);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const trigger = anchor.current;
    const bubble = tip.current;
    if (!open || !trigger || !bubble) return;
    const rect = trigger.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const left = Math.max(
      8,
      Math.min(center - bubble.offsetWidth / 2, innerWidth - bubble.offsetWidth - 8),
    );
    const above = rect.top - bubble.offsetHeight - 10;
    bubble.style.left = left + 'px';
    bubble.style.top = (above < 8 ? rect.bottom + 10 : above) + 'px';
    bubble.style.setProperty('--tip-arrow', center - left + 'px');
    bubble.classList.toggle('below', above < 8);
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') hide();
    }
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', hide, true);
    return () => {
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', hide, true);
    };
  }, [open, label]);

  return (
    <>
      <button
        type={type}
        ref={anchor}
        aria-label={label}
        {...props}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          clearTimeout(timer.current);
          timer.current = setTimeout(show, 350);
        }}
        onPointerLeave={leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) show();
        }}
        onBlur={hide}
        onPointerDown={hide}
        onClick={(event) => {
          hide();
          props.onClick?.(event);
        }}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <span
            role="tooltip"
            ref={tip}
            id={id}
            className="action-tip"
            onPointerEnter={show}
            onPointerLeave={leave}
          >
            {label}
          </span>,
          document.body,
        )}
    </>
  );
}
