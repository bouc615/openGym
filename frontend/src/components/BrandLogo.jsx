import { BRAND } from '../lib/brand.js'

// Winonela's generated Pilates emblem, shared across the app's brand lockups.
export function BrandMark({ height = 24, color = '#a3e635', className, style }) {
  return <img className={className} src="/winonela-pilates-mark.png" width={height} height={height}
    alt="" aria-hidden="true" draggable="false" style={{ flex: 'none', objectFit: 'contain', ...style }} />
}

export default function BrandLogo({ size = 34, as: Tag = 'span', className = '', style }) {
  return <Tag className={('brand-lockup winonela-lockup ' + className).trim()} dir="ltr"
    style={{ fontSize: size, ...style }}>
    <BrandMark height={size * 1.07} className="brand-lockup-mark" />
    <span>{BRAND.name}</span>
  </Tag>
}
