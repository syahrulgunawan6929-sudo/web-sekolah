import { useCallback, useEffect, useState } from 'react';
import { Flag, MessageSquare, EyeOff, CheckCircle2, Plus } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, logActivity, OperationType } from '../../lib/firebase';
import { formatShortDateTime, generateId, sanitizeMultiline, sanitizeText } from '../../lib/validation';
import type { ForumComment, ForumGroup, ForumReport, ForumTopic, UserAccount } from '../../types/school';

const FORUM_LABELS: Record<ForumGroup, { title: string; subtitle: string }> = {
  guru: {
    title: 'Forum Komunikasi Guru',
    subtitle: 'Ruang berbagi praktik mengajar, literasi, dan koordinasi antar tenaga pendidik.',
  },
  siswa: {
    title: 'Forum Siswa (Ramah Anak)',
    subtitle: 'Gunakan bahasa yang santun, saling menyemangati, dan jangan membagikan data pribadi.',
  },
  orang_tua: {
    title: 'Forum Orang Tua / Wali',
    subtitle: 'Ruang diskusi positif antar wali murid mengenai pendampingan belajar dan karakter anak.',
  },
};

export function ForumModule({
  forumGroup,
  actor,
  readOnly = false,
  allowGroupSwitch = false,
}: {
  forumGroup: ForumGroup;
  actor: UserAccount;
  readOnly?: boolean;
  allowGroupSwitch?: boolean;
}) {
  const [group, setGroup] = useState<ForumGroup>(forumGroup);
  const [topics, setTopics] = useState<ForumTopic[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<ForumTopic | null>(null);
  const [comments, setComments] = useState<ForumComment[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [replyBody, setReplyBody] = useState('');
  const [reportTarget, setReportTarget] = useState<{
    targetType: 'topic' | 'comment';
    targetId: string;
    topicId: string;
    excerpt: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadTopics = useCallback(async () => {
    try {
      const q =
        actor.role === 'admin' || actor.role === 'kepala_sekolah'
          ? query(collection(db, 'forum_topics'), where('forumGroup', '==', group), limit(30))
          : query(
              collection(db, 'forum_topics'),
              where('forumGroup', '==', group),
              where('status', '==', 'active'),
              limit(30),
            );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as ForumTopic);
      setTopics(list);
      if (selectedTopic) {
        const stillThere = list.find((t) => t.id === selectedTopic.id) || null;
        setSelectedTopic(stillThere);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'forum_topics');
    }
  }, [actor.role, group, selectedTopic]);

  const loadComments = useCallback(
    async (topicId: string) => {
      try {
        const q =
          actor.role === 'admin' || actor.role === 'kepala_sekolah'
            ? query(
                collection(db, 'forum_comments'),
                where('forumGroup', '==', group),
                where('topicId', '==', topicId),
                limit(50),
              )
            : query(
                collection(db, 'forum_comments'),
                where('forumGroup', '==', group),
                where('topicId', '==', topicId),
                where('status', '==', 'active'),
                limit(50),
              );
        const snap = await getDocs(q);
        setComments(snap.docs.map((d) => d.data() as ForumComment));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'forum_comments');
      }
    },
    [actor.role, group],
  );

  useEffect(() => {
    setSelectedTopic(null);
    setComments([]);
    void loadTopics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [group]);

  const handleOpenTopic = (t: ForumTopic) => {
    setSelectedTopic(t);
    void loadComments(t.id);
  };

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const id = generateId('top');
    try {
      await setDoc(doc(db, 'forum_topics', id), {
        id,
        forumGroup: group,
        title: sanitizeText(newTitle, 180),
        body: sanitizeMultiline(newBody, 2000),
        authorUid: actor.uid || actor.id,
        authorName: actor.displayName,
        authorRole: actor.role,
        commentCount: 0,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      setNewTitle('');
      setNewBody('');
      setShowNew(false);
      setFeedback('Topik diskusi berhasil dikirim.');
      await loadTopics();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `forum_topics/${id}`);
    }
  };

  const handleCreateComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly || !selectedTopic) return;
    const id = generateId('cmt');
    try {
      await setDoc(doc(db, 'forum_comments', id), {
        id,
        topicId: selectedTopic.id,
        forumGroup: group,
        body: sanitizeMultiline(replyBody, 1200),
        authorUid: actor.uid || actor.id,
        authorName: actor.displayName,
        authorRole: actor.role,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      await updateDoc(doc(db, 'forum_topics', selectedTopic.id), {
        commentCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      setReplyBody('');
      await loadComments(selectedTopic.id);
      await loadTopics();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `forum_comments/${id}`);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    const id = generateId('rpt');
    try {
      await setDoc(doc(db, 'forum_reports', id), {
        id,
        targetType: reportTarget.targetType,
        targetId: reportTarget.targetId,
        topicId: reportTarget.topicId,
        forumGroup: group,
        targetExcerpt: sanitizeText(reportTarget.excerpt, 300),
        reason: sanitizeText(reportReason, 500),
        reporterUid: actor.uid || actor.id,
        reporterName: actor.displayName,
        reporterRole: actor.role,
        moderationNote: '',
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid || actor.id,
      });
      setReportTarget(null);
      setReportReason('');
      setFeedback('Laporan konten telah dikirim kepada Admin untuk ditinjau.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `forum_reports/${id}`);
    }
  };

  const meta = FORUM_LABELS[group];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-[#dde6e1] p-4">
        <div>
          <h2 className="font-serif text-lg font-semibold text-[#111c16]">{meta.title}</h2>
          <p className="text-xs text-[#4a5d52] mt-0.5">{meta.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {allowGroupSwitch &&
            (['guru', 'siswa', 'orang_tua'] as ForumGroup[]).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroup(g)}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  group === g ? 'bg-[#0f5132] text-white border-[#0f5132]' : 'bg-white border-[#dde6e1]'
                }`}
              >
                {g === 'orang_tua' ? 'Orang Tua' : g === 'guru' ? 'Guru' : 'Siswa'}
              </button>
            ))}
          {!readOnly && (
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0f5132] text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Buat Topik
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p className="text-xs text-[#0f5132] bg-[#e9f2ed] border border-[#c9dcd2] px-3 py-2">
          {feedback}
        </p>
      )}

      {showNew && !readOnly && (
        <form onSubmit={handleCreateTopic} className="bg-white border border-[#dde6e1] p-4 space-y-3">
          <input
            required
            placeholder="Judul diskusi"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
          />
          <textarea
            required
            rows={3}
            placeholder="Tuliskan pesan yang sopan dan bermanfaat..."
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#dde6e1]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowNew(false)} className="px-3 py-1.5 text-xs border border-[#dde6e1]">
              Batal
            </button>
            <button type="submit" className="px-4 py-1.5 bg-[#0f5132] text-white text-xs font-semibold">
              Kirim Topik
            </button>
          </div>
        </form>
      )}

      {reportTarget && (
        <form onSubmit={handleSubmitReport} className="bg-[#fdf5f2] border border-[#e6c4b8] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#7a230b]">
            Laporkan Konten ({reportTarget.targetType === 'topic' ? 'Topik' : 'Komentar'})
          </p>
          <p className="text-xs text-[#4a5d52] italic">“{reportTarget.excerpt}”</p>
          <input
            required
            placeholder="Alasan pelaporan (mis. bahasa kurang pantas / spam)"
            value={reportReason}
            onChange={(e) => setReportReason(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-[#e6c4b8]"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReportTarget(null)} className="px-3 py-1.5 text-xs border border-[#dde6e1] bg-white">
              Batal
            </button>
            <button type="submit" className="px-3.5 py-1.5 bg-[#7a230b] text-white text-xs font-semibold">
              Kirim Laporan
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-3">
          {topics.length === 0 ? (
            <div className="bg-white border border-[#dde6e1] p-6 text-center text-xs text-[#4a5d52]">
              Belum ada topik diskusi pada ruang ini.
            </div>
          ) : (
            topics.map((t) => (
              <div
                key={t.id}
                className={`bg-white border p-4 cursor-pointer transition-colors ${
                  selectedTopic?.id === t.id ? 'border-[#0f5132] bg-[#f7faf8]' : 'border-[#dde6e1] hover:border-[#0f5132]'
                }`}
                onClick={() => handleOpenTopic(t)}
              >
                <p className="text-[11px] text-[#4a5d52] mb-1">
                  {t.authorName} · {t.commentCount || 0} balasan
                  {t.status === 'hidden' ? ' · Disembunyikan' : ''}
                </p>
                <h3 className="text-sm font-semibold text-[#111c16] mb-1">{t.title}</h3>
                <p className="text-xs text-[#4a5d52] line-clamp-2">{t.body}</p>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-7">
          {!selectedTopic ? (
            <div className="bg-white border border-[#dde6e1] p-10 text-center text-sm text-[#4a5d52]">
              <MessageSquare className="w-6 h-6 mx-auto mb-2 text-[#0f5132]/50" />
              Pilih salah satu topik untuk membaca diskusi dan balasan.
            </div>
          ) : (
            <div className="bg-white border border-[#dde6e1] p-5 space-y-5">
              <div className="pb-4 border-b border-[#eef3f0]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#4a5d52] mb-1">
                      {selectedTopic.authorName} · {formatShortDateTime(selectedTopic.createdAt)}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[#111c16]">
                      {selectedTopic.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setReportTarget({
                        targetType: 'topic',
                        targetId: selectedTopic.id,
                        topicId: selectedTopic.id,
                        excerpt: selectedTopic.title,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-[#7a230b] border border-[#e6c4b8] hover:bg-[#fdf5f2] shrink-0"
                  >
                    <Flag className="w-3 h-3" /> Laporkan Konten
                  </button>
                </div>
                <p className="text-sm text-[#28382f] leading-relaxed mt-3 whitespace-pre-line">
                  {selectedTopic.body}
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold text-[#111c16]">
                  Balasan ({comments.length})
                </p>
                {comments.map((c) => (
                  <div key={c.id} className="bg-[#f7faf8] border border-[#eef3f0] p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <p className="text-[11px] text-[#4a5d52]">
                        <strong className="text-[#111c16]">{c.authorName}</strong> ·{' '}
                        {formatShortDateTime(c.createdAt)}
                        {c.status === 'hidden' ? ' · Disembunyikan' : ''}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setReportTarget({
                            targetType: 'comment',
                            targetId: c.id,
                            topicId: selectedTopic.id,
                            excerpt: c.body,
                          })
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-[#7a230b] hover:underline"
                      >
                        <Flag className="w-3 h-3" /> Laporkan Konten
                      </button>
                    </div>
                    <p className="text-xs text-[#28382f] whitespace-pre-line">{c.body}</p>
                  </div>
                ))}
              </div>

              {!readOnly && selectedTopic.status === 'active' && (
                <form onSubmit={handleCreateComment} className="pt-3 border-t border-[#eef3f0] space-y-2">
                  <textarea
                    required
                    rows={2}
                    placeholder="Tulis balasan dengan santun..."
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#dde6e1]"
                  />
                  <div className="flex justify-end">
                    <button type="submit" className="px-4 py-1.5 bg-[#0f5132] text-white text-xs font-semibold">
                      Kirim Balasan
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Panel Moderasi Laporan Forum (Admin Only) ──────────────────────────────
export function ForumModerationModule({
  reports,
  actor,
  onRefresh,
}: {
  reports: ForumReport[];
  actor: UserAccount;
  onRefresh: () => void;
}) {
  const [note, setNote] = useState('');

  const handleAction = async (report: ForumReport, decision: 'hidden_content' | 'dismissed') => {
    try {
      if (decision === 'hidden_content') {
        const col = report.targetType === 'topic' ? 'forum_topics' : 'forum_comments';
        await updateDoc(doc(db, col, report.targetId), {
          status: 'hidden',
          updatedAt: serverTimestamp(),
        });
      }
      await updateDoc(doc(db, 'forum_reports', report.id), {
        status: decision,
        moderationNote: sanitizeText(note || (decision === 'hidden_content' ? 'Konten disembunyikan Admin' : 'Laporan ditutup'), 500),
        updatedAt: serverTimestamp(),
      });
      await logActivity(
        actor,
        decision === 'hidden_content' ? 'Sembunyikan Konten Forum' : 'Tutup Laporan Forum',
        'forum_reports',
        `Moderasi ${report.targetType} ${report.targetId} pada forum ${report.forumGroup}`,
        report.id,
      );
      setNote('');
      onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `forum_reports/${report.id}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-[#dde6e1] p-4">
        <label className="block text-xs font-medium text-[#111c16] mb-1">
          Catatan Moderasi (opsional sebelum mengambil tindakan)
        </label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Mis. konten kurang sesuai dengan pedoman komunikasi ramah anak"
          className="w-full px-3 py-2 text-xs border border-[#dde6e1]"
        />
      </div>

      <div className="bg-white border border-[#dde6e1] divide-y divide-[#eef3f0]">
        {reports.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#4a5d52]">
            Tidak ada laporan konten forum saat ini.
          </p>
        ) : (
          reports.map((r) => (
            <div key={r.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#4a5d52] mb-1">
                  Forum: <strong>{r.forumGroup}</strong> · Jenis: {r.targetType} · Status:{' '}
                  <strong className={r.status === 'open' ? 'text-[#8a3b08]' : 'text-[#0f5132]'}>
                    {r.status === 'open' ? 'Menunggu Tinjauan' : r.status === 'hidden_content' ? 'Konten Disembunyikan' : 'Ditolak / Selesai'}
                  </strong>
                </p>
                <p className="text-sm font-medium text-[#111c16]">Alasan: {r.reason}</p>
                {r.targetExcerpt && (
                  <p className="text-xs text-[#4a5d52] italic mt-1">Kutipan: “{r.targetExcerpt}”</p>
                )}
                <p className="text-[11px] text-[#4a5d52] mt-1">
                  Pelapor: {r.reporterName || r.reporterUid} · {formatShortDateTime(r.createdAt)}
                </p>
              </div>
              {r.status === 'open' && (
                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAction(r, 'hidden_content')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#7a230b] text-white text-xs font-semibold"
                  >
                    <EyeOff className="w-3.5 h-3.5" /> Sembunyikan Konten
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(r, 'dismissed')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#dde6e1] text-xs font-medium hover:bg-[#f7faf8]"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Abaikan Laporan
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
