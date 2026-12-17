import { useEffect, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { useRoute } from './lib/router';
import { Curriculum } from './pages/Curriculum';
import { Dashboard } from './pages/Dashboard';
import { Lab } from './pages/Lab';
import { LessonPage } from './pages/LessonPage';
import { Notebook } from './pages/Notebook';
import { Playgrounds } from './pages/Playgrounds';
import { Reference } from './pages/Reference';

export default function App() {
  const route = useRoute(),
    [search, setSearch] = useState(false),
    [menu, setMenu] = useState(false);
  const key = route.page + route.id;
  useEffect(() => {
    if (route.page !== 'path') scrollTo(0, 0);
    setMenu(false);
    setSearch(false);
  }, [key]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const typing = /INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName);
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) {
        e.preventDefault();
        setSearch(true);
      }
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);
  return (
    <div className="shell">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
      >
        Skip to content
      </a>
      <header className="topbar">
        <button className="btn" aria-expanded={menu} onClick={() => setMenu(!menu)}>
          {menu ? 'Close' : 'Menu'}
        </button>
        <a href="#dashboard" className="brand">
          Math for VFX
        </a>
        <button className="btn" onClick={() => setSearch(true)}>
          Search
        </button>
      </header>
      <Sidebar route={route} open={menu} onSearch={() => setSearch(true)} />
      <main id="main" tabIndex={-1}>
        <ErrorBoundary resetKey={key}>
          {route.page === 'lesson' ? (
            <LessonPage key={route.id} id={route.id} />
          ) : route.page === 'curriculum' || route.page === 'path' ? (
            <Curriculum focus={route.id} />
          ) : route.page === 'lab' ? (
            <Lab id={route.id} />
          ) : route.page === 'play' ? (
            <Playgrounds id={route.id} />
          ) : route.page === 'reference' ? (
            <Reference focus={route.id} />
          ) : route.page === 'notebook' ? (
            <Notebook />
          ) : (
            <Dashboard />
          )}
        </ErrorBoundary>
      </main>
      {search && <CommandPalette onClose={() => setSearch(false)} />}
    </div>
  );
}
