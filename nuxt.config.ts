export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  ssr: true,
  devtools: { enabled: false },
  modules: ['@nuxtjs/tailwindcss', '@pinia/nuxt'],
  components: [{ path: '~/components', ignore: ['**/index.ts'] }],
  css: ['@fontsource-variable/schibsted-grotesk', '~/assets/css/main.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'id', 'data-type': 'software', 'data-radius': 'soft', 'data-buttons': 'pill', 'data-motion': 'quiet' },
      title: 'aduan_netra — Pengaduan warga Makassar',
      script: [{ innerHTML: "document.documentElement.classList.add('m-enter');setTimeout(()=>document.documentElement.classList.add('m-enter-done'),700)" }],
      meta: [
        { name: 'description', content: 'aduan_netra membantu warga Makassar menyusun aduan melalui teks atau suara dan membuka riwayat tiket.' },
        { name: 'theme-color', content: '#11291f' },
        { name: 'page-type', content: 'software' },
        { name: 'site-kind', content: 'software' },
        { property: 'og:title', content: 'aduan_netra — Setiap suara punya tempat' },
        { property: 'og:description', content: 'Ceritakan masalah, periksa ringkasan aduan, dan cari tiket dalam satu percakapan.' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: '/share.jpg' },
        { property: 'og:image:alt', content: 'Pratinjau percakapan aduan_netra untuk warga Makassar' },
        { name: 'twitter:card', content: 'summary_large_image' }
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }, { rel: 'stylesheet', href: '/taste/motion.css' }]
    }
  },
  tailwindcss: { viewer: false },
  typescript: { strict: true },
  nitro: { prerender: { routes: ['/'] } }
})
