// Product-facing configuration for the Winonela Pilates build. Internal storage keys and
// upstream protocol identifiers intentionally remain unchanged for data compatibility.
export const BRAND = Object.freeze({
  name: 'Winonela Pilates',
  shortName: 'Winonela Pilates',
  defaultLanguage: 'en',
  languages: Object.freeze(['en', 'zh']),
  website: 'https://winonela.com',
  supportUrl: 'https://winonela.com/tutorials?tab=support',
  supportEmail: 'contact@winonela.com',
  privacyUrl: 'https://winonela.com/legal/privacy',
  libraryUrl: 'https://winonela.com/routines/index.json',
  singleEquipment: true,
  serverData: true,
  requireServerChoice: false,
  selfUpdates: false,
  iconVariants: false,
  routineLinksEnabled: false,
})

export const BRAND_DISABLED_MODULES = Object.freeze([
  'effort', 'plates', 'strength', 'videos', 'watch', 'checkin',
  'health', 'motivation', 'coach', 'integrations', 'community', 'seasonal',
])

// These surfaces stay unavailable until a confirmed Winonela destination exists.
export const BRAND_DISABLED_CARDS = Object.freeze([
  'hevy', 'strava', 'webdav', 'calendar', 'webhook', 'coach', 'mcp', 'opennutrition',
])
