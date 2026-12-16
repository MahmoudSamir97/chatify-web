import { StrictMode, Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { retryRead } from '@/shared/http';
import { Router } from './router';
import './styles.css';

class Recovery extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>Chatify couldn't load this view.</h1>
        <button onClick={() => location.reload()}>Reload</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
const client = new QueryClient({
  defaultOptions: {
    queries: { retry: retryRead },
    mutations: { retry: false, networkMode: 'always' },
  },
});
const container = document.getElementById('root');
if (!container) throw new Error('Missing application container');
createRoot(container).render(
  <StrictMode>
    <Recovery>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <Router />
        </BrowserRouter>
      </QueryClientProvider>
    </Recovery>
  </StrictMode>,
);
