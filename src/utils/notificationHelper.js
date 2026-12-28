import { supabase } from '../supabase';

// Format jam lokal HH:mm (contoh: "14:05")
export const getNotifTimeLabel = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
};

// Parse assignedTo menjadi array angka ID yang bersih
export const parseUserIds = (raw) => {
  if (!raw) return [];
  let arr = raw;
  if (typeof raw === 'string') {
    try {
      arr = JSON.parse(raw);
    } catch {
      arr = [raw];
    }
  }
  if (!Array.isArray(arr)) arr = [arr];
  return arr
    .map((id) => Number(id))
    .filter((id) => !Number.isNaN(id) && id > 0);
};

// Broadcast event lokal agar lonceng PortalHome & TaskManagement langsung mirror seketika
export const broadcastNotifSync = () => {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('syntegra_notif_sync');
      ch.postMessage({ type: 'REFRESH_NOTIFS', at: Date.now() });
      ch.close();
    }
  } catch (e) {
    // Abaikan jika browser tidak mendukung BroadcastChannel
  }
};

/**
 * Helper utama kirim notifikasi ke tabel public.notifications
 * Kolom DB: id, "userId", type, message, read_status, "time", "taskId"
 */
export const sendNotifications = async (items = []) => {
  if (!Array.isArray(items) || items.length === 0) return { success: true, count: 0 };

  const timeNow = getNotifTimeLabel();
  const dedupMap = new Map();

  items.forEach((item) => {
    const uid = Number(item?.userId);
    if (Number.isNaN(uid) || uid <= 0) return;
    if (!item?.message) return;

    const tid =
      item.taskId !== undefined && item.taskId !== null && item.taskId !== ''
        ? Number(item.taskId)
        : null;

    const payload = {
      userId: uid,
      type: item.type || 'system',
      message: String(item.message),
      read_status: false,
      time: item.time || timeNow,
      taskId: Number.isNaN(tid) ? null : tid,
    };

    const key = `${payload.userId}__${payload.type}__${payload.taskId}__${payload.message}`;
    if (!dedupMap.has(key)) {
      dedupMap.set(key, payload);
    }
  });

  const cleanPayloads = Array.from(dedupMap.values());
  if (cleanPayloads.length === 0) return { success: true, count: 0 };

  try {
    const { data, error } = await supabase
      .from('notifications')
      .insert(cleanPayloads)
      .select();

    if (error) {
      console.error('[NOTIF ERROR] Gagal insert ke tabel notifications:', error.message, cleanPayloads);
      return { success: false, error };
    }

    broadcastNotifSync();
    return { success: true, count: data?.length || cleanPayloads.length, data };
  } catch (err) {
    console.error('[NOTIF ERROR] Exception saat kirim notifikasi:', err);
    return { success: false, error: err };
  }
};

/**
 * Engine Pengingat Deadline & Overdue (Dipakai oleh PortalHome & TaskManagement)
 * 1) 2 jam sebelum deadline -> URGENT (PIC)
 * 2) H-3 s/d H-0 pada jam 09:00, 13:00, 15:00 -> Pengingat berkala (PIC)
 * 3) Lewat deadline (Overdue) -> 1x per hari (PIC & Pemberi Tugas)
 */
