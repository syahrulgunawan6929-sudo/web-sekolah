import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, List, Plus, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { formatIndonesianDate, generateId, sanitizeMultiline, sanitizeText } from '../../lib/validation';
import type { SchoolEvent, UserAccount } from '../../types/school';

interface EventsModuleProps {
  events: SchoolEvent[];
  canManage: boolean;
  actor: UserAccount | null;
  onRefresh: () => void;
}

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

export function EventsCalendarModule({ events, canManage, actor, onRefresh }: EventsModuleProps) {
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [currentMonth, setCurrentMonth] = useState(() => {
    const first = events[0]?.date;
    if (first && /^\d{4}-\d{2}/.test(first)) {
      const [y, m] = first.split('-').map(Number);
      return new Date(y, m - 1, 1);
    }
    return new Date();
  });
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('2027-01-10');
  const [time, setTime] = useState('08.00 – 10.00 WIB');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [audience, setAudience] = useState<SchoolEvent['audience']>('all');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    setSaving(true);
    setMsg('');
    const id = generateId('evt');
    try {
      await setDoc(doc(db, 'events', id), {
        id,
        title: sanitizeText(title, 200),
        date,
        time: sanitizeText(time, 40),
        location: sanitizeText(location, 160),
        description: sanitizeMultiline(description, 1500),
        audience,
        status: 'scheduled',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      await logActivity(actor, 'Tambah Agenda', 'events', `Menambahkan agenda: ${title}`, id);
      setTitle('');
      setLocation('');
      setDescription('');
      setShowForm(false);
      setMsg('Agenda berhasil ditambahkan.');
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `events/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (evt: SchoolEvent) => {
    if (!actor || !canManage) return;
    try {
      await deleteDoc(doc(db, 'events', evt.id));
      await logActivity(actor, 'Hapus Agenda', 'events', `Menghapus agenda: ${evt.title}`, evt.id);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `events/${evt.id}`);
    }
  };

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => (a.date || '').localeCompare(b.date || '')),
    [events],
  );

  const calendarDays = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0 Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number | null; iso: string; items: SchoolEvent[] }[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ day: null, iso: `empty-${i}`, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        iso,
        items: sortedEvents.filter((ev) => ev.date === iso),
      });
    }
    return cells;
  }, [currentMonth, sortedEvents]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex border border-[#dde6e1] bg-white p-0.5 self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
              viewMode === 'list' ? 'bg-[#0f5132] text-white' : 'text-[#4a5d52]'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Daftar Agenda
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium ${
              viewMode === 'calendar' ? 'bg-[#0f5132] text-white' : 'text-[#4a5d52]'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" /> Kalender Bulanan
          </button>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23] self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Tutup Form' : 'Tambah Agenda'}
          </button>
        )}
      </div>

      {msg && (
        <p className="text-xs text-[#0f5132] bg-[#e9f2ed] border border-[#c9dcd2] px-3 py-2">{msg}</p>
      )}

      {canManage && showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#dde6e1] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Judul Agenda</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tanggal</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Waktu</label>
            <input
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="08.00 – 10.00 WIB"
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Lokasi</label>
            <input
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Sasaran Peserta</label>
            <select
              value={audience}
              onChange={(e) => setAudience(e.target.value as SchoolEvent['audience'])}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white"
            >
              <option value="all">Semua Warga Sekolah</option>
              <option value="guru">Guru</option>
              <option value="siswa">Siswa</option>
              <option value="orang_tua">Orang Tua</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Deskripsi</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23]"
            >
              {saving ? 'Menyimpan...' : 'Simpan Agenda'}
            </button>
          </div>
        </form>
      )}

      {viewMode === 'list' ? (
        <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
          {sortedEvents.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#4a5d52]">Belum ada agenda terjadwal.</p>
          ) : (
            sortedEvents.map((ev) => (
              <div key={ev.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#4a5d52] mb-1 tabular-nums">
                    {formatIndonesianDate(ev.date)} {ev.time ? `· ${ev.time}` : ''} · Sasaran:{' '}
                    {ev.audience === 'all' ? 'Semua' : ev.audience.replace('_', ' ')}
                  </p>
                  <h3 className="font-serif text-base font-semibold text-[#111c16]">{ev.title}</h3>
                  <p className="text-xs text-[#0f5132] mt-0.5">{ev.location}</p>
                  {ev.description && (
                    <p className="text-xs text-[#4a5d52] mt-1.5 leading-relaxed">{ev.description}</p>
                  )}
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => handleDelete(ev)}
                    aria-label={`Hapus ${ev.title}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#7a230b] border border-[#e6c4b8] hover:bg-[#fdf5f2] shrink-0 self-start"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Hapus
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#dde6e1] p-4">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() =>
                setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
              }
              aria-label="Bulan sebelumnya"
              className="p-1.5 border border-[#dde6e1] hover:bg-[#f7faf8]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h3 className="font-serif text-base font-semibold text-[#111c16]">
              {MONTH_NAMES[currentMonth.getMonth()]} {currentMonth.getFullYear()}
            </h3>
            <button
              type="button"
              onClick={() =>
                setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
              }
              aria-label="Bulan berikutnya"
              className="p-1.5 border border-[#dde6e1] hover:bg-[#f7faf8]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-px bg-[#dde6e1] border border-[#dde6e1] text-xs">
            {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map((d) => (
              <div key={d} className="bg-[#f0f5f2] py-2 text-center font-semibold text-[#111c16]">
                {d}
              </div>
            ))}
            {calendarDays.map((cell) => (
              <div
                key={cell.iso}
                className="bg-white min-h-[76px] p-1.5 flex flex-col gap-1 overflow-hidden"
              >
                {cell.day && (
                  <span className="font-mono text-[11px] text-[#4a5d52] tabular-nums">
                    {cell.day}
                  </span>
                )}
                {cell.items.map((ev) => (
                  <div
                    key={ev.id}
                    title={`${ev.title} (${ev.location})`}
                    className="bg-[#e9f2ed] text-[#0f5132] px-1.5 py-0.5 text-[10px] font-medium truncate"
                  >
                    {ev.title}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
