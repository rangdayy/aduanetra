<script setup lang="ts">
import { gsap } from 'gsap'
import { storeToRefs } from 'pinia'
import {
  Accessibility, ArrowDown, ArrowRight, ArrowUpRight, AudioLines, Check, CircleCheck,
  Contrast, FileCheck2, History, MapPin, Menu, Mic, Pause, Type, Volume2,
} from 'lucide-vue-next'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '~/components/ui/accordion'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Separator } from '~/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '~/components/ui/sheet'
import { Switch } from '~/components/ui/switch'
import type { DemoMode } from '~/composables/useAduanDemo'
import { useAccessibilityStore } from '~/stores/accessibility'

const links = [
  { id: 'coba-asisten', label: 'Chat' },
  { id: 'cara-kerja', label: 'Cara kerja' },
  { id: 'aksesibilitas', label: 'Aksesibilitas' },
]

const settings = [
  { key: 'highContrast', label: 'Kontras tinggi', description: 'Pertegas warna dan batas antarmuka.', icon: Contrast },
  { key: 'largeText', label: 'Teks lebih besar', description: 'Perbesar tulisan pada halaman dan chat.', icon: Type },
  { key: 'quietMotion', label: 'Kurangi gerakan', description: 'Tampilkan konten tanpa animasi.', icon: Pause },
] as const

const questions = [
  { id: 'pengiriman', question: 'Di mana saya bisa mengirim aduan resmi?', answer: 'Gunakan tautan Lontara+ untuk mengirim aduan resmi kepada Pemerintah Kota Makassar.' },
  { id: 'mikrofon', question: 'Bisakah saya mengetik saja?', answer: 'Bisa. Semua tahap aduan dapat dilakukan lewat chat. Jawaban asisten tersedia dalam teks dan dapat dibacakan jika browser mendukungnya.' },
  { id: 'riwayat', question: 'Berapa lama tiket tersimpan?', answer: 'Tiket yang Anda buat tersedia selama sesi ini. Catat nomor tiket dan ringkasannya sebelum memuat ulang halaman.' },
  { id: 'koreksi', question: 'Bagaimana cara mengoreksi aduan atau meminta bantuan?', answer: 'Katakan “Ubah alamat”, “Saya akan mengeja”, atau “Ulangi”. Anda juga dapat mengatakan “Bantuan petugas” untuk melihat cara melanjutkan melalui Lontara+ resmi.' },
]

const demo = ref<{ start: (mode?: DemoMode, voice?: boolean) => Promise<void>; suspendVoicePlayback: () => void } | null>(null)
const hero = ref<HTMLElement | null>(null)
const { preferences } = storeToRefs(useAccessibilityStore())
const menuOpen = ref(false)
const heroSpeaking = ref(false)
const voiceNotice = ref('')
const waveform = [8, 14, 20, 10, 17, 25, 15, 28, 17, 11, 21, 25, 13, 19, 10, 15, 8]
let heroMotion: gsap.MatchMedia | undefined
let menuDestination: string | undefined

function jumpTo(id: string, focus = false) {
  const target = document.getElementById(id)
  if (!target) return
  const reduce = preferences.value.quietMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' })
  if (focus) target.focus({ preventScroll: true })
}

function stopExample() {
  if (!heroSpeaking.value) return
  window.speechSynthesis?.cancel()
  heroSpeaking.value = false
}

function openDemo(mode: DemoMode = 'create', voice = false) {
  stopExample()
  jumpTo(matchMedia('(max-width: 767px)').matches ? 'demo-phone' : 'coba-asisten')
  void demo.value?.start(mode, voice)
}

function navigateFromMenu(id: string) {
  menuDestination = id
  menuOpen.value = false
}

function finishMenuNavigation(event: Event) {
  const destination = menuDestination
  menuDestination = undefined
  if (!destination) return
  event.preventDefault()
  if (destination === 'coba-asisten') openDemo()
  else jumpTo(destination, true)
}

function readExample() {
  voiceNotice.value = ''
  if (heroSpeaking.value) {
    stopExample()
    return
  }
  if (!('speechSynthesis' in window)) {
    voiceNotice.value = 'Pembacaan suara belum tersedia di browser ini.'
    return
  }
  demo.value?.suspendVoicePlayback()

  const speech = new SpeechSynthesisUtterance(
    'Drainase di depan rumah saya tersumbat. Saya bantu catat aduannya. Di mana lokasinya?',
  )
  speech.lang = 'id-ID'
  speech.rate = 0.95
  speech.voice = window.speechSynthesis.getVoices().find(item => item.lang.startsWith('id')) ?? null
  speech.onend = () => { heroSpeaking.value = false }
  speech.onerror = event => {
    heroSpeaking.value = false
    if (event.error !== 'interrupted' && event.error !== 'canceled') {
      voiceNotice.value = 'Contoh suara belum bisa diputar. Percakapan tersedia di layar.'
    }
  }
  window.speechSynthesis.cancel()
  heroSpeaking.value = true
  window.speechSynthesis.speak(speech)
}

