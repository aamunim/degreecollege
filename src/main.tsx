import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/anek-bangla';
import '@fontsource/hind-siliguri/400.css';
import '@fontsource/hind-siliguri/600.css';
import './site.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<BrowserRouter><App /></BrowserRouter>);
