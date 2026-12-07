import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { createDemoTickets, drainageWords, findDemoTickets, formatDemoDate, formatDemoUpdate, normalise, type DemoTicket } from '../lib/demoTickets'
import { useAccessibilityStore } from '../stores/accessibility'

export type { DemoTicket } from '../lib/demoTickets'

export type DemoMode = 'create' | 'track'

export interface DemoMessage {
  id: number
  role: 'assistant' | 'user'
  text: string
  readText?: string
  ticket?: DemoTicket
  choices?: DemoTicket[]
  help?: boolean
}

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

export function useAduanDemo(initialMode: DemoMode = 'create') {
  const { voiceEnabled } = storeToRefs(useAccessibilityStore())
  const mode = ref<DemoMode>(initialMode)
  const input = ref('')
  const messages = ref<DemoMessage[]>([])
  const tickets = ref<DemoTicket[]>(createDemoTickets())
  const stage = ref<'describe' | 'edit-description' | 'location' | 'device-location' | 'confirm' | 'done'>('describe')
  const locating = ref(false)
  const draft = ref({ description: '', location: '', category: '', agency: '', title: '' })
  const error = ref('')
  const voiceMessage = ref('')
  const isListening = ref(false)
  const isSpeaking = ref(false)
  const isPending = ref(false)
  const hasSpeechRecognition = ref(false)
  const hasSpeechSynthesis = ref(false)
  let nextMessage = 0
  let nextTicket = 125
  let recognition: Recognition | null = null
  let audio: SpeechSynthesisUtterance | null = null
  let voiceCue: AudioContext | undefined
  let recording = false
  let candidates: DemoTicket[] = []
  let selected: DemoTicket | undefined
  let submitted: DemoTicket | undefined
  let pendingCoordinates = ''
  let locationRequest = 0
  let replyTimer: ReturnType<typeof setTimeout> | undefined
  let listenTimer: ReturnType<typeof setTimeout> | undefined
  let emptyTurns = 0
  let autoListen = false

  const addMessage = (message: Omit<DemoMessage, 'id'>) => messages.value.push({ ...message, id: ++nextMessage })
  const assistant = (text: string, rest: Partial<DemoMessage> = {}) => addMessage({ role: 'assistant', text, ...rest })

  function stopSpeaking() {
    audio = null
    if (import.meta.client && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    isSpeaking.value = false
  }

  function stopListening() {
    clearTimeout(listenTimer)
    if (recognition) {
      recognition.onstart = null
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      recognition.abort()
    }
    recognition = null
    endRecording()
    isListening.value = false
  }

  function reset(nextMode: DemoMode = mode.value) {
    clearTimeout(replyTimer)
    clearTimeout(listenTimer)
    emptyTurns = 0
    isPending.value = false
    stopListening()
    stopSpeaking()
    mode.value = nextMode
    input.value = ''
    error.value = ''
    voiceMessage.value = ''
    stage.value = 'describe'
    locationRequest++
    locating.value = false
    pendingCoordinates = ''
    candidates = []
    selected = undefined
    submitted = undefined
    draft.value = { description: '', location: '', category: '', agency: '', title: '' }
    messages.value = []
    assistant(nextMode === 'create'
      ? 'Halo, saya Lontara Chat. Apa masalah yang ingin Anda laporkan?'
      : 'Aduan mana yang ingin Anda periksa? Sebutkan masalah, lokasi, tanggal pelaporan, atau nomor tiket.')
  }

  const lastReply = computed(() => [...messages.value].reverse().find(message => message.role === 'assistant'))
  watch(lastReply, reply => {
    if (import.meta.client && voiceEnabled.value && reply && !isPending.value && !document.hidden) {
      speak(reply.readText ?? reply.text)
    }
  })
  watch(voiceEnabled, enabled => {
    if (!import.meta.client) return
    if (!enabled) {
      suspendVoicePlayback()
      return
    }
    if (!hasSpeechSynthesis.value) {
      voiceEnabled.value = false
      voiceMessage.value = 'Pembacaan suara belum tersedia di browser ini. Anda tetap dapat menggunakan chat teks.'
      return
    }
    prepareVoiceCue()
    emptyTurns = 0
    autoListen = hasSpeechRecognition.value
    if (!isPending.value && lastReply.value && !document.hidden) speak(lastReply.value.readText ?? lastReply.value.text)
  }, { flush: 'sync' })
  const canConfirm = computed(() => !isPending.value && mode.value === 'create' && stage.value === 'confirm')
  const canLocate = computed(() => !isPending.value && mode.value === 'create' && stage.value === 'location')
  const canUseCoordinates = computed(() => !isPending.value && mode.value === 'create' && stage.value === 'device-location')

  function queueReply(respond: () => void) {
    isPending.value = true
    replyTimer = setTimeout(() => {
      respond()
      isPending.value = false
    }, 450)
  }

  function showTicket(ticket: DemoTicket) {
    candidates = []
    selected = ticket
    const label = ticket.sample ? 'Contoh tiket' : 'Tiket'
    const agencyLabel = ticket.sample ? 'Pengampu' : 'Pengampu yang disarankan'
    const readText = `${label} ${ticket.id} untuk ${ticket.description} Lokasi ${ticket.location}. Status ${ticket.status.toLowerCase()}. ${agencyLabel} ${ticket.agency}. Pembaruan terakhir ${formatDemoUpdate(ticket.updatedAt)}. ${ticket.update} ${ticket.nextStep ?? 'Belum ada jadwal lanjutan tercatat.'} Mau saya bacakan riwayatnya?`
    assistant('Saya menemukan aduannya. Mau saya bacakan riwayatnya?', { readText, ticket: { ...ticket } })
  }

  function searchTickets(text: string) {
    selected = undefined
    const found = findDemoTickets(tickets.value, text)
    const refined = found.filter(ticket => candidates.includes(ticket))
    const matches = refined.length ? refined : found
    if (matches.length === 1) {
      showTicket(matches[0]!)
      return
    }
    if (!matches.length) {
      const hasDate = /\b(?:tanggal|kemarin|bulan lalu|hari ini)\b/.test(normalise(text))
      assistant(`Belum ada aduan yang cocok. ${hasDate ? 'Di mana lokasi masalahnya?' : 'Kira-kira kapan Anda melaporkannya?'}`)
      return
    }
    candidates = matches
    const choices = matches.slice(0, 4)
    const summary = `Ada ${matches.length} aduan yang cocok.`
    const question = 'Aduan di lokasi mana yang Anda maksud?'
    const details = choices.map(ticket => `${ticket.title} di ${ticket.location}, dilaporkan ${formatDemoDate(ticket.reportedAt)}.`).join(' ')
    assistant(`${summary} ${question}`, { choices, readText: `${summary} ${details} ${question}` })
  }

  function recap() {
    stage.value = 'confirm'
    assistant(`Saya rangkum: ${draft.value.description} Lokasi: ${draft.value.location}. Kategori: ${draft.value.category}. Pengampu yang disarankan: ${draft.value.agency}. Sudah sesuai? Pilih “Simpan aduan”, “Ubah lokasi”, atau “Batal”.`)
  }

  function classify(text: string) {
    const query = normalise(text)
    const drainage = drainageWords.test(query)
    const road = /\b(?:jalan berlubang|jalan rusak|aspal|lubang jalan)\b/.test(query)
    const waste = /\b(?:sampah|kebersihan)\b/.test(query)
    if ([drainage, road, waste].filter(Boolean).length > 1) return { category: 'Perlu verifikasi', agency: 'Petugas verifikasi', title: 'Pengaduan lingkungan' }
    if (drainage) return { category: 'Infrastruktur · Drainase', agency: 'Dinas Pekerjaan Umum', title: 'Drainase tersumbat' }
    if (road) return { category: 'Infrastruktur · Jalan', agency: 'Dinas Pekerjaan Umum', title: 'Kondisi jalan' }
    if (waste) return { category: 'Kebersihan lingkungan', agency: 'Petugas verifikasi', title: 'Kebersihan lingkungan' }
    return { category: 'Layanan publik', agency: 'Petugas verifikasi', title: 'Pengaduan lingkungan' }
  }

  function send(value: string = input.value) {
    if (isPending.value) return
    const text = value.trim().slice(0, 1200)
    if (!text) { error.value = 'Tulis pesan atau gunakan mikrofon terlebih dahulu.'; return }
    locationRequest++
    locating.value = false
    error.value = ''
    input.value = ''
    stopSpeaking()
    stopListening()
    addMessage({ role: 'user', text })
    queueReply(() => replyTo(text))
  }

  function replyTo(text: string) {
    const query = normalise(text)
    if (/^(?:(?:hentikan|stop) (?:suara|pembacaan)|(?:jeda|matikan) (?:mode )?suara)$/.test(query)) {
      pauseVoiceMode()
      assistant('Pembacaan dihentikan.')
      return
    }
    const asksForTracking = /\b(?:cek|periksa|lihat|bagaimana) (?:progres |progress |status |perkembangan )?(?:aduan|pengaduan|laporan|tiket)\b/.test(query)
      || /\b(?:progres|perkembangan|status) (?:aduan|pengaduan|laporan|tiket)\b/.test(query)
      || (/\b(?:aduan|pengaduan|laporan)\b/.test(query) && /\b(?:sudah ditangani|sudah selesai)\b/.test(query))
    if (mode.value === 'create' && asksForTracking) {
      mode.value = 'track'
      trackReply(text, query)
      return
    }
    if (/^(?:minta |saya perlu )?bantuan petugas\b/.test(query)) {
      const context = selected ? `Siapkan nomor tiket ${selected.id}.` : draft.value.description ? 'Siapkan ringkasan masalah dan lokasi yang sedang Anda isi.' : 'Siapkan ringkasan masalah dan lokasi.'
      assistant(`${context} Untuk bantuan petugas, buka Lontara+.`, { help: true })
      return
    }
    if (/^(?:ulangi|ulang)(?: pertanyaan| jawaban)?$/.test(query)) {
      const reply = lastReply.value
      if (reply) assistant(reply.text, { readText: reply.readText, ticket: reply.ticket, choices: reply.choices, help: reply.help })
      return
    }
    if (mode.value === 'track') { trackReply(text, query); return }
    if (/^(batal|batalkan|mulai lagi)\b/.test(query)) {
      stage.value = 'describe'
      draft.value = { description: '', location: '', category: '', agency: '', title: '' }
      submitted = undefined
      assistant('Draf dibatalkan. Silakan ceritakan aduan baru ketika Anda siap.')
      return
    }
    const confirmsSave = /^(?:ya )?(?:simpan(?:kan)?|kirim(?:kan)?)(?: (?:aduan|laporan))?(?: simulasi)?$/.test(query)
    if (stage.value === 'done' && confirmsSave && submitted) {
      assistant(`Aduan ini sudah tersimpan sebagai tiket ${submitted.id}.`, { ticket: submitted })
      return
    }
    if (stage.value === 'device-location') {
      stage.value = 'location'
      if (/^(?:ya|ya gunakan|gunakan lokasi ini|konfirmasi lokasi perangkat)$/.test(query)) {
        draft.value.location = pendingCoordinates
        pendingCoordinates = ''
        recap()
        return
      }
      pendingCoordinates = ''
      if (query === 'sebutkan lokasi lain') {
        assistant('Di mana lokasi masalahnya? Sebutkan nama jalan atau patokan.')
        return
      }
    }
    if (stage.value !== 'done' && /^(?:saya akan )?mengeja(?: alamat| lokasi)?$/.test(query)) {
      if (draft.value.description) stage.value = 'location'
      assistant(draft.value.description ? 'Silakan eja nama jalan atau patokan dalam satu pesan, misalnya “Jalan C O N T O H”.' : 'Silakan eja bagian yang ingin Anda catat.')
      return
    }
    if (stage.value !== 'done' && /^ubah (lokasi|alamat)/.test(query) && draft.value.description) {
      stage.value = 'location'
      assistant('Baik, sebutkan lokasi yang benar. Nama jalan, kelurahan, atau patokan terdekat akan membantu.')
      return
    }
    if (stage.value !== 'done' && /^ubah (aduan|cerita|laporan|masalah)/.test(query)) {
      stage.value = 'edit-description'
      assistant('Silakan ceritakan ulang masalahnya. Saya akan menyiapkan ringkasan baru.')
      return
    }
    if (stage.value === 'confirm') {
      if (confirmsSave) {
        const now = new Date().toISOString()
        const ticket: DemoTicket = {
          id: `ADU-${String(nextTicket++).padStart(4, '0')}`,
          ...draft.value,
          status: 'Tersimpan',
          reportedAt: now,
          updatedAt: now,
          update: 'Ringkasan telah dikonfirmasi dan tersimpan selama sesi ini.',
          nextStep: 'Untuk mengirim aduan resmi, lanjutkan melalui Lontara+.',
          steps: [
            { title: 'Aduan tersimpan', detail: 'Ringkasan telah Anda konfirmasi.', done: true, at: now },
            { title: 'Pengampu yang disarankan', detail: draft.value.agency, done: true, at: now },
          ],
        }
        tickets.value.unshift(ticket)
        submitted = ticket
        stage.value = 'done'
        assistant(`Aduan tersimpan dengan nomor tiket ${ticket.id}. Anda dapat membukanya dari “Cek progres”.`, { ticket })
      } else assistant('Ringkasan sudah siap. Pilih “Simpan aduan”, “Ubah lokasi”, atau “Batal”.')
      return
    }
    if (stage.value === 'location') {
      if (text.length < 8 || /^(di sini|disini|depan rumah( saya)?|rumah saya|di rumah)$/.test(query)) {
        assistant('Lokasinya perlu sedikit lebih jelas. Sebutkan nama jalan, kelurahan, atau patokan di dekat lokasi aduan.')
        return
      }
      draft.value.location = text.replace(/^di\s+/i, '').replace(/(?<!\p{L})(?:\p{L}[-\s]+){2,}\p{L}(?!\p{L})/gu, letters => letters.replace(/[-\s]+/g, ''))
      recap()
      return
    }
    if (/^(halo|hai|selamat (pagi|siang|sore|malam)|saya ingin (mengadu|membuat aduan))$/.test(query)) {
      assistant('Silakan ceritakan masalah yang ingin Anda laporkan, misalnya drainase tersumbat atau jalan berlubang.')
      return
    }
    submitted = undefined
    const statedLocation = text.match(/(?:\b(?:di|lokasi|alamat)\s+|[,;]\s*)((?:jalan|jl\.?|kelurahan|kecamatan)\s+[^.!?]+)/i)?.[1]
    const location = stage.value === 'edit-description' ? draft.value.location : statedLocation ?? ''
    draft.value = { description: text, location, ...classify(text) }
    if (location) recap()
    else {
      stage.value = 'location'
      assistant('Saya bantu catat aduannya. Di mana lokasi masalah tersebut? Sebutkan nama jalan, kelurahan, atau patokan terdekat.')
    }
  }

  function trackReply(text: string, query: string) {
    const asksRead = /\b(?:baca|bacakan|dibacakan)\b/.test(query)
    if (selected && /^(?:ya )?(?:(?:tolong )?bacakan(?: riwayat(?:nya| lengkapnya)?| progresnya)?|baca riwayat(?: lengkapnya)?)$/.test(query)) {
      const history = selected.steps.filter(step => step.done)
        .map(step => `${step.at ? `${formatDemoDate(step.at)}. ` : ''}${step.title}. ${step.detail}`)
        .join(' ')
      const label = selected.sample ? 'Riwayat contoh tiket' : 'Riwayat tiket'
      const reply = `${label} ${selected.id}. ${history} ${selected.nextStep ?? 'Belum ada jadwal lanjutan tercatat.'}`
      assistant(reply)
      if (!voiceEnabled.value) speak(reply)
      return
    }
    if (/\b(?:masalah(?:nya)? belum selesai|masalah(?:nya)? masih terjadi)\b/.test(query)) {
      if (!selected) { assistant('Aduan mana yang masih bermasalah? Sebutkan lokasi atau nomor tiketnya.'); return }
      if (selected.status !== 'Selesai') { assistant(`Tiket ${selected.id} berstatus ${selected.status.toLowerCase()}. Status terakhir tercatat ${formatDemoUpdate(selected.updatedAt)}.`); return }
      selected.followUp = 'Warga menyampaikan bahwa masalah masih terjadi.'
      assistant(`Tanggapan tersimpan pada tiket ${selected.id}. Untuk menyampaikannya kepada petugas, gunakan Lontara+.`, { ticket: { ...selected }, help: true })
      return
    }
    searchTickets(text)
    if (asksRead && !voiceEnabled.value && lastReply.value) speak(lastReply.value.readText ?? lastReply.value.text)
  }

  function locateDevice() {
    if (!canLocate.value || locating.value) return
    if (!navigator.geolocation) {
      voiceMessage.value = 'Lokasi perangkat tidak tersedia. Sebutkan nama jalan atau patokan.'
      return
    }
    locating.value = true
    voiceMessage.value = 'Sedang meminta lokasi perangkat.'
    const request = ++locationRequest
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (request !== locationRequest) return
      locating.value = false
      voiceMessage.value = ''
      pendingCoordinates = `Titik perangkat ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
      stage.value = 'device-location'
      assistant(`Perangkat menemukan titik dengan perkiraan ketelitian ${Math.round(coords.accuracy)} meter. Apakah titik ini lokasi masalah?`)
    }, () => {
      if (request !== locationRequest) return
      locating.value = false
      voiceMessage.value = 'Lokasi perangkat belum tersedia. Sebutkan nama jalan atau patokan.'
    }, { timeout: 8000 })
  }

  function chooseTicket(ticket: DemoTicket) {
    if (isPending.value) return
    const currentTicket = tickets.value.find(item => item.id === ticket.id)
    if (!currentTicket) return
    stopSpeaking()
    stopListening()
    addMessage({ role: 'user', text: `Lihat aduan ${ticket.id}` })
    queueReply(() => showTicket(currentTicket))
  }

  function playCue(started: boolean) {
    if (document.hidden) return
    const vibrated = navigator.vibrate?.(started ? 35 : [30, 45, 30])
    if ((!started && vibrated) || voiceCue?.state !== 'running') return
    const tone = voiceCue.createOscillator()
    const volume = voiceCue.createGain()
    const now = voiceCue.currentTime
    const duration = started ? 1 : 0.14
    tone.frequency.value = started ? 660 : 440
    volume.gain.setValueAtTime(0.001, now)
    volume.gain.exponentialRampToValueAtTime(started ? 0.17 : 0.04, now + 0.02)
    if (started) volume.gain.setValueAtTime(0.17, now + 0.78)
    volume.gain.exponentialRampToValueAtTime(0.001, now + duration - 0.01)
    tone.connect(volume).connect(voiceCue.destination)
    tone.start(now)
    tone.stop(now + duration)
  }

  function endRecording() {
    if (!recording) return
    recording = false
    playCue(false)
  }

  function toggleListening() {
    if (isPending.value) return
    if (isListening.value) {
      if (recording) recognition?.stop()
      else if (voiceEnabled.value) pauseAutomaticListening('Mikrofon dijeda. Balasan tetap dibacakan.')
      else stopListening()
      return
    }
    emptyTurns = 0
    autoListen = voiceEnabled.value && hasSpeechRecognition.value
    prepareVoiceCue()
    startListening()
  }

  function prepareVoiceCue() {
    if (!import.meta.client || typeof AudioContext === 'undefined') return
    try {
      voiceCue ??= new AudioContext()
      if (voiceCue.state === 'suspended') void voiceCue.resume().catch(() => {})
    } catch { /* Recording still has an accessible text status. */ }
  }

  function startVoiceMode() {
    voiceEnabled.value = true
  }

  function pauseVoiceMode() {
    voiceEnabled.value = false
    voiceMessage.value = 'Mode suara dimatikan.'
  }

  function suspendVoicePlayback() {
    const wasListening = isListening.value || autoListen
    autoListen = false
    stopListening()
    stopSpeaking()
    if (voiceEnabled.value && wasListening) {
      voiceMessage.value = 'Mikrofon dijeda. Tekan “Mulai bicara” untuk membukanya kembali.'
    }
  }

  function pauseAutomaticListening(message: string) {
    autoListen = false
    stopListening()
    voiceMessage.value = message
  }

  function listenAfterReply() {
    if (!voiceEnabled.value || !autoListen || document.hidden) return
    clearTimeout(listenTimer)
    listenTimer = setTimeout(() => {
      if (voiceEnabled.value && autoListen && !document.hidden) startListening()
    }, 350)
  }

  function handleEmptyTurn() {
    if (!voiceEnabled.value || !autoListen) return
    if (++emptyTurns > 1) {
      pauseAutomaticListening('Ucapan belum terdengar. Tekan “Mulai bicara” untuk membuka mikrofon kembali.')
      return
    }
    voiceMessage.value = 'Ucapan belum terdengar. Mikrofon akan aktif kembali.'
    listenAfterReply()
  }

  function startListening() {
    if (!import.meta.client) return
    if (isPending.value || recognition) return
    const speechWindow = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
    const SpeechRecognitionConstructor = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
    if (!SpeechRecognitionConstructor) {
      voiceMessage.value = 'Pengenalan suara belum tersedia di browser ini. Anda tetap dapat mengetik atau memilih contoh pesan.'
      return
    }
    stopSpeaking()
    const activeRecognition = new SpeechRecognitionConstructor()
    recognition = activeRecognition
    activeRecognition.lang = 'id-ID'
    activeRecognition.continuous = false
    activeRecognition.interimResults = false
    activeRecognition.onstart = () => {
      recording = true
      voiceMessage.value = 'Mikrofon aktif. Silakan bicara.'
      playCue(true)
    }
    activeRecognition.onresult = event => {
      const transcript = Array.from(event.results).map(result => result[0]?.transcript || '').join(' ').trim()
      if (transcript) {
        emptyTurns = 0
        send(transcript)
        voiceMessage.value = voiceEnabled.value ? '' : 'Ucapan diterima dan ditampilkan dalam percakapan.'
      }
    }
    activeRecognition.onerror = event => {
      stopListening()
      voiceMessage.value = event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Izin mikrofon belum diberikan. Izinkan mikrofon di pengaturan browser, atau lanjutkan dengan teks.'
        : event.error === 'no-speech'
          ? 'Suara belum terdengar. Coba lagi atau ketik pesan Anda.'
          : 'Pengenalan suara belum dapat terhubung. Coba lagi atau lanjutkan dengan teks.'
      if (event.error === 'no-speech') handleEmptyTurn()
      else if (voiceEnabled.value) pauseAutomaticListening(voiceMessage.value)
    }
    activeRecognition.onend = () => {
      const wasRecording = recording
      recognition = null
      isListening.value = false
      endRecording()
      if (wasRecording) voiceMessage.value = 'Perekaman selesai.'
      handleEmptyTurn()
    }
    try {
      isListening.value = true
      voiceMessage.value = 'Sedang menyiapkan mikrofon.'
      activeRecognition.start()
    } catch {
      isListening.value = false
      recognition = null
      voiceMessage.value = 'Mikrofon belum dapat dimulai. Silakan ketik pesan Anda.'
      if (voiceEnabled.value) pauseAutomaticListening(voiceMessage.value)
    }
  }

  function readLastReply() {
    if (isSpeaking.value) {
      if (voiceEnabled.value) pauseVoiceMode()
      else stopSpeaking()
      return
    }
    if (lastReply.value) speak(lastReply.value.readText ?? lastReply.value.text)
  }

  function speak(text: string) {
    if (!import.meta.client || !('speechSynthesis' in window)) {
      voiceMessage.value = 'Pembacaan suara belum tersedia. Semua jawaban tetap dapat dibaca dengan pembaca layar.'
      return
    }
    stopListening()
    stopSpeaking()
    voiceMessage.value = ''
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'id-ID'
    utterance.rate = 0.95
    const voice = window.speechSynthesis.getVoices().find(item => item.lang.startsWith('id'))
    if (voice) utterance.voice = voice
    utterance.onend = () => {
      if (audio !== utterance) return
      audio = null
      isSpeaking.value = false
      listenAfterReply()
    }
    const playbackFailed = () => {
      if (audio !== utterance) return
      audio = null
      isSpeaking.value = false
      voiceMessage.value = 'Suara belum dapat diputar. Jawaban tersedia dalam percakapan.'
      if (voiceEnabled.value) pauseAutomaticListening(voiceMessage.value)
    }
    utterance.onerror = playbackFailed
    audio = utterance
    isSpeaking.value = true
    try { window.speechSynthesis.speak(utterance) }
    catch { playbackFailed() }
  }

  function pauseWhenHidden() {
    if (document.hidden && voiceEnabled.value) suspendVoicePlayback()
  }

  onMounted(() => {
    const speechWindow = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
    hasSpeechRecognition.value = Boolean(speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition)
    hasSpeechSynthesis.value = 'speechSynthesis' in window
    document.addEventListener('visibilitychange', pauseWhenHidden)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', pauseWhenHidden)
    locationRequest++
    clearTimeout(replyTimer)
    stopListening()
    stopSpeaking()
    if (voiceCue) void voiceCue.close().catch(() => {})
  })
  reset(initialMode)

  return { mode, input, messages, tickets, error, voiceMessage, isListening, isSpeaking, isPending, hasSpeechRecognition, hasSpeechSynthesis, canConfirm, canLocate, canUseCoordinates, locating, lastReply, reset, send, chooseTicket, locateDevice, toggleListening, readLastReply, startVoiceMode, pauseVoiceMode, suspendVoicePlayback, stopSpeaking }
}
