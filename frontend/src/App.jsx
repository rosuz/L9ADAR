import './App.css';
import { Header } from './components/Header.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { SignInPage } from './pages/SignInPage.jsx';
import { SignUpPage } from './pages/SignUpPage.jsx';

export function App() {
  const pathname = window.location.pathname.replace(/\/$/, '');

  if (pathname === '') return <LandingPage />;

  return (
    <main className="auth-page">
      <Header />
      {pathname === '/signup' ? <SignUpPage /> : <SignInPage />}
    </main>
  );
}
