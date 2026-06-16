import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage.jsx'));
const AdminReferencePage = lazy(() => import('./pages/AdminReferencePage.jsx'));
const BuyerAccessPage = lazy(() => import('./pages/BuyerAccessPage.jsx'));
const BuyerOrdersPage = lazy(() => import('./pages/BuyerOrdersPage.jsx'));
const BuyerSelectStorePage = lazy(() => import('./pages/BuyerSelectStorePage.jsx'));
const FlowChoicePage = lazy(() => import('./pages/FlowChoicePage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const MaintAccessPage = lazy(() => import('./pages/MaintAccessPage.jsx'));
const ProductsPage = lazy(() => import('./pages/ProductsPage.jsx'));
const StoreUsersPage = lazy(() => import('./pages/StoreUsersPage.jsx'));

function RouteFallback() {
  return (
    <main className="premium-container">
      <p className="form-hint page-loading-hint">Carregando…</p>
    </main>
  );
}

export default function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/acesso-manutencao" element={<MaintAccessPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/acesso-comprador" element={<BuyerAccessPage />} />
        <Route path="/selecionar-loja" element={<BuyerSelectStorePage />} />
        <Route path="/fluxo" element={<FlowChoicePage />} />
        <Route path="/meus-pedidos" element={<BuyerOrdersPage />} />
        <Route path="/loja/usuarios" element={<StoreUsersPage />} />
        <Route path="/produtos" element={<ProductsPage />} />
        <Route path="/admin" element={<AdminReferencePage />} />
        <Route path="/admin/referencia" element={<Navigate to="/admin" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Suspense>
  );
}
