import { useEffect, useState } from 'react';
import { PassengerPortal } from './pages/PassengerPortal';
import { AdminPanel } from './pages/AdminPanel';

type Route = 'passenger' | 'admin';

function getRouteFromHash(): Route {
  return window.location.hash.replace('#/', '').startsWith('admin') ? 'admin' : 'passenger';
}

export default function App() {
  const [route, setRoute] = useState<Route>(getRouteFromHash());

  useEffect(() => {
    const onHash = () => setRoute(getRouteFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  return route === 'admin' ? <AdminPanel /> : <PassengerPortal />;
}
