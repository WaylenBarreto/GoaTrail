import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const root = createRoot(document.getElementById('root')!);
if (location.pathname === '/intake') {
  import('./FirebaseIntake').then(({default: Intake}) => root.render(<Intake />))
    .catch(() => root.render(<p>Firebase intake is unavailable. For immediate fraud reporting, call 1930.</p>));
} else {
  root.render(<App />);
}
