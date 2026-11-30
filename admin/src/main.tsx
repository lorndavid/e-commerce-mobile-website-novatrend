import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AdminProviders } from './app/providers/AdminProviders';
import { AdminRouter } from './app/router/AdminRouter';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AdminProviders>
        <AdminRouter />
      </AdminProviders>
    </BrowserRouter>
  </StrictMode>
);
