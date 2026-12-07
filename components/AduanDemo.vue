<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { gsap } from 'gsap'
import { storeToRefs } from 'pinia'
import { ArrowRight, AudioLines, Check, Clock3, History, Keyboard, MapPin, Mic, Send, Square, SquarePen, Volume2, VolumeX } from 'lucide-vue-next'
import { Badge } from '~/components/ui/badge'
import { Button } from '~/components/ui/button'
import { Card } from '~/components/ui/card'
import { Separator } from '~/components/ui/separator'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '~/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs'
import { Textarea } from '~/components/ui/textarea'
import { useAduanDemo, type DemoMode, type DemoTicket } from '~/composables/useAduanDemo'
import { formatDemoDate, formatDemoUpdate } from '~/lib/demoTickets'
import { useAccessibilityStore } from '~/stores/accessibility'

const props = withDefaults(defineProps<{ initialMode?: DemoMode; reducedMotion?: boolean }>(), { initialMode: 'create' })
const { accessGranted, voiceEnabled } = storeToRefs(useAccessibilityStore())
const {
  mode, input, messages, tickets, error, voiceMessage, hasSpeechRecognition, isListening, isSpeaking,
  isPending, canConfirm, canLocate, canUseCoordinates, locating, lastReply,
  reset, send, chooseTicket, locateDevice, toggleListening, readLastReply, startVoiceMode, pauseVoiceMode, suspendVoicePlayback,
} = useAduanDemo(props.initialMode)

const phone = ref<HTMLElement | null>(null)
const scrollArea = ref<HTMLElement | null>(null)
const messageInput = ref<InstanceType<typeof Textarea> | null>(null)
const historyOpen = ref(false)
const accessHeading = ref<HTMLElement | null>(null)
const voiceControl = ref<InstanceType<typeof Button> | null>(null)
let messageMotion: gsap.MatchMedia | undefined
let messageTween: gsap.core.Tween | undefined
let systemAllowsMotion = false

onMounted(() => {
  messageMotion = gsap.matchMedia()
  messageMotion.add('(prefers-reduced-motion: no-preference)', () => {
    systemAllowsMotion = true
    return () => {
      systemAllowsMotion = false
      messageTween?.revert()
    }
  })
})
onBeforeUnmount(() => messageMotion?.revert())
watch(() => props.reducedMotion, reduce => {
  if (reduce) messageTween?.revert()
})

watch([() => messages.value.at(-1)?.id, isPending], ([latestId], [previousId]) => {
  const area = scrollArea.value
  if (!area) return
  const latest = area.querySelector<HTMLElement>('[data-latest]')
  area.scrollTop = latest && !isPending.value && latest.clientHeight > area.clientHeight
    ? latest.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop
    : area.scrollHeight

  if (latest && latestId !== previousId && systemAllowsMotion && !props.reducedMotion) {
    messageTween?.revert()
    messageTween = gsap.from(latest, {
      opacity: 0.45, y: 6, duration: 0.22, ease: 'power2.out', clearProps: 'opacity,transform',
    })
  }
}, { flush: 'post' })

function switchMode(nextMode: unknown) {
  if ((nextMode === 'create' || nextMode === 'track') && mode.value !== nextMode) reset(nextMode)
}

async function start(nextMode: DemoMode = 'create', useVoice = false) {
  switchMode(nextMode)
  if (!accessGranted.value) {
    accessHeading.value?.focus({ preventScroll: true })
    return
  }
  if (useVoice && !isListening.value) {
    toggleListening()
    return
  }
  await nextTick()
  if (matchMedia('(pointer: fine)').matches) {
    messageInput.value?.focus({ preventScroll: true })
  } else {
    phone.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true })
  }
}

async function chooseAccess(withVoice: boolean) {
  accessGranted.value = true
  if (withVoice) {
    startVoiceMode()
    await nextTick()
    voiceControl.value?.$el?.focus({ preventScroll: true })
  } else {
    await start(mode.value)
  }
}

function toggleVoiceMode() {
  if (voiceEnabled.value) pauseVoiceMode()
  else startVoiceMode()
}

