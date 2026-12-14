import { Routes, Route, Navigate } from 'react-router-dom';
import MenuPage from './pages/MenuPage';
import KitchenPage from './pages/KitchenPage';
import ReceptionPage from './pages/ReceptionPage';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MenuPage />} />
      <Route path="/cocina" element={<KitchenPage />} />
      <Route path="/recepcion" element={<ReceptionPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}