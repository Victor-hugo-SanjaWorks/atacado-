/**
 * Guia rápido sempre visível acima da planilha — 3 passos + link para ajuda completa.
 */
import { useState } from 'react';
import { AdminHelpButton } from './AdminHelpButton.jsx';

/**
 * @param {object} props
 * @param {string} props.title
 * @param {string} props.subtitle
 * @param {string[]} props.quickSteps
 * @param {object} [props.helpContent]
 */
export function AdminTabGuide({ title, subtitle, quickSteps = [], helpContent }) {
  const [stepsOpen, setStepsOpen] = useState(false);
  const steps = Array.isArray(quickSteps) ? quickSteps.slice(0, 4) : [];

  return (
    <section
      className={`admin-tab-guide ${stepsOpen ? 'admin-tab-guide--mobile-open' : ''}`}
      aria-label={`Guia: ${title}`}
    >
      <div className="admin-tab-guide-head">
        <div>
          <h2 className="admin-tab-guide-title">{title}</h2>
          <p className="admin-tab-guide-sub">{subtitle}</p>
        </div>
        {helpContent ? <AdminHelpButton content={helpContent} variant="compact" /> : null}
      </div>
      {steps.length > 0 ? (
        <>
          <button
            type="button"
            className="admin-tab-guide-toggle"
            onClick={() => setStepsOpen((v) => !v)}
            aria-expanded={stepsOpen}
          >
            {stepsOpen ? 'Ocultar passos' : 'Ver passos rápidos'}
          </button>
          <ol className="admin-tab-guide-steps">
            {steps.map((step, i) => (
              <li key={i}>
                <span className="admin-tab-guide-num">{i + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </section>
  );
}