function applyPreferences() {
  const html = document.documentElement
  html.classList.toggle('contrast-mode', preferences.value.highContrast)
  html.classList.toggle('large-text', preferences.value.largeText)
  html.dataset.motion = preferences.value.quietMotion ? 'off' : 'quiet'
  if (preferences.value.quietMotion) heroMotion?.revert()
}

watch(preferences, () => {
  applyPreferences()
  try {
    localStorage.setItem('aduan-netra-preferences', JSON.stringify(preferences.value))
  } catch { /* Preferences still apply for this visit. */ }
}, { deep: true })

onMounted(() => {
  try {
    const saved = JSON.parse(localStorage.getItem('aduan-netra-preferences') || '{}')
    for (const { key } of settings) preferences.value[key] = saved?.[key] === true
  } catch { /* Use the default preferences. */ }
  applyPreferences()

  const moment = document.createElement('script')
  moment.type = 'module'
  moment.src = '/taste/moments/moments.js'
  document.head.appendChild(moment)

  const section = hero.value
  if (!section) return
  if (preferences.value.quietMotion || matchMedia('(prefers-reduced-motion: reduce)').matches || section.getBoundingClientRect().bottom <= 0) {
    section.classList.add('is-entered')
    return
  }
  heroMotion = gsap.matchMedia(section)
  heroMotion.add('(prefers-reduced-motion: no-preference)', () => {
    if (section.classList.contains('is-entered')) return
    section.classList.add('is-entering')
    const finish = () => {
      section.style.removeProperty('--mesh-opacity')
      section.classList.remove('is-entering')
      section.classList.add('is-entered')
    }
    gsap.timeline({ defaults: { ease: 'power2.out', clearProps: 'opacity,transform' }, onComplete: finish })
      .from(section, { '--mesh-opacity': 0.1, duration: 1.05 }, 0)
      .from('.hero__c > *', { y: 12, opacity: 0.4, duration: 0.48, stagger: 0.07 }, 0)
      .from('.hero-visual', { y: 18, opacity: 0.6, duration: 0.72 }, 0.12)
    return finish
  })
})

onBeforeUnmount(() => {
  heroMotion?.revert()
  stopExample()
})
</script>

