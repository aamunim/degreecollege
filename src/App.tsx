import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { setActiveLang, usePrefs } from './lib/i18n';
import { Layout } from './Layout';
import { Loading } from './ui';
import { useDesign } from './lib/design';
import { Home } from './pages/Home';
import { HomeArch } from './pages/HomeArch';
import { HomeRiver } from './pages/HomeRiver';
import * as P from './pages/Public';
import { Admission } from './pages/Admission';
import { Privacy } from './pages/Privacy';
import { Login } from './pages/Login';
import { Student } from './pages/Student';

const Admin = lazy(() => import('./admin/Admin'));

// While the design is not known yet, the usual one already fetches what it needs.
const Front = () => { const design = useDesign(); return design === 'classic' ? <Home /> : design === 'river' ? <HomeRiver /> : <HomeArch />; };

export default function App() {
  const { pathname } = useLocation();
  const prefs = usePrefs();
  const lang = pathname.startsWith('/admin') ? 'bn' : prefs.lang;
  setActiveLang(lang);
  // Braces matter: newer browsers return a Promise from scrollTo, which React would call as a cleanup.
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <Suspense fallback={<Loading />}>
      <Routes key={lang}>
        <Route path="/admin/:section?" element={<Admin />} />
        <Route element={<Layout />}>
          <Route index element={<Front />} />
          <Route path="notices" element={<P.Notices />} />
          <Route path="notices/:id" element={<P.NoticeView />} />
          <Route path="news" element={<P.NewsList />} />
          <Route path="news/:id" element={<P.NewsView />} />
          <Route path="people/:kind" element={<P.People />} />
          <Route path="courses" element={<P.Courses />} />
          <Route path="routine" element={<P.Routines />} />
          <Route path="files/:kind" element={<P.Files />} />
          <Route path="teacher/:id" element={<P.PersonView />} />
          <Route path="gallery" element={<P.Gallery />} />
          <Route path="gallery/:id" element={<P.AlbumView />} />
          <Route path="videos/:id?" element={<P.Videos />} />
          <Route path="page/:id" element={<P.PageView />} />
          <Route path="principal" element={<P.Principal />} />
          <Route path="contact" element={<P.Contact />} />
          <Route path="admission" element={<Admission />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="login" element={<Login />} />
          <Route path="student" element={<Student />} />
          <Route path="*" element={<P.NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
