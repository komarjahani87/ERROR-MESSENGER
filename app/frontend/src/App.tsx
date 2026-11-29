import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HashRouter, Routes, Route } from 'react-router-dom';
import BlogRoutes from './blog-routes';
import Index from './pages/Index';
import AuthCallback from './pages/AuthCallback';
import AuthError from './pages/AuthError';
// MODULE_IMPORTS_START
import { AuthProvider } from './contexts/AuthContext';
import { I18nProvider } from './lib/i18n';
import HomePage from './pages/HomePage';
import LogoutCallbackPage from './pages/LogoutCallbackPage';
// MODULE_IMPORTS_END

const queryClient = new QueryClient();

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Index />} />
    {/* <Route path="/blog/*" element={<BlogRoutes />} /> */}
    <Route path="/auth/callback" element={<AuthCallback />} />
    <Route path="/auth/error" element={<AuthError />} />
    {/* MODULE_ROUTES_START */}
    <Route path='/profile' element={<HomePage />} />
    <Route path='/logout-callback' element={<LogoutCallbackPage />} />
    {/* MODULE_ROUTES_END */}
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
  <I18nProvider>
    {/* MODULE_PROVIDERS_START */}
    <AuthProvider>
    {/* MODULE_PROVIDERS_END */}
    <TooltipProvider>
      <Toaster />
      <HashRouter>
  <AppRoutes />
</HashRouter>
    </TooltipProvider>
    </AuthProvider>
    {/* MODULE_PROVIDERS_CLOSE */}
  </I18nProvider>
  </QueryClientProvider>
);

export default App;
export { AppRoutes };