<template>
  <!-- Software · centred hero · forest/lime mesh · letters-assemble on the closing statement. -->
  <header class="nav nav-centre site-header">
    <div class="wrap nav__bar">
      <a class="skip-link" href="#main-content">Lewati ke konten utama</a>
      <a class="brand nav__logo" href="#beranda" aria-label="aduan_netra, beranda">
        <span class="brand-mark" aria-hidden="true"><AudioLines :size="22" :stroke-width="2.25" /></span>
        <span>aduan<span class="brand-accent">_</span>netra</span>
      </a>

      <nav class="desktop-nav" aria-label="Navigasi utama">
        <a v-for="link in links" :key="link.id" class="nav-link" :href="'#' + link.id">{{ link.label }}</a>
      </nav>
      <Button as-child class="btn btn--primary site-button nav-action">
        <a href="#coba-asisten" @click.prevent="openDemo()">Buat aduan <ArrowUpRight aria-hidden="true" /></a>
      </Button>

      <Sheet v-model:open="menuOpen">
        <SheetTrigger as-child>
          <Button type="button" variant="ghost" size="icon" class="menu-toggle" aria-label="Buka navigasi">
            <Menu aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" class="nav-sheet" @close-auto-focus="finishMenuNavigation">
          <SheetHeader>
            <SheetTitle>Navigasi</SheetTitle>
            <SheetDescription class="sr-only">Bagian halaman aduan_netra.</SheetDescription>
          </SheetHeader>
          <nav class="sheet-links" aria-label="Navigasi seluler">
            <a v-for="link in links" :key="link.id" :href="'#' + link.id" @click.prevent="navigateFromMenu(link.id)">
              {{ link.label }} <ArrowUpRight :size="18" aria-hidden="true" />
            </a>
          </nav>
          <Button as-child class="btn btn--primary site-button mt-8 w-full">
            <a href="#coba-asisten" @click.prevent="navigateFromMenu('coba-asisten')">Coba buat aduan <ArrowUpRight aria-hidden="true" /></a>
          </Button>
        </SheetContent>
      </Sheet>
    </div>
  </header>

  <main id="main-content" tabindex="-1">
    <section id="beranda" ref="hero" class="hero hero--centred" data-enter aria-labelledby="hero-heading">
      <div class="wrap hero-layout">
        <div class="hero-text">
          <div class="hero__c">
            <p class="hero-location">Kota Makassar</p>
            <h1 id="hero-heading">Pengaduan Warga Makassar.</h1>
            <p class="hero__lead">Pengaduan dalam satu percakapan. Ceritakan masalah lewat teks atau suara, ai mengirimkan aduan, lalu cek progres tiketnya.</p>
            <div class="hero-actions">
              <Button as-child class="btn btn--primary site-button">
                <a href="#coba-asisten" @click.prevent="openDemo()">Buat aduan <ArrowUpRight aria-hidden="true" /></a>
              </Button>
              <Button as-child variant="outline" class="btn btn--secondary site-button">
                <a href="#cara-kerja">Lihat cara kerja <ArrowDown aria-hidden="true" /></a>
              </Button>
            </div>
          </div>

          <div class="hero-visual hero__window frame" data-enter-media data-visual>
            <Card class="voice-preview app-frame" data-ui="voice-preview">
              <div class="preview-head">
                <span class="product-mark" aria-hidden="true"><AudioLines :size="21" /></span>
                <p>Contoh percakapan</p>
                <Button type="button" variant="ghost" size="icon" class="preview-audio size-11 rounded-full" :aria-label="heroSpeaking ? 'Hentikan contoh suara' : 'Dengarkan contoh suara'" :aria-pressed="heroSpeaking" @click="readExample">
                  <Pause v-if="heroSpeaking" aria-hidden="true" />
                  <Volume2 v-else aria-hidden="true" />
                </Button>
              </div>
              <div class="preview-conversation">
                <div class="preview-message preview-message--user">
                  <div class="preview-voice">
                    <Mic :size="15" aria-hidden="true" />
                    <span class="preview-wave" :class="{ 'is-speaking': heroSpeaking }" aria-hidden="true">
                      <i v-for="(height, index) in waveform" :key="index" :style="{ '--bar': height + 'px', '--delay': index * 55 + 'ms' }" />
                    </span>
                    <span>Pesan suara</span>
                  </div>
                  <p>Drainase di depan rumah saya tersumbat.</p>
                </div>
                <div class="preview-message preview-message--assistant">
                  <p>Saya bantu catat aduannya. <strong>Di mana lokasinya?</strong></p>
                  <Badge variant="secondary" class="rounded-full font-medium">Drainase</Badge>
                </div>
              </div>
              <p v-if="voiceNotice" class="preview-notice" role="status">{{ voiceNotice }}</p>
            </Card>
          </div>
        </div>
      </div>
    </section>

    <section id="coba-asisten" class="section demo-section" style="--h: 1" tabindex="-1" aria-labelledby="demo-heading">
      <div class="wrap demo-layout">
        <div class="section-copy">
          <h2 id="demo-heading">Chat pengaduan</h2>
          <p class="section-lead">Ceritakan masalah yang Anda temui lewat teks atau suara. Asisten akan menanyakan lokasi dan membantu menyusun ringkasan aduan Anda.</p>
          <Button variant="outline" class="btn btn--secondary site-button demo-voice-action" @click="openDemo('create', true)">
            <Mic aria-hidden="true" /> Gunakan suara
          </Button>
        </div>
        <div class="demo-stage">
          <AduanDemo ref="demo" :reduced-motion="preferences.quietMotion" />
        </div>
      </div>
    </section>

    <section id="cara-kerja" class="section workflow-section" style="--h: 1" tabindex="-1" aria-labelledby="steps-heading">
      <div class="wrap">
        <div class="section-intro">
          <h2 id="steps-heading">Alur pengaduan</h2>
          <p class="section-lead">Aduan dimulai dari cerita Anda. Setelah memeriksa ringkasannya, catat nomor tiket agar mudah ditemukan kembali.</p>
        </div>
        <ol class="workflow-grid">
          <li>
            <Card class="workflow-card">
              <div class="workflow-visual workflow-visual--voice panel" data-ui="voice-workflow" aria-hidden="true">
                <span class="workflow-symbol"><Mic :size="25" /></span>
                <div class="workflow-wave"><i v-for="(height, index) in waveform" :key="index" :style="{ '--bar': height + 'px' }" /></div>
                <span>Chat atau suara</span>
              </div>
              <CardHeader>
                <CardTitle class="workflow-title">Cerita dan lokasi</CardTitle>
                <CardDescription class="workflow-description">Sebutkan apa yang terjadi dan di mana lokasinya. Nama jalan atau patokan sekitar membantu.</CardDescription>
              </CardHeader>
            </Card>
          </li>
          <li>
            <Card class="workflow-card">
              <div class="workflow-visual panel" data-ui="summary-workflow" aria-hidden="true">
                <div class="workflow-fragment">
                  <p><FileCheck2 :size="18" /> Ringkasan aduan</p>
                  <Separator />
                  <div class="fragment-details"><span>Drainase tersumbat</span><span><MapPin :size="14" /> Panakkukang</span></div>
                  <Badge variant="secondary" class="w-fit font-medium"><Check :size="13" /> Dinas PU</Badge>
                </div>
              </div>
              <CardHeader>
                <CardTitle class="workflow-title">Ringkasan aduan</CardTitle>
                <CardDescription class="workflow-description">Periksa lokasi dan dinas yang disarankan. Perbaiki alamat jika perlu, lalu simpan ringkasannya sebagai tiket.</CardDescription>
              </CardHeader>
            </Card>
          </li>
          <li>
            <Card class="workflow-card">
              <div class="workflow-visual panel" data-ui="tracking-workflow" aria-hidden="true">
                <div class="workflow-fragment workflow-fragment--track">
                  <p><History :size="18" /> Progres tiket</p>
                  <Separator />
                  <span><CircleCheck :size="17" /> Ringkasan diperiksa</span>
                  <span><CircleCheck :size="17" /> Aduan tersimpan</span>
                  <span><span class="status-dot" /> Tiket tersedia di riwayat</span>
                </div>
              </div>
              <CardHeader>
                <CardTitle class="workflow-title">Progres tiket</CardTitle>
              <CardDescription class="workflow-description">Cari berdasarkan masalah, lokasi, tanggal pelaporan, atau nomor tiket. Buka riwayat untuk melihat status dan pembaruan terakhir.</CardDescription>
              </CardHeader>
            </Card>
          </li>
        </ol>
        <div class="workflow-footer">
          <Button variant="outline" class="btn btn--secondary site-button" @click="openDemo('track')">Cek progres <ArrowRight aria-hidden="true" /></Button>
        </div>
      </div>
    </section>

    <section id="aksesibilitas" class="section access-section" style="--h: 1" tabindex="-1" aria-labelledby="access-heading">
      <div class="wrap access-layout">
        <div class="section-copy">
          <h2 id="access-heading">Pengaturan aksesibilitas</h2>
          <p class="section-lead">Gunakan chat dengan keyboard, bacakan jawaban, atau sesuaikan tampilan agar lebih nyaman dibaca.</p>
          <Card class="settings-card card" data-ui="accessibility-settings">
            <CardHeader class="settings-head">
              <span class="product-mark" aria-hidden="true"><Accessibility :size="23" /></span>
              <div>
                <CardTitle>Preferensi aksesibilitas</CardTitle>
                <CardDescription>Tersimpan di browser ini.</CardDescription>
              </div>
            </CardHeader>
            <CardContent class="settings-content">
              <div v-for="setting in settings" :key="setting.key" class="setting-row">
                <component :is="setting.icon" :size="21" aria-hidden="true" />
                <div>
                  <label :for="'setting-' + setting.key">{{ setting.label }}</label>
                  <p :id="'setting-description-' + setting.key">{{ setting.description }}</p>
                </div>
                <Switch :id="'setting-' + setting.key" v-model:checked="preferences[setting.key]" :aria-describedby="'setting-description-' + setting.key" />
              </div>
            </CardContent>
          </Card>
        </div>
        <div class="faq">
          <h3>FAQ aduan</h3>
          <Accordion type="single" collapsible>
            <AccordionItem v-for="item in questions" :key="item.id" :value="item.id">
              <AccordionTrigger header-as="h4" class="faq-trigger">{{ item.question }}</AccordionTrigger>
              <AccordionContent class="faq-answer">{{ item.answer }}</AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </div>
    </section>

  </main>

  <footer class="closing site-footer" data-moment="letters-assemble" data-moment-opts='{"spread":0.6}' aria-labelledby="closing-heading">
    <div class="wrap footer-wrap">
      <div class="closing-layout">
        <h2 id="closing-heading" class="mo-la__type">Setiap suara punya tempat.</h2>
        <div class="closing-action">
          <p>Coba sampaikan masalah di sekitar Anda dengan teks atau suara.</p>
          <Button as-child class="btn btn--primary site-button">
            <a href="#coba-asisten" @click.prevent="openDemo()">Buat aduan <ArrowUpRight aria-hidden="true" /></a>
          </Button>
        </div>
      </div>
      <div class="footer-content">
        <a class="brand" href="#beranda" aria-label="aduan_netra, kembali ke beranda">
          <span class="brand-mark" aria-hidden="true"><AudioLines :size="22" :stroke-width="2.25" /></span>
          <span>aduan<span class="brand-accent">_</span>netra</span>
        </a>
        <p>Asisten pengaduan warga Makassar</p>
        <a class="official-link" href="https://lontaraplus.go.id/" target="_blank" rel="noopener noreferrer">
          Buka Lontara+ resmi <ArrowUpRight :size="16" aria-hidden="true" /><span class="sr-only"> (tab baru)</span>
        </a>
      </div>
    </div>
  </footer>
</template>
