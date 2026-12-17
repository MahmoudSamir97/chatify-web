import { Link } from 'react-router';
import { MessageCircleMore } from 'lucide-react';
import { type ReactNode } from 'react';

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="auth">
      <aside className="cover" aria-hidden="true">
        <div className="brand">
          <MessageCircleMore /> Chatify
        </div>
        <div className="cover-copy">
          <h2>
            A little closer
            <br />
            with every
            <br />
            <em>message.</em>
          </h2>
          <p>Private chats and group conversations in one place.</p>
        </div>
        <div className="pattern" />
      </aside>
      <section className="auth-body">
        <div className="auth-card stack">
          <div className="brand">
            <MessageCircleMore /> Chatify
          </div>
          <h1>{title}</h1>
          {children}
          {title !== 'Welcome back' && (
            <Link to="/login" replace>
              Back to sign in
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}
