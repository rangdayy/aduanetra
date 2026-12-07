export interface DemoTicket {
  id: string
  title: string
  description: string
  location: string
  category: string
  agency: string
  status: string
  reportedAt: string
  updatedAt: string
  update: string
  nextStep?: string
  followUp?: string
  sample?: boolean
  steps: { title: string; detail: string; done: boolean; at?: string }[]
}

const zone = 'Asia/Makassar'
const day = 86_400_000
const witaOffset = 8 * 60 * 60 * 1000
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: zone })
const timeFormat = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: zone })
const dateKey = (date: Date) => new Date(date.getTime() + witaOffset).toISOString().slice(0, 10)

export const formatDemoDate = (value: string) => dateFormat.format(new Date(value))
export const formatDemoUpdate = (value: string) => `${formatDemoDate(value)}, pukul ${timeFormat.format(new Date(value))} WITA`
export const normalise = (value: string) => value.toLocaleLowerCase('id-ID').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
export const drainageWords = /\b(?:drainase|got|selokan|saluran|gorong-gorong)\b/

export function createDemoTickets(now = new Date()): DemoTicket[] {
  const yesterday = dateKey(new Date(now.getTime() - day))
  const today = dateKey(now)
  const lastMonth = dateKey(new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00+08:00`) - day)).slice(0, 7)
  const reported = `${yesterday}T08:00:00+08:00`
  const completion = `${lastMonth}-22T13:30:00+08:00`
  const inspectionTime = `${today}T09:15:00+08:00`
  const inspection = Date.parse(inspectionTime) <= now.getTime() ? inspectionTime : now.toISOString()
  const agency = 'Dinas Pekerjaan Umum'
  const category = 'Infrastruktur · Drainase'
  return [
    {
      id: 'ADU-0124', title: 'Drainase tersumbat', category, agency, sample: true,
      description: 'Saluran drainase di depan rumah tersumbat dan air tidak mengalir.',
      location: 'Jalan Contoh, Panakkukang', status: 'Dalam penanganan', reportedAt: reported, updatedAt: inspection,
      update: 'Petugas memeriksa lokasi dan mencatat perlunya pembersihan saluran.',
      steps: [
        { title: 'Aduan diterima', detail: 'Laporan telah tercatat.', done: true, at: reported },
        { title: 'Diteruskan ke pengampu', detail: agency, done: true, at: reported },
        { title: 'Pemeriksaan lokasi', detail: 'Petugas mencatat perlunya pembersihan saluran.', done: true, at: inspection },
        { title: 'Pembersihan saluran', detail: 'Jadwal belum tercatat.', done: false },
      ],
    },
    {
      id: 'ADU-0123', title: 'Drainase tersumbat', category, agency, sample: true,
      description: 'Got di dekat persimpangan tersumbat.', location: 'Jalan Teladan, Rappocini', status: 'Selesai',
      reportedAt: `${lastMonth}-18T10:00:00+08:00`, updatedAt: completion,
      update: 'Petugas mencatat saluran telah dibersihkan.',
      steps: [{ title: 'Pembersihan selesai', detail: 'Petugas mencatat saluran telah dibersihkan.', done: true, at: completion }],
    },
  ]
}

const stopWords = new Set('halo saya ingin mau cek aduan pengaduan laporan terkait tentang yang apakah bagaimana progres progress perkembangan status tolong sudah belum ditangani periksa lihat cari kirim dikirim buat dibuat bacakan tanggal pada hari ini bulan lalu kemarin tadi di depan rumah jalan jl kelurahan kecamatan nomor tiket tersumbat mampet'.split(' '))
const months = 'januari februari maret april mei juni juli agustus september oktober november desember'.split(' ')

export function findDemoTickets(tickets: DemoTicket[], value: string, now = new Date()) {
  const query = normalise(value)
  const number = query.match(/\b(?:(?:adu|demo)[- ]?|(?:nomor|tiket)\s+)(\d{4})\b|^(\d{4})$/)?.slice(1).find(Boolean)
  if (number) return tickets.filter(ticket => ticket.id === `ADU-${number}`)
  if (/\b(?:terakhir|terbaru|paling baru)\b/.test(query)) {
    return [...tickets].sort((a, b) => Date.parse(b.reportedAt) - Date.parse(a.reportedAt)).slice(0, 1)
  }

  const drainage = drainageWords.test(query)
  const atHome = /\bdepan rumah\b/.test(query)
  const terms = query.split(' ').filter(word => word.length > 2 && !stopWords.has(word) && !months.includes(word) && !drainageWords.test(word) && !/^\d{4}$/.test(word))
  const calendarDate = query.match(/\btanggal (\d{1,2})(?: (\p{L}+)(?: (\d{4}))?)?/u)
  const monthName = calendarDate?.[2] ?? query.match(/\bbulan (\p{L}+)/u)?.[1] ?? ''
  const month = months.indexOf(monthName) + 1
  const today = dateKey(now)
  const yesterday = dateKey(new Date(now.getTime() - day))
  const lastMonth = dateKey(new Date(Date.parse(`${today.slice(0, 7)}-01T00:00:00+08:00`) - day)).slice(0, 7)
  const relativeDate = /\bkemarin\b/.test(query) ? yesterday
    : /\bbulan lalu\b/.test(query) ? lastMonth
      : /\b(?:hari ini|tadi)\b/.test(query) ? today : ''
  if (!terms.length && !drainage && !atHome && !relativeDate && !calendarDate && !month) return []

  return tickets.filter(ticket => {
    const reported = dateKey(new Date(ticket.reportedAt))
    if (relativeDate && !reported.startsWith(relativeDate)) return false
    if (calendarDate && (+reported.slice(8) !== +calendarDate[1]! || (calendarDate[3] && reported.slice(0, 4) !== calendarDate[3]))) return false
    if (month && +reported.slice(5, 7) !== month) return false
    if (drainage && !drainageWords.test(normalise(ticket.category))) return false
    const details = normalise(`${ticket.title} ${ticket.location} ${ticket.description}`)
    if (atHome && !details.includes('depan rumah')) return false
    return terms.every(term => details.includes(term))
  })
}