function openTicket(ticket: DemoTicket) {
  switchMode('track')
  chooseTicket(ticket)
  historyOpen.value = false
}

function submit() { send() }

function sendAction(text: string) {
  scrollArea.value?.focus({ preventScroll: true })
  send(text)
}

function submitKey(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}

defineExpose({ start, suspendVoicePlayback })
</script>

<template>
  <div id="demo-phone" ref="phone" class="aduan-demo app-frame frame" data-ui="aduan-chat" role="region" aria-label="Asisten pengaduan aduan_netra">
    <div class="chat-header">
      <span class="chat-brand-icon" aria-hidden="true"><AudioLines :size="20" /></span>
      <div class="chat-brand">
        <strong>aduan_netra</strong>
        <span>Lontara Chat</span>
      </div>

      <Sheet v-if="accessGranted" v-model:open="historyOpen">
        <SheetTrigger as-child>
          <Button type="button" variant="ghost" size="icon" class="chat-tool" aria-label="Riwayat tiket" title="Riwayat tiket">
            <History aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent side="bottom" class="ticket-sheet">
          <SheetHeader>
            <SheetTitle>Riwayat tiket</SheetTitle>
            <SheetDescription>Pilih tiket untuk membuka progresnya di chat.</SheetDescription>
          </SheetHeader>
          <ul class="ticket-list">
            <li v-for="ticket in tickets" :key="ticket.id">
              <Button type="button" variant="outline" class="ticket-row" :disabled="isPending" @click="openTicket(ticket)">
                <span>
                  <strong>{{ ticket.title }}</strong>
                  <small v-if="ticket.sample">Contoh tiket</small>
                  <small>{{ ticket.id }} · {{ ticket.location }} · {{ formatDemoDate(ticket.reportedAt) }}</small>
                </span>
                <ArrowRight aria-hidden="true" />
              </Button>
            </li>
          </ul>
        </SheetContent>
      </Sheet>

      <Button v-if="accessGranted" type="button" variant="ghost" size="icon" class="chat-tool" aria-label="Percakapan baru" title="Percakapan baru" @click="reset()">
        <SquarePen aria-hidden="true" />
      </Button>
      <Button v-if="accessGranted" ref="voiceControl" type="button" variant="ghost" size="icon" class="chat-tool voice-mode-control"
        aria-label="Mode suara otomatis" :aria-pressed="voiceEnabled" :title="voiceEnabled ? 'Matikan mode suara' : 'Aktifkan mode suara'" @click="toggleVoiceMode">
        <Volume2 v-if="voiceEnabled" aria-hidden="true" /><VolumeX v-else aria-hidden="true" />
      </Button>
    </div>

    <Tabs v-if="accessGranted" :model-value="mode" class="chat-main" @update:model-value="switchMode">
      <div class="chat-toolbar">
        <TabsList class="chat-tabs" aria-label="Layanan pengaduan">
          <TabsTrigger value="create" class="chat-tab">Buat aduan</TabsTrigger>
          <TabsTrigger value="track" class="chat-tab">Cek progres</TabsTrigger>
        </TabsList>
        <p v-if="voiceEnabled && !hasSpeechRecognition" class="composer-feedback">Jawaban dibacakan otomatis. Ketik pesan untuk membalas.</p>
      </div>

      <TabsContent :value="mode" force-mount class="chat-panel">
        <div ref="scrollArea" class="chat-messages" role="log" tabindex="0" :aria-live="isSpeaking ? 'off' : 'polite'" aria-relevant="additions" aria-label="Percakapan dengan Lontara Chat">
          <div v-for="(message, index) in messages" :key="message.id" class="chat-message" :class="message.role" :data-latest="index === messages.length - 1 ? '' : null">
            <span class="chat-author">{{ message.role === 'user' ? 'Anda' : 'Asisten' }}</span>
            <p class="whitespace-pre-line">{{ message.text }}</p>

            <div v-if="message.choices" class="mt-3 grid gap-2">
              <Button v-for="ticket in message.choices" :key="ticket.id" type="button" variant="outline" class="chat-action chat-choice flex-col items-start gap-1 text-left" :disabled="isPending" @click="chooseTicket(ticket)">
                <span class="font-semibold">{{ ticket.title }}</span>
                <span class="line-clamp-2 text-sm">{{ ticket.description }}</span>
                <span class="text-xs">{{ ticket.location }}</span>
                <span class="text-xs">{{ ticket.sample ? 'Contoh tiket · ' : '' }}{{ ticket.id }} · {{ formatDemoDate(ticket.reportedAt) }}</span>
              </Button>
            </div>

            <Card v-if="message.ticket" class="chat-ticket">
              <p v-if="message.ticket.sample" class="mb-2 text-xs font-medium text-muted-foreground">Contoh tiket</p>
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="font-mono text-xs">{{ message.ticket.id }}</span>
                <Badge variant="secondary" class="ticket-status">{{ message.ticket.status }}</Badge>
              </div>
              <p class="mt-2 font-semibold">{{ message.ticket.title }}</p>
              <p class="ticket-location"><MapPin :size="15" aria-hidden="true" />{{ message.ticket.location }}</p>
              <p class="mt-2">{{ message.ticket.description }}</p>
              <dl class="mt-3 grid gap-2 text-sm">
                <div><dt class="font-semibold">{{ message.ticket.sample ? 'Pengampu' : 'Pengampu yang disarankan' }}</dt><dd>{{ message.ticket.agency }}</dd></div>
                <div><dt class="font-semibold">Pembaruan terakhir</dt><dd><time :datetime="message.ticket.updatedAt">{{ formatDemoUpdate(message.ticket.updatedAt) }}</time><br />{{ message.ticket.update }}</dd></div>
                <div><dt class="font-semibold">Langkah berikutnya</dt><dd>{{ message.ticket.nextStep ?? 'Belum ada jadwal lanjutan tercatat.' }}</dd></div>
                <div v-if="message.ticket.followUp"><dt class="font-semibold">Tanggapan warga</dt><dd>{{ message.ticket.followUp }}</dd></div>
              </dl>
              <Separator class="my-3" />
              <details>
                <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-medium"><History :size="16" aria-hidden="true" /> Lihat riwayat tindak lanjut</summary>
                <ol class="ticket-timeline">
                <li v-for="(step, index) in message.ticket.steps" :key="step.title" :class="{ 'is-done': step.done }">
                  <span class="ticket-step-icon" aria-hidden="true">
                    <Check v-if="step.done" :size="13" /><Clock3 v-else :size="13" />
                  </span>
                  <span><strong>{{ step.title }}</strong><small><time v-if="step.at" :datetime="step.at">{{ formatDemoUpdate(step.at) }} · </time>{{ step.detail }}</small></span>
                  <span v-if="index < message.ticket.steps.length - 1" class="ticket-step-line" aria-hidden="true" />
                </li>
                </ol>
              </details>
            </Card>
            <Button v-if="message.help" as-child variant="outline" class="chat-action mt-2">
              <a href="https://lontaraplus.go.id/" target="_blank" rel="noopener noreferrer">Buka Lontara+ resmi <span class="sr-only">(tab baru)</span></a>
            </Button>
          </div>

          <div v-if="messages.length === 1" class="chat-actions">
            <template v-if="mode === 'create'">
              <Button type="button" variant="outline" class="chat-action" @click="sendAction('Drainase depan rumah saya tersumbat. Mohon dilakukan perbaikan.')">Drainase tersumbat</Button>
              <Button type="button" variant="outline" class="chat-action" @click="sendAction('Ada jalan berlubang di sekitar rumah saya.')">Jalan berlubang</Button>
            </template>
            <template v-else>
              <Button type="button" variant="outline" class="chat-action" @click="sendAction('Cek aduan drainase saya')">Cari aduan drainase</Button>
              <Button type="button" variant="outline" class="chat-action" @click="sendAction('Bacakan perkembangan laporan terakhir saya')">Bacakan aduan terakhir</Button>
            </template>
            <Button type="button" variant="ghost" class="chat-action" @click="sendAction('Bantuan petugas')">Bantuan petugas</Button>
          </div>

          <div v-if="mode === 'track' && lastReply?.ticket && lastReply.readText" class="chat-actions">
            <Button type="button" variant="outline" class="chat-action" :disabled="isPending" @click="sendAction('Ya, bacakan riwayatnya')">Bacakan riwayat</Button>
            <Button v-if="lastReply.ticket.status === 'Selesai' && !lastReply.ticket.followUp" type="button" variant="outline" class="chat-action" :disabled="isPending" @click="sendAction('Masalahnya belum selesai')">Masalah belum selesai</Button>
          </div>
          <div v-if="canLocate || canUseCoordinates" class="chat-actions">
            <Button v-if="canLocate" type="button" variant="outline" class="chat-action" :disabled="locating" @click="locateDevice">Gunakan lokasi perangkat</Button>
            <template v-else>
              <Button type="button" class="chat-action" @click="sendAction('Gunakan lokasi ini')">Konfirmasi lokasi perangkat</Button>
              <Button type="button" variant="outline" class="chat-action" @click="sendAction('Sebutkan lokasi lain')">Sebutkan lokasi lain</Button>
            </template>
          </div>

          <div v-if="canConfirm" class="chat-actions">
            <Button type="button" class="chat-action" @click="sendAction('Simpan aduan')">Simpan aduan</Button>
            <Button type="button" variant="outline" class="chat-action" @click="sendAction('Ubah lokasi')">Ubah lokasi</Button>
            <Button type="button" variant="outline" class="chat-action" @click="sendAction('Batal')">Batal</Button>
          </div>

          <p v-if="isPending" class="chat-typing"><span aria-hidden="true">•••</span> Asisten sedang menyiapkan jawaban</p>
        </div>

        <form class="chat-composer" @submit.prevent="submit">
          <div class="composer-header">
            <label for="demo-message-input">{{ mode === 'create' ? 'Tulis pesan' : 'Cari tiket' }}</label>
            <Button type="button" variant="ghost" class="composer-read" :aria-pressed="isSpeaking" :disabled="isPending" @click="readLastReply">
              <Square v-if="isSpeaking" aria-hidden="true" /><Volume2 v-else aria-hidden="true" />
              {{ isSpeaking ? 'Hentikan suara' : mode === 'track' && lastReply?.ticket ? 'Bacakan progres' : 'Bacakan jawaban' }}
            </Button>
          </div>
          <div class="composer-input" :class="{ 'is-listening': isListening }">
            <Textarea id="demo-message-input" ref="messageInput" v-model="input" rows="1" maxlength="1200" class="composer-textarea shadow-none focus-visible:ring-0"
              :placeholder="mode === 'create' ? 'Ceritakan masalahnya…' : 'Masalah, lokasi, atau tanggal…'"
              :aria-invalid="Boolean(error)" :aria-describedby="error ? 'demo-error demo-privacy' : 'demo-privacy'" @keydown="submitKey" />
            <Button type="button" variant="ghost" size="icon" class="composer-tool" :class="{ 'bg-secondary': isListening }"
              :aria-label="isListening ? 'Selesai bicara' : 'Mulai bicara'" :aria-pressed="isListening" :disabled="isPending" @click="toggleListening">
              <Square v-if="isListening" aria-hidden="true" /><Mic v-else aria-hidden="true" />
            </Button>
            <Button type="submit" size="icon" class="composer-tool" aria-label="Kirim pesan" :disabled="isPending || !input.trim()">
              <Send aria-hidden="true" />
            </Button>
          </div>
          <p v-if="error" id="demo-error" class="composer-feedback text-destructive" role="alert">{{ error }}</p>
          <p v-if="voiceMessage" class="composer-feedback" role="status">{{ voiceMessage }}</p>
          <p id="demo-privacy" class="composer-feedback">Tiket tersimpan selama sesi ini. Ucapan dapat diproses oleh layanan browser.</p>
        </form>
      </TabsContent>
    </Tabs>
    <section v-else class="chat-access" aria-labelledby="chat-access-heading">
      <div class="chat-access-symbol" aria-hidden="true"><Volume2 :size="26" /></div>
      <h3 id="chat-access-heading" ref="accessHeading" tabindex="-1">Apakah Anda membutuhkan mode suara untuk akses tunanetra?</h3>
      <p>Asisten akan membacakan jawabannya dan menyalakan mikrofon saat giliran Anda. Gunakan ikon suara di pojok kanan atas untuk mematikannya.</p>
      <div class="chat-access-actions">
        <Button type="button" @click="chooseAccess(true)"><Volume2 aria-hidden="true" /> Ya, gunakan mode suara</Button>
        <Button type="button" variant="outline" @click="chooseAccess(false)"><Keyboard aria-hidden="true" /> Tidak, lanjutkan dengan teks</Button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.aduan-demo {
  --phone-radius: 2rem;
  display: flex;
  flex-direction: column;
  width: min(100%, 345px);
  aspect-ratio: 9 / 19.5;
  min-height: 610px;
  overflow: hidden;
  border: 6px solid var(--forest);
  border-radius: var(--phone-radius);
  background: hsl(var(--c-background));
  color: hsl(var(--c-foreground));
  box-shadow: 0 24px 75px -30px #153e2c80, 0 0 0 1px #759078;
}
.chat-header { display: flex; align-items: center; flex: none; gap: 7px; padding: 13px 12px; background: var(--forest); color: #fff; }
.chat-brand-icon { display: grid; flex: none; place-items: center; width: 36px; height: 36px; border-radius: .7rem; background: #2e5240; color: var(--lime); }
.chat-brand { flex: 1; min-width: 0; padding-left: 3px; line-height: 1.2; }
.chat-brand strong { display: block; font-size: 1rem; font-weight: 600; overflow-wrap: anywhere; }
.chat-brand span { display: block; margin-top: 3px; font-size: .73rem; color: #c8dec9; }
.chat-tool { flex: none; width: 44px; height: 44px; border-radius: .75rem; color: #e1efd8; }
.chat-tool:hover { background: #365947; color: #fff; }
.chat-tool:focus-visible { outline-color: var(--lime) !important; }
.voice-mode-control[aria-pressed='true'] { background: #365947; color: var(--lime); }
.voice-mode-control[aria-pressed='true']:hover { background: #476c57; }
.chat-access { display: grid; flex: 1; align-content: center; gap: 14px; padding: clamp(16px, 4vw, 28px); overflow: auto; }
.chat-access-symbol { display: grid; place-items: center; width: 48px; height: 48px; border-radius: .9rem; background: hsl(var(--c-secondary)); color: var(--forest); }
.chat-access h3 { font-size: 1.45rem; font-weight: 580; line-height: 1.2; letter-spacing: -.035em; }
.chat-access p { color: var(--muted); font-size: .92rem; }
.chat-access-actions { display: grid; gap: 9px; margin-top: 4px; }
.chat-access-actions button { min-height: 48px; height: auto; padding: 8px 12px; white-space: normal; text-align: left; }
.chat-main, .chat-panel { display: flex; flex: 1; min-height: 0; flex-direction: column; margin: 0; }
.chat-toolbar { flex: none; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.chat-toolbar .composer-feedback { margin: 8px 2px 0; }
.chat-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; height: auto; min-height: 48px; gap: 3px; border-radius: .9rem; }
.chat-tab { min-height: 44px; padding-inline: 3px; border-radius: .68rem; }
.chat-messages { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 18px 13px; scrollbar-color: #b7ccad transparent; scrollbar-width: thin; }
.chat-messages:focus-visible { outline-offset: -3px; }
.chat-message {
  width: fit-content;
  max-width: 95%;
  margin-bottom: 12px;
  padding: 11px 13px;
  border-radius: .95rem .95rem .95rem .28rem;
  background: #f0f5eb;
  font-size: .92rem;
  line-height: 1.56;
  overflow-wrap: anywhere;
}
.chat-message.user { max-width: 87%; margin-left: auto; border-radius: .95rem .95rem .28rem .95rem; background: hsl(var(--c-secondary)); }
.chat-author { display: block; margin-bottom: 4px; color: var(--muted); font-size: .75rem; font-weight: 600; }
.chat-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.chat-action { height: auto; min-height: 44px; max-width: 100%; padding: .5rem .8rem; border-radius: 100px; white-space: normal; box-shadow: none; }
.chat-action[data-variant='outline'] { background: transparent; }
.chat-choice { min-width: 0; border-radius: .8rem; overflow-wrap: anywhere; }
.chat-typing { display: flex; align-items: center; gap: .45rem; color: var(--muted); font-size: .78rem; }
.chat-typing span { color: #376448; letter-spacing: .12em; }
.chat-ticket { margin: 11px 0 1px; padding: 11px; border-radius: .8rem; box-shadow: none; }
.ticket-status { white-space: normal; font-weight: 550; }
.ticket-location { display: flex; align-items: flex-start; gap: .3rem; margin-top: .4rem; color: var(--muted); font-size: .84rem; }
.ticket-location svg { flex: none; margin-top: 2px; }
.ticket-timeline { display: grid; gap: .8rem; }
.ticket-timeline li { position: relative; display: flex; gap: .55rem; line-height: 1.38; }
.ticket-timeline strong, .ticket-timeline small { display: block; }
.ticket-timeline strong { font-size: .83rem; font-weight: 580; }
.ticket-timeline small { font-size: .77rem; color: var(--muted); }
.ticket-step-icon { z-index: 1; display: grid; flex: none; place-items: center; width: 21px; height: 21px; border: 1px solid var(--line); border-radius: 50%; background: hsl(var(--c-card)); }
.is-done .ticket-step-icon { background: hsl(var(--c-primary)); color: #fff; }
.ticket-step-line { position: absolute; left: 10px; top: 20px; bottom: -.8rem; width: 1px; background: var(--line); }
.ticket-sheet { width: min(100%, 530px); margin-inline: auto; max-height: 82dvh; overflow: auto; border-radius: 1.5rem 1.5rem 0 0; padding: 24px; }
.ticket-sheet :deep([role='heading']), .ticket-sheet :deep(h2) { padding-right: 36px; }
.ticket-list { display: grid; gap: 8px; margin-top: 20px; }
.ticket-row { display: flex; justify-content: space-between; width: 100%; height: auto; min-height: 61px; padding: 10px 12px; white-space: normal; text-align: left; box-shadow: none; }
.ticket-row strong, .ticket-row small { display: block; }
.ticket-row small { color: var(--muted); }
.chat-composer { flex: none; padding: 5px 10px 10px; border-top: 1px solid var(--line); background: hsl(var(--c-card)); }
.composer-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; column-gap: 5px; padding-left: 3px; }
.composer-header label { color: hsl(var(--c-foreground)); font-size: .85rem; font-weight: 580; }
.composer-read { min-height: 44px; padding-inline: .4rem; color: var(--muted); font-size: .79rem; }
.composer-input { display: flex; align-items: flex-end; gap: 3px; padding: 4px; border: 1px solid hsl(var(--c-input)); border-radius: 1rem; background: hsl(var(--c-background)); }
.composer-input:focus-within, .composer-input.is-listening { border-color: hsl(var(--c-ring)); box-shadow: 0 0 0 2px hsl(var(--c-ring) / 0.14); }
.composer-textarea { display: block; field-sizing: content; resize: none; width: 100%; min-width: 0; min-height: 44px; max-height: 95px; padding: 10px 5px; border: 0; background: transparent; font: inherit; font-size: 1rem; line-height: 1.45; }
.composer-textarea:focus-visible { outline: 2px solid hsl(var(--c-ring)) !important; outline-offset: -3px; }
.composer-tool { flex: none; width: 44px; height: 44px; border-radius: .75rem; box-shadow: none; }
.composer-feedback { margin: .35rem 3px 0; overflow-wrap: anywhere; color: var(--muted); font-size: .72rem; line-height: 1.42; }
.composer-feedback[role='alert'] { color: #a13123; }
@media (max-width: 767px) {
  .aduan-demo { width: min(100%, 360px); border-width: 5px; }
}
@media (max-width: 360px) {
  .chat-header, .chat-toolbar { padding-inline: 8px; }
  .chat-header { gap: 3px; }
  .chat-brand span { font-size: .66rem; }
  .chat-messages { padding-inline: 10px; }
}
</style>
