import React from 'react'

export const CraveoGlyph = ({ size = 30 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="brand-glyph-svg"
    aria-hidden="true"
  >
    {/* Rising steam wisps (Coral + Electric Lime) */}
    <path d="M22.5 22.5c-2.2-3.3-.8-6.8 1.5-9.8" stroke="#ff684d" strokeWidth="3.8" strokeLinecap="round" />
    <path d="M32 20c-2.2-3.5-.8-7.4 1.6-10.5" stroke="#c6e86b" strokeWidth="4" strokeLinecap="round" />
    <path d="M41.5 22.5c-2.2-3.3-.8-6.8 1.5-9.8" stroke="#ff684d" strokeWidth="3.8" strokeLinecap="round" />
    {/* Bowl with integrated flame/pin cutout */}
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10 34h44c0 12.15-9.85 22-22 22S10 46.15 10 34Zm22-10c-5.4 0-9.6 4.1-9.6 9.3 0 6.2 9.6 14.8 9.6 14.8s9.6-8.6 9.6-14.8C41.6 28.1 37.4 24 32 24Z"
      fill="#ff684d"
    />
    <circle cx="32" cy="33.2" r="3.4" fill="#ff684d" />
  </svg>
)

const BrandMark = ({ compact = false, dark = false, showWord = true }) => (
  <div
    className={`logo-lockup${compact ? ' logo-lockup--compact' : ''}${dark ? ' logo-lockup--dark' : ''}`}
    aria-label="Craveo"
  >
    <CraveoGlyph size={compact ? 26 : 32} />
    {showWord && <span className="logo-name">craveo</span>}
  </div>
)

export default BrandMark
