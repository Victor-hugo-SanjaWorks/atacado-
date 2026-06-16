/**
 * Tela exibida quando ACCESS_LOCKED está ativo no backend.
 */
import { Link } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import logoAtacado from '/Logo_atacado.jpg';

/**
 * @param {{ message?: string|null, showMaintLink?: boolean }} props
 */
export default function MaintenancePage({ message, showMaintLink = false }) {
  const text =
    message || 'Sistema fazendo upload de atualizações. Volte em instantes — obrigado pela compreensão.';

  return (
    <div className="maintenance-page">
      <div className="maintenance-card duo-card">
        <img src={logoAtacado} alt="Atacado" className="maintenance-logo" />
        <div className="maintenance-icon-wrap" aria-hidden>
          <Wrench size={32} />
        </div>
        <h1 className="maintenance-title">Atualizando o sistema</h1>
        <p className="maintenance-text">{text}</p>
        {showMaintLink ? (
          <p className="maintenance-team-link">
            <Link to="/acesso-manutencao">Acesso da equipe (temporário)</Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
