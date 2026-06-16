/**
 * Miniatura de produto — só renderiza <img> se a URL for válida; senão iniciais.
 */
import { useState } from 'react';
import { isValidProductImageUrl } from '../utils/imageUrl.js';

function initials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (parts[0] || '?').slice(0, 2).toUpperCase();
}

/**
 * @param {object} props
 * @param {string} props.name
 * @param {string} [props.imageUrl]
 * @param {string} [props.className] — product-placeholder | image-expand-btn wrapper
 * @param {() => void} [props.onExpand]
 */
export function ProductThumb({ name, imageUrl, className = 'product-placeholder', onExpand }) {
  const [failed, setFailed] = useState(false);
  const showImg = isValidProductImageUrl(imageUrl) && !failed;

  if (!showImg) {
    return (
      <div className={className} aria-hidden>
        <span>{initials(name)}</span>
      </div>
    );
  }

  const img = (
    <img
      src={imageUrl}
      alt=""
      className="product-thumb-img"
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );

  if (onExpand) {
    return (
      <button type="button" className="image-expand-btn" onClick={onExpand} aria-label={`Ampliar ${name}`}>
        {img}
      </button>
    );
  }

  return <div className={`${className} product-thumb-has-img`}>{img}</div>;
}