export const checkTaskDeadlineAndOverdue = async (currentUserId, isTaskNotifEnabled = true) => {
  if (!currentUserId || isTaskNotifEnabled === false) return false;

  try {
    const { data: openTasks, error: taskErr } = await supabase
      .from('initial_tasks')
      .select('id, title, assignedTo, assignedBy, status, dueDate')
      .neq('status', 'done')
      .neq('status', 'laporan-cleaning');

    if (taskErr || !openTasks || openTasks.length === 0) return false;

    const now = new Date();
    const nowMs = now.getTime();
    const pad = (n) => String(n).padStart(2, '0');
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const currentHour = now.getHours();
    const timeLabel = `${pad(currentHour)}:${pad(now.getMinutes())}`;

    let activeSlot = null;
    if (currentHour >= 15) activeSlot = '15';
    else if (currentHour >= 13) activeSlot = '13';
    else if (currentHour >= 9) activeSlot = '09';

    const storageKey = `syntegra_deadline_rem_${currentUserId}`;
    let sentLog = {};
    try {
      sentLog = JSON.parse(localStorage.getItem(storageKey) || '{}');
    } catch {
      sentLog = {};
    }

    const pendingKeys = [];
    const notifsToInsert = [];

    openTasks.forEach((task) => {
      if (!task.dueDate) return;

      const assignees = parseUserIds(task.assignedTo);
      const isAssignee = assignees.includes(Number(currentUserId));
      const isAssigner = Number(task.assignedBy) === Number(currentUserId);

      if (!isAssignee && !isAssigner) return;

      const dueObj = new Date(task.dueDate);
      if (Number.isNaN(dueObj.getTime())) return;

      const diffMs = dueObj.getTime() - nowMs;

      // A. TUGAS SUDAH OVERDUE (LEWAT DEADLINE) — 1x per hari untuk PIC & Pemberi Tugas
      if (diffMs <= 0) {
        const overdueKey = `ovd_${todayKey}_${task.id}`;
        if (!sentLog[overdueKey]) {
          const hoursLate = Math.max(1, Math.floor(Math.abs(diffMs) / (1000 * 60 * 60)));
          const lateText =
            hoursLate >= 24
              ? `${Math.floor(hoursLate / 24)} hari`
              : `${hoursLate} jam`;
          const roleNote = isAssignee
            ? `⛔ OVERDUE (${lateText} lewat): Tugas "${task.title}" telah melewati deadline!`
            : `⛔ OVERDUE TIM (${lateText} lewat): Tugas delegasi "${task.title}" belum selesai melewati deadline!`;

          notifsToInsert.push({
            userId: Number(currentUserId),
            type: 'deadline',
            message: roleNote,
            time: timeLabel,
            taskId: task.id,
          });
          pendingKeys.push(overdueKey);
        }
        return;
      }

      // B. PENGINGAT MENDEKATI DEADLINE — Khusus PIC (assignedTo)
      if (!isAssignee) return;

      const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const startDue = new Date(dueObj.getFullYear(), dueObj.getMonth(), dueObj.getDate()).getTime();
      const diffDays = Math.round((startDue - startToday) / (1000 * 60 * 60 * 24));

      // B1. 2 Jam Sebelum Deadline (Urgent)
      if (diffMs <= 2 * 60 * 60 * 1000) {
        const urgentKey = `2h_${task.id}_${task.dueDate}`;
        if (!sentLog[urgentKey]) {
          const minsLeft = Math.max(1, Math.round(diffMs / 60000));
          const timeText =
            minsLeft >= 60
              ? `${Math.floor(minsLeft / 60)} jam ${minsLeft % 60} menit`
              : `${minsLeft} menit`;

          notifsToInsert.push({
            userId: Number(currentUserId),
            type: 'deadline',
            message: `🚨 URGENT DEADLINE (${timeText} lagi): Tugas "${task.title}" segera berakhir!`,
            time: timeLabel,
            taskId: task.id,
          });
          pendingKeys.push(urgentKey);
        }
      }

      // B2. Selama H-3 s/d H-0 pada jam 09:00, 13:00, 15:00
      if (activeSlot && diffDays >= 0 && diffDays <= 3) {
        const slotKey = `d_${todayKey}_${activeSlot}_${task.id}`;
        if (!sentLog[slotKey]) {
          const dayText = diffDays === 0 ? 'HARI INI' : `${diffDays} hari lagi`;
          notifsToInsert.push({
            userId: Number(currentUserId),
            type: 'deadline',
            message: `⏰ Pengingat ${activeSlot}:00 — Tugas "${task.title}" mendekati deadline (${dayText})!`,
            time: timeLabel,
            taskId: task.id,
          });
          pendingKeys.push(slotKey);
        }
      }
    });

    if (notifsToInsert.length > 0) {
      const res = await sendNotifications(notifsToInsert);
      // HANYA tandai di localStorage jika insert ke Supabase benar-benar BERHASIL
      if (res.success) {
        pendingKeys.forEach((k) => {
          sentLog[k] = true;
        });
        localStorage.setItem(storageKey, JSON.stringify(sentLog));
        return true;
      }
    }
    return false;
  } catch (err) {
    console.warn('[NOTIF DEADLINE] Gagal cek deadline:', err);
    return false;
  }
};