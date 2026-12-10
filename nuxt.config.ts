// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],

  devtools: { enabled: true },

  app: {
    head: {
      title: 'Wichteln',
      htmlAttrs: { lang: 'de' },
      // without JavaScript nothing will mark the page ready: show it straight away
      noscript: [{ innerHTML: '<style>.scene { opacity: 1; animation: none } .loader { display: none }</style>' }],
      meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }],
      link: [
        { rel: 'icon', type: 'image/png', href: '/images/pixel/favicon.png' },
        { rel: 'preload', as: 'font', type: 'font/woff2', href: '/fonts/departure-mono.woff2', crossorigin: '' }
      ]
    }
  },

  css: [
    '~/assets/css/main.css'
  ],

  // No framing (clickjacking on admin), no MIME sniffing, no referrer (personal links live in the URL).
  // HTTPS and HSTS come from the reverse proxy.
  routeRules: {
    '/**': {
      headers: {
        'Content-Security-Policy': 'frame-ancestors \'none\'; base-uri \'self\'; form-action \'self\'; object-src \'none\'',
        'X-Frame-Options': 'DENY',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer'
      }
    }
  },

  compatibilityDate: '2026-06-30',

  // Extra hostnames the dev server answers to (e.g. a tunnel for testing on a phone), comma-separated.
  vite: {
    server: {
      allowedHosts: process.env.DEV_ALLOWED_HOSTS?.split(',').map(host => host.trim()).filter(Boolean)
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  }
})
