import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import '@fontsource/tiro-bangla';
import '@fontsource-variable/anek-bangla';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/600.css';
import './site.css';
import './arch.css';
import './river.css';
import App from './App';

// The mockup is one file opened from disk, where real URLs do not work.
const Router = import.meta.env.MODE === 'mockup' ? MemoryRouter : BrowserRouter;
createRoot(document.getElementById('root')!).render(<Router><App /></Router>);
