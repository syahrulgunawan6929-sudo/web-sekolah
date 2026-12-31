import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { deleteInternalFile } from '../../lib/fileStorage';
import {
  formatIndonesianDate,
  generateId,
  isValidResourceUrlOrEmpty,
  sanitizeMultiline,
  sanitizeText,
} from '../../lib/validation';
import { FileUploadField } from '../shared/FileUploadField';
import { ResourceLinkButton } from '../shared/ResourceLinkButton';
import type { Announcement, SchoolClass, UserAccount } from '../../types/school';

interface AnnouncementsModuleProps {
  announcements: Announcement[];
  readIds: Set<string>;
  canManage: boolean;
  canMarkRead: boolean;
  classes?: SchoolClass[];
  actor: UserAccount | null;
  onRefresh: () => void;
}

export function AnnouncementsModule({
  announcements,
  readIds,
  canManage,
  canMarkRead,
  classes = [],
  actor,
  onRefresh,
}: AnnouncementsModuleProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Umum');
  const [priority, setPriority] = useState<Announcement['priority']>('normal');
  const [audience, setAudience] = useState<Announcement['audience']>('all');
  const [targetClassId, setTargetClassId] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [publishDate, setPublishDate] = useState('2026-12-26');
  const [expiryDate, setExpiryDate] = useState('2027-01-31');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !canManage) return;
    if (!isValidResourceUrlOrEmpty(attachmentUrl)) {
      setErrorMsg('Lampiran wajib berupa berkas terunggah atau tautan https:// yang valid.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    const id = generateId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        id,
        title: sanitizeText(title, 200),
        content: sanitizeMultiline(content, 3000),
        category: sanitizeText(category, 64),
        priority,
        audience,
        targetClassId: audience === 'class' ? targetClassId : '',
        attachmentUrl: attachmentUrl.trim(),
        publishDate,
        expiryDate,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      await logActivity(actor, 'Buat Pengumuman', 'announcements', `Membuat pengumuman: ${title}`, id);
      setTitle('');
      setContent('');
      setAttachmentUrl('');
      setShowForm(false);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setSaving(false);
    }
  };

  const handleMarkRead = async (ann: Announcement) => {
    if (!actor) return;
    const uid = actor.uid || actor.id;
    const id = `${ann.id}__${uid}`;
    try {
      await setDoc(doc(db, 'announcement_reads', id), {
        id,
        announcementId: ann.id,
        userUid: uid,
        userRole: actor.role,
        status: 'read',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: uid,
      });
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcement_reads/${id}`);
    }
  };

  const handleDelete = async (ann: Announcement) => {
    if (!actor || !canManage) return;
    try {
      await deleteDoc(doc(db, 'announcements', ann.id));
      if (ann.attachmentUrl) await deleteInternalFile(ann.attachmentUrl);
      await logActivity(actor, 'Hapus Pengumuman', 'announcements', `Menghapus: ${ann.title}`, ann.id);
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${ann.id}`);
    }
  };

  return (
    <div className="space-y-5">
      {canManage && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23]"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Tutup Form' : 'Buat Pengumuman'}
          </button>
        </div>
      )}

      {canManage && showForm && (
        <form onSubmit={handleSave} className="bg-white border border-[#dde6e1] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {errorMsg && (
            <p className="sm:col-span-2 text-xs text-[#7a230b] bg-[#fdf5f2] border border-[#e6c4b8] px-3 py-2">
              {errorMsg}
            </p>
          )}
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Judul Pengumuman</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Kategori</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Prioritas</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Announcement['priority'])} className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white">
              <option value="rendah">Rendah</option>
              <option value="normal">Normal</option>
              <option value="penting">Penting</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Sasaran Penerima</label>
            <select value={audience} onChange={(e) => setAudience(e.target.value as Announcement['audience'])} className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white">
              <option value="public">Publik (Tampil di Beranda)</option>
              <option value="all">Semua Pengguna Internal</option>
              <option value="guru">Khusus Guru</option>
              <option value="siswa">Khusus Siswa</option>
              <option value="orang_tua">Khusus Orang Tua</option>
              <option value="class">Kelas Tertentu</option>
            </select>
          </div>
          {audience === 'class' && (
            <div>
              <label className="block text-xs font-medium mb-1">Pilih Kelas</label>
              <select required value={targetClassId} onChange={(e) => setTargetClassId(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1] bg-white">
                <option value="">-- Pilih Kelas --</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium mb-1">Tanggal Tayang</label>
            <input type="date" value={publishDate} onChange={(e) => setPublishDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tanggal Kedaluwarsa</label>
            <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <div className="sm:col-span-2">
            <FileUploadField
              label="Lampiran Berkas / Tautan Eksternal"
              value={attachmentUrl}
              onChange={(url) => setAttachmentUrl(url)}
              module="announcements"
              visibility={audience === 'public' ? 'public' : 'internal'}
              actorUid={actor?.uid || actor?.id || ''}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Isi Pengumuman</label>
            <textarea required rows={3} value={content} onChange={(e) => setContent(e.target.value)} className="w-full px-3 py-2 text-sm border border-[#dde6e1]" />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button type="submit" disabled={saving} className="px-4 py-2 bg-[#0f5132] text-white text-xs font-semibold hover:bg-[#0a3a23]">
              {saving ? 'Menyimpan...' : 'Publikasikan Pengumuman'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {announcements.length === 0 ? (
          <div className="bg-white border border-[#dde6e1] p-8 text-center text-sm text-[#4a5d52]">
            Belum ada pengumuman untuk ditampilkan.
          </div>
        ) : (
          announcements.map((ann) => {
            const isRead = readIds.has(ann.id);
            return (
              <article key={ann.id} className="bg-white border border-[#dde6e1] p-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-2">
                  <div>
                    <p className="text-xs text-[#4a5d52] mb-1">
                      <span className={ann.priority === 'penting' ? 'text-[#8a3b08] font-semibold' : ''}>
                        {ann.priority === 'penting' ? 'Prioritas Penting' : ann.category || 'Umum'}
                      </span>
                      {' · '}Sasaran: {ann.audience === 'public' ? 'Publik' : ann.audience === 'all' ? 'Semua' : ann.audience.replace('_', ' ')}
                      {' · '}<span className="tabular-nums">{formatIndonesianDate(ann.publishDate || ann.createdAt)}</span>
                      {ann.expiryDate ? ` s.d. ${formatIndonesianDate(ann.expiryDate)}` : ''}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[#111c16]">{ann.title}</h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canMarkRead && (
                      isRead ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0f5132]">
                          <Check className="w-3.5 h-3.5" /> Sudah Dibaca
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(ann)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#0f5132] text-[#0f5132] text-xs font-medium hover:bg-[#e9f2ed]"
                        >
                          <Check className="w-3.5 h-3.5" /> Tandai Dibaca
                        </button>
                      )
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => handleDelete(ann)}
                        aria-label={`Hapus ${ann.title}`}
                        className="p-1.5 border border-[#e6c4b8] text-[#7a230b] hover:bg-[#fdf5f2]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-sm text-[#4a5d52] leading-relaxed whitespace-pre-line">{ann.content}</p>
                {ann.attachmentUrl && (
                  <div className="mt-3">
                    <ResourceLinkButton
                      url={ann.attachmentUrl}
                      externalLabel="Buka Lampiran Eksternal"
                      downloadLabel="Unduh Lampiran Berkas"
                    />
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
