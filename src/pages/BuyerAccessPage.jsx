import { Navigate } from 'react-router-dom';

/** Rota legada — login unificado em /login */
export default function BuyerAccessPage() {
  return <Navigate to="/login" replace />;
}
