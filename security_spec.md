# Security Specification — SD AL MARHAMAH

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every Firestore path defaults to `allow read, write: if false;`.
2. **Whitelist-Only Access**: Only users present in `/users/{uid}` with `status == 'active'` can enter internal dashboards. No public self-registration.
3. **One-Time Admin Bootstrap**: First Admin can initialize `/system/bootstrap` + `/users/{uid}` strictly when `/system/bootstrap` does not exist yet (or matches the verified runtime admin email).
4. **Role Segregation**: Users cannot modify their own `role` or `status`. Only an active `admin` manages `/users`, `/settings`, `/teachers`, `/students`, `/parents`, `/parent_students`, `/classes`, `/subjects`, `/academic_years`, `/enrollments`, `/events`, `/documents`, `/books`, `/albums`, `/gallery_items`.
5. **Parent-Student Isolation**: Parents (`orang_tua`) can ONLY `get` a `/students/{studentId}` record when an active `/parent_students/{parentUserUid}__{studentId}` binding exists (`exists()` / `get()`). No cross-student enumeration.
6. **Public News Gate**: Unauthenticated readers can ONLY read `/news` documents where `status == 'published'`.
7. **Editorial Approval State Machine**: `guru` can only create/update their own news drafts (`draft` or `pending_approval`) and resubmit from `revision_requested`. Only `admin` can transition to `revision_requested`, `approved`, `published`, or `archived`.
8. **Principal Read-Only**: `kepala_sekolah` has read-only monitoring access across dashboards and `activity_logs`, with zero write permissions to system configuration or user accounts.
9. **Segregated Forums**: `forum_topics` and `forum_comments` restrict `guru` to `guru`, `siswa` to `siswa`, and `orang_tua` to `orang_tua`. `forum_reports` can be created by active participants for moderation; only `admin` reviews/updates reports and hides reported content.
10. **External URL Validation**: All link fields (`externalUrl`, `attachmentUrl`, `coverUrl`, `imageUrl`, `referenceUrl`, `photoUrl`) must be empty or begin with `https://`. No binary uploads to Firebase Storage.
11. **Input Size & Path Hardening**: Every document ID validated with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and every string checked for `is string` and `.size() <= MAX`.
12. **Immutable Audit Trail**: `activity_logs` are append-only (`allow update, delete: if false;`).

## 2. The Dirty Dozen Adversarial Payloads
1. **Self-Assigned Admin Role** (`POST /users/attackerUid` with `{ role: 'admin', status: 'active' }` after bootstrap exists) → `PERMISSION_DENIED`.
2. **Inactive Account Login Read** (`GET /announcements` by user with `users/{uid}.status == 'inactive'`) → `PERMISSION_DENIED`.
3. **Parent Reading Unlinked Student** (`GET /students/student_99` by parent without `parent_students/{uid}__student_99`) → `PERMISSION_DENIED`.
4. **Teacher Publishing Own News Directly** (`UPDATE /news/n1` from `draft` to `published` by `guru`) → `PERMISSION_DENIED`.
5. **Public Reading Draft News** (`GET /news/draft_1` unauthenticated where `status == 'draft'`) → `PERMISSION_DENIED`.
6. **Principal Modifying School Settings** (`UPDATE /settings/school_profile` by `kepala_sekolah`) → `PERMISSION_DENIED`.
7. **Student Reading Teacher Forum** (`LIST /forum_topics` with `forumGroup == 'guru'` by `siswa`) → `PERMISSION_DENIED`.
8. **Shadow Field Injection on Submission** (`CREATE /submissions/s1` with extra ghost field `isGraded: true` or `role: 'admin'`) → `PERMISSION_DENIED`.
9. **JavaScript URI Injection** (`CREATE /materials/m1` with `externalUrl: 'javascript:alert(1)'`) → `PERMISSION_DENIED`.
10. **Path ID Poisoning** (`CREATE /events/` + 200-char junk ID) → `PERMISSION_DENIED`.
11. **Tampering with Activity Log** (`UPDATE /activity_logs/l1` or `DELETE /activity_logs/l1` even by `admin`) → `PERMISSION_DENIED`.
12. **Email Spoofing Without Verification** (JWT with admin email but `email_verified: false`) → `PERMISSION_DENIED`.
