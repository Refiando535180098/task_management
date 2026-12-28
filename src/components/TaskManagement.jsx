<<<<<<< HEAD
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import html2pdf from 'html2pdf.js';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { 
  Camera, LayoutDashboard, CheckSquare, Users, Plus, LogOut, Clock, CheckCircle2, AlertCircle,
  Search, Menu, X, ChevronDown, ChevronRight, MessageSquare, Paperclip, Send, FileText,
  Image as ImageIcon, BarChart3, Download, Calendar, TrendingUp, Briefcase, Printer,
  ShieldCheck, Building, Activity, Settings, UserPlus, Edit, Trash2, Bell, Lock, Check, Filter,
  Archive, DatabaseBackup, AlertTriangle, GripVertical, Loader2, PlusCircle, Info, MapPin, RefreshCw,
  Mail, CreditCard, ShieldAlert
} from 'lucide-react';
import {
  sendNotifications,
  checkTaskDeadlineAndOverdue,
  broadcastNotifSync,
} from '../utils/notificationHelper';


// ==========================================
// 2. KOMPONEN UI PENDUKUNG
// ==========================================
const Card = ({ children, className = '', id }) => (
  <div id={id} className={`bg-white rounded-2xl shadow-sm border border-slate-200/60 ${className}`}>
    {children}
  </div>
);

const Badge = ({ children, type }) => {
  const styles = {
    high: 'bg-red-50 text-red-600 border-red-200',
    medium: 'bg-blue-50 text-blue-600 border-blue-200',
    low: 'bg-blue-50 text-blue-600 border-blue-200',
    pending: 'bg-slate-100 text-slate-600 border-slate-200',
    'in-progress': 'bg-blue-50 text-blue-600 border-blue-200',
    'waiting-approval': 'bg-orange-100 text-orange-700 border-orange-300 animate-pulse', 
    done: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    overdue: 'bg-red-600 text-white border-red-700 font-bold',
    admin: 'bg-slate-800 text-white border-slate-900',
  };
  return (
    <span className={`px-2.5 py-1 rounded-md text-[9px] md:text-[10px] font-black tracking-widest uppercase border shadow-sm whitespace-nowrap ${styles[String(type)] || 'bg-gray-100'}`}>
      {children}
    </span>
  );
};

// ==========================================
// 3. KOMPONEN UTAMA APLIKASI
// ==========================================
export default function TaskManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const taskIdFromUrl = searchParams.get('taskId');
  const [currentUser, setCurrentUser] = useState(null);
  
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]); 
  const [notifications, setNotifications] = useState([]); 
  const [divisions, setDivisions] = useState([]);
  const prevUnreadCount = useRef(0); 
  
  // --- PEMICU SUARA NOTIFIKASI INTERNAL ---
  const isFirstLoad = useRef(true);

  const pendingOpenChatRef = useRef(false);

  useEffect(() => {
    if (!currentUser) return;
    const currentUnread = notifications.filter(
      (n) => String(n.userId) === String(currentUser.id) && !n.read_status
    ).length;

    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      prevUnreadCount.current = currentUnread;
      return;
    }

    if (currentUnread > prevUnreadCount.current) {
      const notifSound = new Audio('/Notif_suara.mp3');
      notifSound.play().catch(() => {});
    }
    prevUnreadCount.current = currentUnread;
  }, [notifications, currentUser]);

  const [roles, setRoles] = useState(['admin', 'direksi', 'manager', 'staff']);
  const [newRoleName, setNewRoleName] = useState('');

  const handleAddRole = () => {
    if (!newRoleName.trim()) return;
    const cleanRole = newRoleName.trim().toLowerCase();
    if (roles.includes(cleanRole)) return alert('Role ini sudah ada!');
    setRoles([...roles, cleanRole]);
    setNewRoleName('');
  };

  const handleDeleteRole = (roleToDelete) => {
    if (roleToDelete === 'admin' || roleToDelete === 'staff') {
      return alert('Ditolak: Role Admin dan Staff adalah role inti sistem dan tidak boleh dihapus.');
    }
    if (window.confirm(`Yakin ingin menghapus role "${roleToDelete}"?`)) {
      setRoles(roles.filter(r => r !== roleToDelete));
    }
  };

  const handleEditRole = (oldRole) => {
    if (oldRole === 'admin' || oldRole === 'staff') {
      return alert('Ditolak: Role Admin dan Staff adalah role inti sistem dan tidak boleh diubah.');
    }
    const newRole = window.prompt(`Ubah nama role "${oldRole}" menjadi:`, oldRole);
    if (newRole && newRole.trim() !== '' && newRole.trim() !== oldRole) {
       const cleanNewRole = newRole.trim().toLowerCase();
       if (roles.includes(cleanNewRole)) return alert('Nama role tersebut sudah digunakan!');
       setRoles(roles.map(r => r === oldRole ? cleanNewRole : r));
    }
  };
  
  const savedProjectCodes = localStorage.getItem('syntegra_project_codes') || 'PRJ-001, PRJ-002, PROJECT-X';
  const savedTaskCodes = localStorage.getItem('syntegra_task_codes') || 'KOMPLAIN, INSIDEN, REGULER';

  const [sysConfig, setSysConfig] = useState({ 
    brandName: 'SYNTEGRA SERVICES', 
    autoEmail: false, 
    maintenanceMode: false,
    maxUploadSize: '5',
    sessionTimeout: '60',
    strictMode: false,
    projectCodes: savedProjectCodes,
    taskCodes: savedTaskCodes
  });
  const [configForm, setConfigForm] = useState(sysConfig); 

  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupStep, setBackupStep] = useState(1);
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [backupPdfs, setBackupPdfs] = useState([]);
  const [deleteDateLimit, setDeleteDateLimit] = useState('');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [settingsActiveTab, setSettingsActiveTab] = useState('pengguna'); // <-- State baru untuk Tab Pengaturan
  const [activeChatId, setActiveChatId] = useState(null); 
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDivMenuOpen, setIsDivMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [showKpiInfoModal, setShowKpiInfoModal] = useState(false); // <-- State Modal Info KPI
  const [showAllKpi, setShowAllKpi] = useState(false); // <-- State Papan Peringkat Extend
  const [sidebarDeptsOpen, setSidebarDeptsOpen] = useState({}); // <-- State untuk Tree Menu Departemen
  const [kpiFilterMonth, setKpiFilterMonth] = useState(''); // <-- State Filter Periode Bulan KPI
  
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [newDivName, setNewDivName] = useState('');
  // --- STATE BARU UNTUK TREE & DRAG DROP ---
  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState('');
  const [selectedDeptForDiv, setSelectedDeptForDiv] = useState('Tanpa Departemen');
  const [expandedDepts, setExpandedDepts] = useState({'Tanpa Departemen': true});
  const [movingDivName, setMovingDivName] = useState(null); // Untuk loading animasi
  const [expandedUserDepts, setExpandedUserDepts] = useState({}); // <-- State untuk Dropdown Departemen Pengguna
  
  const [selectedDivision, setSelectedDivision] = useState('Semua Divisi');
  const [dashDivFilter, setDashDivFilter] = useState('Semua Divisi');
  const [reportTargetUserId, setReportTargetUserId] = useState('ALL'); 

  const [taskFilterMonth, setTaskFilterMonth] = useState('');
  const [taskFilterDate, setTaskFilterDate] = useState('');
  const [reportFilterMonth, setReportFilterMonth] = useState('');
  
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [isUploading, setIsUploading] = useState(false);

  // --- STATE KAMERA LIVE TIMEMARK ---
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraTargetMode, setCameraTargetMode] = useState('detail'); // 'detail' | 'new_task'
  const [cameraFacingMode, setCameraFacingMode] = useState('environment'); // 'environment' (belakang) | 'user' (depan)
  const [cameraError, setCameraError] = useState('');
  const [isCapturingPhoto, setIsCapturingPhoto] = useState(false);
  const [liveClock, setLiveClock] = useState(new Date());
  const [cameraLocation, setCameraLocation] = useState({
    address: 'Mendeteksi lokasi GPS...',
    coordsText: '',
    loading: false
  });
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const [isMassUserModalOpen, setIsMassUserModalOpen] = useState(false);
  const [massUsersData, setMassUsersData] = useState([
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' },
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' },
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' }
  ]);

  const [recipientSearchQuery, setRecipientSearchQuery] = useState(''); 

  // --- EFEK UNTUK MEMBUKA TASK DARI LINK URL ---
  useEffect(() => {
    if (taskIdFromUrl && tasks.length > 0) {
      const taskToOpen = tasks.find(t => String(t.id) === String(taskIdFromUrl));
      if (taskToOpen) {
        const shouldOpenChat = searchParams.get('openChat') === '1';
        pendingOpenChatRef.current = shouldOpenChat;
        setActiveTab('tasks');
        setSelectedTask(taskToOpen);
        searchParams.delete('taskId');
        searchParams.delete('openChat');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [taskIdFromUrl, tasks, searchParams, setSearchParams]);

  // --- 1. FUNGSI PEMBANTU ---
  const getLocalTimeWithOffset = (dateObj) => {
    if (!dateObj || isNaN(dateObj.getTime())) return null;
    const offset = dateObj.getTimezoneOffset();
    const sign = offset > 0 ? '-' : '+';
    const absOffset = Math.abs(offset);
    const hours = String(Math.floor(absOffset / 60)).padStart(2, '0');
    const minutes = String(absOffset % 60).padStart(2, '0');
    const pad = (n) => String(n).padStart(2, '0');
    
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}${sign}${hours}:${minutes}`;
  };

  const getNowStr = () => getLocalTimeWithOffset(new Date());

  // Helper kirim notifikasi ke semua pihak terkait tugas (PIC + Pemberi Tugas, kecuali pelaku)
  const notifyTaskStakeholders = async (taskObj, message, type = 'system', extraUserIds = [], taskIdOverride = undefined) => {
    if (!taskObj || !currentUser?.id) return;
    const assignees = getAssigneesArray(taskObj.assignedTo);
    const targetSet = new Set([
      ...assignees.map(Number),
      Number(taskObj.assignedBy),
      ...extraUserIds.map(Number),
    ]);

    const items = [];
    targetSet.forEach((uid) => {
      if (uid && !Number.isNaN(uid) && String(uid) !== String(currentUser.id)) {
        items.push({
          userId: uid,
          type,
          message,
          taskId: taskIdOverride !== undefined ? taskIdOverride : taskObj.id,
        });
      }
    });

    if (items.length > 0) {
      await sendNotifications(items);
    }
  };

  const formatDateTime = (val) => {
    if (!val) return '-';
    try {
      const dateObj = new Date(val);
      if (isNaN(dateObj.getTime())) {
        return val.substring(0, 16).replace('T', ' ');
      }
      const pad = (n) => String(n).padStart(2, '0');
      return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())} ${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
    } catch (error) {
      return val.substring(0, 16).replace('T', ' ');
    }
  };

  // --- FUNGSI KAMERA LIVE TIMEMARK ---
  const stopTimemarkCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
  };

  const fetchTimemarkLocation = async () => {
    setCameraLocation(prev => ({ ...prev, address: 'Mendeteksi lokasi GPS...', loading: true }));

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCameraLocation({ address: 'Perangkat tidak mendukung GPS', coordsText: '', loading: false });
      return;
    }

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 30000
        });
      });

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      const coordsText = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      let resolvedAddress = `Koordinat: ${coordsText}`;

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=id`,
          { signal: controller.signal }
        );
        clearTimeout(timer);

        if (res.ok) {
          const geo = await res.json();
          const a = geo.address || {};
          const parts = [
            a.road || a.pedestrian || a.neighbourhood,
            a.suburb || a.village || a.town,
            a.city || a.county || a.municipality,
            a.state
          ].filter(Boolean);

          if (parts.length > 0) {
            resolvedAddress = parts.join(', ');
          } else if (geo.display_name) {
            resolvedAddress = geo.display_name.split(',').slice(0, 4).join(', ');
          }
        }
      } catch (geoErr) {
        // Fallback tetap tampilkan koordinat jika koneksi reverse geocoding lambat
      }

      setCameraLocation({ address: resolvedAddress, coordsText, loading: false });
    } catch (err) {
      setCameraLocation({
        address: 'Izin lokasi GPS belum aktif (aktifkan GPS di browser/HP)',
        coordsText: '',
        loading: false
      });
    }
  };

  const startTimemarkStream = async (facing) => {
    stopTimemarkCamera();
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Browser tidak mendukung akses kamera langsung (pastikan membuka web melalui HTTPS / localhost).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 1280 }
        },
        audio: false
      });

      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
      }
    } catch (err) {
      // Fallback jika kamera belakang tidak ada (misal di laptop)
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        cameraStreamRef.current = fallbackStream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = fallbackStream;
          await cameraVideoRef.current.play().catch(() => {});
        }
      } catch (err2) {
        setCameraError('Gagal mengakses kamera. Pastikan izin Kamera sudah diizinkan di browser/HP Anda.');
      }
    }
  };

  const openTimemarkCamera = (mode) => {
    setCameraTargetMode(mode);
    setCameraFacingMode('environment');
    setLiveClock(new Date());
    setIsCameraModalOpen(true);
    fetchTimemarkLocation();
  };

  const closeTimemarkCamera = () => {
    stopTimemarkCamera();
    setIsCameraModalOpen(false);
    setCameraError('');
  };

  // Jalankan stream & jam detik live saat Modal Kamera terbuka
  useEffect(() => {
    if (!isCameraModalOpen) {
      stopTimemarkCamera();
      return;
    }
    startTimemarkStream(cameraFacingMode);
    const clockTimer = setInterval(() => setLiveClock(new Date()), 1000);

    return () => {
      clearInterval(clockTimer);
      stopTimemarkCamera();
    };
  }, [isCameraModalOpen, cameraFacingMode]);

  // Helper gambar kotak sudut melengkung di Canvas (aman di semua Android WebView)
  const drawCanvasRoundedRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Helper memecah alamat panjang agar rapi di dalam watermark Canvas
  const wrapCanvasLines = (ctx, text, maxWidth, maxLines = 2) => {
    const words = String(text || '').split(' ');
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) {
          const rest = words.slice(i).join(' ');
          let trimmed = rest;
          while (ctx.measureText(trimmed + '...').width > maxWidth && trimmed.length > 5) {
            trimmed = trimmed.slice(0, -1);
          }
          lines.push(trimmed === rest ? rest : `${trimmed}...`);
          return lines;
        }
      } else {
        current = testLine;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  // Tangkap Foto dari Video -> Burn-in Timemark (Logo, Jam, Hari/Tanggal, Lokasi) -> Upload ke Supabase
  const handleCaptureTimemarkPhoto = async () => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      return alert('Kamera belum siap. Tunggu 1 detik lalu coba lagi.');
    }

    setIsCapturingPhoto(true);
    try {
      // Pertahankan rasio asli (portrait tetap portrait, landscape tetap landscape) dengan batas maksimal 1600px agar ringan
      const maxDim = 1600;
      let canvasW = video.videoWidth;
      let canvasH = video.videoHeight;
      if (Math.max(canvasW, canvasH) > maxDim) {
        const scale = maxDim / Math.max(canvasW, canvasH);
        canvasW = Math.round(canvasW * scale);
        canvasH = Math.round(canvasH * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');

      // 1. Gambar frame foto dari kamera
      ctx.drawImage(video, 0, 0, canvasW, canvasH);

      // 2. Muat Logo Perusahaan untuk di-stempel ke foto
      const logoImg = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = '/Logo_apps.png';
      });

      // 3. Siapkan teks Timemark
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} WIB`;
      const dateStr = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
      const brandStr = String(sysConfig.brandName || 'SYNTEGRA SERVICES').toUpperCase();
      const locStr = cameraLocation.address || 'Lokasi tidak tercatat';
      const picStr = `PIC: ${currentUser?.name || '-'}${cameraLocation.coordsText ? `  •  GPS: ${cameraLocation.coordsText}` : ''}`;

      // 4. Ukuran proporsional terhadap dimensi foto (bagus di portrait maupun landscape)
      const base = Math.min(canvasW, canvasH);
      const outerMargin = Math.max(14, Math.round(base * 0.028));
      const innerPad = Math.max(12, Math.round(base * 0.022));
      const accentW = Math.max(5, Math.round(base * 0.008));
      const logoBoxSize = Math.max(46, Math.round(base * 0.11));
      const gapLogoText = Math.max(12, Math.round(base * 0.02));

      const brandSize = Math.max(12, Math.round(base * 0.022));
      const timeSize = Math.max(20, Math.round(base * 0.044));
      const dateSize = Math.max(13, Math.round(base * 0.024));
      const locSize = Math.max(11, Math.round(base * 0.020));
      const picSize = Math.max(10, Math.round(base * 0.017));

      const boxW = Math.min(canvasW - outerMargin * 2, Math.round(canvasW * 0.94));
      const textStartX = outerMargin + accentW + innerPad + logoBoxSize + gapLogoText;
      const textMaxW = (outerMargin + boxW - innerPad) - textStartX;

      ctx.font = `600 ${locSize}px Arial, sans-serif`;
      const locLines = wrapCanvasLines(ctx, locStr, textMaxW, 2);

      const lineGap = Math.round(base * 0.009);
      const textBlockH =
        brandSize + lineGap +
        timeSize + lineGap +
        dateSize + lineGap +
        (locLines.length * (locSize + 4)) + lineGap +
        picSize;

      const boxH = Math.max(logoBoxSize + innerPad * 2, textBlockH + innerPad * 2);
      const boxX = outerMargin;
      const boxY = canvasH - outerMargin - boxH;

      // 5. Gambar kotak Timemark semi-transparan gelap + garis aksen emas di kiri
      ctx.save();
      drawCanvasRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(base * 0.018));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Garis aksen emas (khas Timemark)
      ctx.save();
      drawCanvasRoundedRect(ctx, boxX, boxY, accentW + 2, boxH, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.restore();

      // Kotak putih & Logo Perusahaan
      const logoX = boxX + accentW + innerPad;
      const logoY = boxY + Math.round((boxH - logoBoxSize) / 2);
      ctx.save();
      drawCanvasRoundedRect(ctx, logoX, logoY, logoBoxSize, logoBoxSize, Math.round(logoBoxSize * 0.16));
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      if (logoImg) {
        const logoPad = Math.round(logoBoxSize * 0.12);
        const avail = logoBoxSize - logoPad * 2;
        const ratio = Math.min(avail / logoImg.width, avail / logoImg.height);
        const drawW = logoImg.width * ratio;
        const drawH = logoImg.height * ratio;
        ctx.drawImage(
          logoImg,
          logoX + (logoBoxSize - drawW) / 2,
          logoY + (logoBoxSize - drawH) / 2,
          drawW,
          drawH
        );
      }

      // 6. Tulis teks Timemark ke Canvas
      ctx.textBaseline = 'top';
      let cursorY = boxY + innerPad;

      // Nama Perusahaan
      ctx.font = `900 ${brandSize}px Arial, sans-serif`;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(brandStr, textStartX, cursorY);
      cursorY += brandSize + lineGap;

      // Jam Besar
      ctx.font = `900 ${timeSize}px Arial, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(timeStr, textStartX, cursorY);
      cursorY += timeSize + lineGap;

      // Hari & Tanggal
      ctx.font = `700 ${dateSize}px Arial, sans-serif`;
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(dateStr, textStartX, cursorY);
      cursorY += dateSize + lineGap;

      // Alamat Lokasi (maks 2 baris)
      ctx.font = `600 ${locSize}px Arial, sans-serif`;
      ctx.fillStyle = '#cbd5e1';
      locLines.forEach(line => {
        ctx.fillText(line, textStartX, cursorY);
        cursorY += locSize + 4;
      });
      cursorY += Math.round(lineGap * 0.6);

      // PIC & GPS
      ctx.font = `600 ${picSize}px Arial, sans-serif`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(picStr, textStartX, cursorY);

      // 7. Konversi Canvas menjadi Blob JPEG & Upload ke Supabase Storage
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      if (!blob) throw new Error('Gagal memproses gambar dari kamera.');

      const timestampMs = Date.now();
      const storageName = `timemark_${timestampMs}_${currentUser.id}.jpg`;
      const displayName = `Timemark_${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}_${pad(now.getHours())}${pad(now.getMinutes())}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('task-attachments')
        .upload(storageName, blob, { contentType: 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('task-attachments')
        .getPublicUrl(storageName);

      const newAttachmentObj = {
        id: timestampMs,
        name: displayName,
        url: publicUrlData.publicUrl,
        type: 'image/jpeg',
        uploaderId: currentUser.id,
        uploadedAt: getNowStr(),
        locationAddress: locStr
      };

      // 8. Simpan ke Target yang sesuai ('detail' atau 'new_task')
      if (cameraTargetMode === 'detail' && selectedTask) {
        const currentAttachments = Array.isArray(selectedTask.attachments) ? selectedTask.attachments : [];
        const updatedAttachments = [...currentAttachments, newAttachmentObj];

        const { error: updateError } = await supabase
          .from('initial_tasks')
          .update({ attachments: updatedAttachments })
          .eq('id', selectedTask.id);
        if (updateError) throw updateError;

        const updatedTask = { ...selectedTask, attachments: updatedAttachments };
        setSelectedTask(updatedTask);
        setTasks(prev => prev.map(t => t.id === selectedTask.id ? updatedTask : t));

        // Kirim notifikasi lampiran baru (Foto Timemark)
        await notifyTaskStakeholders(
          selectedTask,
          `📷 ${currentUser.name} mengunggah foto Timemark baru pada tugas "${selectedTask.title}"`,
          'system'
        );
      } else {
        setCleaningPhotos(prev => [...prev, newAttachmentObj]);
      }

      closeTimemarkCamera();
    } catch (err) {
      alert('Gagal mengambil/upload foto Timemark: ' + err.message);
    } finally {
      setIsCapturingPhoto(false);
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploadedAttachments = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop().toLowerCase();
        const isValid = file.type.startsWith('image/') || file.type === 'application/pdf' || ['jpg', 'jpeg', 'png', 'pdf'].includes(fileExt);

        if (!isValid) {
          alert(`File "${file.name}" ditolak. Hanya format JPG, PNG, atau PDF yang diizinkan.`);
          continue;
        }

        const fileName = `lampiran_${Date.now()}_${i}_${currentUser.id}.${fileExt}`;

        const { error: uploadError } = await supabase.storage.from('task-attachments').upload(fileName, file);
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage.from('task-attachments').getPublicUrl(fileName);

        uploadedAttachments.push({
          id: Date.now() + i,
          name: file.name,
          url: publicUrlData.publicUrl,
          type: file.type,
          uploaderId: currentUser.id
        });
      }

      if (uploadedAttachments.length > 0) {
        const currentAttachments = Array.isArray(selectedTask.attachments) ? selectedTask.attachments : [];
        const updatedAttachments = [...currentAttachments, ...uploadedAttachments];

        const { error: updateError } = await supabase.from('initial_tasks').update({ attachments: updatedAttachments }).eq('id', selectedTask.id);
        if (updateError) throw updateError;

        const updatedTask = { ...selectedTask, attachments: updatedAttachments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));

        // NOTIFIKASI UPLOAD LAMPIRAN BUKTI
        await notifyTaskStakeholders(
          selectedTask,
          `📎 ${currentUser.name} menambahkan dokumen/foto baru pada tugas "${selectedTask.title}"`,
          'system'
        );

        if (notifsToInsert.length > 0) {
           await supabase.from('notifications').insert(notifsToInsert);
        }
      }
    } catch (err) {
      alert('Error terhubung ke server saat upload: ' + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = ''; 
    }
  };

  // 1. Fungsi Membuka Modal Backup
  const handleOpenBackup = () => {
    // Cari semua file PDF dari seluruh task
    const allPdfs = [];
    tasks.forEach(task => {
      (task.attachments || []).forEach(att => {
        if (att.type === 'application/pdf' || att.name.endsWith('.pdf')) {
          allPdfs.push(att);
        }
      });
    });
    setBackupPdfs(allPdfs);
    setBackupStep(allPdfs.length > 0 ? 1 : 2); // Jika ada PDF mulai dari step 1, jika tidak langsung step 2 (Excel)
    setDeleteConfirmText('');
    setIsBackupModalOpen(true);
  };

  // 2. Fungsi Download Semua PDF (Dijadikan .zip) - VERSI TAHAN BANTING
  const handleDownloadPDFs = async () => {
    setIsProcessingBackup(true);
    try {
      const zip = new JSZip();
      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < backupPdfs.length; i++) {
        const pdf = backupPdfs[i];
        
        try {
          // Deteksi apakah ini link Supabase
          const isSupabase = pdf.url && pdf.url.includes('/task-attachments/');
          let blob;

          if (isSupabase) {
             const urlParts = pdf.url.split('/task-attachments/');
             let storageFileName = urlParts.length > 1 ? urlParts[1] : null;
             
             if (storageFileName) {
                storageFileName = storageFileName.split('?')[0]; // Bersihkan param
                const { data, error } = await supabase.storage.from('task-attachments').download(storageFileName);
                if (error) throw error;
                blob = data;
             }
          }

          // Jika bukan Supabase atau gagal, coba fetch URL biasa
          if (!blob && pdf.url) {
             const response = await fetch(pdf.url);
             if (!response.ok) throw new Error(`Gagal akses URL (Status: ${response.status})`);
             blob = await response.blob();
          }

          // Jika berhasil dapat file-nya, masukkan ke dalam ZIP
          if (blob) {
             zip.file(pdf.name || `dokumen_${i}.pdf`, blob);
             successCount++;
          } else {
             throw new Error("File tidak ditemukan atau kosong");
          }
        } catch (fileErr) {
          // JIKA 1 FILE GAGAL, HANYA CATAT DI CONSOLE, JANGAN STOP PROSES
          console.warn(`Melewati file rusak (${pdf.name}):`, fileErr.message);
          failCount++;
        }
      }

      // Generate file ZIP jika ada minimal 1 file yang sukses didownload
      if (successCount > 0) {
        const zipContent = await zip.generateAsync({ type: 'blob' });
        saveAs(zipContent, `Backup_PDF_Tasks_${new Date().getTime()}.zip`);
      } else if (backupPdfs.length > 0) {
        alert("Perhatian: Semua file PDF gagal didownload. Kemungkinan URL di database adalah URL lama yang sudah mati.");
      }

      // Beri info jika ada file yang gagal terdownload (opsional)
      if (failCount > 0) {
         console.log(`Berhasil: ${successCount} PDF. Gagal/Dilewati: ${failCount} PDF.`);
      }

      setBackupStep(2); // Lanjut otomatis ke step download Excel
    } catch (error) {
      alert("Terjadi kesalahan sistem saat membuat file ZIP: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // 3. Fungsi Download Excel (beserta Gambar di dalamnya)
  const handleDownloadExcel = async () => {
    setIsProcessingBackup(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Data Tasks');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Judul Tugas', key: 'title', width: 30 },
        { header: 'Deskripsi', key: 'description', width: 40 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Dibuat Oleh', key: 'assignedBy', width: 20 },
        { header: 'Deadline', key: 'dueDate', width: 20 },
        { header: 'Lampiran Gambar', key: 'image', width: 40 }
      ];

      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        const row = worksheet.addRow({
          id: t.id,
          title: t.title,
          description: t.description,
          status: t.status,
          assignedBy: getUserName(t.assignedBy),
          dueDate: t.dueDate
        });

        // Cari lampiran gambar
        const images = (t.attachments || []).filter(a => a.type?.startsWith('image/') || a.name?.match(/\.(jpeg|jpg|png)$/i));
        
        if (images.length > 0) {
          row.height = 100; // Tinggikan baris untuk gambar
          try {
            const urlParts = images[0].url.split('/task-attachments/');
            const storageFileName = urlParts.length > 1 ? urlParts[1] : null;
            
            let buffer;
            if (storageFileName) {
               // Gunakan Supabase SDK untuk menarik data gambar
               const { data, error } = await supabase.storage.from('task-attachments').download(storageFileName);
               if (error) throw error;
               buffer = await data.arrayBuffer();
            } else {
               const response = await fetch(images[0].url);
               buffer = await response.arrayBuffer();
            }

            const imageId = workbook.addImage({
              buffer: buffer,
              extension: 'png',
            });
            
            worksheet.addImage(imageId, {
              tl: { col: 6, row: row.number - 1 },
              ext: { width: 100, height: 100 }
            });
          } catch (imgErr) {
            console.warn("Gagal memuat gambar untuk excel:", imgErr);
          }
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(new Blob([buffer]), `Backup_Tasks_${new Date().getTime()}.xlsx`);
      setBackupStep(3); // Lanjut ke step reset database
    } catch (error) {
      alert("Gagal membuat Excel: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // 4. Fungsi Kosongkan Database (Berdasarkan Tanggal)
  const handleEmptyDatabase = async () => {
    if (!deleteDateLimit) {
      return alert('Pilih batas tanggal penghapusan terlebih dahulu!');
    }
    if (deleteConfirmText !== 'kosongkan') {
      return alert('Ketik "kosongkan" dengan benar untuk melanjutkan!');
    }
    
    setIsProcessingBackup(true);
    try {
      // Menambahkan waktu 23:59:59 agar mencakup seluruh hari pada tanggal yang dipilih
      const cutoffDate = `${deleteDateLimit}T23:59:59.999Z`;

      // Menghapus data task yang tanggal dibuatnya (created_at) SEBELUM atau SAMA DENGAN cutoffDate
      const { error } = await supabase
        .from('initial_tasks')
        .delete()
        .lte('created_at', cutoffDate);

      if (error) throw error;
      
      alert(`Berhasil! Data pekerjaan sampai tanggal ${deleteDateLimit} telah dihapus permanen.`);
      
      // Memuat ulang data dari database agar layar langsung ter-update
      loadTasksFromDB(); 
      
      setIsBackupModalOpen(false);
      setDeleteConfirmText('');
      setDeleteDateLimit('');
    } catch (error) {
      alert("Gagal menghapus database: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  const handleBulkDeleteUsers = async () => {
    if (selectedUsers.length === 0) return;
    if (!window.confirm(`Yakin ingin menghapus ${selectedUsers.length} pengguna secara massal? Data tidak dapat dikembalikan.`)) return;

    try {
      const { error } = await supabase.from('initial_users').delete().in('id', selectedUsers);
      if (!error) {
        setUsers(users.filter(u => !selectedUsers.includes(u.id)));
        setSelectedUsers([]); 
        alert(`${selectedUsers.length} Pengguna berhasil dihapus!`);
      } else {
        alert('Gagal menghapus: ' + error.message);
      }
    } catch (error) {
      alert('Gagal terhubung ke server database.');
    }
  };

  const handleDeleteAttachment = async (attachmentId, fileName) => {
    if (!window.confirm(`Yakin ingin menghapus dokumen "${fileName}"?`)) return;

    try {
      const filtered = (selectedTask.attachments || []).filter(a => a.id !== attachmentId);
      const { error } = await supabase.from('initial_tasks').update({ attachments: filtered }).eq('id', selectedTask.id);
      if(!error) {
        const updatedTask = { ...selectedTask, attachments: filtered };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
      } else {
        alert('Gagal menghapus: ' + error.message);
      }
    } catch (err) {
      alert('Gagal terhubung ke server saat hapus file.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const targetTaskId = (activeTab === 'chat' && activeChatId) ? activeChatId : selectedTask?.id;
    if (!targetTaskId) return;

    const commentObj = { 
      id: Date.now(), 
      userId: currentUser?.id, 
      text: newComment, 
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) 
    };

    let updatedCommentsArray = [];
    const targetTask = tasks.find(t => t.id === targetTaskId);
    if (!targetTask) return;

    const currentComments = Array.isArray(targetTask.comments) ? targetTask.comments : [];
    updatedCommentsArray = [...currentComments, commentObj];

    const updatedTask = { ...targetTask, comments: updatedCommentsArray };
    setTasks(tasks.map(t => t.id === targetTaskId ? updatedTask : t));
    setNewComment('');

    if (selectedTask && selectedTask.id === targetTaskId) {
        setSelectedTask(updatedTask);
    }

    const previewText = commentObj.text.length > 45 ? `${commentObj.text.substring(0, 45)}...` : commentObj.text;

    try {
      await supabase.from('initial_tasks').update({ comments: updatedCommentsArray }).eq('id', targetTaskId);
      await notifyTaskStakeholders(
        targetTask,
        `💬 ${currentUser.name} di "${targetTask.title}": "${previewText}"`,
        'chat'
      );
    } catch (err) {
      console.error('Koneksi error saat simpan chat', err);
    }
  };

  // Helper Inti: Simpan Pemetaan Atasan ke Supabase (hrd_settings) + Anti Duplikat & Cek RLS
  const persistManagerSupervisorsToDB = async (dataToSave) => {
    localStorage.setItem('syntegra_manager_supervisors', JSON.stringify(dataToSave));

    const { data: existingRows, error: selectErr } = await supabase
      .from('hrd_settings')
      .select('id')
      .eq('setting_type', 'MANAGER_SUPERVISORS')
      .order('id', { ascending: false });

    if (selectErr) throw selectErr;

    if (existingRows && existingRows.length > 0) {
      const latestId = existingRows[0].id;
      const { data: updatedRows, error: updErr } = await supabase
        .from('hrd_settings')
        .update({ setting_data: dataToSave })
        .eq('id', latestId)
        .select();

      if (updErr) throw updErr;
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Perubahan tidak tersimpan ke tabel hrd_settings (periksa izin RLS Update di Supabase).');
      }

      // Bersihkan baris duplikat lama jika ada lebih dari 1 baris MANAGER_SUPERVISORS
      if (existingRows.length > 1) {
        const dupIds = existingRows.slice(1).map(r => r.id);
        await supabase.from('hrd_settings').delete().in('id', dupIds);
      }
    } else {
      const { data: insertedRows, error: insErr } = await supabase
        .from('hrd_settings')
        .insert([{ setting_type: 'MANAGER_SUPERVISORS', setting_data: dataToSave }])
        .select();

      if (insErr) throw insErr;
      if (!insertedRows || insertedRows.length === 0) {
        throw new Error('Data gagal ditambahkan ke tabel hrd_settings (periksa izin RLS Insert di Supabase).');
      }
    }
  };

  const handleSaveConfig = async () => {
    try {
      const { error } = await supabase
        .from('settings')
        .update({
           brand_name: configForm.brandName,
           auto_email: configForm.autoEmail,
           maintenance_mode: configForm.maintenanceMode,
           max_upload_size: configForm.maxUploadSize, 
           session_timeout: configForm.sessionTimeout, 
           strict_mode: configForm.strictMode,
           project_codes: configForm.projectCodes,
           task_codes: configForm.taskCodes
        })
        .eq('id', 1);
      
      if (!error) {
        localStorage.setItem('syntegra_project_codes', configForm.projectCodes || '');
        localStorage.setItem('syntegra_task_codes', configForm.taskCodes || '');
        setSysConfig(configForm);

        // Ikut simpan pemetaan atasan saat user menekan tombol biru "Simpan Pengaturan"
        try {
          await persistManagerSupervisorsToDB(managerSupervisors);
        } catch (supErr) {
          alert('Pengaturan umum tersimpan, namun pemetaan atasan gagal disimpan ke database: ' + supErr.message);
          return;
        }

        alert('Pengaturan sistem & pemetaan atasan berhasil disimpan permanen!');
      } else {
        alert('Gagal menyimpan pengaturan: ' + error.message);
      }
    } catch (error) {
      alert('Error gagal terhubung ke server saat menyimpan pengaturan.');
    }
  };

  const handleSaveDirekturAccess = async (direktur) => {
    try {
        const { error } = await supabase.from('initial_users')
            .update({ 
                crossDivision: direktur.crossDivision, 
                accessible_divisions: direktur.accessible_divisions 
            })
            .eq('id', direktur.id);
            
        if (!error) {
            alert(`Hak akses untuk Direktur ${direktur.name} berhasil disimpan!`);
        } else {
            alert("Gagal menyimpan: " + error.message);
        }
    } catch (err) {
        alert("Error koneksi server database.");
    }
  };

  // Simpan Pemetaan Atasan Langsung (Tombol Hijau)
  const handleSaveManagerSupervisors = async () => {
    setIsSavingSupervisors(true);
    try {
      await persistManagerSupervisorsToDB(managerSupervisors);
      alert('Pemetaan atasan langsung berhasil disimpan permanen!');
    } catch (err) {
      alert('Gagal menyimpan pemetaan atasan ke database: ' + err.message);
    } finally {
      setIsSavingSupervisors(false);
    }
  };

  // Penentu Otomatis Tanda Tangan Atasan pada Laporan PDF (Manager, Staff per Divisi & Override per Orang)
  const resolveTaskApprover = (task, picUser) => {
    const picId = picUser?.id ? String(picUser.id) : null;
    const picRole = String(picUser?.role || '').toLowerCase();
    const picDivKey = picUser?.division ? `div__${picUser.division}` : '';

    // 1. Jika pembuat/pelaksana adalah level Manager / Direksi / Admin
    if (['manager', 'direksi', 'admin'].includes(picRole)) {
      const configuredSupId = picId ? managerSupervisors[picId] : '';
      if (configuredSupId && configuredSupId !== '__BLANK__') {
        const supUser = users.find(u => String(u.id) === String(configuredSupId));
        if (supUser && String(supUser.id) !== picId) {
          return {
            name: supUser.name,
            label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
            isBlank: false
          };
        }
      }
      return {
        name: '',
        label: 'Atasan Langsung / Direksi',
        isBlank: true
      };
    }

    // 2. Jika pembuat/pelaksana adalah Staff:
    // 2A. Cek pengaturan khusus untuk Staff ini terlebih dahulu
    const personalSupId = picId ? managerSupervisors[picId] : '';
    if (personalSupId === '__BLANK__') {
      return { name: '', label: 'Atasan Langsung', isBlank: true };
    }
    if (personalSupId) {
      const supUser = users.find(u => String(u.id) === String(personalSupId));
      if (supUser && String(supUser.id) !== picId) {
        return {
          name: supUser.name,
          label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
          isBlank: false
        };
      }
    }

    // 2B. Cek pengaturan Atasan Default per Divisi untuk Staff ini
    const divSupId = picDivKey ? managerSupervisors[picDivKey] : '';
    if (divSupId === '__BLANK__') {
      return { name: '', label: 'Atasan Langsung', isBlank: true };
    }
    if (divSupId) {
      const supUser = users.find(u => String(u.id) === String(divSupId));
      if (supUser && String(supUser.id) !== picId) {
        return {
          name: supUser.name,
          label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
          isBlank: false
        };
      }
    }

    // 2C. Fallback otomatis jika divisi & staff belum diatur di panel pemetaan
    if (task.approved_by && String(task.approved_by) !== picId) {
      const approver = users.find(u => String(u.id) === String(task.approved_by));
      if (approver) {
        return {
          name: approver.name,
          label: approver.position || 'Pemberi Tugas / Atasan',
          isBlank: false
        };
      }
    }

    if (task.assignedBy && String(task.assignedBy) !== picId) {
      const assigner = users.find(u => String(u.id) === String(task.assignedBy));
      if (assigner) {
        return {
          name: assigner.name,
          label: assigner.position || 'Pemberi Tugas / Atasan',
          isBlank: false
        };
      }
    }

    if (picUser?.division) {
      const divManager =
        users.find(u => !u.isResign && u.role === 'manager' && u.division === picUser.division && String(u.id) !== picId) ||
        users.find(u => !u.isResign && u.role === 'manager' && getDepartment(u.division) === getDepartment(picUser.division) && String(u.id) !== picId);
      if (divManager) {
        return {
          name: divManager.name,
          label: divManager.position || 'Manager Divisi',
          isBlank: false
        };
      }
    }

    return {
      name: '',
      label: 'Pemberi Tugas / Atasan',
      isBlank: true
    };
  };

  const handleStatusUpdate = async (taskId, newStatus) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // ===== TAMBAHAN: VALIDASI MODE DISIPLIN =====
    if (newStatus === 'done' && sysConfig.strictMode) {
      if (!task.attachments || task.attachments.length === 0) {
        alert("MODE DISIPLIN AKTIF: Anda wajib melampirkan minimal 1 bukti (foto/dokumen) sebelum menyelesaikan tugas ini!");
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...task }); 
        }
        return; 
      }
    }
    // ============================================

    const assignees = getAssigneesArray(task.assignedTo);
    const isSelfTask = assignees.length === 1 && String(assignees[0]) === String(currentUser.id) && String(task.assignedBy) === String(currentUser.id);

    let statusToSave = newStatus;
    
    if (newStatus === 'done' && currentUser.role === 'staff' && !isSelfTask) {
      statusToSave = 'waiting-approval';
      alert("Tugas dikirim untuk menunggu persetujuan.");
    }

    try {
      const updatePayload = { status: statusToSave };
      
      if (statusToSave === 'done') {
        updatePayload.completed_at = getNowStr();
        updatePayload.approved_by = currentUser.id; 
      } else if (statusToSave !== 'waiting-approval') {
        updatePayload.completed_at = null;
        updatePayload.approved_by = null;
      }

      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        loadTasksFromDB();
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...selectedTask, ...updatePayload });
        }

        // Notifikasi Update Status (#4) & Waiting Approval (#5)
        const adminIds = statusToSave === 'waiting-approval'
          ? users.filter(u => !u.isResign && u.role === 'admin').map(u => u.id)
          : [];
        const statusMsg =
          statusToSave === 'waiting-approval'
            ? `⏳ ${currentUser.name} mengajukan penyelesaian tugas "${task.title}" (Menunggu Approval)`
            : `📝 ${currentUser.name} mengubah status tugas "${task.title}" menjadi ${statusToSave.toUpperCase()}`;

        await notifyTaskStakeholders(task, statusMsg, 'system', adminIds);
      } else {
        alert("Gagal mengupdate database.");
      }
    } catch (error) {
      console.error(error);
    }
  };

  const [taskFormType, setTaskFormType] = useState('regular');
  const [taskAssignMode, setTaskAssignMode] = useState('personal'); // 'personal' | 'delegate'
  const [cleaningPhotos, setCleaningPhotos] = useState([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  
  // STATE KANBAN & ANIMASI
  const [expandedTaskDates, setExpandedTaskDates] = useState({});
  const [movingTaskId, setMovingTaskId] = useState(null);

  // FUNGSI AUTO-COLLAPSE SIDEBAR SAAT BUKA DETAIL
  const handleOpenTaskDetail = (task) => {
    setSelectedTask(task);
    setIsChatOpen(false); // PASTIKAN BARIS INI ADA: Tutup chat saat buka tugas baru
    setIsEditingDesc(false);
    setEditingMsgId(null);
    if (window.innerWidth >= 768) setIsSidebarOpen(false); // Otomatis tutup sidebar di Laptop/PC
  };

  // FUNGSI OTOMATIS BUKA SIDEBAR KEMBALI SAAT TUTUP DETAIL
  const handleCloseTaskDetail = () => {
    setSelectedTask(null);
    setIsChatOpen(false);
    setIsEditingDesc(false);
    if (window.innerWidth >= 768) setIsSidebarOpen(true); // Buka kembali sidebar di Laptop/PC
  };

  // FUNGSI DRAG & DROP KANBAN TASK
  const handleDropTask = async (e, targetStatus, targetDateKey) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    setMovingTaskId(null);
    if (!taskId) return;

    const task = tasks.find(t => String(t.id) === String(taskId));
    if (!task) return;
    if (task.status === targetStatus && task.dueDate?.startsWith(targetDateKey)) return; // Tidak ada perubahan

    if (targetStatus === 'done' && sysConfig.strictMode && (!task.attachments || task.attachments.length === 0)) {
       return alert("MODE DISIPLIN AKTIF: Anda wajib melampirkan minimal 1 bukti (foto/dokumen) sebelum menyelesaikan tugas ini! Silakan klik tugas untuk melampirkan.");
    }

    const assignees = getAssigneesArray(task.assignedTo);
    const isSelfTask = assignees.length === 1 && String(assignees[0]) === String(currentUser.id) && String(task.assignedBy) === String(currentUser.id);
    
    let finalStatus = targetStatus;
    if (targetStatus === 'done' && currentUser.role === 'staff' && !isSelfTask) {
       finalStatus = 'waiting-approval';
       alert("Pekerjaan digeser ke Selesai. Menunggu persetujuan (Approval) Atasan.");
    }

    // Ganti Tanggal jika dipindah ke Accordion hari lain
    let newDueDate = task.dueDate;
    if (targetDateKey !== 'Tanpa Tanggal' && !task.dueDate?.startsWith(targetDateKey)) {
       const oldTime = task.dueDate ? task.dueDate.substring(11) : '23:59:00';
       newDueDate = `${targetDateKey}T${oldTime}`;
    }

    // Optimistic Update (Ubah di layar dulu agar cepat)
    setTasks(tasks.map(t => String(t.id) === String(taskId) ? { ...t, status: finalStatus, dueDate: newDueDate } : t));

    try {
      const updatePayload = { status: finalStatus, dueDate: newDueDate };
      if (finalStatus === 'done') {
        updatePayload.completed_at = getNowStr();
        updatePayload.approved_by = currentUser.id;
      } else if (finalStatus !== 'waiting-approval') {
        updatePayload.completed_at = null;
        updatePayload.approved_by = null;
      }
      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        // NOTIFIKASI DRAG & DROP (Status, Waiting Approval, dan/atau Pindah Tanggal)
        const isStatusChanged = task.status !== finalStatus;
        const isDateChanged = newDueDate !== task.dueDate;
        const adminIds = finalStatus === 'waiting-approval'
          ? users.filter(u => !u.isResign && u.role === 'admin').map(u => u.id)
          : [];

        if (isStatusChanged) {
          const statusMsg =
            finalStatus === 'waiting-approval'
              ? `⏳ ${currentUser.name} memindahkan "${task.title}" ke Selesai (Menunggu Approval)`
              : `📝 ${currentUser.name} memindahkan status "${task.title}" menjadi ${finalStatus.toUpperCase()}`;
          await notifyTaskStakeholders(task, statusMsg, 'system', adminIds);
        }

        if (isDateChanged) {
          await notifyTaskStakeholders(
            task,
            `📅 ${currentUser.name} memindahkan jadwal tugas "${task.title}" ke tanggal ${formatDateTime(newDueDate)}`,
            'system'
          );
        }
      } else {
        loadTasksFromDB(); // Rollback jika error
      }
    } catch (error) { loadTasksFromDB(); }
  };

  const handleOpenTaskModal = (formType, assignMode = 'personal') => {
    try {
      setTaskFormType(formType);
      setTaskAssignMode(assignMode);
      setCleaningPhotos([]); // Bersihkan sisa lampiran sebelumnya
      
      // Keamanan ekstra untuk memastikan ID User terbaca
      const safeAssignees = (assignMode === 'personal' && currentUser?.id) ? [currentUser.id] : [];
      
      setNewTask({ 
        title: '', 
        description: '', 
        assignedTo: safeAssignees, 
        priority: 'medium', 
        dueDate: '',
        projectCode: '',
        taskCode: ''
      });
      
      // Eksekusi pembukaan modal
      setIsModalOpen(true);
    } catch (error) {
      console.error("[ERROR] Gagal membuka formulir tugas:", error);
      alert("Terjadi kesalahan sistem saat membuka formulir. Silakan refresh halaman.");
    }
  };

  const handleUploadCleaningPhoto = async (e) => {
    const files = Array.from(e.target.files);
    if (!files || files.length === 0) return;
    
    setIsUploadingPhoto(true);
    try {
      const uploadedPhotos = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop().toLowerCase();
        const isValid = file.type.startsWith('image/') || file.type === 'application/pdf' || ['jpg', 'jpeg', 'png', 'pdf'].includes(fileExt);

        if (!isValid) {
          alert(`File "${file.name}" ditolak. Hanya format JPG, PNG, atau PDF yang diizinkan.`);
          continue;
        }

        const fileName = `lampiran_${Date.now()}_${i}_${currentUser.id}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage.from('task-attachments').upload(fileName, file);
        if (uploadError) throw uploadError;
        
        const { data: publicUrlData } = supabase.storage.from('task-attachments').getPublicUrl(fileName);
        
        uploadedPhotos.push({
          id: Date.now() + i, 
          name: file.name, 
          url: publicUrlData.publicUrl, 
          type: file.type, 
          uploaderId: currentUser.id
        });
      }

      if (uploadedPhotos.length > 0) {
        setCleaningPhotos(prev => [...prev, ...uploadedPhotos]);
      }
    } catch (err) {
      alert('Gagal upload lampiran: ' + err.message);
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleApproveTask = async (taskId, isApproved) => {
    const finalStatus = isApproved ? 'done' : 'in-progress';
    try {
      const updatePayload = { 
        status: finalStatus,
        completed_at: isApproved ? getNowStr() : null,
        approved_by: isApproved ? currentUser.id : null 
      };

      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        alert(isApproved ? "Berhasil di-approve!" : "Tugas dikembalikan untuk direvisi.");
        loadTasksFromDB();
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...selectedTask, ...updatePayload });
        }

        const task = tasks.find(t => t.id === taskId);
        if (task) {
          await notifyTaskStakeholders(
            task,
            isApproved
              ? `✅ ${currentUser.name} menyetujui (Approve) penyelesaian tugas "${task.title}"!`
              : `❌ ${currentUser.name} menolak tugas "${task.title}" — butuh direvisi.`,
            'system'
          );
        }
      } else {
        alert("Gagal memproses: " + error.message);
      }
    } catch (error) {
      alert("Koneksi bermasalah.");
    }
  };

  const handleDeleteTask = async (taskId, taskTitle) => {
    if (currentUser.role !== 'admin' && !currentUser.tm_delete_tasks) return alert("Akses ditolak. Anda tidak memiliki hak untuk menghapus tugas.");
    if (!window.confirm(`PERINGATAN: Yakin ingin menghapus tugas "${taskTitle}"?`)) return;

    const taskBeforeDelete = tasks.find(t => String(t.id) === String(taskId));

    try {
      const { error } = await supabase.from('initial_tasks').delete().eq('id', taskId);
      if (!error) {
        if (taskBeforeDelete) {
          // taskId diset null agar saat diklik tidak mencari tugas yang sudah terhapus
          await notifyTaskStakeholders(
            taskBeforeDelete,
            `🗑️ ${currentUser.name} menghapus tugas "${taskTitle}"`,
            'system',
            [],
            null
          );
        }
        alert("Tugas berhasil dihapus permanen!");
        setTasks(prevTasks => prevTasks.filter(t => t.id !== taskId));
        if (selectedTask && selectedTask.id === taskId) handleCloseTaskDetail();
      } else {
        alert("Gagal menghapus tugas: " + error.message);
      }
    } catch (err) {
      alert("Gagal terhubung ke database saat menghapus tugas.");
    }
  };

  const loadTasksFromDB = async () => {
    try {
      const { data, error } = await supabase
        .from('initial_tasks')
        .select('*')
        .order('id', { ascending: false });
        
      if (data) {
        setTasks(data);
      }
    } catch (error) {
      console.error("Gagal memuat data tugas:", error);
      setTasks([]);
    }
  };
  
  const fetchNotifications = async () => {
    if (!currentUser?.id) return;
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('userId', Number(currentUser.id))
        .order('id', { ascending: false })
        .limit(60);

      if (error) {
        console.error('[TaskManagement] Gagal menarik notifikasi:', error.message);
        return;
      }
      setNotifications(data || []);
    } catch (error) {
      console.error('Gagal menarik notifikasi:', error);
    }
  };

  useEffect(() => {
    if (!currentUser?.id) return;

    loadTasksFromDB();
    fetchNotifications();
    checkTaskDeadlineAndOverdue(currentUser.id, true).then((inserted) => {
      if (inserted) fetchNotifications();
    });

    const notifChannel = supabase
      .channel(`tm-realtime-notifs-${currentUser.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
        if (String(payload.new.userId) === String(currentUser.id)) {
          fetchNotifications();

          const notifSound = new Audio('/Notif_suara.mp3');
          notifSound.play().catch(() => {});

          if ('Notification' in window && Notification.permission === 'granted') {
            const titleMap = {
              mail: 'Pesan Internal Baru',
              chat: 'Chat Tugas Baru',
              task: 'Tugas Baru Masuk',
              deadline: 'Pengingat Deadline / Overdue',
              applicant: 'Pelamar Baru Masuk',
              hrd: 'Info HRD / Rekrutmen',
              payslip: 'Slip Gaji Tersedia',
              finance: 'Info Finance / Approval',
              system: 'Update Aktivitas Tugas',
            };
            new Notification(titleMap[payload.new.type] || 'Notifikasi Sistem', {
              body: payload.new.message,
              icon: '/Logo_apps.png',
              badge: '/Logo_apps.png',
              vibrate: [200, 100, 200],
            });
          }
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, (payload) => {
        if (!payload.new?.userId || String(payload.new.userId) === String(currentUser.id)) {
          fetchNotifications();
        }
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notifications' }, () => {
        fetchNotifications();
      })
      .subscribe();

    // Sinkronisasi instan antar halaman/tab (Mirror dengan PortalHome)
    let syncChannel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      syncChannel = new BroadcastChannel('syntegra_notif_sync');
      syncChannel.onmessage = () => fetchNotifications();
    }

    const taskChannel = supabase
      .channel('realtime-tasks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'initial_tasks' }, () => {
        loadTasksFromDB();
      })
      .subscribe();

    const fallbackInterval = setInterval(() => {
      loadTasksFromDB();
      fetchNotifications();
    }, 10000);

    const deadlineInterval = setInterval(() => {
      checkTaskDeadlineAndOverdue(currentUser.id, true).then((inserted) => {
        if (inserted) fetchNotifications();
      });
    }, 60000);

    return () => {
      supabase.removeChannel(notifChannel);
      supabase.removeChannel(taskChannel);
      if (syncChannel) syncChannel.close();
      clearInterval(fallbackInterval);
      clearInterval(deadlineInterval);
    };
  }, [currentUser?.id]);
  
  const [selectedTask, setSelectedTask] = useState(null);
  const [newComment, setNewComment] = useState(''); 
  const [newTask, setNewTask] = useState({ title: '', description: '', assignedTo: [], priority: 'medium', dueDate: '', projectCode: '', taskCode: '' });
  
  // STATE BARU: UI Modal & Fitur Interaktif
  const [isChatOpen, setIsChatOpen] = useState(false); // Toggle Split View
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editDescText, setEditDescText] = useState('');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editMsgText, setEditMsgText] = useState('');
  const [isExtending, setIsExtending] = useState(false);
  const [extendForm, setExtendForm] = useState({ date: '', reason: '' });

  // Reset state saat modal dibuka/tutup
  useEffect(() => {
    if (pendingOpenChatRef.current) {
      setIsChatOpen(true);
      pendingOpenChatRef.current = false;
    } else {
      setIsChatOpen(false);
    }
    setIsEditingDesc(false);
    setEditingMsgId(null);
    setIsExtending(false);
    setExtendForm({ date: '', reason: '' });
  }, [selectedTask?.id]);

  // --- FITUR SMART AUTO-NUMBERING, BULLET & FORMAT TEKS KETERANGAN TUGAS ---
  const handleSmartDescKeyDown = (e, currentValue, setValue) => {
    const el = e.target;
    const value = String(currentValue || '');
    const start = el.selectionStart;
    const end = el.selectionEnd;

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const nextNewline = value.indexOf('\n', end);
    const lineEnd = nextNewline === -1 ? value.length : nextNewline;
    const lineBeforeCursor = value.slice(lineStart, start);
    const fullCurrentLine = value.slice(lineStart, lineEnd);

    // 1. Ketik "-" atau "*" di awal baris lalu Spasi -> otomatis jadi bullet "• "
    if (e.key === ' ' && start === end) {
      const bulletTrigger = lineBeforeCursor.match(/^(\s*)[-*]$/);
      if (bulletTrigger) {
        e.preventDefault();
        const indent = bulletTrigger[1];
        const nextVal = value.slice(0, lineStart) + `${indent}• ` + value.slice(end);
        const nextCursor = lineStart + indent.length + 2;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }
    }

    // 2. Tombol Tab / Shift+Tab untuk indentasi sub-poin tanpa pindah fokus
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const matchSpaces = fullCurrentLine.match(/^ {1,3}/);
        if (matchSpaces) {
          const removeLen = matchSpaces[0].length;
          const nextVal = value.slice(0, lineStart) + fullCurrentLine.slice(removeLen) + value.slice(lineEnd);
          const nextCursor = Math.max(lineStart, start - removeLen);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
          });
        }
      } else {
        const nextVal = value.slice(0, lineStart) + '   ' + value.slice(lineStart);
        const nextCursor = start + 3;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
      }
      return;
    }

    // 3. Tombol Enter: Auto-lanjutkan Numbering (1. -> 2.), Huruf (a. -> b.), atau Bullet (• -> •)
    if (e.key === 'Enter' && !e.shiftKey) {
      // A. Cek format angka: "1. "
      const numMatch = lineBeforeCursor.match(/^(\s*)(\d+)\.\s(.*)$/);
      if (numMatch) {
        e.preventDefault();
        const indent = numMatch[1];
        const num = Number(numMatch[2]);
        const isEmptyItem = fullCurrentLine.trim() === `${num}.`;

        if (isEmptyItem) {
          // Kosongkan baris list jika user menekan Enter tanpa isi teks
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const before = value.slice(0, start);
        const after = value.slice(end);
        const firstNl = after.indexOf('\n');
        const restOfLine = firstNl === -1 ? after : after.slice(0, firstNl);
        let belowText = firstNl === -1 ? '' : after.slice(firstNl + 1);

        // Auto-renumber nomor urut di bawahnya jika menyisipkan di tengah list
        if (belowText) {
          const belowLines = belowText.split('\n');
          let expected = num + 1;
          for (let i = 0; i < belowLines.length; i++) {
            const m = belowLines[i].match(/^(\s*)(\d+)\.(\s.*)$/);
            if (m && m[1] === indent && Number(m[2]) === expected) {
              belowLines[i] = `${m[1]}${expected + 1}.${m[3]}`;
              expected++;
            } else {
              break;
            }
          }
          belowText = '\n' + belowLines.join('\n');
        }

        const insertion = `\n${indent}${num + 1}. `;
        const nextVal = before + insertion + restOfLine.replace(/^\s+/, '') + belowText;
        const nextCursor = before.length + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }

      // B. Cek format huruf: "a. " atau "A. "
      const letterMatch = lineBeforeCursor.match(/^(\s*)([a-yA-Y])\.\s(.*)$/);
      if (letterMatch) {
        e.preventDefault();
        const indent = letterMatch[1];
        const letter = letterMatch[2];
        const isEmptyItem = fullCurrentLine.trim() === `${letter}.`;

        if (isEmptyItem) {
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const nextChar = String.fromCharCode(letter.charCodeAt(0) + 1);
        const insertion = `\n${indent}${nextChar}. `;
        const nextVal = value.slice(0, start) + insertion + value.slice(end).replace(/^ +/, '');
        const nextCursor = start + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }

      // C. Cek format bullet: "• ", "- ", atau "* "
      const bulletMatch = lineBeforeCursor.match(/^(\s*)(•|-|\*)\s(.*)$/);
      if (bulletMatch) {
        e.preventDefault();
        const indent = bulletMatch[1];
        const sym = bulletMatch[2];
        const isEmptyItem = fullCurrentLine.trim() === sym;

        if (isEmptyItem) {
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const insertion = `\n${indent}• `;
        const nextVal = value.slice(0, start) + insertion + value.slice(end).replace(/^ +/, '');
        const nextCursor = start + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }
    }
  };

  // Helper Tombol Cepat Mini Toolbar (Numbering, Bullet, Tebal)
  const applyDescFormatTool = (toolType, currentValue, setValue, textareaId) => {
    const el = document.getElementById(textareaId);
    const value = String(currentValue || '');
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;

    let nextVal = value;
    let nextCursor = end;

    if (toolType === 'bold') {
      const selected = value.slice(start, end) || 'teks tebal';
      nextVal = value.slice(0, start) + `**${selected}**` + value.slice(end);
      nextCursor = start + selected.length + 4;
    } else {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const nextNl = value.indexOf('\n', end);
      const lineEnd = nextNl === -1 ? value.length : nextNl;
      const selectedBlock = value.slice(lineStart, lineEnd);
      const lines = selectedBlock.split('\n');

      // Cek apakah baris sebelumnya sudah bernomor agar melanjutkan angka berikutnya
      let startNum = 1;
      if (toolType === 'number' && lineStart > 0) {
        const prevLineEnd = lineStart - 1;
        const prevLineStart = value.lastIndexOf('\n', prevLineEnd - 1) + 1;
        const prevLine = value.slice(prevLineStart, prevLineEnd);
        const prevMatch = prevLine.match(/^\s*(\d+)\.\s/);
        if (prevMatch) startNum = Number(prevMatch[1]) + 1;
      }

      const formattedLines = lines.map((line, idx) => {
        const cleaned = line.replace(/^\s*(?:\d+\.|[a-zA-Z]\.|•|-|\*)\s+/, '');
        return toolType === 'number' ? `${startNum + idx}. ${cleaned}` : `• ${cleaned}`;
      });

      const replacement = formattedLines.join('\n');
      nextVal = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
      nextCursor = lineStart + replacement.length;
    }

    setValue(nextVal);
    requestAnimationFrame(() => {
      const target = document.getElementById(textareaId);
      if (target) {
        target.focus();
        target.selectionStart = nextCursor;
        target.selectionEnd = nextCursor;
      }
    });
  };

  // Komponen Mini Toolbar di Atas Textarea
  const renderDescToolbar = (currentValue, setValue, textareaId) => (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-xl">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => applyDescFormatTool('number', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Format Numbering Otomatis (atau ketik 1. lalu Spasi)"
        >
          1. Numbering
        </button>
        <button
          type="button"
          onClick={() => applyDescFormatTool('bullet', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Format Bullet (atau ketik - lalu Spasi)"
        >
          • Bullet
        </button>
        <button
          type="button"
          onClick={() => applyDescFormatTool('bold', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Tebalkan Teks (**teks**)"
        >
          B
        </button>
      </div>
    </div>
  );

  // Renderer Tampilan Keterangan Tugas & PDF (Rapi dengan Hanging Indent + Support Bold)
  const renderFormattedDescription = (rawText, emptyFallback = 'Tidak ada deskripsi tambahan.', isPdf = false) => {
    if (!rawText || !String(rawText).trim()) {
      return <span className="text-slate-400 italic">{emptyFallback}</span>;
    }

    const renderInlineBold = (str) => {
      const parts = String(str).split(/(\*\*[^*]+\*\*)/g);
      return parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={i} className="font-black text-slate-900">{part.slice(2, -2)}</strong>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      );
    };

    const lines = String(rawText).split('\n');
    return (
      <div className={isPdf ? 'space-y-0.5 leading-relaxed' : 'space-y-1 leading-relaxed'}>
        {lines.map((line, idx) => {
          if (!line.trim()) {
            return <div key={idx} className={isPdf ? 'h-1.5' : 'h-2'} />;
          }

          // Numbered list: 1. ...
          const numMatch = line.match(/^(\s*)(\d+\.)\s+(.*)$/);
          if (numMatch) {
            const indentPx = Math.min(Math.floor(numMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-black text-slate-900 shrink-0 min-w-[18px]">{numMatch[2]}</span>
                <span className="flex-1 break-words">{renderInlineBold(numMatch[3])}</span>
              </div>
            );
          }

          // Lettered list: a. ...
          const letterMatch = line.match(/^(\s*)([a-zA-Z]\.)\s+(.*)$/);
          if (letterMatch) {
            const indentPx = Math.min(Math.floor(letterMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-bold text-slate-800 shrink-0 min-w-[16px]">{letterMatch[2]}</span>
                <span className="flex-1 break-words">{renderInlineBold(letterMatch[3])}</span>
              </div>
            );
          }

          // Bulleted list: • / - / *
          const bulletMatch = line.match(/^(\s*)(?:•|-|\*)\s+(.*)$/);
          if (bulletMatch) {
            const indentPx = Math.min(Math.floor(bulletMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-black text-slate-800 shrink-0 min-w-[12px]">•</span>
                <span className="flex-1 break-words">{renderInlineBold(bulletMatch[2])}</span>
              </div>
            );
          }

          return (
            <p key={idx} className="break-words">
              {renderInlineBold(line)}
            </p>
          );
        })}
      </div>
    );
  };

  // FUNGSI UPDATE KETERANGAN TUGAS
  const handleSaveDescription = async () => {
    if (!selectedTask || !editDescText.trim()) return;
    try {
      const { error } = await supabase.from('initial_tasks').update({ description: editDescText }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, description: editDescText };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
        setIsEditingDesc(false);

        await notifyTaskStakeholders(
          selectedTask,
          `✏️ ${currentUser.name} memperbarui detail/instruksi pada tugas "${selectedTask.title}"`,
          'system'
        );
      }
    } catch (err) { alert("Gagal update keterangan."); }
  };

  // FUNGSI PENGAJUAN PERPANJANGAN WAKTU (DEADLINE)
  const handleExtendDeadline = async (e) => {
    e.preventDefault();
    if (!extendForm.date || !extendForm.reason.trim()) return alert('Pilih tanggal baru dan isi alasan perpanjangan!');

    const newDueDate = getLocalTimeWithOffset(new Date(extendForm.date));
    const reasonText = extendForm.reason.trim();
    
    try {
       const { error } = await supabase.from('initial_tasks').update({ dueDate: newDueDate }).eq('id', selectedTask.id);
       if (!error) {
          // Buat Log Sistem di Komentar (Chat) agar semua orang tahu
          const logMsg = {
            id: Date.now(),
            userId: currentUser?.id,
            text: `🕒 [PENGAJUAN PERPANJANGAN WAKTU]\nDeadline tugas diubah menjadi: ${formatDateTime(newDueDate)}\nAlasan Pengajuan: "${reasonText}"`,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            isSystem: true
          };

          const currentComments = Array.isArray(selectedTask.comments) ? selectedTask.comments : [];
          const updatedCommentsArray = [...currentComments, logMsg];
          
          await supabase.from('initial_tasks').update({ comments: updatedCommentsArray }).eq('id', selectedTask.id);
          
          // Update State Lokal
          const updatedTask = { ...selectedTask, dueDate: newDueDate, comments: updatedCommentsArray };
          setSelectedTask(updatedTask);
          setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
          
          setIsExtending(false);
          setExtendForm({ date: '', reason: '' });
          alert('Berhasil! Tenggat waktu telah diperpanjang dan riwayatnya telah dicatat di kolom Chat.');

          // Broadcast Notif ke semua pihak terkait (PIC & Pemberi Tugas)
          await notifyTaskStakeholders(
            selectedTask,
            `🕒 ${currentUser.name} memperpanjang deadline tugas "${selectedTask.title}" menjadi ${formatDateTime(newDueDate)} (Alasan: ${reasonText})`,
            'deadline'
          );
       } else {
         alert("Gagal memperpanjang deadline: " + error.message);
       }
    } catch (err) {
       alert("Gagal terhubung ke database server.");
    }
  };

  // FUNGSI HAPUS PESAN
  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm("Yakin ingin menghapus pesan ini?")) return;
    try {
      const newComments = selectedTask.comments.filter(c => c.id !== msgId);
      const { error } = await supabase.from('initial_tasks').update({ comments: newComments }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, comments: newComments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
      }
    } catch (err) { alert("Gagal menghapus pesan."); }
  };

  // FUNGSI EDIT PESAN
  const handleSaveEditMessage = async (msgId) => {
    if (!editMsgText.trim()) return;
    try {
      const newComments = selectedTask.comments.map(c => c.id === msgId ? { ...c, text: editMsgText, isEdited: true } : c);
      const { error } = await supabase.from('initial_tasks').update({ comments: newComments }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, comments: newComments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
        setEditingMsgId(null);
      }
    } catch (err) { alert("Gagal mengedit pesan."); }
  };
  const [newUser, setNewUser] = useState({ nik: '', password: '', name: '', role: 'staff', division: '', position: '' });
  const [showMobileChat, setShowMobileChat] = useState(false);

  useEffect(() => {
    setShowMobileChat(false);
  }, [selectedTask]);

  const chatEndRef = useRef(null);

  useEffect(() => {
    const activeSession = localStorage.getItem('syntegra_user_session');
    if (activeSession) {
      setCurrentUser(JSON.parse(activeSession)); 
    } else {
      navigate('/login');
    }
  }, [navigate]);

  // Jika tugas dibuka, otomatis tandai notifikasi terkait tugas tersebut sebagai sudah dibaca (sinkron ke DB & PortalHome)
  useEffect(() => {
    if (!selectedTask?.id || !currentUser?.id) return;
    const unreadForThisTask = notifications.filter(
      (n) => !n.read_status && String(n.taskId) === String(selectedTask.id)
    );
    if (unreadForThisTask.length === 0) return;

    const idsToMark = unreadForThisTask.map((n) => n.id);
    supabase
      .from('notifications')
      .update({ read_status: true })
      .in('id', idsToMark)
      .then(({ error }) => {
        if (!error) {
          setNotifications((prev) =>
            prev.map((n) => (idsToMark.includes(n.id) ? { ...n, read_status: true } : n))
          );
          broadcastNotifSync();
        }
      });
  }, [selectedTask?.id]);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => setIsMobile(window.innerWidth < 768);
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
        if (data) {
          const mappedSettings = { 
            brandName: data.brand_name, 
            autoEmail: data.auto_email, 
            maintenanceMode: data.maintenance_mode,
            maxUploadSize: data.max_upload_size,
            sessionTimeout: data.session_timeout,
            strictMode: data.strict_mode,
            projectCodes: data.project_codes || '',
            taskCodes: data.task_codes || ''
          };
          setSysConfig(mappedSettings);
          setConfigForm(mappedSettings); 
        }
        const { data: supRows, error: supErr } = await supabase
          .from('hrd_settings')
          .select('id, setting_data')
          .eq('setting_type', 'MANAGER_SUPERVISORS')
          .order('id', { ascending: false })
          .limit(1);

        if (!supErr && supRows && supRows.length > 0 && supRows[0].setting_data != null) {
          let parsedSup = supRows[0].setting_data;
          if (typeof parsedSup === 'string') {
            try { parsedSup = JSON.parse(parsedSup); } catch { parsedSup = null; }
          }
          if (parsedSup && typeof parsedSup === 'object') {
            setManagerSupervisors(parsedSup);
            localStorage.setItem('syntegra_manager_supervisors', JSON.stringify(parsedSup));
          }
        }
      } catch (error) {
        console.error("Gagal menarik pengaturan sistem", error);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 150); // Jeda agar scroll tidak nyangkut di atas
    }
  }, [selectedTask?.comments, selectedTask?.id, isChatOpen]);

  useEffect(() => {
        const fetchInitialGlobalData = async () => {
          try {
            // Hapus pembatasan agar riwayat nama orang resign tetap aman di tugas lama
            const { data, error } = await supabase.from('initial_users').select('*');
            if (data) {
              const processedUsers = data.map(u => {
                const nameParts = (u.name || 'User').trim().split(/\s+/);
                const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
                // Deteksi otomatis jika karyawan Resign / Nonaktif dari HRD
                const isResign = (u.status || '').toLowerCase() === 'resign' || (u.status || '').toLowerCase() === 'nonaktif' || u.can_access_task === false;
                return { ...u, avatar: initials, isResign };
              });
              setUsers(processedUsers);
            }
          } catch (error) {
            console.error('Gagal mengambil data users:', error);
          }
        };
        fetchInitialGlobalData();
      }, []);

  useEffect(() => {
    const fetchDivisions = async () => {
      try {
        const { data, error } = await supabase.from('initial_divisions').select('*');
        if (data) {
          // Gunakan .startsWith agar semua yang berawalan [DEPT_ONLY] disembunyikan
          const validDivs = data.filter(d => !d.name.startsWith('[DEPT_ONLY]')); 
          setDivisions(validDivs);

          // Kumpulkan semua nama departemen unik
          const depts = [...new Set(data.filter(d => d.name !== '[DEPT_ONLY]' && d.name).map(d => d.department_name || 'Tanpa Departemen'))];
          setDepartments(depts);
        }
      } catch (error) {
        console.error("Gagal ambil divisi:", error);
      }
    };
    fetchDivisions();
  }, []);

  // --- FUNGSI PEMBANTU DEPARTEMEN ---
  const getDepartment = (divName) => {
     if (!divName) return 'Tanpa Departemen';
     const div = divisions.find(d => d.name === divName);
     return div ? (div.department_name || 'Tanpa Departemen') : 'Tanpa Departemen'; 
  };

  // --- FUNGSI DRAG & DROP PENGGUNA (SATUAN & MASSAL) ---
  const handleDropUser = async (e, targetDept) => {
    e.preventDefault();
    const draggedUserId = e.dataTransfer.getData('userId');
    if (!draggedUserId) return;

    // Tentukan siapa saja yang mau dipindah (Jika yang ditarik ada di dalam checkbox terpilih, pindahkan semua yang dicentang!)
    let usersToMove = [];
    if (selectedUsers.includes(Number(draggedUserId)) || selectedUsers.includes(String(draggedUserId))) {
       usersToMove = users.filter(u => selectedUsers.includes(u.id) || selectedUsers.includes(String(u.id)));
    } else {
       usersToMove = users.filter(u => String(u.id) === String(draggedUserId));
    }

    // Filter: Hanya proses karyawan yang departemen asalnya berbeda dengan departemen target
    usersToMove = usersToMove.filter(u => getDepartment(u.division) !== targetDept);
    if (usersToMove.length === 0) return;

    // Cari divisi pertama yang ada di departemen target untuk dijadikan default sementara
    const targetDivisions = divisions.filter(d => d.department_name === targetDept && !d.name.startsWith('[DEPT_ONLY]'));
    const defaultDiv = targetDivisions.length > 0 ? targetDivisions[0].name : '';

    if (!defaultDiv) {
       alert(`Departemen ${targetDept} belum memiliki divisi aktif. Buat divisi terlebih dahulu.`);
       return;
    }

    const isBulkMode = usersToMove.length > 1;
    if (isBulkMode) {
       if (!window.confirm(`Mutasi Massal: Pindahkan ${usersToMove.length} karyawan terpilih ke Departemen ${targetDept} (Divisi Default: ${defaultDiv})?`)) return;
    }

    try {
      const userIds = usersToMove.map(u => u.id);
      const userNiks = usersToMove.map(u => u.nik).filter(Boolean);

      // Update Database Task Management
      const { error } = await supabase.from('initial_users').update({ division: defaultDiv }).in('id', userIds);
      
      if (!error) {
        // Update State Lokal
        setUsers(users.map(u => userIds.includes(u.id) ? { ...u, division: defaultDiv } : u));
        
        // Sinkronisasi Massal ke HRIS Induk
        if (userNiks.length > 0) {
           await supabase.from('candidates').update({ bidang_jasa: defaultDiv }).in('nik_karyawan', userNiks);
        }
        
        // #15: Notifikasi Mutasi Departemen/Divisi ke karyawan terkait
        await sendNotifications(
          usersToMove
            .filter(u => String(u.id) !== String(currentUser.id))
            .map(u => ({
              userId: u.id,
              type: 'system',
              message: `🔄 Akun Anda dimutasi ke Departemen ${targetDept} (Divisi: ${defaultDiv}) oleh ${currentUser.name}.`,
              taskId: null,
            }))
        );

        setSelectedUsers([]); // Bersihkan centang setelah berhasil

        if (isBulkMode) {
           alert(`${usersToMove.length} karyawan berhasil dimutasi ke departemen ${targetDept}. Jika ada spesialisasi divisi, silakan edit manual satu per satu.`);
        } else {
           // Jika hanya 1 orang, buka otomatis Modal Edit agar Admin bisa langsung menyesuaikan Divisi aslinya
           setEditingUser({ ...usersToMove[0], division: defaultDiv, department: targetDept });
           setIsEditUserModalOpen(true);
        }
      }
    } catch (err) {}
  };

  // --- FUNGSI MENCARI DATA USER & TUGAS ---
  const getAssigneesArray = (assignedTo) => {
    if (!assignedTo) return [];
    if (typeof assignedTo === 'string') {
      try { return JSON.parse(assignedTo).map(Number); } catch (e) { return [Number(assignedTo)]; }
    }
    return Array.isArray(assignedTo) ? assignedTo.map(Number) : [Number(assignedTo)];
  };

  const getUserName = (id) => users.find(u => String(u.id) === String(id))?.name || 'Unknown';
  const getAvatar = (id) => users.find(u => String(u.id) === String(id))?.avatar || '??';
  const getAssigneesNames = (assignedTo) => getAssigneesArray(assignedTo).map(id => getUserName(id)).filter(name => name !== 'Unknown').join(', ') || 'Belum Ada';

  // State untuk memisahkan tab "Tugas Saya" dan "Monitoring Delegasi" di halaman Tugas
  const [taskViewMode, setTaskViewMode] = useState('my_tasks'); // 'my_tasks' | 'monitoring'

  // Fungsi Validasi: Hanya bernilai TRUE jika tugas benar-benar dikerjakan oleh targetUserId
  // Jika targetUserId adalah pemberi tugas (assignedBy) kepada orang lain, maka bernilai FALSE (Hanya Monitoring)
  const isTaskForUser = (task, targetUserId) => {
    if (!task || !targetUserId) return false;
    const assignees = getAssigneesArray(task.assignedTo).map(String);
    const uid = String(targetUserId);
    const creatorId = String(task.assignedBy);

    // 1. User harus terdaftar di dalam assignedTo
    if (!assignees.includes(uid)) return false;

    // 2. Jika user adalah pembuat tugas (assignedBy), tapi tugas ini diberikan ke orang lain juga,
    // maka user tersebut berstatus Pemberi Tugas (Monitoring), bukan pemilik beban tugas.
    const hasOtherAssignees = assignees.some(id => id !== uid);
    if (creatorId === uid && hasOtherAssignees) return false;

    return true;
  };
  
  const handleLogout = () => {
    localStorage.removeItem('syntegra_user_session');
    localStorage.removeItem('isAuthenticated');
    setCurrentUser(null);
    navigate('/login');
  };

  const navigateTo = (tab, customAction = null) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    handleCloseTaskDetail(); 
    if (customAction) customAction();
  };

  const handleReadNotification = async (notif) => {
    setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, read_status: true } : n));
    setIsNotifOpen(false);

    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_status: true })
        .eq('id', notif.id);

      if (error) console.error('[TaskManagement] Gagal update read_status:', error.message);
      broadcastNotifSync();
    } catch (err) {
      console.error('Gagal update notifikasi:', err);
    }

    // Routing mirror penuh (jika klik notif dari modul lain saat berada di Task Management)
    if (notif.type === 'mail') {
      navigate('/communication');
      return;
    }
    if (notif.type === 'applicant' || notif.type === 'hrd') {
      navigate('/recruitment-admin');
      return;
    }
    if (notif.type === 'finance') {
      navigate('/finance');
      return;
    }
    if (notif.type === 'payslip') {
      navigate('/');
      return;
    }

    if (notif.taskId) {
      const task = tasks.find(t => String(t.id) === String(notif.taskId));
      if (task) {
        if (notif.type === 'chat') {
          pendingOpenChatRef.current = true;
        }
        setActiveTab('tasks');
        setSelectedTask(task);
      } else {
        setActiveTab('tasks');
      }
    }
  };

  const handleReadAllNotifs = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read_status: true })));
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_status: true })
        .eq('userId', Number(currentUser.id))
        .eq('read_status', false);

      if (error) console.error('[TaskManagement] Gagal menandai semua dibaca:', error.message);
      broadcastNotifSync();
    } catch (err) {
      console.error('Gagal menandai semua notifikasi dibaca:', err);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    let taskData = {};
    let assignedUserIds = [];

    if (taskFormType === 'cleaning') {
      if (cleaningPhotos.length === 0) {
        setIsSubmitting(false);
        return alert("Mohon lampirkan minimal 1 foto laporan hasil kerja!");
      }
      taskData = {
        title: newTask.title,
        description: newTask.description,
        assignedTo: [currentUser.id], 
        assignedBy: currentUser.id,
        priority: 'low',
        dueDate: getNowStr(), 
        completed_at: getNowStr(), 
        status: 'laporan-cleaning', 
        comments: [],
        attachments: cleaningPhotos
      };
    } 
    else if (taskFormType === 'ticketing') {
      const itUsers = users.filter(u => !u.isResign && (u.role === 'admin' || (u.division && u.division.toLowerCase() === 'it'))).map(u => u.id);
      
      if (itUsers.length === 0) {
        setIsSubmitting(false);
        return alert("Maaf, belum ada akun Tim IT yang menerima tiket.");
      }

      assignedUserIds = itUsers;

      taskData = {
        title: `[TIKET IT] ${newTask.title}`,
        description: newTask.description,
        assignedTo: assignedUserIds,
        assignedBy: currentUser.id,
        priority: newTask.priority,
        dueDate: getNowStr(),
        status: 'pending', 
        comments: [],
        attachments: cleaningPhotos
      };
    }
    else {
      assignedUserIds = (taskAssignMode === 'personal') ? [currentUser.id] : newTask.assignedTo;
      if (taskAssignMode === 'delegate' && assignedUserIds.length === 0) {
         setIsSubmitting(false);
         return alert("Pilih minimal satu anggota atau tim untuk didelegasikan!");
      }
      const prefixTitle = (newTask.projectCode || newTask.taskCode) ? `[${newTask.projectCode || '-'}] [${newTask.taskCode || '-'}] ` : '';
      const prefixDesc = (newTask.projectCode || newTask.taskCode) ? `📌 KODE PROJECT: ${newTask.projectCode || '-'}\n📌 KODE TUGAS: ${newTask.taskCode || '-'}\n\n` : '';

      taskData = {
        title: prefixTitle + newTask.title,
        description: prefixDesc + newTask.description,
        assignedTo: assignedUserIds,
        assignedBy: currentUser.id,
        priority: newTask.priority,
        dueDate: newTask.dueDate ? getLocalTimeWithOffset(new Date(newTask.dueDate)) : null, 
        status: 'pending',
        comments: [],
        attachments: cleaningPhotos
      };
    }

    try {
      const { data: newTasks, error } = await supabase.from('initial_tasks').insert([taskData]).select();
      if (!error && newTasks && newTasks.length > 0) {
        setIsModalOpen(false);
        setNewTask({ title: '', description: '', assignedTo: [], priority: 'medium', dueDate: '' });
        setCleaningPhotos([]); 
        setTaskFormType('regular'); 
        loadTasksFromDB();

        const insertedTask = newTasks[0];

        if (taskFormType === 'cleaning') {
          // #3: Notifikasi Laporan OB / Cleaning ke Atasan Langsung / Manager Divisi & Admin
          const supId = managerSupervisors[String(currentUser.id)] || managerSupervisors[`div__${currentUser.division}`];
          const cleaningReviewers = users
            .filter(u =>
              !u.isResign &&
              String(u.id) !== String(currentUser.id) &&
              (
                u.role === 'admin' ||
                (supId && supId !== '__BLANK__' && String(u.id) === String(supId)) ||
                (u.role === 'manager' && u.division === currentUser.division)
              )
            )
            .map(u => ({
              userId: u.id,
              type: 'task',
              message: `🧹 Laporan OB/Cleaning dari ${currentUser.name}: "${insertedTask.title}"`,
              taskId: insertedTask.id,
            }));

          if (cleaningReviewers.length > 0) {
            await sendNotifications(cleaningReviewers);
          }
          alert("Laporan Cleaning berhasil dikirim!");
        } else {
          // #1 Delegasi Tugas Baru & #2 Request Tiket IT
          const priorityTag = String(insertedTask.priority || 'medium').toUpperCase();
          const deadlineInfo = insertedTask.dueDate ? ` (Deadline: ${formatDateTime(insertedTask.dueDate)})` : '';
          const notifsToInsert = assignedUserIds
            .filter(id => String(id) !== String(currentUser.id))
            .map(id => ({
              userId: id,
              type: 'task',
              message:
                taskFormType === 'ticketing'
                  ? `🚨 Tiket IT [${priorityTag}] dari ${currentUser.name}: "${insertedTask.title}"`
                  : `📋 Tugas Baru [${priorityTag}] dari ${currentUser.name}: "${insertedTask.title}"${deadlineInfo}`,
              taskId: insertedTask.id,
            }));

          if (notifsToInsert.length > 0) {
            await sendNotifications(notifsToInsert);
          }

          if (taskFormType === 'ticketing') alert("Tiket IT berhasil dikirim. Tim akan segera mengecek!");
        }
      } else {
        alert("Gagal menyimpan: " + error?.message);
      }
    } catch (error) {
      alert("Error gagal terhubung ke server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- FUNGSI TREE DEPARTEMEN & DIVISI ---
  const toggleDept = (dept) => setExpandedDepts(prev => ({...prev, [dept]: !prev[dept]}));

  const handleAddDepartment = async () => {
    if(!newDeptName.trim()) return;
    try {
      // Buat nama bayangan menjadi unik dengan menyisipkan nama departemennya
      const uniqueDummyName = `[DEPT_ONLY] - ${newDeptName.trim()}`;
      
      const { error } = await supabase.from('initial_divisions').insert([{ name: uniqueDummyName, department_name: newDeptName.trim() }]);
      if (!error) {
        setDepartments(prev => [...new Set([...prev, newDeptName.trim()])]);
        setExpandedDepts(prev => ({...prev, [newDeptName.trim()]: true}));
        setNewDeptName('');
      } else {
        alert("Gagal menambah departemen. Pastikan nama departemen tidak duplikat.");
      }
    } catch (err) {}
  };

  const handleAddDivision = async () => {
    if(!newDivName.trim()) return;
    try {
      const { error } = await supabase.from('initial_divisions').insert([{ name: newDivName.trim(), department_name: selectedDeptForDiv }]);
      if (!error) {
        setDivisions([...divisions, { name: newDivName.trim(), department_name: selectedDeptForDiv }]);
        setExpandedDepts(prev => ({...prev, [selectedDeptForDiv]: true}));
        setNewDivName('');
      } else alert("Gagal menambah divisi.");
    } catch (error) {}
  };

  const handleDeleteDivision = async (divName) => {
    if(!window.confirm(`Hapus divisi ${divName}?`)) return;
    try {
      const { error } = await supabase.from('initial_divisions').delete().eq('name', divName);
      if (!error) setDivisions(divisions.filter(d => d.name !== divName));
    } catch (error) {}
  };

  // --- FUNGSI DRAG AND DROP ---
  const handleDragStart = (e, divName, sourceDept) => {
    e.dataTransfer.setData('divName', divName);
    e.dataTransfer.setData('sourceDept', sourceDept);
  };

  const handleDrop = async (e, targetDept) => {
    e.preventDefault();
    const divName = e.dataTransfer.getData('divName');
    const sourceDept = e.dataTransfer.getData('sourceDept');
    
    if (sourceDept === targetDept || !divName) return; // Tidak ada perubahan

    setMovingDivName(divName); // Tampilkan animasi loading
    
    try {
      const { error } = await supabase.from('initial_divisions').update({ department_name: targetDept }).eq('name', divName);
      if (!error) {
        // Update state lokal tanpa refresh layar utuh
        setDivisions(divisions.map(d => d.name === divName ? { ...d, department_name: targetDept } : d));
        setExpandedDepts(prev => ({...prev, [targetDept]: true})); // Buka folder target otomatis
      } else alert("Gagal memindahkan divisi.");
    } catch (err) {
    } finally {
      setMovingDivName(null); // Matikan loading
    }
  };

  const handleDragOver = (e) => e.preventDefault(); // Wajib agar onDrop bisa berjalan

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const isExist = users.some(u => u.nik === newUser.nik.trim() || u.name.toLowerCase() === newUser.name.trim().toLowerCase());
    if (isExist) return alert(`Pendaftaran Dibatalkan!\nNIK atau Nama Karyawan "${newUser.name}" sudah terdaftar.`);

    try {
      const nameParts = (newUser.name || 'User').trim().split(/\s+/);
      const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
      const userToInsert = { 
        ...newUser, 
        avatar: initials,
        tm_access_all_tasks: newUser.tm_access_all_tasks || false,
        tm_delete_tasks: newUser.tm_delete_tasks || false,
        tm_helpdesk_viewer: newUser.tm_helpdesk_viewer || false,
        tm_monitor_division: newUser.tm_monitor_division || false,
        tm_print_reports: newUser.tm_print_reports || false,
        tm_manage_system: newUser.tm_manage_system || false,
        tm_assign_tasks: newUser.tm_assign_tasks || false,
        tm_view_executive_summary: newUser.tm_view_executive_summary || false,
      };
      const { data, error } = await supabase.from('initial_users').insert([userToInsert]).select();
      
      if (!error && data) {
        setUsers([...users, data[0]]);
        setIsUserModalOpen(false);
        setNewUser({ nik: '', password: '', name: '', role: 'staff', division: '', position: '' });
        alert('Pengguna baru berhasil ditambahkan!');
      } else {
        alert('Gagal: ' + error?.message);
      }
    } catch (err) { alert('Gagal terhubung ke database.'); }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      const nameParts = (editingUser.name || 'User').trim().split(/\s+/);
      const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
      const userToUpdate = { 
        name: editingUser.name, role: editingUser.role, division: editingUser.division, 
        position: editingUser.position, crossDivision: editingUser.crossDivision,
        accessible_divisions: editingUser.accessible_divisions,
        avatar: initials,
        cleaningAccess: editingUser.cleaningAccess,
        tm_access_all_tasks: editingUser.tm_access_all_tasks || false,
        tm_delete_tasks: editingUser.tm_delete_tasks || false,
        tm_helpdesk_viewer: editingUser.tm_helpdesk_viewer || false,
        tm_monitor_division: editingUser.tm_monitor_division || false,
        tm_print_reports: editingUser.tm_print_reports || false,
        tm_manage_system: editingUser.tm_manage_system || false,
        tm_assign_tasks: editingUser.tm_assign_tasks || false,
        tm_view_executive_summary: editingUser.tm_view_executive_summary || false,
      };

      // 1. Update ke database Task Management
      const { error } = await supabase.from('initial_users').update(userToUpdate).eq('id', editingUser.id);
      
      if (!error) {
        // 2. SINKRONISASI 2 ARAH: Update juga ke database HRIS Induk jika punya NIK
        if (editingUser.nik) {
           await supabase.from('candidates').update({
              nama_lengkap: editingUser.name,
              level_jabatan: editingUser.role,
              bidang_jasa: editingUser.division,
              posisi_jabatan: editingUser.position
           }).eq('nik_karyawan', editingUser.nik);
        }

        setUsers(users.map(u => u.id === editingUser.id ? { ...editingUser, avatar: initials } : u));
        setIsEditUserModalOpen(false);
        // #15: Notifikasi jika role/divisi/jabatan karyawan diubah oleh Admin
        if (String(editingUser.id) !== String(currentUser.id)) {
          await sendNotifications([{
            userId: editingUser.id,
            type: 'system',
            message: `⚙️ Profil/Akses Task Management Anda diperbarui oleh ${currentUser.name} (Role: ${editingUser.role}, Divisi: ${editingUser.division || '-'}).`,
            taskId: null,
          }]);
        }
        alert('Perubahan data berhasil disimpan dan otomatis disinkronkan ke HRIS!');
      } else {
        alert('Gagal mengupdate: ' + error.message);
      }
    } catch (err) { alert('Gagal terhubung ke server database.'); }
  }; 

  const handleDeleteUser = async (userId) => {
    if(window.confirm('Cabut hak akses karyawan ini dari Task Management? \n\n(Data inti HRIS tetap aman, ia hanya disembunyikan dari modul ini)')) {
      try {
        // Ganti delete() menjadi update() can_access_task ke false
        const { error } = await supabase.from('initial_users').update({ can_access_task: false }).eq('id', userId);
        if (!error) {
          setUsers(users.filter(u => u.id !== userId));
          alert('Akses Task Management berhasil dicabut!');
        } else {
          alert('Gagal menghapus user.');
        }
      } catch (error) { alert('Gagal terhubung ke database.'); }
    }
  };
  
  const handleDownloadExecutiveSummary = () => {
    setIsGeneratingPDF(true);
    setTimeout(async () => {
      try {
        const element = document.getElementById('executive-summary-print');
        if (!element) {
          alert('Gagal memproses: Elemen Executive Summary tidak ditemukan.');
          return setIsGeneratingPDF(false);
        }
        const opt = {
          margin:       [10, 10, 12, 10], 
          filename:     `Executive_Summary_${new Date().toISOString().split('T')[0]}.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, logging: false, letterRendering: true, windowWidth: 794, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], avoid: ['.pdf-no-break', 'tr'] }
        };
        await html2pdf().set(opt).from(element).save();
        setIsGeneratingPDF(false); 
      } catch (error) {
        console.error("Error:", error);
        setIsGeneratingPDF(false); 
      }
    }, 800); 
  };

  const handleDownloadPDF = () => {
    window.scrollTo(0, 0);
    setIsGeneratingPDF(true);
    setTimeout(async () => {
      try {
        const element = document.getElementById('report-pdf-content');
        if (!element) {
          alert('Gagal memproses: Elemen Laporan tidak ditemukan.');
          return setIsGeneratingPDF(false);
        }
        const opt = {
          margin:       [8, 10, 10, 10], 
          filename:     `Laporan_Kinerja_${new Date().toISOString().split('T')[0]}.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, logging: false, letterRendering: true, windowWidth: 794, scrollX: 0, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], avoid: ['.pdf-no-break'] }
        };
        await html2pdf().set(opt).from(element).save();
        setIsGeneratingPDF(false); 
      } catch (error) {
        console.error("Error:", error);
        setIsGeneratingPDF(false); 
      }
    }, 800); 
  };

  const [isGeneratingSinglePDF, setIsGeneratingSinglePDF] = useState(false);
  // Pemetaan Atasan Langsung untuk setiap Manager { [managerId]: superiorUserId }
  const [managerSupervisors, setManagerSupervisors] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('syntegra_manager_supervisors') || '{}');
    } catch {
      return {};
    }
  });
  const [isSavingSupervisors, setIsSavingSupervisors] = useState(false);
  const [supervisorViewTab, setSupervisorViewTab] = useState('staff'); // 'staff' | 'manager'
  const [supervisorSearch, setSupervisorSearch] = useState('');
  const [expandedSupDivs, setExpandedSupDivs] = useState({});
  const [pdfTaskImages, setPdfTaskImages] = useState({});

  const isImageFile = (file) => {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    const url = String(file.url || '').toLowerCase().split('?')[0];
    const exts = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    return type.startsWith('image/') || exts.some(ext => name.endsWith(ext) || url.endsWith(ext));
  };

  const handleDownloadSingleTaskPDF = async () => {
    if (!selectedTask) return;
    setIsGeneratingPDF(true);
    setIsGeneratingSinglePDF(true);

    // 1. Konversi foto lampiran ke Base64 agar 100% tampil di PDF
    const imageAttachments = (selectedTask.attachments || []).filter(isImageFile);

    const loadedImages = {};
    for (const img of imageAttachments) {
      try {
        let blob = null;
        if (img.url && img.url.includes('/task-attachments/')) {
          const storageFileName = img.url.split('/task-attachments/')[1]?.split('?')[0];
          if (storageFileName) {
            const { data, error } = await supabase.storage.from('task-attachments').download(decodeURIComponent(storageFileName));
            if (!error && data) blob = data;
          }
        }
        if (!blob && img.url) {
          const response = await fetch(img.url, { mode: 'cors' });
          if (response.ok) blob = await response.blob();
        }
        if (blob) {
          const base64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve(img.url);
            reader.readAsDataURL(blob);
          });
          loadedImages[img.id || img.url] = base64;
        } else {
          loadedImages[img.id || img.url] = img.url;
        }
      } catch (err) {
        loadedImages[img.id || img.url] = img.url;
      }
    }
    setPdfTaskImages(loadedImages);

    // 2. Scroll ke atas, cek batas halaman A4 agar foto & tanda tangan tidak terpotong, lalu cetak PDF
    window.scrollTo(0, 0);
    setTimeout(async () => {
      try {
        const element = document.getElementById('single-task-pdf-content');
        if (!element) {
          alert('Gagal memproses: Template PDF tidak ditemukan.');
          setIsGeneratingSinglePDF(false);
          setIsGeneratingPDF(false);
          return;
        }

        const pageHeightPx = 1020;
        let extraOffset = 0;
        const smartBlocks = element.querySelectorAll('.pdf-smart-block');

        smartBlocks.forEach((block) => {
          block.classList.remove('pdf-force-break');
          block.style.paddingTop = '';
          const topPos = block.offsetTop + extraOffset;
          const blockHeight = block.offsetHeight;
          const posInPage = topPos % pageHeightPx;

          if (posInPage > 0 && posInPage + blockHeight > pageHeightPx) {
            block.classList.add('pdf-force-break');
            block.style.paddingTop = '16px';
            extraOffset += (pageHeightPx - posInPage);
          }
        });

        const opt = {
          margin:       [8, 10, 8, 10],
          filename:     `Laporan_Pekerjaan.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, allowTaint: true, logging: false, letterRendering: true, windowWidth: 794, scrollX: 0, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], before: '.pdf-force-break', avoid: ['.pdf-no-break'] }
        };
        await html2pdf().set(opt).from(element).save();
      } catch (error) {
        console.error('Error:', error);
        alert('Gagal membuat PDF: ' + error.message);
      } finally {
        setIsGeneratingSinglePDF(false);
        setIsGeneratingPDF(false);
      }
    }, 700);
  };

  const handleDownloadTemplateCSV = () => {
    const headers = "nik,password,name,role,division,position\n";
    const sampleData = "STF099,password123,Nama Lengkap,staff,Pusat,Staff Keamanan\n";
    const blob = new Blob([headers + sampleData], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Format_Tambah_Massal_User.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleMassUploadCSV = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith('.csv')) return alert("Harap unggah file dengan format .csv");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      const lines = text.split('\n').filter(line => line.trim() !== ''); 
      const uniqueNewUsers = [];
      const duplicateNames = [];

      for(let i = 1; i < lines.length; i++) {
        const [nik, password, name, role, division, position] = lines[i].split(',');
        if (nik && name) {
          const uNik = nik.trim();
          const uName = name.trim();
          const nameParts = uName.split(/\s+/);
          const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();

          const isExistInDB = users.some(existing => existing.nik === uNik || existing.name.toLowerCase() === uName.toLowerCase());
          const isExistInBatch = uniqueNewUsers.some(newU => newU.nik === uNik || newU.name.toLowerCase() === uName.toLowerCase());

          if (isExistInDB || isExistInBatch) duplicateNames.push(uName);
          else {
            uniqueNewUsers.push({
              nik: uNik, password: password ? password.trim() : '123456', name: uName,
              role: role ? role.trim().toLowerCase() : 'staff', division: division ? division.trim() : 'Pusat',
              position: position ? position.trim() : '-', avatar: initials
            });
          }
        }
      }

      if (uniqueNewUsers.length === 0) return alert("Upload dibatalkan!\nSemua data di dalam CSV (NIK/Nama) sudah terdaftar di sistem.");

      try {
        const { data, error } = await supabase.from('initial_users').insert(uniqueNewUsers).select();
        if (!error && data) {
          setUsers([...users, ...data]);
          let msg = `Berhasil mengimpor ${uniqueNewUsers.length} pengguna dari CSV!`;
          if (duplicateNames.length > 0) msg += `\n\nDIABAIKAN (${duplicateNames.length} data duplikat):\n- ${duplicateNames.join('\n- ')}`;
          alert(msg);
        } else alert("Gagal menyimpan ke database: " + error?.message);
      } catch (err) { alert("Gagal terhubung ke server database."); }
    };
    reader.readAsText(file); 
    e.target.value = ''; 
  };

  const handleMassChange = (index, field, value) => {
    const newData = [...massUsersData];
    newData[index][field] = value;
    setMassUsersData(newData);
  };

  const addMassRow = () => setMassUsersData([...massUsersData, { nik: '', password: '', name: '', role: 'staff', division: '', position: '' }]);
  const removeMassRow = (index) => setMassUsersData(massUsersData.filter((_, i) => i !== index));

  const handleSaveMassTable = async () => {
    const validUsers = massUsersData.filter(u => u.nik.trim() !== '' && u.name.trim() !== '');
    if (validUsers.length === 0) return alert("Isi minimal 1 data pengguna (NIK & Nama)!");

    const uniqueNewUsers = [];
    const duplicateNames = [];

    validUsers.forEach(u => {
      const uNik = u.nik.trim();
      const uName = u.name.trim();
      const isExistInDB = users.some(existing => existing.nik === uNik || existing.name.toLowerCase() === uName.toLowerCase());
      const isExistInBatch = uniqueNewUsers.some(newU => newU.nik === uNik || newU.name.toLowerCase() === uName.toLowerCase());

      if (isExistInDB || isExistInBatch) duplicateNames.push(uName); 
      else {
        uniqueNewUsers.push({
          nik: uNik, password: u.password.trim() || '123456', name: uName,
          role: u.role || 'staff', division: u.division || 'Pusat',
          position: u.position.trim() || '-', avatar: uName.substring(0,2).toUpperCase()
        });
      }
    });

    if (uniqueNewUsers.length === 0) return alert("Upload dibatalkan!\nSemua data sudah terdaftar.");

    try {
      const { data, error } = await supabase.from('initial_users').insert(uniqueNewUsers).select();
      if (!error && data) {
        setUsers([...users, ...data]);
        setIsMassUserModalOpen(false);
        let msg = `Berhasil menyimpan ${uniqueNewUsers.length} pengguna!`;
        if (duplicateNames.length > 0) msg += `\n\nDIABAIKAN (${duplicateNames.length} duplikat):\n- ${duplicateNames.join('\n- ')}`;
        alert(msg);
        setMassUsersData([{ nik: '', password: '', name: '', role: 'staff', division: '', position: '' }]);
      } else alert("Gagal: " + error?.message);
    } catch (err) { alert("Gagal terhubung ke server database."); }
  };

  // ==========================================
  // LOGIKA HAK AKSES TINGKAT LANJUT (OCCUPATION)
  // ==========================================
  if (!currentUser) {
    return <div className="min-h-screen w-full flex items-center justify-center bg-slate-50"><div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full"></div></div>;
  }
  
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  
  const myTasks = safeTasks.filter(t => {
    if (!t) return false;
    const assignees = getAssigneesArray(t.assignedTo);
    const creator = users.find(u => String(u.id) === String(t.assignedBy)) || {};
    const assigneesData = assignees.map(id => users.find(u => String(u.id) === String(id)) || {});

    if (currentUser.role === 'admin' || currentUser.tm_access_all_tasks) return true;

    const isMyOwnTask = assignees.includes(currentUser.id) || String(t.assignedBy) === String(currentUser.id);

    if (currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) {
      const isTaskAdmin = creator.role === 'admin' || assigneesData.some(u => u.role === 'admin');
      if (isTaskAdmin && !isMyOwnTask && !currentUser.tm_access_all_tasks) return false; 
      
      // 1. Cek Hierarki Departemen (Otomatis)
      const getDepartment = (divName) => {
         const div = divisions.find(d => d.name === divName);
         return div ? div.department_name : divName; 
      };
      
      const myDept = getDepartment(currentUser.division);
      const isMyDepartment = myDept && (
         getDepartment(creator.division) === myDept || 
         assigneesData.some(u => getDepartment(u.division) === myDept)
      );
      
      // 2. Cek Divisi Langsung
      const isMyDivision = creator.division === currentUser.division || assigneesData.some(u => u.division === currentUser.division);
      
      // 3. Cek Custom Override (Hak Akses Tambahan Lintas Departemen)
      const allowedCustom = currentUser.accessible_divisions || [];
      const hasCustomAccess = allowedCustom.length > 0 && (
         allowedCustom.includes(creator.division) || allowedCustom.includes(getDepartment(creator.division)) ||
         assigneesData.some(u => allowedCustom.includes(u.division) || allowedCustom.includes(getDepartment(u.division)))
      );

      // Gabungkan semua izin (Dengan pengamanan ekstra untuk level Staff)
      if (currentUser.role === 'staff') {
         // Staff HANYA diizinkan melihat tugas dari divisi yang spesifik sama dengannya
         if (isMyDivision) return true;
      } else {
         // Manager / Direksi bebas melihat seluruh Departemennya dan akses silang tambahan
         if (isMyDivision || isMyDepartment || hasCustomAccess) return true; 
      }
    }

    return isMyOwnTask;
  });

  // Hanya tugas milik sendiri & tugas yang diberikan kepada saya (TIDAK termasuk tugas yang didelegasikan ke orang lain)
  const myOwnTasks = safeTasks.filter(t => isTaskForUser(t, currentUser.id));

  // Tugas yang saya berikan ke orang lain / pantauan divisi (Hanya untuk Monitoring)
  const monitoredTasks = myTasks.filter(t => !isTaskForUser(t, currentUser.id));

  // Gunakan myOwnTasks untuk status, jumlah tugas, dan KPI pribadi
  const activeTasks = myOwnTasks;
  const isHelpdeskViewer = currentUser?.division?.toLowerCase() === 'it' || ['admin', 'direksi', 'manager'].includes(currentUser?.role) || currentUser?.tm_helpdesk_viewer;
  const urgentTasks = activeTasks.filter(t => {
    if (t.status === 'done') return false; 
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(t.dueDate);
    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 3;
  }).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const myNotifications = notifications.filter(n => String(n.userId) === String(currentUser.id));
  const unreadNotifsCount = myNotifications.filter(n => !n.read_status).length;

  return (
    <div className={`${isGeneratingPDF ? 'min-h-screen h-auto overflow-visible' : 'h-screen overflow-hidden'} bg-slate-50 font-sans text-slate-800 flex flex-col md:flex-row print:bg-white print:block`}>
      
      {/* HEADER MOBILE GLOBAL */}
        <div className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-slate-100 px-4 py-3 flex justify-between items-center shadow-sm print:hidden">
          <button type="button" onClick={() => setMobileMenuOpen(true)} className="flex items-center gap-2.5 active:scale-95 transition-transform text-left">
            <div className="bg-gradient-to-br from-yellow-500 to-yellow-400 p-2 rounded-xl shadow-sm shrink-0">
              <img src="/Logo_apps.png" alt="Logo" className="w-4 h-4 object-contain" />
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="font-black text-xs tracking-tight text-yellow-500 uppercase leading-none truncate">{sysConfig.brandName}</span>
              <span className="text-[8px] font-black text-slate-800 uppercase tracking-widest mt-0.5 truncate">Task Management</span>
            </div>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setShowKpiInfoModal(true)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors" title="Info Perhitungan KPI">
              <Info className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => setIsNotifOpen(!isNotifOpen)} className="relative p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors">
              <Bell className="w-5 h-5" />
              {unreadNotifsCount > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full animate-pulse"></span>}
            </button>
          </div>
        </div>

        <div className={`fixed inset-0 bg-slate-900/40 z-[70] md:hidden backdrop-blur-sm transition-opacity duration-300 ${mobileMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`} onClick={() => setMobileMenuOpen(false)}></div>

        {/* SIDEBAR NAVIGASI */}
        <aside className={`fixed md:relative top-0 bottom-0 left-0 bg-white/95 md:bg-white backdrop-blur-xl border-r border-slate-200/60 flex flex-col z-[80] transition-all duration-300 ease-in-out print:hidden ${mobileMenuOpen ? 'translate-x-0 w-72' : '-translate-x-full w-72'} ${isSidebarOpen ? 'md:w-72 md:translate-x-0' : 'md:w-20 md:translate-x-0'}`}>
        
        <div className={`p-4 md:p-6 border-b border-slate-100 flex items-center justify-between`}>
          <div onClick={() => window.innerWidth >= 768 && setIsSidebarOpen(!isSidebarOpen)} className={`flex items-center gap-3 cursor-pointer group w-full ${!isSidebarOpen ? 'justify-center' : ''}`} title="Klik untuk Buka/Tutup Menu">
            <div className="bg-gradient-to-br from-yellow-500 to-yellow-400 p-2 md:p-2.5 rounded-xl md:rounded-2xl shadow-md shrink-0 transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
              <img src="/Logo_apps.png" alt="Logo" className="w-5 h-5 md:w-6 md:h-6 object-contain" />
            </div>
            {isSidebarOpen && (
              <div className="flex flex-col animate-in fade-in duration-300 overflow-hidden">
                <span className="font-black text-sm md:text-base tracking-tight text-yellow-500 uppercase leading-tight truncate">{sysConfig.brandName}</span>
                <span className="text-[9px] md:text-[10px] font-black text-slate-800 uppercase tracking-widest mt-0.5 truncate">Task Management</span>
              </div>
            )}
          </div>
          <button type="button" className="md:hidden p-2 bg-slate-100 text-slate-600 rounded-full shrink-0 ml-2" onClick={() => setMobileMenuOpen(false)}><X className="w-4 h-4" /></button>
        </div>
        
        <nav className="flex-1 p-3 md:p-4 space-y-1.5 overflow-y-auto custom-scrollbar overflow-x-hidden">
            {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 mt-2 whitespace-nowrap">Menu Navigasi</p>}
            
            <button type="button" title="Dashboard Kinerja" onClick={() => navigateTo('dashboard')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <LayoutDashboard className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Dashboard Kinerja</span>}
            </button>
            
            <button type="button" title="Manajemen Pekerjaan" onClick={() => navigateTo('tasks')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'tasks' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <CheckSquare className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Manajemen Pekerjaan</span>}
            </button>
            
            <button type="button" title="Pusat Pesan" onClick={() => navigateTo('chat')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'chat' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <MessageSquare className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Pusat Pesan</span>}
            </button>

            {/* MENU BARU: HELPDESK IT */}
            {isHelpdeskViewer && (
              <button type="button" title="Helpdesk IT" onClick={() => navigateTo('tiket_it')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'tiket_it' ? 'bg-purple-50 text-purple-700 border border-purple-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Activity className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Helpdesk IT</span>}
              </button>
            )}

            {!(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="Laporan Hasil Saya" onClick={() => navigateTo('laporan')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'laporan' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <FileText className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Laporan Hasil Saya</span>}
              </button>
            )}
            
            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="Laporan & Cetak" onClick={() => navigateTo('laporan', () => setReportTargetUserId('ALL'))} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'laporan' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Printer className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Laporan & Cetak</span>}
              </button>
            )}

            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="History KPI" onClick={() => alert("Menu Riwayat KPI akan aktif. Data bulan ini akan diarsipkan ke mari secara otomatis pada akhir bulan untuk evaluasi HRD.")} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all text-slate-500 hover:bg-slate-50`}>
                <BarChart3 className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">History KPI</span>}
              </button>
            )}
            
            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (
              <div className={`pt-4 border-t border-slate-100 mt-4 ${!isSidebarOpen && 'flex flex-col items-center'}`}>
                {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 whitespace-nowrap">Organisasi</p>}
                
                <button type="button" title="Pantau Tim Divisi" 
                  onClick={() => { 
                    if(!isSidebarOpen) setIsSidebarOpen(true); 
                    setIsDivMenuOpen(!isDivMenuOpen); 
                  }} 
                  className={`w-full flex items-center ${isSidebarOpen ? 'justify-between px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'division' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                  <div className="flex items-center gap-3"><Users className="w-5 h-5 shrink-0" /> {isSidebarOpen && <span className="whitespace-nowrap">Pantau Tim Divisi</span>}</div>
                  {isSidebarOpen && (isDivMenuOpen ? <ChevronDown className="w-4 h-4 shrink-0"/> : <ChevronRight className="w-4 h-4 shrink-0"/>)}
                </button>
                
                {/* LIST DIVISI (TREE STRUCTURE) */}
                <div className={`transition-all duration-300 ${isDivMenuOpen && isSidebarOpen ? 'max-h-[600px] overflow-y-auto custom-scrollbar mt-2' : 'max-h-0 overflow-hidden'}`}>
                  <div className="ml-5 pl-3 border-l-2 border-slate-100 space-y-1.5 py-1 pr-1">
                    <button type="button" onClick={() => { navigateTo('division'); setSelectedDivision('Semua Divisi'); }} className={`w-full text-left px-3 py-2 rounded-lg text-xs md:text-sm transition-all whitespace-nowrap ${selectedDivision === 'Semua Divisi' && activeTab === 'division' ? 'text-blue-700 bg-blue-50 font-black' : 'text-slate-500 hover:bg-slate-50 font-bold'}`}>Semua Pantauan Tim</button>
                    
                    {departments.filter(dept => {
                       if (currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks) return true;
                       const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                       const myDept = getDept(currentUser?.division);
                       const allowedCustom = currentUser?.accessible_divisions || [];
                       if (currentUser?.role === 'staff') return dept === myDept; 
                       return dept === myDept || allowedCustom.includes(dept) || divisions.some(d => d.department_name === dept && allowedCustom.includes(d.name));
                    }).map(dept => {
                       const isOpen = sidebarDeptsOpen[dept];
                       // Cari divisi yang boleh dilihat user di departemen ini
                       const deptDivs = divisions.filter(d => d.department_name === dept && (
                           currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks || 
                           (currentUser?.role === 'staff' ? d.name === currentUser?.division : true) 
                       ));

                       if (deptDivs.length === 0) return null;

                       return (
                         <div key={dept} className="mt-1">
                           {/* HEADER DEPARTEMEN */}
                           <button type="button" onClick={() => setSidebarDeptsOpen(p => ({...p, [dept]: !p[dept]}))} className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[10px] font-black text-slate-700 hover:bg-slate-100 transition-colors uppercase tracking-widest border border-transparent hover:border-slate-200">
                             <span className="flex items-center gap-2 truncate"><Building size={12} className="text-blue-500 shrink-0"/> {dept}</span>
                             {isOpen ? <ChevronDown size={14} className="shrink-0 text-slate-400"/> : <ChevronRight size={14} className="shrink-0 text-slate-400"/>}
                           </button>
                           
                           {/* ANAK DIVISI */}
                           <div className={`ml-4 pl-3 border-l-2 border-slate-200 mt-1 space-y-1 transition-all duration-300 ${isOpen ? 'block' : 'hidden'}`}>
                             {deptDivs.map(div => (
                                <button type="button" key={div.name} onClick={() => { navigateTo('division'); setSelectedDivision(div.name); }} className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all whitespace-nowrap ${selectedDivision === div.name && activeTab === 'division' ? 'text-blue-700 bg-blue-50 font-black shadow-sm' : 'text-slate-500 hover:bg-slate-50 font-bold'}`}>{div.name}</button>
                             ))}
                           </div>
                         </div>
                       )
                    })}
                  </div>
                </div>
              </div>
            )}

            {(currentUser.role === 'admin' || currentUser.tm_manage_system) && (
              <div className={`pt-4 border-t border-slate-100 mt-4 ${!isSidebarOpen && 'flex flex-col items-center'}`}>
                 {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 whitespace-nowrap">Sistem Super Admin</p>}
                 <button type="button" title="Konfigurasi & Pengguna" onClick={() => navigateTo('admin_settings')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'admin_settings' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}><Settings className="w-5 h-5 shrink-0" /> {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Konfigurasi Sistem</span>}</button>
              </div>
            )}
        </nav>

        <div className="p-3 md:p-5 border-t border-slate-200 bg-slate-50/50 shrink-0 mb-10 md:mb-0">
          <div className={`flex items-center ${isSidebarOpen ? 'gap-3 px-2' : 'justify-center px-0'} mb-4`}>
            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center font-black text-white text-sm md:text-lg shadow-md shrink-0 ${currentUser.role === 'admin' ? 'bg-slate-800' : currentUser.role === 'direksi' ? 'bg-purple-600' : currentUser.role === 'manager' ? 'bg-blue-600' : 'bg-emerald-600'}`}>
              {currentUser.avatar}
            </div>
            {isSidebarOpen && (
              <div className="flex-1 overflow-hidden animate-in fade-in duration-300">
                <p className="font-extrabold text-xs md:text-sm text-slate-800 truncate">{currentUser.name}</p>
                <p className="text-[9px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest truncate">{currentUser.role} • {currentUser.division}</p>
              </div>
            )}
          </div>
          <div className='mt-4'>
            <button onClick={() => navigate('/')} className="w-full flex items-center justify-center gap-2 bg-white text-amber-500 border border-amber-500 py-2.5 rounded-xl text-xs font-black mb-4 hover:bg-red-50 transition-all">
              <LayoutDashboard size={16} /> KEMBALI KE DASHBOARD UTAMA
            </button>
          </div>
          
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <main className={`flex-1 w-full ${isGeneratingPDF ? 'h-auto overflow-visible' : 'h-full overflow-y-auto'} custom-scrollbar bg-slate-50 print:m-0 print:p-0 print:bg-white relative`}>
        <div className="p-3 pb-32 md:p-6 md:pb-6 w-full max-w-[1600px] mx-auto h-full flex flex-col">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 md:mb-8 print:hidden">
            <div>
              <h1 className="text-xl md:text-4xl font-black text-slate-900 tracking-tight">
                {activeTab === 'dashboard' && 'Beranda Kinerja'}
                {activeTab === 'tasks' && (currentUser.role === 'admin' || currentUser.tm_access_all_tasks ? 'Seluruh Daftar Pekerjaan' : 'Daftar Pekerjaan')}
                {activeTab === 'laporan' && 'Laporan Kinerja'}
                {activeTab === 'division' && `Pantauan: ${selectedDivision}`}
                {activeTab === 'admin_users' && 'Manajemen Pengguna'}
                {activeTab === 'admin_settings' && 'Pengaturan Sistem'}
              </h1>
              <p className="text-slate-500 mt-1 md:mt-2 font-medium flex items-center gap-2 text-xs md:text-sm">
                <Calendar className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-500" /> {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            
            <div className="flex flex-row items-center gap-2 md:gap-4 w-full md:w-auto overflow-visible">
               <div className="relative hidden md:flex items-center gap-3">
                 <button type="button" onClick={() => setShowKpiInfoModal(true)} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm flex items-center gap-2" title="Informasi Sistem KPI">
                   <Info className="w-5 h-5" /> <span className="text-xs font-bold hidden lg:inline">Info KPI</span>
                 </button>
                 <button type="button" onClick={() => setIsNotifOpen(!isNotifOpen)} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm relative">
                   <Bell className="w-5 h-5" />
                   {unreadNotifsCount > 0 && <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white animate-pulse">{unreadNotifsCount}</span>}
                 </button>
               </div>
               
               {isNotifOpen && (
                 <>
                   <div className="fixed inset-0 z-[90] cursor-default" onClick={() => setIsNotifOpen(false)}></div>
                   <div className="fixed top-20 left-4 right-4 md:absolute md:inset-auto md:top-14 md:right-0 md:w-[400px] bg-white border border-slate-200/80 rounded-2xl shadow-2xl z-[100] overflow-hidden transform origin-top md:origin-top-right transition-all animate-in fade-in zoom-in-95">
                     <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/90 backdrop-blur-md">
                       <h4 className="font-black text-slate-800 text-sm md:text-base">Pusat Notifikasi</h4>
                       {unreadNotifsCount > 0 && (
                         <button type="button" onClick={handleReadAllNotifs} className="text-[10px] font-black text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg uppercase tracking-wider transition-colors shadow-sm">
                           Tandai Semua Dibaca
                         </button>
                       )}
                     </div>

                     <div className="max-h-[60vh] md:max-h-[450px] overflow-y-auto custom-scrollbar bg-white">
                       {myNotifications.length === 0 ? (
                         <div className="p-10 flex flex-col items-center justify-center text-center">
                           <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                             <Bell className="w-6 h-6 text-slate-300" />
                           </div>
                           <p className="text-slate-500 text-xs md:text-sm font-bold">Belum ada notifikasi.</p>
                         </div>
                       ) : (
                         myNotifications.map(notif => (
                           <div
                             key={notif.id}
                             onClick={() => handleReadNotification(notif)}
                             className={`p-4 border-b border-slate-50 hover:bg-slate-50 transition-colors cursor-pointer flex gap-3.5 ${!notif.read_status ? 'bg-blue-50/20' : ''}`}
                           >
                             <div className={`w-10 h-10 rounded-full shrink-0 shadow-sm border-2 border-white flex items-center justify-center ${
                               notif.type === 'mail' ? 'bg-indigo-100 text-indigo-600'
                               : notif.type === 'chat' ? 'bg-blue-100 text-blue-600'
                               : notif.type === 'deadline' ? 'bg-red-100 text-red-600'
                               : (notif.type === 'applicant' || notif.type === 'hrd') ? 'bg-amber-100 text-amber-700'
                               : notif.type === 'payslip' ? 'bg-sky-100 text-sky-600'
                               : notif.type === 'finance' ? 'bg-teal-100 text-teal-600'
                               : 'bg-emerald-100 text-emerald-600'
                             }`}>
                               {notif.type === 'mail' ? <Mail className="w-4 h-4" />
                                 : notif.type === 'chat' ? <MessageSquare className="w-4 h-4" />
                                 : notif.type === 'deadline' ? <ShieldAlert className="w-4 h-4" />
                                 : (notif.type === 'applicant' || notif.type === 'hrd') ? <Users className="w-4 h-4" />
                                 : notif.type === 'payslip' ? <FileText className="w-4 h-4" />
                                 : notif.type === 'finance' ? <CreditCard className="w-4 h-4" />
                                 : <CheckSquare className="w-4 h-4" />}
                             </div>
                             <div className="flex-1 min-w-0">
                               <p className={`text-xs md:text-sm leading-snug line-clamp-2 pr-2 ${!notif.read_status ? 'font-black text-slate-800' : 'font-medium text-slate-500'}`}>
                                 {notif.message}
                               </p>
                               <p className="text-[9px] md:text-[10px] text-slate-400 mt-1.5 flex items-center gap-1 font-bold tracking-wide">
                                 <Clock className="w-3 h-3" /> {notif.time}
                               </p>
                             </div>
                             {!notif.read_status && <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 shrink-0"></div>}
                           </div>
                         ))
                       )}
                     </div>
                   </div>
                 </>
               )}

               {/* AREA TOMBOL ATAS TELAH DIPINDAHKAN KE DALAM MENU MANAJEMEN TUGAS */}

               {activeTab === 'admin_settings' && settingsActiveTab === 'pengguna' && (
                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end md:flex-none animate-in fade-in zoom-in duration-300">
                  <button type="button" onClick={() => setIsMassUserModalOpen(true)} className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm">
                    <Users className="w-4 h-4" /> Input Tabel
                  </button>
                  <button type="button" onClick={handleDownloadTemplateCSV} className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm">
                    <Download className="w-4 h-4" /> Template CSV
                  </button>
                  <input type="file" id="upload-massal-user" accept=".csv" onChange={handleMassUploadCSV} className="hidden" />
                  <label htmlFor="upload-massal-user" className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm cursor-pointer">
                    <Paperclip className="w-4 h-4" /> Import CSV
                  </label>
                  <button type="button" onClick={() => setIsUserModalOpen(true)} className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 md:px-6 md:py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg transition-all text-xs md:text-sm">
                    <UserPlus className="w-4 h-4 md:w-5 md:h-5" /> Tambah Manual
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* TAB: INBOX PESAN */}
          {activeTab === 'chat' && (
            <div className="bg-white md:rounded-2xl shadow-sm md:border border-slate-200 overflow-hidden flex flex-col md:flex-row h-[calc(100vh-100px)] md:h-[calc(100vh-140px)] animate-in fade-in duration-300 print:hidden -mx-4 md:mx-0 mt-[-16px] md:mt-0 border-t">
              <div className={`w-full md:w-1/3 border-r border-slate-200 flex flex-col bg-slate-50 ${selectedTask ? 'hidden md:flex' : 'flex'}`}>
                <div className="p-3 md:p-5 border-b border-slate-200 bg-white shrink-0">
                  <h3 className="font-black text-base md:text-lg text-slate-800 flex items-center gap-2 mb-3"><MessageSquare className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Pesan Aktif</h3>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input type="text" placeholder="Cari judul pesan..." value={chatSearchQuery} onChange={(e) => setChatSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs md:text-sm font-bold focus:border-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                  {myTasks
                    .filter(t => Array.isArray(t.comments) && t.comments.length > 0)
                    .sort((a, b) => b.comments[b.comments.length - 1].id - a.comments[a.comments.length - 1].id) 
                    .map(task => {
                      const latestChat = task.comments[task.comments.length - 1];
                      const isMe = String(latestChat.userId) === String(currentUser.id);
                      const isActive = selectedTask?.id === task.id; 
                      
                      return (
                        <div key={task.id} onClick={() => isActive ? handleCloseTaskDetail() : handleOpenTaskDetail(task)} className={`p-3 md:p-4 border-b border-slate-100 cursor-pointer transition-colors ${isActive ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'}`}>
                          <h4 className="font-bold text-xs md:text-sm text-slate-800 line-clamp-1">{task.title}</h4>
                          <p className="text-[10px] md:text-xs text-slate-500 mt-1 font-medium line-clamp-1 md:line-clamp-2">
                            <span className="font-black text-slate-700">{isMe ? 'Anda' : getUserName(latestChat.userId)}:</span> {latestChat.text}
                          </p>
                          <p className="text-[8px] md:text-[9px] text-slate-400 font-bold mt-1.5 flex items-center gap-1"><Clock className="w-2.5 h-2.5 md:w-3 md:h-3"/> {latestChat.timestamp}</p>
                        </div>
                      )
                    })
                  }
                </div>
              </div>

              <div className={`w-full md:w-2/3 flex flex-col bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed opacity-95 h-full ${!selectedTask ? 'hidden md:flex' : 'flex'}`}>
                {selectedTask ? (
                  <>
                    <div onClick={() => window.innerWidth < 768 && setSelectedTask(null)} className="px-3 py-2.5 md:px-6 md:py-4 border-b border-slate-200 bg-white shadow-sm flex items-center gap-2 md:gap-3 shrink-0 md:cursor-default cursor-pointer active:bg-slate-50">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedTask(null); }} className="md:hidden p-1.5 bg-slate-100 rounded-lg text-slate-600 hover:bg-slate-200"><ChevronRight className="w-4 h-4 md:w-5 md:h-5 rotate-180" /></button>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black text-xs md:text-base text-slate-800 line-clamp-1">{selectedTask.title}</h3>
                        <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1 mt-0.5 truncate"><Users className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0"/> {getAssigneesNames(selectedTask.assignedTo)}</span>
                      </div>
                    </div>
                    
                    <div className="flex-1 p-3 md:p-6 overflow-y-auto space-y-3 md:space-y-4 custom-scrollbar bg-slate-100/50">
                      {(Array.isArray(selectedTask?.comments) ? selectedTask.comments : []).map((chat, idx) => {
                        const isMe = String(chat?.userId) === String(currentUser?.id);
                        return (
                          <div key={idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                            <div className={`p-2.5 md:p-4 rounded-2xl shadow-sm max-w-[85%] ${isMe ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                              <p className="text-[10px] md:text-sm font-medium leading-relaxed">{chat?.text || ''}</p>
                            </div>
                            <span className="text-[7px] md:text-[10px] font-black tracking-widest text-slate-400 mt-1 px-1 uppercase">{isMe ? 'Anda' : getUserName(chat?.userId)} • {chat?.timestamp || ''}</span>
                          </div>
                        );
                      })}
                      <div ref={chatEndRef} />
                    </div>

                    <div className="p-2 md:p-5 bg-white border-t border-slate-200 pb-20 md:pb-safe shrink-0">
                      <form onSubmit={handleAddComment} className="flex gap-2 items-center md:pb-safe">
                        <input type="text" value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Ketik balasan diskusi..." className="flex-1 px-3 py-2 md:px-4 md:py-3.5 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 text-[10px] md:text-sm bg-slate-50 focus:bg-white font-medium" />
                        <button type="submit" disabled={!newComment.trim()} className="bg-blue-600 text-white p-2 md:p-3.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 transform hover:-translate-y-0.5 shadow-sm shrink-0"><Send className="w-3.5 h-3.5 md:w-5 md:h-5 ml-0.5" /></button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-200 rounded-full flex items-center justify-center mb-3 md:mb-4"><MessageSquare className="w-8 h-8 md:w-10 md:h-10 text-slate-400"/></div>
                    <h3 className="font-black text-lg md:text-xl text-slate-700">Pilih Pesan</h3>
                    <p className="text-xs md:text-sm font-bold text-slate-500 mt-2 max-w-[250px] md:max-w-none">Klik salah satu daftar diskusi di sebelah kiri untuk mulai membaca dan membalas pesan.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 md:space-y-8 print:hidden animate-in fade-in duration-300 pb-20 md:pb-0 mb-5">
              
              <div className="md:hidden flex justify-between items-center bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-3.5">
                   <div className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-black text-xl shadow-inner ${currentUser.role === 'admin' ? 'bg-slate-800' : currentUser.role === 'direksi' ? 'bg-purple-600' : currentUser.role === 'manager' ? 'bg-blue-600' : 'bg-emerald-600'}`}>{currentUser.avatar}</div>
                   <div>
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Selamat Datang,</p>
                     <h2 className="text-sm font-black text-slate-800 leading-none">{currentUser.name}</h2>
                   </div>
                </div>
                <Badge type="low">{currentUser.role}</Badge>
              </div>

              {/* === EXECUTIVE SUMMARY BLOCK (ENTERPRISE EDITION) === */}
              {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.tm_view_executive_summary) && (() => {
                const totalExec = activeTasks.length;
                let doneOnTimeExec = 0;
                let doneLateExec = 0;
                let progressExec = 0;
                let pendingExec = 0;
                let overdueExec = 0;
                let highPriorityExec = 0;
                let highPriorityTasksList = []; // Array untuk menampung data tugas prioritas
                const nowStrExec = getNowStr();

                activeTasks.forEach(t => {
                   // Hanya hitung dan masukkan ke daftar jika prioritas High DAN status belum Selesai
                   if (t.priority === 'high' && t.status !== 'done') {
                      highPriorityExec++;
                      highPriorityTasksList.push(t);
                   }

                   const hasDue = !!t.dueDate;
                   if (t.status === 'done') {
                      if (hasDue && t.completed_at && t.completed_at > t.dueDate) doneLateExec++;
                      else doneOnTimeExec++;
                   } else if (t.status === 'laporan-cleaning') {
                      doneOnTimeExec++; // Laporan OB dihitung tepat waktu
                   } else if (t.status === 'pending') {
                      if (hasDue && t.dueDate < nowStrExec) overdueExec++;
                      else pendingExec++;
                   } else {
                      if (hasDue && t.dueDate < nowStrExec) overdueExec++;
                      else progressExec++;
                   }
                });

                const totalDoneExec = doneOnTimeExec + doneLateExec;
                const kpiRateExec = totalExec === 0 ? 0 : Math.round(((doneOnTimeExec * 1) + (doneLateExec * 0.5)) / totalExec * 100);
                const completionRateExec = totalExec === 0 ? 0 : Math.round((totalDoneExec / totalExec) * 100);
                const healthRisk = overdueExec > 0 ? (overdueExec / totalExec * 100) : 0;

                return (
                  <div className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div id="executive-summary-print" className={`bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden ${isGeneratingPDF ? 'p-8' : ''}`}>
                      
                      {/* 1. Header Laporan Eksekutif */}
                      <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between bg-slate-900 text-white gap-4 relative overflow-hidden">
                        <div className="absolute right-0 top-0 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
                        <div className="flex items-center gap-4 relative z-10">
                          <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-amber-600 text-slate-900 rounded-xl flex items-center justify-center shadow-inner shrink-0">
                             <TrendingUp className="w-6 h-6"/>
                          </div>
                          <div>
                            <h3 className="font-black text-lg md:text-2xl tracking-tight uppercase">Executive Summary Report</h3>
                            <p className="text-[10px] md:text-xs text-slate-400 mt-1 font-bold tracking-wider">
                               OPERATIONAL PERFORMANCE • {(currentUser.role === 'admin' || currentUser.role === 'direksi') ? 'GLOBAL SYSTEM' : 'INDIVIDUAL/TEAM'}
                            </p>
                          </div>
                        </div>
                        {!isGeneratingPDF && (
                          <button onClick={handleDownloadExecutiveSummary} className="relative z-10 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(37,99,235,0.3)] hover:-translate-y-0.5">
                            <Download className="w-4 h-4"/> Unduh Laporan (PDF)
                          </button>
                        )}
                      </div>
                      
                      {/* 2. Key Performance Indicators (Highlight) */}
                      <div className="p-6 md:p-8 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 bg-slate-50/50">
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className={`absolute top-0 w-full h-1.5 ${kpiRateExec >= 80 ? 'bg-emerald-500' : kpiRateExec >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><BarChart3 className="w-3 h-3"/> Score KPI Aktual</span>
                            <span className={`text-4xl md:text-5xl font-black tracking-tighter ${kpiRateExec >= 80 ? 'text-emerald-500' : kpiRateExec >= 50 ? 'text-amber-500' : 'text-red-500'}`}>{kpiRateExec}%</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">Indeks Kinerja Utama</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-blue-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> Completion Rate</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-blue-600">{completionRateExec}%</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">{totalDoneExec} dari {totalExec} Selesai</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-orange-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><AlertCircle className="w-3 h-3"/> Health Risk / Overdue</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-slate-800">{overdueExec} <span className="text-lg text-slate-400">Tgs</span></span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">{healthRisk.toFixed(1)}% Risiko Keterlambatan</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-purple-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><Activity className="w-3 h-3"/> High Priority Active</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-slate-800">{highPriorityExec}</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">Membutuhkan Perhatian</span>
                         </div>
                      </div>

                      {/* 3. Operational Health & Breakdown */}
                      <div className="px-6 md:px-8 pb-6 bg-slate-50/50">
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                           <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Operational Status Breakdown</h4>
                           
                           {/* Custom Progress Bar Chart */}
                           <div className="w-full h-4 md:h-6 flex rounded-full overflow-hidden mb-4 bg-slate-100 shadow-inner">
                             <div style={{ width: `${totalExec === 0 ? 0 : (doneOnTimeExec/totalExec)*100}%` }} className="bg-emerald-500 h-full transition-all duration-1000" title="Tepat Waktu"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (doneLateExec/totalExec)*100}%` }} className="bg-amber-400 h-full transition-all duration-1000" title="Selesai Telat"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (progressExec/totalExec)*100}%` }} className="bg-blue-500 h-full transition-all duration-1000" title="Sedang Diproses"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (overdueExec/totalExec)*100}%` }} className="bg-red-500 h-full transition-all duration-1000" title="Terlambat (Overdue)"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (pendingExec/totalExec)*100}%` }} className="bg-slate-300 h-full transition-all duration-1000" title="Pending"></div>
                           </div>

                           <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-emerald-600">{doneOnTimeExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Tepat Waktu</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-amber-500">{doneLateExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Selesai Telat</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-blue-600">{progressExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Sedang Proses</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-red-500">{overdueExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Lewat Batas</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl col-span-2 md:col-span-1"><span className="block text-xl font-black text-slate-500">{pendingExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Belum Mulai</span></div>
                           </div>
                        </div>
                      </div>

                      {/* 4. Daftar High Priority Aktif (MUNCUL JIKA ADA TUGAS HIGH PRIORITY SAJA) */}
                      {highPriorityTasksList.length > 0 && (
                        <div className="px-6 md:px-8 pb-6 bg-slate-50/50 print:hidden">
                           <h4 className="text-[10px] font-black text-purple-700 uppercase tracking-widest mb-3 flex items-center gap-2"><Activity className="w-3.5 h-3.5"/> Pekerjaan Prioritas Darurat (High Priority)</h4>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                             {highPriorityTasksList.map(t => (
                               <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="bg-white p-3 md:p-4 rounded-xl border border-purple-200 shadow-sm cursor-pointer hover:border-purple-500 hover:shadow-md transition-all group flex flex-col gap-2 relative overflow-hidden">
                                 <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
                                 <div className="flex justify-between items-start pl-2">
                                    <h5 className="font-bold text-xs text-slate-800 line-clamp-2 group-hover:text-purple-700 transition-colors">{t.title}</h5>
                                    <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-[8px] font-black tracking-widest uppercase shrink-0">High</span>
                                 </div>
                                 <div className="pl-2 mt-auto pt-2 border-t border-slate-50 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                       <Users className="w-3 h-3 text-slate-400"/>
                                       <span className="text-[9px] font-bold text-blue-600 truncate max-w-[150px]">{getAssigneesNames(t.assignedTo)}</span>
                                    </div>
                                    <span className="text-[9px] font-bold text-purple-500 flex items-center gap-1 group-hover:translate-x-1 transition-transform">Buka <ChevronRight className="w-3 h-3"/></span>
                                 </div>
                               </div>
                             ))}
                           </div>
                        </div>
                      )}

                      {/* 5. Detail Table in Executive Summary */}
                      <div className="p-6 md:p-8 border-t border-slate-100 bg-white">
                         <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                           <FileText className="w-4 h-4 text-blue-500"/> Critical Action Items (Status Aktif)
                         </h4>
                         <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="text-[9px] uppercase tracking-widest font-black text-slate-400 border-b border-slate-200">
                                   <th className="pb-3 px-2">Keterangan Pekerjaan</th>
                                   <th className="pb-3 px-2 hidden md:table-cell">PIC / Penanggung Jawab</th>
                                   <th className="pb-3 px-2">Tenggat Waktu</th>
                                   <th className="pb-3 px-2 text-center">Status Laporan</th>
                                </tr>
                              </thead>
                              <tbody>
                                {activeTasks.filter(t => t.status !== 'done').slice(0, 10).map(t => {
                                   const isOverdue = t.dueDate < nowStrExec && t.status !== 'done';
                                   return (
                                     <tr key={t.id} onClick={() => handleOpenTaskDetail(t)} className="border-b border-slate-100 hover:bg-blue-50 transition-colors cursor-pointer group">
                                        <td className="py-3 px-2">
                                           <div className="font-bold text-slate-800 text-[10px] md:text-xs truncate max-w-[250px] md:max-w-[400px] group-hover:text-blue-700 transition-colors">{t.title}</div>
                                           <div className="text-[9px] text-slate-400 font-bold md:hidden mt-0.5 group-hover:text-blue-500">{getAssigneesNames(t.assignedTo)}</div>
                                        </td>
                                        <td className="py-3 px-2 font-bold text-blue-600 text-[10px] md:text-xs hidden md:table-cell">{getAssigneesNames(t.assignedTo)}</td>
                                        <td className="py-3 px-2 font-bold text-slate-500 text-[10px] md:text-xs flex items-center gap-1.5"><Clock className="w-3 h-3"/> {formatDateTime(t.dueDate)}</td>
                                        <td className="py-3 px-2 text-center">
                                           {isOverdue ? <span className="bg-red-100 text-red-700 px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-widest border border-red-200 shadow-sm">OVERDUE</span> : <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>}
                                        </td>
                                     </tr>
                                   )
                                })}
                                {activeTasks.filter(t => t.status !== 'done').length === 0 && <tr><td colSpan="4" className="py-8 text-center text-xs font-bold text-slate-400 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">Semua tugas kritis telah diselesaikan. Luar biasa!</td></tr>}
                              </tbody>
                            </table>
                         </div>
                      </div>

                    </div>
                  </div>
                );
              })()}

              {/* === MODAL INFO KPI (MUNCUL JIKA TOMBOL INFO DIKLIK) === */}
              {showKpiInfoModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in print:hidden">
                  <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col relative transform transition-all max-h-[95vh]">
                     <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 md:p-8 text-white text-center relative overflow-hidden shrink-0">
                        <button onClick={() => setShowKpiInfoModal(false)} className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 p-2 rounded-full transition-colors z-10"><X size={20}/></button>
                        <div className="relative z-10">
                           <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border border-white/30 shadow-inner"><Info size={28}/></div>
                           <h2 className="text-xl md:text-2xl font-black tracking-tight mb-1">Panduan Perhitungan & Metrik Dashboard</h2>
                           <p className="text-blue-100 text-[10px] md:text-xs font-medium">Penjelasan Indikator Kinerja Utama (KPI) & Executive Summary</p>
                        </div>
                     </div>
                     
                     <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar bg-slate-50 space-y-6 flex-1">
                        
                        {/* BAGIAN 1: RUMUS KPI */}
                        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                           <h3 className="font-black text-slate-800 text-sm mb-3 border-b border-slate-100 pb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-blue-500"/> Bagaimana Sistem Menghitung Skor KPI?</h3>
                           <p className="text-xs text-slate-600 leading-relaxed mb-4">Sistem Syntegra menggunakan perhitungan otomatis berbasis <b>Tenggat Waktu (Deadline)</b>. Setiap tugas dievaluasi saat statusnya diubah menjadi Selesai (Done).</p>
                           
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100">
                                 <div className="bg-emerald-500 text-white rounded-md p-1.5 w-fit mb-2"><CheckCircle2 size={14}/></div>
                                 <p className="text-[11px] font-black text-emerald-800 leading-tight">Tepat Waktu (Nilai 100%)</p>
                                 <p className="text-[9px] text-emerald-600 mt-1 font-bold">Tugas selesai SEBELUM melewati batas deadline.</p>
                              </div>
                              <div className="bg-amber-50 p-3 rounded-xl border border-amber-100">
                                 <div className="bg-amber-500 text-white rounded-md p-1.5 w-fit mb-2"><Clock size={14}/></div>
                                 <p className="text-[11px] font-black text-amber-800 leading-tight">Terlambat Selesai (Nilai 50%)</p>
                                 <p className="text-[9px] text-amber-600 mt-1 font-bold">Tugas diselesaikan SETELAH melewati batas deadline.</p>
                              </div>
                              <div className="bg-red-50 p-3 rounded-xl border border-red-100">
                                 <div className="bg-red-500 text-white rounded-md p-1.5 w-fit mb-2"><AlertCircle size={14}/></div>
                                 <p className="text-[11px] font-black text-red-800 leading-tight">Belum Selesai (Nilai 0%)</p>
                                 <p className="text-[9px] text-red-600 mt-1 font-bold">Tugas berstatus Pending, Proses, atau Overdue.</p>
                              </div>
                           </div>

                           <div className="bg-slate-900 p-4 rounded-xl text-white shadow-md text-center mt-2">
                              <h3 className="font-black text-amber-400 text-[10px] uppercase tracking-widest mb-2 border-b border-slate-700 pb-2">Rumus Baku Sistem</h3>
                              <div className="inline-block w-full bg-slate-800 px-4 py-2.5 rounded-lg border border-slate-700 text-[10px] md:text-xs font-black text-emerald-400 shadow-inner">
                                 Skor KPI = [ (Tepat Waktu x 1) + (Terlambat x 0.5) ]<br/> <span className="text-slate-400 block my-1 border-b border-slate-600 w-1/2 mx-auto"></span> Total Seluruh Pekerjaan (Selesai + Aktif)
                              </div>
                           </div>
                        </div>

                        {/* BAGIAN 2: PENJELASAN EXECUTIVE SUMMARY */}
                        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                           <h3 className="font-black text-slate-800 text-sm mb-3 border-b border-slate-100 pb-3 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-purple-500"/> Arti Komponen Laporan Executive</h3>
                           <p className="text-xs text-slate-600 leading-relaxed mb-4">Berikut adalah penjelasan metrik Enterprise standar yang muncul di Dashboard Laporan Eksekutif Anda:</p>
                           
                           <div className="space-y-4">
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-blue-700 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5"/> Completion Rate (Tingkat Penyelesaian)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Menunjukkan persentase total tugas yang sudah berstatus <b>Selesai</b> (baik tepat waktu maupun terlambat) dibandingkan dengan keseluruhan total tugas. Fokus utamanya adalah melihat "seberapa banyak target pekerjaan yang telah dituntaskan".</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-orange-600 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5"/> Health Risk / Overdue (Risiko Operasional)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Persentase tingkat bahaya operasional. Dihitung dari jumlah tugas yang sudah <b>melewati batas waktu (Overdue) tapi belum dikerjakan/selesai</b>. Semakin tinggi persentasenya, semakin berisiko kinerja divisi tersebut (indikator Bottleneck).</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-purple-600 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> High Priority Active (Prioritas Tinggi)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Total pekerjaan berlabel <b>Tinggi (High Priority)</b> yang saat ini masih aktif (belum selesai). Angka ini menjadi acuan utama bagi Direksi/Manager untuk segera menegur atau mengeksekusi pekerjaan yang paling mendesak di lapangan.</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-slate-700 flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5"/> Operational Status Breakdown (Grafik Bar)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Visualisasi warna yang merepresentasikan rasio kesehatan tugas. <b>Hijau</b> (Tepat), <b>Kuning</b> (Telat), <b>Biru</b> (Diproses), <b>Merah</b> (Bahaya/Overdue), dan <b>Abu-abu</b> (Belum Dimulai). Berguna untuk *scanning* kondisi lapangan dalam hitungan detik.</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-red-600 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5"/> Critical Action Items (Tabel Tugas Aktif)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Menampilkan maksimal 10 daftar pekerjaan yang <b>belum selesai / Overdue</b>. Sangat penting untuk pelacakan (<i>tracking</i>) detail tentang pekerjaan apa yang tertunda beserta siapa Penanggung Jawabnya (PIC).</p>
                              </div>
                           </div>
                        </div>

                     </div>
                     <div className="p-4 md:p-5 border-t border-slate-100 bg-white text-center shrink-0">
                        <button onClick={() => setShowKpiInfoModal(false)} className="bg-slate-900 hover:bg-black text-white px-8 py-3.5 rounded-xl font-bold text-xs transition shadow-md w-full md:w-auto">SAYA MENGERTI, TUTUP PANDUAN</button>
                     </div>
                  </div>
                </div>
              )}

              {urgentTasks.length > 0 && (
                <div className="space-y-3 animate-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center justify-between px-2">
                    <h3 className="font-black text-sm md:text-base text-red-600 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 animate-pulse" /> Perhatian Khusus ({urgentTasks.length})
                    </h3>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-2 px-1 custom-scrollbar">
                    {urgentTasks.map(t => {
                       const nowLocalStr = getNowStr();
                       const isOverdue = t.dueDate < nowLocalStr && t.status !== 'done' && t.status !== 'laporan-cleaning';
                       return (
                         <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className={`min-w-[280px] md:min-w-[320px] p-4 rounded-[1.5rem] border-2 shadow-md cursor-pointer transition-all active:scale-95 bg-white ${isOverdue ? 'border-red-200' : 'border-orange-200'}`}>
                            <div className="flex justify-between items-start mb-3">
                              <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${isOverdue ? 'bg-red-600 text-white' : 'bg-orange-100 text-orange-700'}`}>
                                {isOverdue ? 'Sudah Lewat Deadline' : 'Mendekati Deadline'}
                              </span>
                              <Badge type={t.priority}>{t.priority}</Badge>
                            </div>
                            <h4 className="text-sm font-black text-slate-800 line-clamp-1 mb-2">{t.title}</h4>
                            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-50">
                               <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                                 <Clock className={`w-3.5 h-3.5 ${isOverdue ? 'text-red-500' : 'text-orange-500'}`} />
                                 {formatDateTime(t.dueDate)}
                               </div>
                               <span className="text-[10px] font-bold text-blue-500">Klik Detail &rarr;</span>
                            </div>
                         </div>
                       )
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 md:gap-6">
                {[
                  { title: 'Pending', count: activeTasks.filter(t => t.status === 'pending').length, color: 'text-blue-600', bg: 'bg-blue-100' },
                  { title: 'Diproses', count: activeTasks.filter(t => t.status === 'in-progress').length, color: 'text-blue-600', bg: 'bg-blue-100' },
                  { title: 'Selesai', count: activeTasks.filter(t => t.status === 'done').length, color: 'text-emerald-600', bg: 'bg-emerald-100' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-4 md:p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center text-center justify-center gap-2">
                    <div className={`w-10 h-10 md:w-14 md:h-14 rounded-full ${stat.bg} ${stat.color} flex items-center justify-center font-black text-lg md:text-2xl`}>
                      {stat.count}
                    </div>
                    <span className="text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest">{stat.title}</span>
                  </div>
                ))}
              </div>

              {/* === TABEL LEADERBOARD KPI KARYAWAN (RUMUS KEADILAN) === */}
              {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (() => {
                 const staffKpiData = users.filter(u => {
                    if (u.isResign) return false; 
                    if (u.role === 'admin' || u.role === 'direksi') return false; 
                    if (['admin', 'direksi'].includes(currentUser.role) || currentUser.tm_access_all_tasks) return true;
                    
                    const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                    const myDept = getDept(currentUser.division);
                    const uDept = getDept(u.division);
                    const allowedCustom = currentUser.accessible_divisions || [];
                    
                    return (uDept === myDept || u.division === currentUser.division || allowedCustom.includes(uDept) || allowedCustom.includes(u.division));
                 }).map(u => {
                    // Filter hanya tugas milik karyawan tersebut (Tugas yang ia berikan ke orang lain tidak dihitung ke KPI-nya)
                    const uTasks = tasks.filter(t => {
                        if (!isTaskForUser(t, u.id)) return false;
                        if (kpiFilterMonth && (!t.dueDate || !t.dueDate.startsWith(kpiFilterMonth))) return false;
                        return true;
                    });
                    
                    let uPending = 0, uProgress = 0, uOnTime = 0, uLate = 0, uOverdue = 0;
                    const now = getNowStr();
                    
                    uTasks.forEach(t => {
                        const hasDue = !!t.dueDate;
                        if (t.status === 'done') {
                            if (hasDue && t.completed_at && t.completed_at > t.dueDate) uLate++; else uOnTime++;
                        } else if (t.status === 'laporan-cleaning') {
                            uOnTime++;
                        } else if (t.status === 'pending') {
                            if (hasDue && t.dueDate < now) uOverdue++; else uPending++;
                        } else {
                            if (hasDue && t.dueDate < now) uOverdue++; else uProgress++;
                        }
                    });
                    
                    const totalTugas = uTasks.length;
                    
                    // RUMUS KEADILAN: Menilai Kuantitas (Poin) & Kualitas (%)
                    const totalPoin = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
                    const totalMaxPoin = (uOnTime + uLate + uOverdue) * 10 || 1; 
                    let persentaseKualitas = Math.round((totalPoin / totalMaxPoin) * 100);
                    if (persentaseKualitas < 0) persentaseKualitas = 0;
                    if (totalTugas === 0) persentaseKualitas = 0;

                    return { ...u, uPending, uProgress, uOnTime, uLate, uOverdue, totalTugas, totalPoin, persentaseKualitas };
                 }).sort((a, b) => b.totalPoin - a.totalPoin); 

                 return (
                   <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden w-full mb-8 relative">
                      <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50">
                        <div>
                           <h3 className="font-black text-sm md:text-base text-slate-800 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-indigo-600"/> Papan Peringkat KPI ({kpiFilterMonth ? `Periode ${kpiFilterMonth}` : 'Semua Waktu'})</h3>
                           <p className="text-[10px] text-slate-500 font-bold mt-1 tracking-wide">Poin Produktivitas Adil: Tepat Wkt <span className="text-emerald-600">(+10)</span>, Telat <span className="text-amber-500">(+5)</span>, Overdue <span className="text-red-500">(-5)</span></p>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-center gap-2 shrink-0">
                           <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Filter Periode:</span>
                           <div className="flex items-center gap-2">
                              <input type="month" value={kpiFilterMonth} onChange={(e) => setKpiFilterMonth(e.target.value)} className="px-3 py-2 md:py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-600 focus:outline-none focus:border-indigo-500 shadow-sm" />
                              {kpiFilterMonth && <button onClick={() => setKpiFilterMonth('')} className="text-xs font-bold text-red-500 hover:bg-red-50 px-3 py-2 md:py-1.5 rounded-lg transition-colors border border-red-200 bg-white">Reset</button>}
                           </div>
                        </div>
                      </div>
                      
                      <div className={`overflow-x-auto custom-scrollbar relative ${showAllKpi ? 'pb-4' : 'pb-0'}`}>
                        <table className="w-full text-left border-collapse min-w-[1100px]">
                          <thead>
                            <tr className="bg-white text-[9px] uppercase tracking-widest font-black text-slate-400 border-b border-slate-100">
                               <th className="p-4 w-12 text-center">Rank</th>
                               <th className="p-4 w-56">Karyawan & NIK</th>
                               <th className="p-4 w-48">Departemen (Div)</th>
                               <th className="p-4 text-center bg-slate-50 text-slate-700">Total Kerja</th>
                               <th className="p-4 text-center text-slate-500">Pending</th>
                               <th className="p-4 text-center text-blue-500">Progress</th>
                               <th className="p-4 text-center text-emerald-500">Tepat Wkt</th>
                               <th className="p-4 text-center text-amber-500">Telat Sls</th>
                               <th className="p-4 text-center text-red-500">Overdue</th>
                               <th className="p-4 text-center bg-indigo-50 border-l border-indigo-100 text-indigo-700 w-40">Skor Kinerja</th>
                            </tr>
                          </thead>
                          <tbody>
                             {staffKpiData.slice(0, showAllKpi ? staffKpiData.length : 11).map((staff, idx) => {
                               const isBlurred = !showAllKpi && idx === 10;
                               return (
                               <tr key={staff.id} className={`border-b border-slate-50 transition-all duration-300 ${isBlurred ? 'blur-[3px] opacity-40 select-none pointer-events-none' : 'hover:bg-slate-50'}`}>
                                  <td className="p-4 text-center">
                                    <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-black text-[10px] shadow-sm ${idx === 0 ? 'bg-yellow-400 text-slate-900 border-2 border-yellow-200' : idx === 1 ? 'bg-slate-300 text-slate-800' : idx === 2 ? 'bg-orange-300 text-orange-900' : 'bg-slate-100 text-slate-500'}`}>{idx + 1}</div>
                                  </td>
                                  <td className="p-4">
                                     <p className="font-black text-slate-800 text-xs truncate">{staff.name}</p>
                                     <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-wider">NIK: {staff.nik || '-'}</p>
                                  </td>
                                  <td className="p-4">
                                     <p className="font-bold text-slate-700 text-[10px] uppercase truncate">{getDepartment(staff.division)}</p>
                                     <p className="text-[9px] font-bold text-slate-400 mt-1 truncate">({staff.division})</p>
                                  </td>
                                  <td className="p-4 text-center font-black text-slate-800 bg-slate-50/50">{staff.totalTugas}</td>
                                  <td className="p-4 text-center font-bold text-slate-500">{staff.uPending}</td>
                                  <td className="p-4 text-center font-bold text-blue-600">{staff.uProgress}</td>
                                  <td className="p-4 text-center font-black text-emerald-600">{staff.uOnTime}</td>
                                  <td className="p-4 text-center font-bold text-amber-600">{staff.uLate}</td>
                                  <td className="p-4 text-center font-black text-red-600">{staff.uOverdue}</td>
                                  <td className="p-4 text-center bg-indigo-50/50 border-l border-indigo-100">
                                     <p className="font-black text-indigo-700 text-lg leading-none mb-1">{staff.totalPoin}</p>
                                     {staff.totalTugas === 0 ? (
                                        <Badge type="pending">N/A (Belum Ada Data)</Badge>
                                     ) : (
                                        <Badge type={staff.persentaseKualitas >= 80 ? 'done' : staff.persentaseKualitas >= 50 ? 'waiting-approval' : 'overdue'}>Kual: {staff.persentaseKualitas}%</Badge>
                                     )}
                                  </td>
                               </tr>
                             )})}
                             {staffKpiData.length === 0 && <tr><td colSpan="10" className="p-8 text-center text-xs font-bold text-slate-400">Belum ada aktivitas tugas dari tim bulan ini.</td></tr>}
                          </tbody>
                        </table>

                        {/* --- TOMBOL OVERLAY TAMPILKAN SELURUH (BLUR EFFECT) --- */}
                        {!showAllKpi && staffKpiData.length > 10 && (
                           <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-white via-white/80 to-transparent flex items-end justify-center pb-6 z-10 pointer-events-none">
                              <button 
                                onClick={() => setShowAllKpi(true)} 
                                className="pointer-events-auto bg-white/90 backdrop-blur-md border border-indigo-200 text-indigo-700 font-black px-6 py-2.5 rounded-full shadow-[0_8px_30px_rgba(79,70,229,0.15)] hover:bg-indigo-50 hover:text-indigo-800 hover:scale-105 active:scale-95 transition-all text-xs flex items-center gap-2"
                              >
                                 <ChevronDown className="w-4 h-4"/> Tampilkan Seluruh Peringkat ({staffKpiData.length} Karyawan)
                              </button>
                           </div>
                        )}

                      </div>

                      {/* --- TOMBOL TUTUP/COLLAPSE JIKA SEDANG EXTEND --- */}
                      {showAllKpi && staffKpiData.length > 10 && (
                         <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center">
                            <button 
                              onClick={() => setShowAllKpi(false)} 
                              className="bg-white border border-slate-300 text-slate-600 font-black px-6 py-2 rounded-full shadow-sm hover:bg-slate-100 transition-all text-xs flex items-center gap-2"
                            >
                               <ChevronDown className="w-4 h-4 rotate-180"/> Sembunyikan Peringkat
                            </button>
                         </div>
                      )}
                   </div>
                 );
              })()}

              <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden w-full">
                <div className="p-5 md:p-6 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-black text-base md:text-lg text-slate-800">Semua Aktivitas</h3>
                  <button onClick={() => navigateTo('tasks')} className="text-xs font-bold text-blue-600">Lihat Semua</button>
                </div>
                <div className="p-2 md:p-4 mb-5">
                  {activeTasks.slice(0, 5).map((t) => (
                    <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="flex items-center justify-between p-3 md:p-4 hover:bg-slate-50 rounded-2xl cursor-pointer border border-transparent">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-[1rem] flex items-center justify-center shrink-0 shadow-sm ${t.status === 'done' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                          {t.status === 'done' ? <CheckCircle2 className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-slate-800 line-clamp-1">{t.title}</h4>
                          <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tight">Deadline: {formatDateTime(t.dueDate)}</p>
                        </div>
                      </div>
                      <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: TASKS (KANBAN BOARD VIEW) */}
          {activeTab === 'tasks' && (
            <div className="space-y-4 md:space-y-6 print:hidden animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 md:pb-0">
               
               {/* BARIS TOMBOL PEMBUATAN TUGAS BARU */}
               <div className="bg-white p-3 md:p-4 rounded-2xl shadow-sm border border-slate-200/60 flex flex-wrap items-center gap-2 md:gap-3 relative z-[60]">
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden md:block mr-2">BUAT TUGAS :</span>
                 
                 {(currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) ? (
                   <>
                     <button type="button" onClick={() => handleOpenTaskModal('regular', 'personal')} className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-sm transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                       <CheckSquare className="w-4 h-4 pointer-events-none" /> Tugas Saya
                     </button>
                     <button type="button" onClick={() => handleOpenTaskModal('regular', 'delegate')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                       <Users className="w-4 h-4 pointer-events-none" /> Beri Tugas
                     </button>
                   </>
                 ) : (
                   <button type="button" onClick={() => handleOpenTaskModal('regular', 'personal')} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                     <Plus className="w-4 h-4 pointer-events-none" /> Tugas Baru
                   </button>
                 )}
                 
                 <button type="button" onClick={() => handleOpenTaskModal('ticketing', 'personal')} className="bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-sm transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                   <Activity className="w-4 h-4 pointer-events-none" /> Request IT
                 </button>
                 
                 {currentUser?.cleaningAccess && (
                   <button type="button" onClick={() => handleOpenTaskModal('cleaning', 'personal')} className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                     <Camera className="w-4 h-4 pointer-events-none" /> Laporan OB
                   </button>
                 )}
               </div>

               {/* BARIS PENCARIAN & FILTER */}
               <div className="bg-white p-2 md:p-3 rounded-2xl shadow-sm border border-slate-200/60 flex flex-col md:flex-row items-center gap-2">
                 <div className="flex w-full items-center bg-slate-50 rounded-xl px-4 py-2 border border-slate-100 focus-within:border-blue-300 focus-within:bg-white transition-colors">
                   <Search className="w-5 h-5 text-slate-400 shrink-0" />
                   <input type="text" placeholder="Cari pekerjaan atau PIC..." value={taskSearchQuery} onChange={(e) => setTaskSearchQuery(e.target.value)} className="w-full bg-transparent border-none outline-none pl-3 text-sm font-bold text-slate-700 placeholder:text-slate-400" />
                 </div>
                 
                 <div className="flex w-full md:w-auto gap-2">
                   <input type="month" value={taskFilterMonth} onChange={(e) => {setTaskFilterMonth(e.target.value); setTaskFilterDate('');}} className="w-full md:w-auto px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:border-blue-300" />
                   {(taskFilterMonth || taskFilterDate || taskSearchQuery) && (
                     <button type="button" onClick={() => {setTaskSearchQuery(''); setTaskFilterMonth(''); setTaskFilterDate('');}} className="px-4 py-2 bg-red-50 text-red-600 font-bold text-xs rounded-xl hover:bg-red-100 shrink-0">Reset</button>
                   )}
                 </div>
                 
                 {currentUser?.role === 'admin' && (
                   <div className="flex w-full md:w-auto mt-2 md:mt-0 md:ml-auto">
                      <button type="button" onClick={handleOpenBackup} className="w-full md:w-auto px-4 py-2 bg-slate-800 text-white font-bold text-xs md:text-sm rounded-xl hover:bg-black shadow-md flex items-center justify-center gap-2 transition-all">
                        <DatabaseBackup className="w-4 h-4"/> Backup DB
                      </button>
                   </div>
                 )}
               </div>

               {/* KANBAN BOARD GROUPED BY DATE */}
               {/* PILIHAN MODE: TUGAS SAYA VS MONITORING DELEGASI */}
                <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl shadow-sm border border-slate-200/60 w-fit">
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('my_tasks')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${taskViewMode === 'my_tasks' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                  >
                    <CheckSquare className="w-4 h-4" /> Tugas Saya ({myOwnTasks.filter(t => !(isHelpdeskViewer && t.title?.startsWith('[TIKET IT]'))).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('monitoring')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${taskViewMode === 'monitoring' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                  >
                    <Users className="w-4 h-4" /> Monitoring Delegasi / Tim ({monitoredTasks.filter(t => !(isHelpdeskViewer && t.title?.startsWith('[TIKET IT]'))).length})
                  </button>
                </div>

                {/* KANBAN BOARD GROUPED BY DATE */}
                <div className="min-h-[60vh]">
                  {(() => {
                      // Gunakan sumber data sesuai tab (Tugas Saya vs Monitoring)
                      const baseKanbanTasks = taskViewMode === 'my_tasks' ? myOwnTasks : monitoredTasks;

                      // Filter Tugas
                      const filteredKanbanTasks = baseKanbanTasks.filter(t => {
                        if (isHelpdeskViewer && t.title && t.title.startsWith('[TIKET IT]')) return false;
                        if (taskSearchQuery) {
                          const query = taskSearchQuery.toLowerCase();
                          return t.title.toLowerCase().includes(query) || getAssigneesNames(t.assignedTo).toLowerCase().includes(query);
                        }
                        if (taskFilterMonth && !t.dueDate?.startsWith(taskFilterMonth)) return false;
                        return true;
                     });

                     // Kelompokkan Berdasarkan Tanggal
                     const groupedByDate = filteredKanbanTasks.reduce((acc, t) => {
                        const dateKey = t.dueDate ? t.dueDate.substring(0, 10) : 'Tanpa Tanggal';
                        if (!acc[dateKey]) acc[dateKey] = [];
                        acc[dateKey].push(t);
                        return acc;
                     }, {});

                     // Urutkan Tanggal (Terbaru di atas)
                     const sortedDates = Object.keys(groupedByDate).sort((a,b) => {
                        if (a === 'Tanpa Tanggal') return 1;
                        if (b === 'Tanpa Tanggal') return -1;
                        return new Date(b) - new Date(a); 
                     });

                     if (sortedDates.length === 0) return <div className="bg-white p-10 text-center rounded-[2rem] border border-slate-200 shadow-sm text-slate-400 font-bold text-sm">Tidak ada pekerjaan ditemukan.</div>;

                     return sortedDates.map((dateKey, index) => {
                        const isExpanded = expandedTaskDates[dateKey] !== false; // Default Terbuka
                        const tasksInDate = groupedByDate[dateKey];
                        const dateLabel = dateKey === 'Tanpa Tanggal' ? dateKey : new Date(dateKey).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

                        // Komponen Card Kecil
                        const renderKanbanCard = (t) => {
                           const isOverdue = t.dueDate < getNowStr() && t.status !== 'done';
                           return (
                             <div 
                               key={t.id}
                               draggable
                               onDragStart={(e) => { e.dataTransfer.setData('taskId', t.id); setMovingTaskId(t.id); }}
                               onDragEnd={() => setMovingTaskId(null)}
                               onClick={() => handleOpenTaskDetail(t)}
                               className={`bg-white p-3 md:p-4 rounded-2xl shadow-sm border cursor-grab active:cursor-grabbing hover:-translate-y-1 hover:shadow-md transition-all group flex flex-col gap-2 ${movingTaskId === t.id ? 'opacity-50 border-blue-400 scale-95' : isOverdue ? 'border-red-200' : 'border-slate-200'}`}
                             >
                                <div className="flex justify-between items-start mb-1">
                                   <Badge type={t.priority}>{t.priority}</Badge>
                                   {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-red-500 animate-pulse"/>}
                                   {t.status === 'waiting-approval' && <ShieldCheck className="w-3.5 h-3.5 text-orange-500"/>}
                                </div>
                                <h5 className="font-bold text-xs md:text-sm text-slate-800 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">{t.title}</h5>
                                <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-50">
                                   <div className="flex -space-x-2">
                                      {getAssigneesArray(t.assignedTo).slice(0,3).map(id => <div key={id} title={getUserName(id)} className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-black text-[8px] border-2 border-white shadow-sm">{getAvatar(id)}</div>)}
                                      {getAssigneesArray(t.assignedTo).length > 3 && <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-black text-[8px] border-2 border-white shadow-sm">+{getAssigneesArray(t.assignedTo).length - 3}</div>}
                                   </div>
                                   {t.dueDate && <span className={`text-[9px] font-black tracking-widest ${isOverdue ? 'text-red-500' : 'text-slate-400'}`}>{t.dueDate.substring(11, 16)}</span>}
                                </div>
                             </div>
                           )
                        };

                        return (
                          <div key={dateKey} className="mb-4 bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden">
                             {/* ACCORDION HEADER */}
                             <button 
                               onClick={() => setExpandedTaskDates(prev => ({...prev, [dateKey]: !isExpanded}))}
                               className="w-full bg-slate-50/80 px-5 py-4 flex items-center justify-between border-b border-slate-100 hover:bg-blue-50/50 transition-colors"
                             >
                                <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-inner shrink-0"><Calendar className="w-4 h-4"/></div>
                                   <h4 className="font-black text-slate-800 text-sm tracking-tight">{dateLabel}</h4>
                                   <span className="bg-white border border-slate-200 text-slate-500 text-[10px] font-black px-2 py-0.5 rounded-md shadow-sm">{tasksInDate.length} Tugas</span>
                                </div>
                                {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400"/> : <ChevronRight className="w-5 h-5 text-slate-400"/>}
                             </button>

                             {/* KANBAN COLUMNS */}
                             <div className={`transition-all duration-500 ${isExpanded ? 'p-4 md:p-6 block' : 'hidden'}`}>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                                   
                                   {/* KOLOM PENDING */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'pending', dateKey)}
                                      className="bg-slate-50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-slate-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-slate-500 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-slate-200">
                                         <span className="w-2 h-2 rounded-full bg-slate-400"></span> Pending <span className="ml-auto bg-slate-200 text-slate-600 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'pending').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'pending').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'pending').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-slate-300 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                   {/* KOLOM IN PROGRESS */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'in-progress', dateKey)}
                                      className="bg-blue-50/50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-blue-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-blue-600 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-blue-100">
                                         <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span> Sedang Diproses <span className="ml-auto bg-blue-200 text-blue-700 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'in-progress').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'in-progress').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'in-progress').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-blue-300/50 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                   {/* KOLOM DONE & WAITING */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'done', dateKey)}
                                      className="bg-emerald-50/50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-emerald-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-emerald-600 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-emerald-100">
                                         <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Selesai / Review <span className="ml-auto bg-emerald-200 text-emerald-700 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-emerald-300/50 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                </div>
                             </div>
                          </div>
                        );
                     });
                  })()}
               </div>
            </div>
          )}

          {/* TAB: HELPDESK IT (KHUSUS TIM IT & MANAGER) */}
          {activeTab === 'tiket_it' && isHelpdeskViewer && (
            <div className="space-y-4 print:hidden animate-in fade-in duration-300 pb-20 md:pb-0">
               <div className="bg-white p-2 md:p-3 rounded-2xl shadow-sm border border-purple-200/60 flex flex-col md:flex-row items-center gap-2">
                 <div className="flex w-full items-center bg-purple-50/50 rounded-xl px-4 py-2 border border-purple-100 focus-within:border-purple-300 focus-within:bg-white transition-colors">
                   <Search className="w-5 h-5 text-purple-400 shrink-0" />
                   <input type="text" placeholder="Cari laporan kendala IT..." value={taskSearchQuery} onChange={(e) => setTaskSearchQuery(e.target.value)} className="w-full bg-transparent border-none outline-none pl-3 text-sm font-bold text-slate-700 placeholder:text-slate-400" />
                 </div>
                 
                 <div className="flex w-full md:w-auto gap-2">
                   <input type="month" value={taskFilterMonth} onChange={(e) => {setTaskFilterMonth(e.target.value); setTaskFilterDate('');}} className="w-full md:w-auto px-4 py-2 bg-purple-50/50 border border-purple-100 rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:border-purple-300" />
                   {(taskFilterMonth || taskFilterDate || taskSearchQuery) && (
                     <button type="button" onClick={() => {setTaskSearchQuery(''); setTaskFilterMonth(''); setTaskFilterDate('');}} className="px-4 py-2 bg-red-50 text-red-600 font-bold text-xs rounded-xl hover:bg-red-100 shrink-0">Reset</button>
                   )}
                 </div>
               </div>

               <div className="bg-white rounded-[2rem] shadow-sm border border-purple-200/60 p-3 md:p-6 min-h-[50vh] pb-20 md:pb-6">
                 <h3 className="px-2 text-xs md:text-sm font-black text-purple-600 uppercase tracking-widest mb-4 border-b border-purple-100 pb-3 flex items-center gap-2">
                    <Activity className="w-4 h-4"/> Daftar Tiket & Kendala Sistem
                 </h3>
                 <div className="space-y-1 overflow-y-auto custom-scrollbar">
                  {myTasks.filter(t => {
                    // HANYA TAMPILKAN YANG JUDULNYA TIKET IT
                    if (!t.title || !t.title.startsWith('[TIKET IT]')) return false; 
                    
                    if (taskSearchQuery) {
                      const query = taskSearchQuery.toLowerCase();
                      const matchTitle = t.title.toLowerCase().includes(query);
                      const assigneesNames = getAssigneesNames(t.assignedTo).toLowerCase();
                      const matchAssignee = assigneesNames.includes(query);
                      if (!matchTitle && !matchAssignee) return false;
                    }
                    if (taskFilterMonth && !t.dueDate.startsWith(taskFilterMonth)) return false;
                    return true;
                  }).map(t => {
                    const nowLocalStr = getNowStr();
                    const isOverdue = t.dueDate < nowLocalStr && t.status !== 'done';
                    const assigneesArr = getAssigneesArray(t.assignedTo);
                    
                    return (  
                      <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 md:p-4 hover:bg-purple-50/30 rounded-2xl cursor-pointer transition-colors border border-transparent hover:border-purple-100 gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm border border-white ${isOverdue ? 'bg-red-100 text-red-600' : t.status === 'done' ? 'bg-emerald-100 text-emerald-600' : 'bg-purple-100 text-purple-600'}`}>
                            {t.status === 'done' ? <CheckCircle2 className="w-6 h-6" /> : isOverdue ? <AlertCircle className="w-6 h-6"/> : <Activity className="w-6 h-6" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm md:text-base font-black text-slate-800 line-clamp-1 mb-1">{t.title.replace('[TIKET IT] ', '')}</h4>
                            <div className="flex items-center gap-2 text-[10px] md:text-xs font-bold text-slate-400">
                              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5"/> {formatDateTime(t.dueDate)}</span>
                              <span>•</span>
                              <span className="truncate">Pelapor: {getUserName(t.assignedBy)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 shrink-0 pl-16 sm:pl-0">
                          {isOverdue && <span className="text-[9px] font-black text-white bg-red-600 px-2 py-1 rounded-md uppercase tracking-wider shadow-sm">Overdue</span>}
                          {!isOverdue && <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>}
                          <div className="hidden sm:flex -space-x-2 mt-1">
                            {assigneesArr.slice(0,3).map(id => <div key={id} title={getUserName(id)} className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-black text-[9px] border-2 border-white relative z-10">{getAvatar(id)}</div>)}
                            {assigneesArr.length > 3 && <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-black text-[9px] border-2 border-white relative z-0">+{assigneesArr.length - 3}</div>}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  {myTasks.filter(t => t.title && t.title.startsWith('[TIKET IT]')).length === 0 && <div className="p-10 text-center text-sm font-bold text-slate-400">Belum ada kendala IT yang dilaporkan.</div>}
                 </div>
               </div>
            </div>
          )}

          {/* TAB: LAPORAN */}
          {activeTab === 'laporan' && (
            <div className="space-y-4 md:space-y-6 animate-in fade-in duration-300 print:space-y-0 pb-24 md:pb-0">
              {/* Notifikasi khusus HP */}
              <div className="md:hidden bg-blue-50 border border-blue-200 p-4 rounded-2xl mb-4 shadow-sm text-center">
                 <Printer className="w-8 h-8 text-blue-500 mx-auto mb-2" />
                 <h4 className="text-blue-800 font-black text-sm">Mode Cetak Aktif</h4>
                 <p className="text-blue-600 font-medium text-[10px] mt-1">Disarankan mengunduh PDF melalui perangkat Komputer/Laptop untuk hasil terbaik.</p>
              </div>

              <Card className="p-3 md:p-4 mb-3 md:mb-4 bg-white border-blue-200 border-2 shadow-sm print:hidden">
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-end justify-between">
                  <div className="w-full md:w-1/2">
                    <h3 className="font-black text-sm md:text-base text-slate-800 mb-3 md:mb-4 flex items-center gap-2"><Filter className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Filter Periode Laporan</h3>
                    <div className="flex items-center gap-3">
                      <input type="month" value={reportFilterMonth} onChange={(e) => setReportFilterMonth(e.target.value)} className="w-full md:w-2/3 px-3 py-2 md:px-4 md:py-3 border border-slate-300 rounded-xl font-bold text-sm md:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm" />
                      {reportFilterMonth && <button type="button" onClick={() => setReportFilterMonth('')} className="text-xs md:text-sm font-bold text-red-500 hover:text-red-700 bg-red-50 px-3 py-2 rounded-xl">Reset</button>}
                    </div>
                  </div>

                  {(currentUser.role !== 'staff' || currentUser.tm_print_reports) && (
                    <div className="w-full md:w-1/2">
                      <h3 className="font-black text-sm md:text-base text-slate-800 mb-3 md:mb-4 flex items-center gap-2"><Users className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Pilih Laporan Karyawan</h3>
                      <select value={reportTargetUserId} onChange={(e) => setReportTargetUserId(e.target.value)} className="w-full px-3 py-2 md:px-4 md:py-3 border border-slate-300 flex items-center rounded-xl font-bold text-sm md:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-sm">
                         <option value="ALL">-- CETAK LAPORAN SEMUA KARYAWAN --</option>
                         {users.filter(u => {
                            if (u.isResign) return false; // Sembunyikan dari pilihan Laporan
                            if (u.role === 'admin' || u.role === 'direksi') return false; // Abaikan level atas
                            if (['admin', 'direksi', 'manager'].includes(currentUser.role) || currentUser.tm_access_all_tasks || currentUser.tm_print_reports) return true;
                            return u.division === currentUser.division;
                         }).map(u => (
                           <option key={u.id} value={u.id}>{u.name} - {u.role.toUpperCase()} (Divisi {u.division})</option>
                         ))}
                      </select>
                    </div>
                  )}
                </div>
              </Card>

              {(() => {
                const isGlobalMode = (currentUser.role !== 'staff' || currentUser.tm_print_reports) && (reportTargetUserId === 'ALL');
                let targetUser = null;

                if (isGlobalMode) {
                  targetUser = { id: 'ALL', name: 'Semua Karyawan & Staff', position: 'Berbagai Posisi', division: 'Seluruh Divisi' };
                } else if (currentUser.role === 'staff' && !currentUser.tm_print_reports) {
                  targetUser = currentUser; 
                } else {
                  targetUser = users.find(u => String(u.id) === String(reportTargetUserId));
                }
                
                if (!targetUser) return (
                   <div className="p-6 text-center bg-white rounded-2xl border border-slate-200 shadow-sm print:hidden">
                      <p className="text-slate-500 font-bold text-sm">Silakan pilih karyawan di atas.</p>
                   </div>
                );

                let targetTasks = isGlobalMode ? tasks : tasks.filter(t => isTaskForUser(t, targetUser.id));
                if (reportFilterMonth) {
                  targetTasks = targetTasks.filter(t => t.dueDate.startsWith(reportFilterMonth));
                }

                const tTotal = targetTasks.length;
                let totalKpiScore = 0;
                let tDoneOnTime = 0;
                let tDoneLate = 0;

                targetTasks.forEach(t => {
                  const hasDue = !!t.dueDate;
                  if (t.status === 'done') {
                    if (hasDue && t.completed_at && t.completed_at > t.dueDate) {
                      tDoneLate++;
                      totalKpiScore += 0.5; 
                    } else {
                      tDoneOnTime++;
                      totalKpiScore += 1;   
                    }
                  }
                });

                const tRate = tTotal === 0 ? 0 : Math.round((totalKpiScore / tTotal) * 100);
                const tDoneTotal = tDoneOnTime + tDoneLate;
                const periodeCetak = reportFilterMonth 
                  ? new Date(reportFilterMonth + '-01').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) 
                  : new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

                let individualKpis = [];
                if (isGlobalMode) {
                   individualKpis = users.filter(u => !u.isResign && (u.role === 'staff' || u.role === 'manager')).map(user => {
                      let uTasks = tasks.filter(t => isTaskForUser(t, user.id));
                      if (reportFilterMonth) uTasks = uTasks.filter(t => t.dueDate && t.dueDate.startsWith(reportFilterMonth));
                      
                      const utTotal = uTasks.length;
                      let utScore = 0; let utOnTime = 0; let utLate = 0;
                      
                      uTasks.forEach(t => {
                         const hasDue = !!t.dueDate;
                         if (t.status === 'done') {
                            if (hasDue && t.completed_at && t.completed_at > t.dueDate) { utLate++; utScore += 0.5; }
                            else { utOnTime++; utScore += 1; }
                         } else if (t.status === 'laporan-cleaning') {
                            utOnTime++; utScore += 1;
                         }
                      });
                      const utRate = utTotal === 0 ? 0 : Math.round((utScore / utTotal) * 100);
                      return { ...user, total: utTotal, onTime: utOnTime, late: utLate, rate: utRate };
                   }).sort((a, b) => b.rate - a.rate); // Otomatis ranking dari yang tertinggi
                }

                return (
                  <div className={`${isGeneratingPDF ? '' : 'max-h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar'} pb-10`}>
                    
                    {!isGeneratingPDF && (
                      <div className="flex justify-between items-center bg-slate-900 text-white px-5 py-3.5 rounded-2xl mb-4 shadow-md print:hidden max-w-[794px] mx-auto">
                        <div className="flex items-center gap-3">
                          <Printer className="w-5 h-5 text-amber-400 shrink-0" />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider">Pratinjau Dokumen A4 Portrait</p>
                            <p className="text-[10px] text-slate-400 font-medium">Tata letak laporan telah disesuaikan secara presisi untuk kertas A4 Portrait.</p>
                          </div>
                        </div>
                        <button type="button" onClick={handleDownloadPDF} className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white hover:bg-blue-500 rounded-xl font-black text-xs shadow-md transition-all shrink-0 cursor-pointer">
                          <Download className="w-4 h-4"/> Unduh PDF (A4)
                        </button>
                      </div>
                    )}

                    <Card
                      id="report-pdf-content"
                      className={`bg-white mx-auto ${
                        isGeneratingPDF
                          ? 'w-[718px] max-w-[718px] pt-1 px-1 pb-8 border-0 shadow-none rounded-none text-slate-900 overflow-visible'
                          : 'w-full max-w-[794px] p-6 md:p-10 border border-slate-200 shadow-lg rounded-xl overflow-hidden'
                      }`}
                    >
                      {/* KOP SURAT KORPORAT RESMI */}
                      <div className="border-b-[3px] border-slate-900 pb-3.5 mb-1 flex justify-between items-center gap-4 pdf-no-break">
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 flex items-center justify-center shrink-0">
                            <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                          </div>
                          <div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{sysConfig.brandName}</h1>
                            <p className="text-[10px] font-semibold text-slate-600 mt-1.5 leading-snug">
                              Komp. Ruko BSD Sektor VII, Jl. Pahlawan Seribu No.63 - 64 Blok RN,<br />
                              Lengkong Wetan, Kec. Serpong, Kota Tangerang Selatan, Banten 15310
                            </p>
                            <p className="text-[10px] font-bold text-slate-700 mt-0.5">Telp: 0800 1778889</p>
                          </div>
                        </div>
                      </div>
                      <div className="border-b border-amber-500 mb-5"></div>

                      {/* JUDUL LAPORAN */}
                      <div className="text-center mb-5 pdf-no-break">
                        <h2 className="text-base font-black text-slate-900 uppercase tracking-[0.15em]">
                          {isGlobalMode ? 'LAPORAN KINERJA GLOBAL' : 'LAPORAN KINERJA KARYAWAN'}
                        </h2>
                        <div className="w-48 h-[1.5px] bg-slate-800 mx-auto my-1"></div>
                        <p className="text-[11px] text-slate-600 font-bold">Periode Evaluasi: {periodeCetak}</p>
                      </div>

                      {/* KOTAK INFORMASI KARYAWAN / TARGET */}
                      <div className="mb-6 border border-slate-300 rounded-lg overflow-hidden bg-slate-50/60 pdf-no-break">
                        <div className="grid grid-cols-4 divide-x divide-slate-300">
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Karyawan / Target</span>
                            <span className="font-black text-slate-900 text-xs block mt-1 leading-snug break-words">{targetUser.name}</span>
                          </div>
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Posisi Jabatan</span>
                            <span className="font-bold text-slate-800 text-xs block mt-1 leading-snug break-words">{targetUser.position || '-'}</span>
                          </div>
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Departemen / Divisi</span>
                            <span className="font-bold text-slate-800 text-xs block mt-1 leading-snug break-words">{targetUser.division || '-'}</span>
                          </div>
                          <div className="p-3 bg-white">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Pencapaian (KPI)</span>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className={`font-black text-lg leading-none ${tRate >= 80 ? 'text-emerald-600' : tRate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>{tRate}%</span>
                              <span className="text-[8px] font-bold text-slate-500">({tDoneTotal}/{tTotal} Selesai)</span>
                            </div>
                            <span className="block text-[8px] font-bold text-slate-500 mt-1">
                              Tepat: {tDoneOnTime} | Telat: {tDoneLate} | Total: {tTotal}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* REKAP KPI PERORANGAN (JIKA MODE GLOBAL) */}
                      {isGlobalMode && (
                        <div className="w-full mb-6">
                          <div className="flex items-center justify-between mb-2 pdf-no-break">
                            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                              <BarChart3 className="w-3.5 h-3.5 text-slate-700"/> I. Rekapitulasi KPI Perorangan
                            </h3>
                            <span className="text-[9px] font-bold text-slate-500">Total Personel: {individualKpis.length}</span>
                          </div>

                          <div className="w-full">
                            {/* Header Rekap */}
                            <div className="grid grid-cols-12 bg-slate-800 text-white uppercase tracking-wider font-black text-[8px] border border-slate-800 pdf-no-break">
                              <div className="col-span-1 px-2 py-2 text-center border-r border-slate-700">No</div>
                              <div className="col-span-4 px-2.5 py-2 border-r border-slate-700">Nama Karyawan</div>
                              <div className="col-span-2 px-2 py-2 border-r border-slate-700">Divisi</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Total</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Tepat</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Telat</div>
                              <div className="col-span-2 px-2 py-2 text-center">Skor KPI</div>
                            </div>

                            {/* Body Rekap */}
                            {individualKpis.length === 0 ? (
                              <div className="py-4 text-center text-[10px] font-bold text-slate-400 border border-t-0 border-slate-300">Belum ada data.</div>
                            ) : individualKpis.map((kpi, idx) => (
                              <div
                                key={kpi.id}
                                className={`grid grid-cols-12 text-[9px] border border-slate-300 -mt-[1px] pdf-no-break ${idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}`}
                              >
                                <div className="col-span-1 px-2 py-1.5 font-bold text-slate-600 border-r border-slate-300 text-center">{idx + 1}</div>
                                <div className="col-span-4 px-2.5 py-1.5 font-bold text-slate-800 border-r border-slate-300 break-words">{kpi.name}</div>
                                <div className="col-span-2 px-2 py-1.5 font-semibold text-slate-600 border-r border-slate-300 break-words">{kpi.division}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-blue-700 border-r border-slate-300 text-center">{kpi.total}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-emerald-700 border-r border-slate-300 text-center">{kpi.onTime}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-amber-600 border-r border-slate-300 text-center">{kpi.late}</div>
                                <div className={`col-span-2 px-2 py-1.5 font-black text-center ${kpi.rate >= 80 ? 'text-emerald-600' : kpi.rate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>{kpi.rate}%</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* RINCIAN AKTIVITAS PEKERJAAN */}
                      <div className="w-full">
                        <div className="flex items-center justify-between mb-2 pdf-no-break">
                          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-700"/> {isGlobalMode ? 'II. Rincian Aktivitas Pekerjaan' : 'Rincian Aktivitas Pekerjaan'}
                          </h3>
                          <span className="text-[9px] font-bold text-slate-500">Total Aktivitas: {targetTasks.length} Tugas</span>
                        </div>

                        <div className="w-full">
                          {/* Table Header (Self-contained Grid Row) */}
                          <div className="flex w-full bg-slate-800 text-white uppercase tracking-wider font-black text-[8px] border border-slate-800 pdf-no-break">
                            <div className="w-[5%] px-1.5 py-2 text-center border-r border-slate-700 shrink-0">No</div>
                            <div className="w-[30%] px-2.5 py-2 border-r border-slate-700 shrink-0">Deskripsi Tugas</div>
                            <div className="w-[17%] px-2 py-2 border-r border-slate-700 shrink-0">Dikerjakan Oleh</div>
                            <div className="w-[21%] px-2 py-2 border-r border-slate-700 shrink-0">Pemberi & Waktu</div>
                            <div className="w-[16%] px-2 py-2 border-r border-slate-700 shrink-0">Data Approval</div>
                            <div className="w-[11%] px-1.5 py-2 text-center shrink-0">Status</div>
                          </div>

                          {/* Table Body (Each Row has full 4-side border so page breaks never leave hanging lines) */}
                          {targetTasks.length === 0 ? (
                            <div className="py-6 text-center text-[10px] font-bold text-slate-400 border border-t-0 border-slate-300">
                              Tidak ada rincian pekerjaan pada periode ini.
                            </div>
                          ) : targetTasks.map((t, index) => {
                            const nowLocalStr = getNowStr();
                            const isNotDoneOverdue = t.dueDate && t.dueDate < nowLocalStr && t.status !== 'done' && t.status !== 'laporan-cleaning';
                            const isDoneLate = t.status === 'done' && t.dueDate && t.completed_at && t.completed_at > t.dueDate;
                            const statusLabel = t.status === 'done' ? 'SELESAI' : t.status === 'in-progress' ? 'IN-PROGRESS' : t.status === 'waiting-approval' ? 'WAITING' : t.status === 'laporan-cleaning' ? 'SELESAI (OB)' : String(t.status).toUpperCase();

                            return (
                              <div
                                key={t.id}
                                onClick={() => !isGeneratingPDF && handleOpenTaskDetail(t)}
                                className={`flex w-full text-[9px] border border-slate-300 -mt-[1px] pdf-no-break transition-colors ${
                                  index % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                                } ${!isGeneratingPDF ? 'cursor-pointer hover:bg-blue-50/40' : ''}`}
                              >
                                <div className="w-[5%] px-1.5 py-2 font-bold text-slate-600 border-r border-slate-300 text-center shrink-0">
                                  {index + 1}
                                </div>

                                <div className="w-[30%] px-2.5 py-2 font-bold text-slate-800 border-r border-slate-300 break-words leading-snug shrink-0">
                                  {t.title}
                                </div>

                                <div className="w-[17%] px-2 py-2 font-bold text-blue-700 border-r border-slate-300 break-words leading-snug uppercase shrink-0">
                                  {getAssigneesNames(t.assignedTo)}
                                </div>

                                <div className="w-[21%] px-2 py-2 border-r border-slate-300 shrink-0">
                                  <div className="flex flex-col gap-0.5 leading-tight">
                                    <span className="text-slate-600">Oleh: <span className="font-bold text-slate-900 uppercase">{getUserName(t.assignedBy)}</span></span>
                                    <span className="text-slate-600">Diberikan: <span className="font-bold text-slate-800">{t.created_at ? formatDateTime(t.created_at) : '-'}</span></span>
                                    <span className="text-slate-600">Deadline: <span className={`font-bold ${isNotDoneOverdue ? 'text-red-600' : 'text-slate-800'}`}>{t.dueDate ? formatDateTime(t.dueDate) : '-'}</span></span>
                                  </div>
                                </div>

                                <div className="w-[16%] px-2 py-2 border-r border-slate-300 shrink-0">
                                  <div className="flex flex-col gap-0.5 leading-tight">
                                    <span className="text-slate-600">Selesai: <span className="font-bold text-emerald-700">{t.completed_at ? formatDateTime(t.completed_at) : '-'}</span></span>
                                    <span className="text-slate-600">Approve: <span className="font-bold text-blue-700 uppercase">{t.approved_by ? getUserName(t.approved_by) : '-'}</span></span>
                                  </div>
                                </div>

                                <div className="w-[11%] px-1.5 py-2 text-center uppercase tracking-wider shrink-0 flex flex-col items-center justify-center">
                                  <span className={`text-[8.5px] font-black leading-snug ${
                                    t.status === 'done' || t.status === 'laporan-cleaning'
                                      ? 'text-emerald-700'
                                      : t.status === 'in-progress'
                                      ? 'text-blue-700'
                                      : t.status === 'waiting-approval'
                                      ? 'text-amber-600'
                                      : 'text-slate-600'
                                  }`}>
                                    {statusLabel}
                                  </span>
                                  {isDoneLate && (
                                    <span className="text-[7px] font-extrabold text-amber-600 leading-tight mt-0.5">
                                      (Telat)
                                    </span>
                                  )}
                                  {isNotDoneOverdue && (
                                    <span className="text-[7px] font-extrabold text-red-600 leading-tight mt-0.5">
                                      (Overdue)
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* BLOK PENGESAHAN / TANDA TANGAN */}
                      <div className="flex justify-between items-end pt-7 pb-6 px-6 pdf-no-break">
                        <div className="text-center w-52">
                          <p className="text-[10px] font-bold text-slate-700 leading-snug">
                            Mengetahui,<br/>
                            <span className="font-black text-slate-900">{isGlobalMode ? 'Direktur Utama' : 'Manager Divisi'}</span>
                          </p>
                          <div className="h-14"></div>
                          <p className="font-bold text-slate-800 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[10px] leading-normal">
                            ( ......................................... )
                          </p>
                        </div>

                        <div className="text-center w-52">
                          <p className="text-[10px] font-bold text-slate-700 leading-snug">
                            Tangerang Selatan, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br/>
                            <span className="font-black text-slate-900">{isGlobalMode ? 'System Admin' : 'Pembuat Laporan'}</span>
                          </p>
                          <div className="h-14"></div>
                          <p className="font-black text-slate-900 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[10px] leading-normal">
                            {isGlobalMode ? currentUser.name : targetUser.name}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>
                )
              })()}
            </div>
          )}

          {/* TAB: TIM DIVISI (GROUPED VIEW & PROFESSIONAL CARDS) */}
          {activeTab === 'division' && (currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (() => {
              // 1. Saring Karyawan yang boleh dilihat
              const filteredStaff = users.filter(u => {
                 if (u.isResign) return false; // Sembunyikan kartu karyawan resign dari layar pantau
                 if (!(u.role === 'staff' || u.role === 'manager')) return false;
                 if (selectedDivision !== 'Semua Divisi') return u.division === selectedDivision;
                 if (currentUser.role === 'admin' || currentUser.tm_access_all_tasks) return true;

                 const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                 const uDept = getDept(u.division);
                 const myDept = getDept(currentUser.division);

                 if (currentUser.role === 'staff') return u.division === currentUser.division;
                 const allowedCustom = currentUser.accessible_divisions || [];
                 return (uDept === myDept || u.division === currentUser.division || allowedCustom.includes(uDept) || allowedCustom.includes(u.division));
              });

              // 2. Kelompokkan berdasarkan Departemen -> Divisi
              const groupedData = {};
              filteredStaff.forEach(staff => {
                  const dept = getDepartment(staff.division) || 'Tanpa Departemen';
                  const div = staff.division || 'Tanpa Divisi';
                  if (!groupedData[dept]) groupedData[dept] = {};
                  if (!groupedData[dept][div]) groupedData[dept][div] = [];
                  groupedData[dept][div].push(staff);
              });

              if (Object.keys(groupedData).length === 0) {
                 return <div className="p-10 text-center text-slate-400 font-bold bg-white rounded-2xl border border-slate-200 m-6">Tidak ada karyawan yang ditemukan di area pantauan Anda.</div>;
              }

              return (
                <div className="print:hidden animate-in fade-in duration-300 md:p-8">
                  {/* --- FILTER PERIODE KPI UNTUK PANTAU DIVISI --- */}
                  <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-[2rem] shadow-sm border border-slate-200">
                     <div className="flex items-center gap-3">
                        <div className="bg-indigo-100 text-indigo-600 p-2 rounded-xl"><Filter size={18}/></div>
                        <div>
                          <h3 className="font-black text-sm text-slate-800 tracking-tight">Filter Periode KPI Karyawan</h3>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5 uppercase tracking-widest">{kpiFilterMonth ? `Data ditampilkan: ${kpiFilterMonth}` : 'Menampilkan Semua Waktu (All-Time)'}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-2 w-full md:w-auto">
                        <input type="month" value={kpiFilterMonth} onChange={(e) => setKpiFilterMonth(e.target.value)} className="w-full md:w-auto px-4 py-2 border border-slate-300 rounded-xl text-xs md:text-sm font-bold text-slate-700 focus:outline-none focus:border-indigo-500 shadow-sm" />
                        {kpiFilterMonth && <button onClick={() => setKpiFilterMonth('')} className="px-4 py-2 text-xs font-bold text-red-500 hover:bg-red-50 border border-red-200 bg-white rounded-xl transition-colors shadow-sm">Reset</button>}
                     </div>
                  </div>

                  {Object.keys(groupedData).sort().map(dept => (
                    <div key={dept} className="mb-12 bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-200">
                       <h2 className="text-lg md:text-xl font-black text-slate-800 mb-6 pb-3 border-b-[3px] border-slate-100 flex items-center gap-3 uppercase tracking-tight">
                          <div className="bg-blue-100 text-blue-600 p-2 rounded-xl"><Building size={20}/></div>
                          DEPARTEMEN {dept}
                       </h2>
                       
                       <div className="space-y-8">
                          {Object.keys(groupedData[dept]).sort().map(div => (
                             <div key={div}>
                                <h3 className="text-xs md:text-sm font-black text-slate-500 mb-4 ml-2 border-l-4 border-amber-500 pl-3 uppercase tracking-widest flex items-center gap-2">
                                  <Users size={14}/> DIVISI {div}
                                </h3>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-5">
                                  {groupedData[dept][div].map(staff => {
                                      // Gunakan filter periode jika ada, jika tidak tampilkan Semua Waktu
                                      const filteredTasks = tasks.filter(t => {
                                          if (!isTaskForUser(t, staff.id)) return false;
                                          if (kpiFilterMonth && (!t.dueDate || !t.dueDate.startsWith(kpiFilterMonth))) return false;
                                          return true;
                                      });
                                      
                                      let uOnTime = 0, uLate = 0, uOverdue = 0;
                                      let uPendingCount = 0, uProgressCount = 0, uDoneCount = 0; // Untuk Card Bottom Stats
                                      const now = getNowStr();
                                      
                                      filteredTasks.forEach(t => {
                                          const hasDue = !!t.dueDate;
                                          if (t.status === 'done') {
                                              uDoneCount++;
                                              if (hasDue && t.completed_at && t.completed_at > t.dueDate) uLate++; else uOnTime++;
                                          } else if (t.status === 'laporan-cleaning') {
                                              uDoneCount++;
                                              uOnTime++;
                                          } else if (t.status === 'pending') {
                                              uPendingCount++;
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          } else if (t.status === 'in-progress') {
                                              uProgressCount++;
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          } else {
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          }
                                      });
                                      
                                      const totalPoin = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
                                      const totalMaxPoin = (uOnTime + uLate + uOverdue) * 10 || 1;
                                      let persentaseKualitas = Math.round((totalPoin / totalMaxPoin) * 100);
                                      if (persentaseKualitas < 0) persentaseKualitas = 0;
                                      if (filteredTasks.length === 0) persentaseKualitas = 0;

                                      return (
                                        <Card key={staff.id} className="p-0 flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all border border-slate-200 overflow-hidden bg-white group">
                                          {/* TOP HEADER: BADGES */}
                                          <div className={`p-4 border-b border-slate-100 flex justify-between items-center transition-colors ${filteredTasks.length === 0 ? 'bg-slate-50' : persentaseKualitas >= 80 ? 'bg-emerald-50/50' : persentaseKualitas >= 50 ? 'bg-amber-50/50' : 'bg-red-50/50'}`}>
                                             <div className="flex flex-col">
                                               <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Skor Akurasi</span>
                                               <span className={`font-black text-lg md:text-xl leading-none ${filteredTasks.length === 0 ? 'text-slate-400' : persentaseKualitas >= 80 ? 'text-emerald-600' : persentaseKualitas >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                                 {filteredTasks.length === 0 ? 'N/A' : `${persentaseKualitas}%`}
                                               </span>
                                             </div>
                                             <div className="flex flex-col items-end">
                                               <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Total Poin</span>
                                               <span className="font-black text-lg md:text-xl leading-none text-indigo-600">{totalPoin}</span>
                                             </div>
                                          </div>

                                          {/* MIDDLE: PROFILE */}
                                          <div className="p-5 flex items-center gap-4 bg-white">
                                            <div className="w-14 h-14 bg-gradient-to-br from-slate-800 to-slate-700 text-white font-black text-xl rounded-full flex items-center justify-center shadow-md shrink-0 border-[3px] border-white ring-2 ring-slate-100 group-hover:scale-105 transition-transform">
                                               {staff.avatar}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                               <h3 className="font-black text-sm md:text-base text-slate-900 truncate tracking-tight">{staff.name}</h3>
                                               <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest truncate mt-0.5">{staff.position}</p>
                                            </div>
                                          </div>

                                          {/* BOTTOM: TASK STATS */}
                                          <div className="grid grid-cols-3 bg-slate-50 border-t border-slate-100 divide-x divide-slate-100 mt-auto">
                                             <div className="py-3 flex flex-col items-center justify-center">
                                               <span className="text-sm font-black text-slate-600">{uPendingCount}</span>
                                               <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Pending</span>
                                             </div>
                                             <div className="py-3 flex flex-col items-center justify-center bg-blue-50/30">
                                               <span className="text-sm font-black text-blue-600">{uProgressCount}</span>
                                               <span className="text-[8px] font-bold text-blue-400 uppercase tracking-widest mt-0.5">Progress</span>
                                             </div>
                                             <div className="py-3 flex flex-col items-center justify-center">
                                               <span className="text-sm font-black text-emerald-600">{uDoneCount}</span>
                                               <span className="text-[8px] font-bold text-emerald-500 uppercase tracking-widest mt-0.5">Selesai</span>
                                             </div>
                                          </div>
                                        </Card>
                                      )
                                  })}
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>
                  ))}
                </div>
              );
          })()}

          {/* TAB: PENGATURAN & PENGGUNA (UNIFIED VIEW) */}
          {activeTab === 'admin_settings' && (currentUser.role === 'admin' || currentUser.tm_manage_system) && (
            <div className="flex flex-col h-[calc(100vh-140px)] md:h-[calc(100vh-120px)] animate-in fade-in duration-300 pb-20 md:pb-0 -mx-3 md:mx-0">
              
              {/* HEADER TAB NAVIGATION (PIL) */}
              <div className="flex overflow-x-auto custom-scrollbar gap-2 p-1.5 bg-slate-200/50 rounded-2xl w-full md:w-fit mb-4 md:mb-6 shadow-inner border border-slate-200/60 shrink-0 px-3 md:px-1.5 mx-3 md:mx-0">
                 <button onClick={() => setSettingsActiveTab('pengguna')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'pengguna' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <Users size={16}/> Kelola Pengguna
                 </button>
                 <button onClick={() => setSettingsActiveTab('struktur')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'struktur' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <Building size={16}/> Struktur Organisasi
                 </button>
                 <button onClick={() => setSettingsActiveTab('keamanan')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'keamanan' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <ShieldCheck size={16}/> Keamanan & Sistem
                 </button>
              </div>

              {/* TAB CONTENTS (RENDERED DYNAMICALLY) */}
              <div className="flex-1 overflow-hidden relative mx-3 md:mx-0">
                 
                 {/* 1. KONTEN KELOLA PENGGUNA */}
                 {settingsActiveTab === 'pengguna' && (
                    <div className="h-full flex flex-col animate-in slide-in-from-right-8 fade-in duration-500">
                      <Card className="border-0 shadow-sm overflow-hidden bg-white flex flex-col h-full rounded-[2rem]">
                         <div className="p-4 md:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 bg-slate-50/50">
                           <div className="flex items-center gap-3">
                             <h3 className="font-black text-base md:text-xl text-slate-800 flex items-center gap-2 shrink-0"><Users className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Daftar Akun Karyawan</h3>
                             {selectedUsers.length > 0 && (
                               <button type="button" onClick={handleBulkDeleteUsers} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold border border-red-200 transition-colors animate-in zoom-in">
                                 <Trash2 className="w-3.5 h-3.5" /> Hapus {selectedUsers.length} Terpilih
                               </button>
                             )}
                           </div>
                           <div className="relative w-full md:w-64 shrink-0">
                             <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                             <input type="text" placeholder="Cari nama atau NIK..." value={userSearchQuery} onChange={(e) => setUserSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-xs md:text-sm font-bold focus:border-blue-500 outline-none bg-white shadow-sm transition-colors" />
                           </div>
                         </div>

                         <div className="flex-1 overflow-y-auto custom-scrollbar relative bg-slate-50/50 p-4 space-y-6">
                            <p className="text-[10px] text-slate-500 mb-2 font-medium flex items-center gap-2"><GripVertical size={14}/> <i>Tarik dan lepas (Drag & Drop) kartu karyawan ke kolom departemen lain untuk memutasi mereka secara instan.</i></p>
                            
                            {departments.map(dept => {
                               const deptUsers = users.filter(u => !u.isResign && getDepartment(u.division) === dept && (!userSearchQuery || (u.name || '').toLowerCase().includes(userSearchQuery.toLowerCase()) || (u.nik || '').toLowerCase().includes(userSearchQuery.toLowerCase())));
                               const isExpanded = expandedUserDepts[dept] === true; // Defaultnya tertutup (collapse)
                               const isAllSelected = deptUsers.length > 0 && deptUsers.every(u => selectedUsers.includes(u.id));
                               
                               return (
                                 <div 
                                    key={dept} 
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDropUser(e, dept)}
                                    className={`border border-slate-200 rounded-2xl bg-white shadow-sm overflow-hidden transition-all ${isExpanded ? 'pb-2' : ''}`}
                                 >
                                    <div 
                                       className="bg-slate-100/80 px-4 py-3 border-b border-slate-200 flex items-center justify-between cursor-pointer hover:bg-blue-50/50 transition-colors"
                                       onClick={() => setExpandedUserDepts(p => ({...p, [dept]: !isExpanded}))}
                                    >
                                       <div className="flex items-center gap-3">
                                         <button 
                                            onClick={(e) => { 
                                               e.stopPropagation(); 
                                               if (isAllSelected) { 
                                                  setSelectedUsers(selectedUsers.filter(id => !deptUsers.find(u => u.id === id))); 
                                               } else { 
                                                  const newSel = [...selectedUsers]; 
                                                  deptUsers.forEach(u => { if(!newSel.includes(u.id)) newSel.push(u.id); }); 
                                                  setSelectedUsers(newSel); 
                                               } 
                                            }} 
                                            className="mt-0.5"
                                         >
                                           <input type="checkbox" checked={isAllSelected} onChange={() => {}} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                                         </button>
                                         <h4 className="font-black text-slate-800 uppercase tracking-wider text-sm flex items-center gap-2">
                                           <Building className="w-4 h-4 text-blue-600"/> {dept}
                                         </h4>
                                       </div>
                                       <div className="flex items-center gap-3">
                                         <span className="bg-blue-100 text-blue-800 text-[10px] font-black px-2 py-0.5 rounded-md">{deptUsers.length} Orang</span>
                                         {isExpanded ? <ChevronDown size={16} className="text-slate-400"/> : <ChevronRight size={16} className="text-slate-400"/>}
                                       </div>
                                    </div>

                                    <div className={`transition-all duration-300 ${isExpanded ? 'p-4 block' : 'hidden'}`}>
                                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                          {deptUsers.length === 0 && <div className="col-span-full p-6 text-center text-xs font-bold text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">Area Drop Karyawan</div>}
                                          
                                          {deptUsers.map(u => (
                                             <div 
                                                key={u.id}
                                                draggable
                                                onDragStart={(e) => { e.dataTransfer.setData('userId', u.id); }}
                                                className={`bg-white p-4 rounded-2xl border shadow-sm cursor-grab active:cursor-grabbing transition-all flex flex-col gap-3 group ${selectedUsers.includes(u.id) ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-blue-300'}`}
                                             >
                                                <div className="flex items-start justify-between">
                                                   <div className="flex items-center gap-3">
                                                      <input type="checkbox" checked={selectedUsers.includes(u.id)} onChange={() => setSelectedUsers(prev => prev.includes(u.id) ? prev.filter(id => id !== u.id) : [...prev, u.id])} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                                                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black text-sm shadow-inner shrink-0">{u.avatar}</div>
                                                      <div>
                                                         <span className="font-black text-slate-800 text-sm block line-clamp-1">{u.name}</span>
                                                         <span className="text-[10px] font-bold text-slate-400">{u.nik || '-'}</span>
                                                      </div>
                                                   </div>
                                                   <div className="flex flex-col gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                                      <button onClick={() => {setEditingUser({...u, department: dept}); setIsEditUserModalOpen(true);}} className="p-1.5 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-100" title="Edit Pengguna"><Edit size={14}/></button>
                                                      {u.id !== currentUser.id && u.role !== 'admin' && (
                                                        <button onClick={() => handleDeleteUser(u.id)} className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-md border border-red-100" title="Cabut Akses"><Trash2 size={14}/></button>
                                                      )}
                                                   </div>
                                                </div>
                                                <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                                                   <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded truncate max-w-[120px]" title={u.division}>{u.division || 'Belum ada divisi'}</span>
                                                   <Badge type={u.role === 'admin' ? 'admin' : u.role === 'direksi' ? 'high' : u.role === 'manager' ? 'low' : 'done'}>{u.role}</Badge>
                                                </div>
                                             </div>
                                          ))}
                                       </div>
                                    </div>
                                 </div>
                               )
                            })}
                         </div>
                      </Card>
                    </div>
                 )}

                 {/* 2. KONTEN STRUKTUR & IDENTITAS (GRID SPLIT) */}
                 {settingsActiveTab === 'struktur' && (
                    <div className="h-full overflow-y-auto custom-scrollbar animate-in slide-in-from-right-8 fade-in duration-500 pb-20 md:pb-6">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                         
                         {/* KOLOM KIRI (Brand & Role) */}
                         <div className="lg:col-span-5 space-y-6">
                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span> Identitas Brand
                              </h4>
                              <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Nama Perusahaan (Tampil di Laporan)</label>
                              <input type="text" 
                                className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-black text-slate-800 text-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all bg-slate-50 focus:bg-white" 
                                value={configForm.brandName} 
                                onChange={(e) => setConfigForm({...configForm, brandName: e.target.value})} 
                              />
                            </Card>

                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span> Master Kode (Project & Tugas)
                              </h4>
                              <div className="space-y-4">
                                <div>
                                  <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Kode Project (Pisahkan dengan koma)</label>
                                  <textarea rows="2" className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 focus:outline-none focus:border-indigo-500 bg-slate-50 focus:bg-white transition-all" value={configForm.projectCodes || ''} onChange={(e) => setConfigForm({...configForm, projectCodes: e.target.value})} placeholder="Contoh: PRJ-001, PRJ-002, PROJECT-X"></textarea>
                                </div>
                                <div>
                                  <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Kode Tugas / Kategori Masalah</label>
                                  <textarea rows="2" className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 focus:outline-none focus:border-indigo-500 bg-slate-50 focus:bg-white transition-all" value={configForm.taskCodes || ''} onChange={(e) => setConfigForm({...configForm, taskCodes: e.target.value})} placeholder="Contoh: KOMPLAIN, INSIDEN, REGULER"></textarea>
                                </div>
                              </div>
                            </Card>
                         </div>

                         {/* KOLOM KANAN (Struktur Tree) */}
                         <Card className="lg:col-span-7 p-5 md:p-6 bg-white overflow-hidden shadow-sm h-full flex flex-col border-0">
                            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Struktur Organisasi Berjenjang
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 p-4 bg-slate-50/50 rounded-2xl border border-slate-200 shadow-inner">
                               <div>
                                 <label className="block text-[9px] font-bold text-blue-600 uppercase mb-1">1. Buat Departemen Baru</label>
                                 <div className="flex gap-2">
                                   <input type="text" value={newDeptName} onChange={e => setNewDeptName(e.target.value)} placeholder="Nama Departemen..." className="flex-1 px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none" />
                                   <button onClick={handleAddDepartment} className="bg-blue-600 hover:bg-blue-700 text-white px-3 rounded-xl font-bold transition shadow-sm"><PlusCircle size={16}/></button>
                                 </div>
                               </div>
                               <div>
                                 <label className="block text-[9px] font-bold text-emerald-600 uppercase mb-1">2. Tambah Divisi Ke Departemen</label>
                                 <div className="flex gap-2">
                                   <select value={selectedDeptForDiv} onChange={e => setSelectedDeptForDiv(e.target.value)} className="w-1/3 px-2 border-2 border-slate-200 rounded-xl font-bold text-[10px] focus:border-emerald-500 outline-none truncate bg-white">
                                     {departments.map(dept => <option key={dept} value={dept}>{dept}</option>)}
                                   </select>
                                   <input type="text" value={newDivName} onChange={e => setNewDivName(e.target.value)} placeholder="Nama Divisi..." className="flex-1 px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-xs focus:border-emerald-500 outline-none" />
                                   <button onClick={handleAddDivision} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 rounded-xl font-bold transition shadow-sm"><PlusCircle size={16}/></button>
                                 </div>
                               </div>
                            </div>
                            <p className="text-[10px] text-slate-500 mb-4 font-medium flex items-center gap-2"><GripVertical size={14}/> <i>Tips: Klik dan tahan divisi (Drag & Drop) untuk memindahkannya antar folder departemen.</i></p>

                            <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar pr-1">
                              {departments.map(dept => {
                                const deptDivisions = divisions.filter(d => d.department_name === dept);
                                return (
                                <div key={dept} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, dept)} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm transition-all hover:border-blue-300">
                                   <button onClick={() => toggleDept(dept)} className="w-full flex items-center justify-between bg-slate-50 px-4 py-3 border-b border-slate-100 hover:bg-blue-50/50 transition-colors">
                                      <div className="flex items-center gap-2">
                                        <Building className="w-4 h-4 text-blue-600"/>
                                        <span className="font-black text-sm text-slate-800 uppercase tracking-tight">{dept}</span>
                                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md text-[9px] font-black">{deptDivisions.length} Div</span>
                                      </div>
                                      {expandedDepts[dept] ? <ChevronDown size={16} className="text-slate-400"/> : <ChevronRight size={16} className="text-slate-400"/>}
                                   </button>
                                   <div className={`transition-all duration-300 ${expandedDepts[dept] ? 'p-3 md:p-4 block' : 'hidden'}`}>
                                     <div className="flex flex-wrap gap-2.5 min-h-[40px] bg-slate-50/30 p-2 border-2 border-dashed border-slate-200 rounded-xl">
                                       {deptDivisions.length === 0 && <span className="text-[10px] text-slate-400 font-bold m-auto">Area Drop Divisi Kosong</span>}
                                       {deptDivisions.map(div => (
                                         <div key={div.name} draggable onDragStart={(e) => handleDragStart(e, div.name, dept)} className={`group flex items-center gap-2 px-3 py-1.5 md:px-3 md:py-2 bg-white border shadow-sm rounded-lg cursor-grab active:cursor-grabbing transition-all hover:-translate-y-0.5 hover:shadow-md ${movingDivName === div.name ? 'border-amber-400 bg-amber-50 opacity-50' : 'border-slate-200 hover:border-blue-400'}`}>
                                           {movingDivName === div.name ? <Loader2 className="w-3 h-3 text-amber-500 animate-spin" /> : <GripVertical className="w-3 h-3 text-slate-300 group-hover:text-blue-500" />}
                                           <span className="font-bold text-xs text-slate-700">{div.name}</span>
                                           <button onClick={() => handleDeleteDivision(div.name)} className="text-slate-300 hover:text-red-500 ml-1 transition-colors p-1 bg-slate-50 hover:bg-red-50 rounded"><Trash2 className="w-3 h-3"/></button>
                                         </div>
                                       ))}
                                     </div>
                                   </div>
                                </div>
                              )})}
                            </div>
                         </Card>

                      </div>
                    </div>
                 )}

                 {/* 3. KONTEN KEAMANAN & OTOMASI */}
                 {settingsActiveTab === 'keamanan' && (
                    <div className="h-full overflow-y-auto custom-scrollbar animate-in slide-in-from-right-8 fade-in duration-500 pb-20 md:pb-6">
                       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                          
                          {/* KOLOM KIRI (Batasan & Otomasi) */}
                          <div className="space-y-6">
                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2 mb-5 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-slate-500"></span> Pembatasan & Keamanan Akun
                              </h4>
                              <div className="space-y-5">
                                <div className="flex flex-col">
                                   <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Batas Ukuran Lampiran Server</label>
                                   <select value={configForm.maxUploadSize || '5'} onChange={(e) => setConfigForm({...configForm, maxUploadSize: e.target.value})} className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none cursor-pointer transition-all">
                                     <option value="2">2 MB (Hemat Penyimpanan - Cepat)</option>
                                     <option value="5">5 MB (Rekomendasi Standar)</option>
                                     <option value="10">10 MB (Kualitas Tinggi)</option>
                                     <option value="20">20 MB (Dokumen Ekstra Besar)</option>
                                   </select>
                                </div>
                                <div className="flex flex-col">
                                   <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Otomatis Keluar (Sesi Timeout)</label>
                                   <select value={configForm.sessionTimeout || '60'} onChange={(e) => setConfigForm({...configForm, sessionTimeout: e.target.value})} className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none cursor-pointer transition-all">
                                     <option value="30">30 Menit (Sangat Ketat)</option>
                                     <option value="60">1 Jam (Standar Keamanan Normal)</option>
                                     <option value="720">12 Jam (Cocok untuk 1 Shift Kerja)</option>
                                     <option value="0">Tidak Pernah Logout (Keep Alive)</option>
                                   </select>
                                </div>
                              </div>
                            </Card>

                            <Card className="p-2 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="px-4 pt-4 text-xs font-black text-amber-600 uppercase tracking-widest flex items-center gap-2 mb-2 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Toggle Mode Sistem & Otomasi
                              </h4>
                              <div className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, strictMode: !configForm.strictMode})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-slate-800 text-xs md:text-sm">Mode Disiplin (Wajib Lampirkan Bukti)</h4>
                                  <p className="text-[9px] md:text-[10px] text-slate-500 mt-1 font-bold leading-relaxed">Karyawan tidak bisa klik selesai jika bukti foto kosong.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.strictMode ? 'bg-amber-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.strictMode ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                              <div className="h-px bg-slate-100 mx-5"></div>
                              <div className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, autoEmail: !configForm.autoEmail})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-slate-800 text-xs md:text-sm">Auto Push Notifikasi Harian</h4>
                                  <p className="text-[9px] md:text-[10px] text-slate-500 mt-1 font-bold leading-relaxed">Sistem Broadcast mengingatkan tugas via Notifikasi Pagi.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.autoEmail ? 'bg-amber-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.autoEmail ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                              <div className="h-px bg-slate-100 mx-5"></div>
                              <div className="flex items-center justify-between p-4 hover:bg-red-50/50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, maintenanceMode: !configForm.maintenanceMode})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-red-600 text-xs md:text-sm">Aktifkan Mode Maintenance (Perbaikan)</h4>
                                  <p className="text-[9px] md:text-[10px] text-red-500/80 mt-1 font-bold leading-relaxed">Memblokir akses karyawan sementara selama perbaikan Server.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.maintenanceMode ? 'bg-red-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.maintenanceMode ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                            </Card>
                          </div>

                          {/* KOLOM KANAN (Pemetaan Hak Akses Direktur) */}
                          <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm h-full border-0">
                              <h4 className="text-xs font-black text-purple-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-purple-500"></span> Pemetaan Hak Akses Level Direksi
                              </h4>
                              <div className="space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
                                 {users.filter(u => u.role === 'direksi').length === 0 ? (
                                    <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50"><p className="text-xs font-bold text-slate-400">Belum ada akun pengguna dengan Role "Direksi".</p></div>
                                 ) : (
                                    users.filter(u => u.role === 'direksi').map(direktur => (
                                       <div key={direktur.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50 hover:bg-white hover:border-purple-200 transition-colors shadow-sm">
                                          <div className="flex justify-between items-center mb-3 pb-3 border-b border-slate-200/60">
                                             <div>
                                                <span className="font-black text-slate-800 text-sm">{direktur.name}</span>
                                                <span className="text-[9px] ml-2 font-black text-purple-600 bg-purple-100 px-2 py-0.5 rounded uppercase tracking-widest">NIK: {direktur.nik}</span>
                                             </div>
                                             <button onClick={() => handleSaveDirekturAccess(direktur)} className="text-[10px] font-black bg-purple-600 text-white px-3 py-1.5 rounded-lg shadow-sm hover:bg-purple-700 transition-colors">
                                                Simpan Akses
                                             </button>
                                          </div>
                                          
                                          <label className="flex items-center gap-2 cursor-pointer mb-3 p-2 bg-purple-50/50 rounded-lg border border-purple-100 hover:bg-purple-100 transition-colors">
                                             <input type="checkbox" checked={direktur.crossDivision || false} onChange={(e) => { setUsers(users.map(u => u.id === direktur.id ? {...u, crossDivision: e.target.checked} : u)); }} className="w-4 h-4 text-purple-600 rounded border-purple-300 focus:ring-purple-500 cursor-pointer"/>
                                             <span className="text-xs font-black text-purple-800">Direktur Utama (Beri Akses Pantau Ke Semua Area)</span>
                                          </label>
                                          
                                          {!direktur.crossDivision && (
                                             <div className="pl-3 border-l-2 border-purple-200">
                                                <p className="text-[9px] font-bold text-slate-500 mb-2">Pilih Departemen yang dikepalai:</p>
                                                <div className="flex flex-wrap gap-2">
                                                  {departments.map(dept => (
                                                     <label key={dept} className="flex items-center gap-1.5 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-purple-300 shadow-sm transition-colors">
                                                        <input type="checkbox" checked={(direktur.accessible_divisions || []).includes(dept)} onChange={(e) => { const current = direktur.accessible_divisions || []; const updated = e.target.checked ? [...current, dept] : current.filter(d => d !== dept); setUsers(users.map(u => u.id === direktur.id ? {...u, accessible_divisions: updated} : u)); }} className="w-4 h-4 text-purple-600 rounded border-slate-300 cursor-pointer"/>
                                                        <span className="text-[10px] font-bold text-slate-700">{dept}</span>
                                                     </label>
                                                  ))}
                                                </div>
                                             </div>
                                          )}
                                       </div>
                                    ))
                                 )}
                              </div>
                          </Card>
                          {/* FULL WIDTH: PEMETAAN ATASAN LANGSUNG (STAFF PER DIVISI & LEVEL MANAGER) */}
                          <Card className="lg:col-span-2 p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-slate-100 pb-3">
                              <div>
                                <h4 className="text-xs font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Pemetaan Atasan Langsung (Tanda Tangan Laporan PDF)
                                </h4>
                                <p className="text-[10px] text-slate-500 font-medium mt-1">
                                  Atur atasan langsung untuk seluruh <b>Staff per Divisi</b> (atau per individu jika ada pengecualian) serta <b>Level Manager</b>.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={handleSaveManagerSupervisors}
                                disabled={isSavingSupervisors}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-black shadow-sm transition-colors shrink-0 flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 size={14}/> {isSavingSupervisors ? 'Menyimpan...' : 'Simpan Pemetaan Atasan'}
                              </button>
                            </div>

                            {(() => {
                              const activeStaffList = users.filter(u => !u.isResign && u.role === 'staff');
                              const activeManagerList = users.filter(u => !u.isResign && u.role === 'manager');
                              const direksiOptions = users.filter(u => !u.isResign && u.role === 'direksi');
                              const managerOptions = users.filter(u => !u.isResign && u.role === 'manager');
                              const adminOptions = users.filter(u => !u.isResign && u.role === 'admin');
                              const q = supervisorSearch.trim().toLowerCase();

                              // Kelompokkan Staff berdasarkan Divisi
                              const staffByDivision = activeStaffList.reduce((acc, st) => {
                                const divName = st.division || 'Tanpa Divisi';
                                if (!acc[divName]) acc[divName] = [];
                                acc[divName].push(st);
                                return acc;
                              }, {});

                              const sortedDivNames = Object.keys(staffByDivision)
                                .sort((a, b) => a.localeCompare(b))
                                .filter(divName => {
                                  if (!q) return true;
                                  if (divName.toLowerCase().includes(q)) return true;
                                  return staffByDivision[divName].some(
                                    st => (st.name || '').toLowerCase().includes(q) || (st.nik || '').toLowerCase().includes(q)
                                  );
                                });

                              const filteredManagers = activeManagerList
                                .filter(m => !q || (m.name || '').toLowerCase().includes(q) || (m.division || '').toLowerCase().includes(q) || (m.nik || '').toLowerCase().includes(q))
                                .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                              const getSupNameById = (idVal) => {
                                if (!idVal || idVal === '__BLANK__') return '';
                                return users.find(u => String(u.id) === String(idVal))?.name || '';
                              };

                              return (
                                <div className="space-y-4">
                                  {/* TAB SWITCHER + PENCARIAN */}
                                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                                    <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl w-fit">
                                      <button
                                        type="button"
                                        onClick={() => setSupervisorViewTab('staff')}
                                        className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                                          supervisorViewTab === 'staff' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        <Users size={14}/> Staff per Divisi ({activeStaffList.length})
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setSupervisorViewTab('manager')}
                                        className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                                          supervisorViewTab === 'manager' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        <Briefcase size={14}/> Level Manager ({activeManagerList.length})
                                      </button>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
                                      <div className="relative flex-1 md:max-w-xs">
                                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                                        <input
                                          type="text"
                                          value={supervisorSearch}
                                          onChange={(e) => setSupervisorSearch(e.target.value)}
                                          placeholder="Cari nama karyawan / divisi..."
                                          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                                        />
                                      </div>
                                      {supervisorViewTab === 'staff' && sortedDivNames.length > 0 && (
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const next = {};
                                              sortedDivNames.forEach(d => { next[d] = true; });
                                              setExpandedSupDivs(next);
                                            }}
                                            className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600"
                                          >
                                            Buka Semua
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setExpandedSupDivs({})}
                                            className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600"
                                          >
                                            Tutup Semua
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* KONTEN TAB 1: STAFF DIKELOMPOKKAN PER DIVISI */}
                                  {supervisorViewTab === 'staff' && (
                                    <div className="space-y-3 max-h-[55vh] overflow-y-auto custom-scrollbar pr-1">
                                      {sortedDivNames.length === 0 ? (
                                        <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
                                          <p className="text-xs font-bold text-slate-400">Tidak ada data Staff / Divisi yang cocok.</p>
                                        </div>
                                      ) : (
                                        sortedDivNames.map(divName => {
                                          const divStaffAll = staffByDivision[divName].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
                                          const divStaffVisible = q && !divName.toLowerCase().includes(q)
                                            ? divStaffAll.filter(st => (st.name || '').toLowerCase().includes(q) || (st.nik || '').toLowerCase().includes(q))
                                            : divStaffAll;

                                          const divKey = `div__${divName}`;
                                          const divSupVal = managerSupervisors[divKey] || '';
                                          const divSupName = getSupNameById(divSupVal);
                                          const customCount = divStaffAll.filter(st => !!managerSupervisors[String(st.id)]).length;
                                          const isOpen = q ? true : !!expandedSupDivs[divName];

                                          return (
                                            <div key={divName} className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                                              {/* HEADER DIVISI + ATUR ATASAN DEFAULT PER DIVISI */}
                                              <div
                                                onClick={() => setExpandedSupDivs(p => ({ ...p, [divName]: !p[divName] }))}
                                                className="px-4 py-3.5 bg-slate-50 hover:bg-emerald-50/40 cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors"
                                              >
                                                <div className="flex items-center gap-3 min-w-0">
                                                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                                    <Building size={17}/>
                                                  </div>
                                                  <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                      <h5 className="font-black text-slate-800 text-xs md:text-sm truncate">{divName}</h5>
                                                      <span className="bg-slate-200 text-slate-700 text-[9px] font-black px-2 py-0.5 rounded-md">
                                                        {divStaffAll.length} Staff
                                                      </span>
                                                      {customCount > 0 && (
                                                        <span className="bg-blue-100 text-blue-700 text-[9px] font-black px-2 py-0.5 rounded-md">
                                                          {customCount} Khusus
                                                        </span>
                                                      )}
                                                    </div>
                                                    <p className="text-[10px] font-bold text-slate-500 mt-0.5 truncate">
                                                      Dept: {getDepartment(divName)} •{' '}
                                                      {divSupVal === '__BLANK__' ? (
                                                        <span className="text-amber-700">Default Divisi: Tulis Tangan (Kosong)</span>
                                                      ) : divSupName ? (
                                                        <span className="text-emerald-700">Atasan Divisi: {divSupName}</span>
                                                      ) : (
                                                        <span className="text-slate-400">Default Divisi: Otomatis</span>
                                                      )}
                                                    </p>
                                                  </div>
                                                </div>

                                                {/* DROPDOWN ATASAN LANGSUNG PER DIVISI */}
                                                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                                                  <div className="flex-1 lg:w-72">
                                                    <label className="block text-[8px] font-black text-emerald-700 uppercase tracking-widest mb-1">
                                                      Atasan Default Seluruh Staff Divisi Ini:
                                                    </label>
                                                    <select
                                                      value={divSupVal}
                                                      onChange={(e) => {
                                                        const val = e.target.value;
                                                        setManagerSupervisors(prev => {
                                                          const next = { ...prev };
                                                          if (!val) delete next[divKey];
                                                          else next[divKey] = val;
                                                          return next;
                                                        });
                                                      }}
                                                      className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-xl text-[11px] font-bold text-slate-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
                                                    >
                                                      <option value="">-- Otomatis (Pemberi Tugas / Manager Divisi) --</option>
                                                      <option value="__BLANK__">-- Kosongkan (Ditulis Tangan di Print PDF) --</option>
                                                      {managerOptions.length > 0 && (
                                                        <optgroup label="Level Manager">
                                                          {managerOptions.map(m => (
                                                            <option key={m.id} value={m.id}>{m.name} ({m.position || 'Manager'} - {m.division || '-'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                      {direksiOptions.length > 0 && (
                                                        <optgroup label="Level Direksi">
                                                          {direksiOptions.map(d => (
                                                            <option key={d.id} value={d.id}>{d.name} ({d.position || 'Direksi'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                      {adminOptions.length > 0 && (
                                                        <optgroup label="Level Admin">
                                                          {adminOptions.map(a => (
                                                            <option key={a.id} value={a.id}>{a.name} ({a.position || 'Admin'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                    </select>
                                                  </div>
                                                  <button
                                                    type="button"
                                                    onClick={() => setExpandedSupDivs(p => ({ ...p, [divName]: !p[divName] }))}
                                                    className="mt-4 p-2 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900"
                                                    title={isOpen ? 'Tutup Daftar Staff' : 'Buka Daftar Staff'}
                                                  >
                                                    {isOpen ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}
                                                  </button>
                                                </div>
                                              </div>

                                              {/* DAFTAR STAFF DI DALAM DIVISI (OVERRIDE PER INDIVIDU) */}
                                              {isOpen && (
                                                <div className="p-4 border-t border-slate-200 bg-white">
                                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {divStaffVisible.map(st => {
                                                      const personalVal = managerSupervisors[String(st.id)] || '';
                                                      const personalName = getSupNameById(personalVal);
                                                      const inheritLabel = divSupVal === '__BLANK__'
                                                        ? 'Tulis Tangan'
                                                        : divSupName
                                                        ? divSupName
                                                        : 'Otomatis';

                                                      return (
                                                        <div key={st.id} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/70 hover:bg-white hover:border-emerald-200 transition-colors flex flex-col gap-2">
                                                          <div className="flex items-center justify-between gap-2">
                                                            <div className="min-w-0">
                                                              <p className="font-black text-slate-800 text-xs truncate">{st.name}</p>
                                                              <p className="text-[9.5px] font-bold text-slate-500 uppercase truncate">
                                                                {st.position || 'Staff'} • NIK: {st.nik || '-'}
                                                              </p>
                                                            </div>
                                                            <span className={`text-[8.5px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${
                                                              personalVal === '__BLANK__'
                                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : personalName
                                                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                            }`}>
                                                              {personalVal === '__BLANK__' ? 'Tulis Tangan' : personalName ? 'Khusus' : 'Ikut Divisi'}
                                                            </span>
                                                          </div>

                                                          <select
                                                            value={personalVal}
                                                            onChange={(e) => {
                                                              const val = e.target.value;
                                                              setManagerSupervisors(prev => {
                                                                const next = { ...prev };
                                                                if (!val) delete next[String(st.id)];
                                                                else next[String(st.id)] = val;
                                                                return next;
                                                              });
                                                            }}
                                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                                                          >
                                                            <option value="">-- Ikuti Pengaturan Divisi ({inheritLabel}) --</option>
                                                            <option value="__BLANK__">-- Kosongkan (Ditulis Tangan di Print PDF) --</option>
                                                            {managerOptions.filter(m => String(m.id) !== String(st.id)).length > 0 && (
                                                              <optgroup label="Level Manager">
                                                                {managerOptions.filter(m => String(m.id) !== String(st.id)).map(m => (
                                                                  <option key={m.id} value={m.id}>{m.name} ({m.position || 'Manager'} - {m.division || '-'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                            {direksiOptions.length > 0 && (
                                                              <optgroup label="Level Direksi">
                                                                {direksiOptions.map(d => (
                                                                  <option key={d.id} value={d.id}>{d.name} ({d.position || 'Direksi'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                            {adminOptions.length > 0 && (
                                                              <optgroup label="Level Admin">
                                                                {adminOptions.map(a => (
                                                                  <option key={a.id} value={a.id}>{a.name} ({a.position || 'Admin'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                          </select>
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>
                                  )}

                                  {/* KONTEN TAB 2: LEVEL MANAGER */}
                                  {supervisorViewTab === 'manager' && (
                                    filteredManagers.length === 0 ? (
                                      <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
                                        <p className="text-xs font-bold text-slate-400">Belum ada akun pengguna dengan Role "Manager" yang cocok.</p>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
                                        {filteredManagers.map(mgr => {
                                          const selectedSupId = managerSupervisors[String(mgr.id)] || '';
                                          const mgrDireksiOpts = direksiOptions.filter(u => String(u.id) !== String(mgr.id));
                                          const otherHigherOpts = users.filter(u => !u.isResign && (u.role === 'admin' || u.role === 'manager') && String(u.id) !== String(mgr.id));

                                          return (
                                            <div key={mgr.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50 hover:bg-white hover:border-emerald-200 transition-colors shadow-sm flex flex-col gap-2.5">
                                              <div className="flex items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                  <p className="font-black text-slate-800 text-xs md:text-sm truncate">{mgr.name}</p>
                                                  <p className="text-[10px] font-bold text-slate-500 uppercase truncate">
                                                    {mgr.position || 'Manager'} • Divisi {mgr.division || '-'}
                                                  </p>
                                                </div>
                                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${
                                                  selectedSupId
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                  {selectedSupId ? 'Teratur' : 'Tulis Tangan'}
                                                </span>
                                              </div>

                                              <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                  Atasan Langsung (Mengetahui / Menyetujui):
                                                </label>
                                                <select
                                                  value={selectedSupId}
                                                  onChange={(e) => {
                                                    const val = e.target.value;
                                                    setManagerSupervisors(prev => {
                                                      const next = { ...prev };
                                                      if (!val) delete next[String(mgr.id)];
                                                      else next[String(mgr.id)] = val;
                                                      return next;
                                                    });
                                                  }}
                                                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                                                >
                                                  <option value="">-- Kosongkan (Ditulis Tangan di Hasil Print) --</option>
                                                  {mgrDireksiOpts.length > 0 && (
                                                    <optgroup label="Level Direksi">
                                                      {mgrDireksiOpts.map(d => (
                                                        <option key={d.id} value={d.id}>
                                                          {d.name} ({d.position || 'Direksi'})
                                                        </option>
                                                      ))}
                                                    </optgroup>
                                                  )}
                                                  {otherHigherOpts.length > 0 && (
                                                    <optgroup label="Pimpinan / Manager Lainnya">
                                                      {otherHigherOpts.map(o => (
                                                        <option key={o.id} value={o.id}>
                                                          {o.name} ({o.position || o.role.toUpperCase()})
                                                        </option>
                                                      ))}
                                                    </optgroup>
                                                  )}
                                                </select>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )
                                  )}
                                </div>
                              );
                            })()}
                          </Card>
                       </div>
                    </div>
                 )}

              </div>
              
              {/* TOMBOL SIMPAN GLOBAL MENGAMBANG (Muncul jika BUKAN tab pengguna) */}
              <div className={`fixed bottom-6 right-6 z-40 transition-all duration-300 print:hidden ${settingsActiveTab !== 'pengguna' ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'}`}>
                <button type="button" onClick={handleSaveConfig} className="py-3.5 px-6 bg-blue-600 text-white rounded-2xl font-black shadow-[0_8px_20px_rgba(37,99,235,0.3)] hover:bg-blue-700 hover:-translate-y-1 active:translate-y-0 transition-all text-sm flex items-center justify-center gap-2">
                   <CheckCircle2 className="w-5 h-5"/> Simpan Pengaturan
                </button>
              </div>

            </div>
          )}

          {/* === MODAL 1: DETAIL TUGAS & APPROVAL (SPLIT VIEW DYNAMIC) === */}
                    {selectedTask && activeTab !== 'chat' && (
                      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex justify-center items-end md:items-center md:p-8 print:hidden">
                        {/* Ukuran Modal Berubah Dinamis: max-w-3xl (Single) menjadi max-w-6xl (Split) */}
                        <div className={`w-full h-[85vh] md:h-[90vh] bg-white rounded-t-[2rem] md:rounded-3xl shadow-2xl flex flex-col md:flex-row overflow-hidden animate-in slide-in-from-bottom-full md:slide-in-from-bottom-10 duration-300 transition-all ease-in-out ${isChatOpen ? 'md:max-w-6xl' : 'md:max-w-3xl'}`}>
                          
                          {/* --- PANEL KIRI: DETAIL TUGAS --- */}
                          <div className={`w-full flex-col bg-white h-full md:h-full ${isChatOpen ? 'hidden md:flex md:w-1/2 border-r border-slate-200' : 'flex md:w-full'}`}>
                            <div className="px-5 py-4 md:px-8 md:py-5 border-b border-slate-100 flex justify-between items-center bg-white shadow-sm z-10 shrink-0">
                              <div className="flex items-center gap-3">
                                <h3 className="font-black text-base md:text-xl text-slate-800 tracking-tight flex items-center gap-2">
                                  <FileText className="w-5 h-5 text-blue-600"/> Detail Tugas
                                </h3>
                                {(currentUser?.role === 'admin' || currentUser?.tm_delete_tasks || String(selectedTask.assignedBy) === String(currentUser.id)) && (
                                  <button type="button" onClick={() => handleDeleteTask(selectedTask.id, selectedTask.title)} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg border border-red-200 text-[10px] font-black shadow-sm transition-colors">
                                    <Trash2 className="w-3.5 h-3.5" /> <span className="hidden md:inline">Hapus Tugas</span>
                                  </button>
                                )}
                                <button type="button" onClick={handleDownloadSingleTaskPDF} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg border border-blue-200 text-[10px] font-black shadow-sm transition-colors ml-2">
                                  <Download className="w-3.5 h-3.5" /> <span className="hidden md:inline">Unduh Laporan (PDF)</span>
                                </button>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                 {/* Tombol Toggle Chat Split */}
                                 <button type="button" onClick={() => setIsChatOpen(!isChatOpen)} className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-[10px] md:text-xs shadow-sm transition-colors border ${isChatOpen ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'}`}>
                                   <MessageSquare className="w-4 h-4"/> 
                                   <span className="hidden md:inline">{isChatOpen ? 'Tutup Diskusi' : 'Buka Diskusi / Chat'}</span>
                                   <span className="md:hidden">Chat</span>
                                 </button>
                                 <button type="button" onClick={handleCloseTaskDetail} className="p-2 bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-500 rounded-xl shadow-sm transition-colors"><X className="w-5 h-5" /></button>
                              </div>
                            </div>
          
                            <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-6 custom-scrollbar bg-slate-50/30 pb-10">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-4">
                                  {selectedTask.status === 'laporan-cleaning' ? (
                                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black tracking-widest rounded-md uppercase flex items-center gap-1.5 shadow-sm">🧹 Laporan Cleaning / OB</span>
                                  ) : (
                                    <>
                                        {selectedTask.dueDate < getNowStr() && selectedTask.status !== 'done' && (
                                          <Badge type="overdue">OVERDUE (TERLAMBAT)</Badge>
                                        )}
                                        <Badge type={selectedTask.status}>{String(selectedTask.status).replace('-', ' ').toUpperCase()}</Badge>
                                        <Badge type={selectedTask.priority}>PRIORITAS {selectedTask.priority.toUpperCase()}</Badge>
                                    </>
                                  )}
                                </div>
                                
                                <h2 className="text-xl md:text-3xl font-black text-slate-900 leading-tight">{selectedTask.title}</h2>
                                
                                  {selectedTask.status === 'laporan-cleaning' ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6 p-4 bg-emerald-50 rounded-2xl border border-emerald-200 shadow-sm">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Dikirim / Diselesaikan Pada</span>
                                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                                          <CheckCircle2 className="w-3.5 h-3.5"/> 
                                          {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : (selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-')}
                                        </span>
                                      </div>
                                      <div className="flex flex-col border-t md:border-t-0 md:border-l border-emerald-200 pt-3 md:pt-0 md:pl-4">
                                        <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Dilaporkan Oleh</span>
                                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                                          <Users className="w-3.5 h-3.5"/> 
                                          {getUserName(selectedTask.assignedBy)}
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Diberikan Pada</span>
                                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                          <Calendar className="w-3.5 h-3.5 text-blue-500"/> 
                                          {selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-'}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col border-l border-slate-100 pl-3 md:pl-4">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Batas Waktu (Deadline)</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.dueDate < getNowStr() && selectedTask.status !== 'done' ? 'text-red-600' : 'text-slate-700'}`}>
                                          <Clock className="w-3.5 h-3.5"/> {formatDateTime(selectedTask.dueDate)}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col pt-3 md:pt-0 md:border-l border-slate-100 md:pl-4 col-span-2 md:col-span-1">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Tgl Selesai</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.status === 'done' ? 'text-emerald-600' : 'text-slate-400'}`}>
                                          <CheckCircle2 className="w-3.5 h-3.5"/> {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : '-'}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col pt-3 md:pt-0 border-l border-slate-100 pl-3 md:pl-4 col-span-2 md:col-span-1">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Di-Approve</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.approved_by ? 'text-blue-600' : 'text-slate-400'}`}>
                                          <ShieldCheck className="w-3.5 h-3.5"/> {selectedTask.approved_by ? getUserName(selectedTask.approved_by) : '-'}
                                        </span>
                                      </div>
                                    </div>
                                  )}
          
                                {/* --- TOMBOL & FORM PERPANJANG WAKTU --- */}
                                {selectedTask.status !== 'done' && selectedTask.status !== 'laporan-cleaning' && (
                                  <div className="mb-6">
                                    {!isExtending ? (
                                      <button onClick={() => setIsExtending(true)} className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 hover:bg-orange-100 px-3 py-2 rounded-xl flex items-center gap-1.5 transition-colors shadow-sm w-fit">
                                        <Clock className="w-4 h-4"/> Ajukan Perpanjangan Waktu (Extend Deadline)
                                      </button>
                                    ) : (
                                      <form onSubmit={handleExtendDeadline} className="bg-orange-50 border border-orange-200 p-4 rounded-2xl shadow-sm animate-in zoom-in-95 duration-200">
                                        <h4 className="font-black text-orange-800 text-xs mb-3 flex items-center gap-1.5"><Clock className="w-4 h-4"/> Form Pengajuan Perpanjangan Deadline</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                                          <div>
                                            <label className="block text-[9px] font-black text-orange-700 uppercase tracking-widest mb-1.5">Pilih Tenggat Waktu Baru</label>
                                            <input required type="datetime-local" value={extendForm.date} onChange={e => setExtendForm({...extendForm, date: e.target.value})} className="w-full px-3 py-2 border border-orange-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500 bg-white" />
                                          </div>
                                          <div>
                                            <label className="block text-[9px] font-black text-orange-700 uppercase tracking-widest mb-1.5">Alasan Keterlambatan</label>
                                            <input required type="text" placeholder="Kenapa butuh tambahan waktu?" value={extendForm.reason} onChange={e => setExtendForm({...extendForm, reason: e.target.value})} className="w-full px-3 py-2 border border-orange-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500 bg-white" />
                                          </div>
                                        </div>
                                        <div className="flex justify-end gap-2 pt-2 border-t border-orange-200/50 mt-2">
                                          <button type="button" onClick={() => setIsExtending(false)} className="px-4 py-2 bg-white text-orange-600 border border-orange-200 rounded-xl text-[10px] font-bold hover:bg-orange-100 transition-colors">Batal</button>
                                          <button type="submit" className="px-4 py-2 bg-orange-600 text-white rounded-xl text-[10px] font-black hover:bg-orange-700 shadow-sm transition-colors">Simpan & Ajukan</button>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                )}

                                <div className="text-slate-700 bg-white p-4 md:p-6 rounded-2xl border border-slate-200 font-medium text-xs md:text-sm leading-relaxed shadow-sm relative group">
                                  <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
                                    <span className="block text-[10px] font-black text-blue-500 uppercase tracking-widest">Detail Pekerjaan:</span>
                                    {!isEditingDesc && (
                                      <button onClick={() => { setIsEditingDesc(true); setEditDescText(selectedTask.description || ''); }} className="text-[9px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-100 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100">
                                        <Edit size={12}/> Edit Keterangan
                                      </button>
                                    )}
                                  </div>
                                  
                                  {isEditingDesc ? (
                                    <div className="animate-in fade-in zoom-in-95 duration-200">
                                       {renderDescToolbar(editDescText, setEditDescText, 'edit-task-desc-textarea')}
                                       <textarea
                                         id="edit-task-desc-textarea"
                                         rows="5"
                                         placeholder="Ketik 1. + Spasi lalu Enter untuk numbering otomatis..."
                                         className="w-full border-2 border-blue-200 rounded-xl p-3 focus:outline-none focus:border-blue-500 text-sm mb-3 bg-slate-50 focus:bg-white transition-colors"
                                         value={editDescText}
                                         onChange={e => setEditDescText(e.target.value)}
                                         onKeyDown={e => handleSmartDescKeyDown(e, editDescText, setEditDescText)}
                                       />
                                       <div className="flex gap-2 justify-end">
                                         <button type="button" onClick={() => setIsEditingDesc(false)} className="text-[10px] font-bold text-slate-500 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">Batal</button>
                                         <button type="button" onClick={handleSaveDescription} className="text-[10px] font-black text-white px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors">Simpan Perubahan</button>
                                       </div>
                                    </div>
                                  ) : (
                                    <div>{renderFormattedDescription(selectedTask.description, 'Tidak ada deskripsi tambahan.', false)}</div>
                                  )}
                                </div>
                              </div>
          
                              {(getAssigneesArray(selectedTask.assignedTo).includes(currentUser?.id) || String(selectedTask.assignedBy) === String(currentUser?.id) || ['admin', 'direksi', 'manager'].includes(currentUser?.role)) && (
                                  <div className="mt-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Update Status Pekerjaan</label>
                                    <select 
                                      value={selectedTask.status} 
                                      onChange={(e) => handleStatusUpdate(selectedTask.id, e.target.value)}
                                      disabled={currentUser?.role === 'staff' && selectedTask.status === 'waiting-approval'}
                                      className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold cursor-pointer disabled:bg-slate-100 disabled:cursor-not-allowed bg-slate-50 focus:bg-white transition-colors"
                                    >
                                      <option value="pending">Pending (Belum Dikerjakan)</option>
                                      <option value="in-progress">In Progress (Sedang Diproses)</option>
                                      <option value="done">Done (Selesai)</option>
                                    </select>
                                    {currentUser?.role === 'staff' && selectedTask.status === 'waiting-approval' && (
                                      <p className="text-[9px] md:text-[10px] text-orange-500 mt-2 font-bold uppercase tracking-wider">
                                        * Status terkunci: Menunggu persetujuan (Approval) Atasan.
                                      </p>
                                    )}
                                  </div>
                                )}
          
                              {((String(selectedTask.assignedBy) === String(currentUser.id) || currentUser.role === 'admin' || currentUser.tm_access_all_tasks) && selectedTask.status === 'waiting-approval') && (
                                <div className="bg-orange-50 border-2 border-orange-200 p-4 rounded-2xl animate-pulse shadow-sm">
                                  <p className="text-xs font-black text-orange-700 uppercase mb-3 text-center">Butuh Konfirmasi Penyelesaian</p>
                                  <div className="grid grid-cols-2 gap-3">
                                    <button onClick={() => handleApproveTask(selectedTask.id, true)} className="bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-700 shadow-md">
                                      <Check className="w-4 h-4"/> Approve Selesai
                                    </button>
                                    <button onClick={() => handleApproveTask(selectedTask.id, false)} className="bg-white text-red-600 border border-red-200 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-red-50 shadow-sm">
                                      <X className="w-4 h-4"/> Tolak & Revisi
                                    </button>
                                  </div>
                                </div>
                              )}
          
                              <div className="bg-white p-4 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3">
                                  <div>
                                    <h4 className="font-black text-slate-800 flex items-center gap-2 text-sm md:text-base"><Paperclip className="w-4 h-4 text-blue-500"/> Lampiran Bukti</h4>
                                    <p className="text-[9px] md:text-[10px] font-bold text-slate-400 mt-1 uppercase">PDF / JPG / PNG Max {configForm.maxUploadSize}MB</p>
                                  </div>
                                  
                                  <div className="flex gap-2">
                                    <input type="file" id="upload-bukti" multiple={true} onChange={handleFileUpload} disabled={isUploading} className="hidden" />
                                    <label htmlFor={isUploading ? "" : "upload-bukti"} className={`text-[10px] md:text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm ${isUploading ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed' : 'bg-blue-50 text-blue-700 cursor-pointer hover:bg-blue-100 border border-blue-200'}`}>
                                      {isUploading ? (<><Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" /> Proses...</>) : (<><Paperclip className="w-3.5 h-3.5"/> Galeri/Multi</>)}
                                    </label>
          
                                    <button
                                      type="button"
                                      onClick={() => openTimemarkCamera('detail')}
                                      disabled={isUploading}
                                      className={`text-[10px] md:text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm ${isUploading ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed' : 'bg-slate-800 text-white cursor-pointer hover:bg-black border border-slate-900'}`}
                                    >
                                      <Camera className="w-3.5 h-3.5"/> Kamera
                                    </button>
                                  </div>
                                </div>
          
                                <div className="space-y-2">
                                  {(selectedTask.attachments || []).map(file => {
                                    const isImage = file.type?.startsWith('image/') || file.url?.match(/\.(jpeg|jpg|gif|png)$/i);
                                    
                                    return (
                                    <div key={file.id} className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-slate-50/50 hover:bg-slate-100 transition-colors">
                                       <div className="flex items-center gap-3 overflow-hidden cursor-pointer" onClick={() => window.open(file.url, '_blank')}>
                                          {isImage ? (
                                             <img src={file.url} alt="preview" className="w-10 h-10 md:w-12 md:h-12 object-cover rounded-lg border border-slate-200 shadow-sm shrink-0" />
                                          ) : (
                                             <div className="p-2 bg-white rounded-lg border border-slate-200 shadow-sm shrink-0"><ImageIcon className="w-4 h-4 text-slate-400"/></div>
                                          )}
                                          
                                          <div className="min-w-0">
                                            <span className="text-xs font-bold text-slate-700 truncate block hover:text-blue-600">{file.name}</span>
                                            <span className="text-[8px] font-bold text-slate-400 uppercase truncate">Oleh: {getUserName(file.uploaderId)}</span>
                                          </div>
                                       </div>
                                       <div className="flex gap-2 shrink-0">
                                         <button onClick={() => window.open(file.url, '_blank')} className="text-blue-600 p-1.5 hover:bg-blue-100 rounded-lg bg-white border border-slate-200 shadow-sm"><Download className="w-4 h-4"/></button>
                                         {(String(file.uploaderId) === String(currentUser.id) || currentUser.role === 'admin') && (
                                           <button onClick={() => handleDeleteAttachment(file.id, file.name)} className="text-red-600 p-1.5 hover:bg-red-100 rounded-lg bg-white border border-slate-200 shadow-sm"><Trash2 className="w-4 h-4"/></button>
                                         )}
                                       </div>
                                    </div>
                                  )})}
                                  {(!selectedTask.attachments || selectedTask.attachments.length === 0) && (
                                    <p className="text-center text-[10px] text-slate-400 font-bold uppercase py-4 border-2 border-dashed border-slate-100 rounded-xl">Belum Ada Lampiran</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
          
                          {/* --- PANEL KANAN: KOLOM DISKUSI (MUNCUL JIKA isChatOpen TRUE) --- */}
                          {isChatOpen && (
                          <div className="w-full md:w-1/2 flex flex-col bg-slate-50 h-full md:h-full relative border-t md:border-t-0 animate-in slide-in-from-right-10 duration-300">
                            <div className="px-5 py-4 md:px-6 md:py-5 border-b border-slate-200 flex justify-between items-center bg-white shadow-sm z-10 shrink-0">
                              <div className="flex items-center gap-3">
                                 <h3 className="font-black text-sm md:text-lg text-slate-800 flex items-center gap-2"><MessageSquare className="w-4 h-4 md:w-5 md:h-5 text-indigo-500" /> Kolom Diskusi Pesan</h3>
                              </div>
                              {/* Di HP bisa ditutup via icon ini */}
                              <button type="button" onClick={() => setIsChatOpen(false)} className="p-1.5 md:hidden bg-slate-100 text-slate-600 hover:text-red-500 hover:bg-red-50 rounded-full border border-slate-200 transition-colors shadow-sm"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                            </div>
          
                            <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4 custom-scrollbar bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed opacity-95">
                              {(!Array.isArray(selectedTask?.comments) || selectedTask.comments.length === 0) && (
                                 <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
                                    <MessageSquare className="w-12 h-12 text-slate-300 mb-3"/>
                                    <p className="text-xs font-bold text-slate-500">Belum ada diskusi. Mulai percakapan sekarang!</p>
                                 </div>
                              )}
                              {(Array.isArray(selectedTask?.comments) ? selectedTask.comments : []).map((chat, idx) => {
                                const isMe = String(chat?.userId) === String(currentUser?.id);
                                const isEditingThis = editingMsgId === chat.id;

                                // Jika ini adalah log otomatis dari sistem (seperti perpanjangan waktu)
                                if (chat.isSystem) {
                                  return (
                                     <div key={chat.id || idx} className="flex justify-center my-4 w-full">
                                        <div className="bg-orange-50 border border-orange-200/60 text-orange-900 text-[10px] md:text-[11px] font-medium p-3 rounded-2xl shadow-sm max-w-[90%] md:max-w-[75%] relative overflow-hidden">
                                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-orange-400"></div>
                                          <div className="flex flex-col gap-1 ml-1">
                                            <span className="font-black flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-orange-500"/> LOG SISTEM • {chat.timestamp}</span>
                                            <span className="whitespace-pre-wrap mt-0.5 leading-relaxed">{chat.text}</span>
                                            <span className="text-[8px] font-black text-orange-400/80 uppercase tracking-widest mt-1">Dieksekusi oleh: {getUserName(chat.userId)}</span>
                                          </div>
                                        </div>
                                     </div>
                                  );
                                }
          
                                return (
                                  <div key={chat.id || idx} className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'}`}>
                                    
                                    {/* Buble Chat Text / Input Edit */}
                                    {isEditingThis ? (
                                       <div className="w-[85%] bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-lg animate-in zoom-in-95">
                                         <textarea 
                                            value={editMsgText} 
                                            onChange={(e) => setEditMsgText(e.target.value)}
                                            className="w-full text-xs md:text-sm focus:outline-none resize-none bg-transparent mb-2"
                                            rows="2"
                                            autoFocus
                                         />
                                         <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
                                            <button onClick={() => setEditingMsgId(null)} className="text-[10px] font-bold text-slate-500 px-3 py-1.5 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">Batal</button>
                                            <button onClick={() => handleSaveEditMessage(chat.id)} className="text-[10px] font-black text-white px-3 py-1.5 bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors">Simpan Pesan</button>
                                         </div>
                                       </div>
                                    ) : (
                                       <div className={`p-3 md:p-4 rounded-[1.2rem] shadow-sm max-w-[85%] relative ${isMe ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                                         <p className="text-[11px] md:text-sm font-medium leading-relaxed whitespace-pre-wrap">{chat?.text || ''}</p>
                                         
                                         {/* Tombol Edit/Hapus Pesan (Muncul Saat Hover jika milik sendiri) */}
                                         {isMe && (
                                            <div className="absolute top-0 -left-16 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                                              <button onClick={() => { setEditingMsgId(chat.id); setEditMsgText(chat.text); }} className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"><Edit size={12}/></button>
                                              <button onClick={() => handleDeleteMessage(chat.id)} className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"><Trash2 size={12}/></button>
                                            </div>
                                         )}
                                       </div>
                                    )}
          
                                    <span className="text-[8px] md:text-[9px] font-black tracking-widest text-slate-400 mt-1.5 px-1 uppercase">
                                       {isMe ? 'Anda' : getUserName(chat?.userId)} • {chat?.timestamp || ''} {chat?.isEdited && <span className="text-indigo-400 italic">(Diedit)</span>}
                                    </span>
                                  </div>
                                );
                              })}
                              <div ref={chatEndRef} />
                            </div>
          
                            {/* FLOATING INPUT FORM (Lebih Elegan & Tidak Menempel Bawah) */}
                            <div className="p-4 md:p-6 bg-gradient-to-t from-slate-100 to-transparent shrink-0">
                              <form onSubmit={handleAddComment} className="flex items-end gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-[0_8px_30px_rgba(0,0,0,0.06)] focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/10 transition-all">
                                <textarea 
                                  value={newComment} 
                                  onChange={(e) => setNewComment(e.target.value)} 
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                       e.preventDefault();
                                       if (newComment.trim()) handleAddComment(e);
                                    }
                                  }}
                                  placeholder="Ketik balasan Anda di sini... (Shift+Enter untuk baris baru)" 
                                  className="flex-1 px-3 py-2 border-none focus:ring-0 resize-none max-h-32 text-xs md:text-sm bg-transparent font-medium text-slate-700 outline-none" 
                                  rows="1"
                                />
                                <button type="submit" disabled={!newComment.trim()} className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transform active:scale-95 shadow-md shrink-0 transition-all mb-0.5 mr-0.5">
                                   <Send className="w-4 h-4 md:w-5 md:h-5 ml-0.5" />
                                </button>
                              </form>
                            </div>
                          </div>
                          )}
          
                        </div>
                      </div>
                    )}

          {/* === MODAL 2: TUGAS BARU === */}
          {isModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[90vh] md:h-auto md:max-w-xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-full md:zoom-in duration-300 border-0 shadow-[0_-20px_50px_rgba(0,0,0,0.15)] md:shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white"> 
                <div className={`px-5 py-4 md:px-8 md:py-6 border-b flex justify-between items-center text-white shrink-0 transition-colors duration-500 ${taskFormType === 'cleaning' ? 'bg-emerald-600 border-emerald-500' : taskFormType === 'ticketing' ? 'bg-purple-600 border-purple-500' : taskAssignMode === 'delegate' ? 'bg-indigo-600 border-indigo-500' : 'bg-blue-600 border-blue-500'}`}>
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">
                       {taskFormType === 'cleaning' ? 'Laporan Kebersihan (OB)' : 
                        taskFormType === 'ticketing' ? 'Buat Tiket Bantuan IT' : 
                        taskAssignMode === 'delegate' ? 'Delegasi Tugas Baru' : 'Catat Tugas Pribadi'}
                     </h3>
                     <p className="text-white/70 text-[9px] md:text-[10px] font-medium mt-0.5">Isi rincian detail pekerjaan di bawah ini.</p>
                  </div>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                
                <form id="createTaskForm" onSubmit={handleCreateTask} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">
                      
                      {/* === FORM TUGAS REGULER === */}
                      {taskFormType === 'regular' && (
                        <>
                          <div className={`grid ${newTask.projectCode ? 'grid-cols-2' : 'grid-cols-1'} gap-3 md:gap-5 mb-4 transition-all duration-300`}>
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kode Project (Opsional)</label>
                              <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold cursor-pointer bg-slate-50 focus:bg-white transition-colors" value={newTask.projectCode || ''} onChange={e => setNewTask({...newTask, projectCode: e.target.value, taskCode: ''})}>
                                <option value="">-- Tanpa Kode --</option>
                                {(sysConfig.projectCodes || '').split(',').map(c => c.trim()).filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                            
                            {newTask.projectCode && (
                              <div className="animate-in fade-in zoom-in-95 duration-300">
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kode Tugas / Insiden</label>
                                <select required className="w-full px-3 py-2.5 border-2 border-indigo-200 rounded-xl focus:border-indigo-500 text-xs md:text-sm outline-none font-bold cursor-pointer bg-indigo-50 focus:bg-white transition-colors text-indigo-900" value={newTask.taskCode || ''} onChange={e => setNewTask({...newTask, taskCode: e.target.value})}>
                                  <option value="">-- Pilih Kode Tugas --</option>
                                  {(sysConfig.taskCodes || '').split(',').map(c => c.trim()).filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Judul Pekerjaan</label>
                            <input required type="text" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div className="grid grid-cols-2 gap-3 md:gap-5">
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Prioritas</label>
                              <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})}><option value="low">Rendah</option><option value="medium">Sedang</option><option value="high">Tinggi</option></select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Batas Waktu / Deadline</label>
                              <input required type="datetime-local" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.dueDate} onChange={e => setNewTask({...newTask, dueDate: e.target.value})}/>
                            </div>
                          </div>
                          {(currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) && taskAssignMode === 'delegate' && (
                            <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                              <div className="flex justify-between items-end mb-2">
                                <label className="block text-[10px] font-black text-indigo-800 uppercase tracking-widest">Pilih Penerima Delegasi Tugas</label>
                              </div>
                              <div className="relative mb-3">
                                <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input type="text" placeholder="Cari nama karyawan..." value={recipientSearchQuery} onChange={(e) => setRecipientSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 border-2 border-white rounded-xl text-xs font-bold outline-none focus:border-indigo-400 bg-white shadow-sm transition-colors" />
                              </div>
                              <div className="max-h-32 md:max-h-40 overflow-y-auto border-2 border-white rounded-xl p-2 space-y-1 bg-white shadow-inner custom-scrollbar">
                                {users.filter(u => {
                                   if (u.isResign) return false; // Karyawan Resign hilang dari pilihan delegasi
                                   if (String(u.id) === String(currentUser?.id)) return false; // Sembunyikan diri sendiri saat mode delegasi ke orang lain
                                   let hasAccess = false;
                                   if (currentUser?.role === 'direksi' || currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks) hasAccess = (u.role === 'manager' || u.role === 'staff');
                                   else if (currentUser?.role === 'manager' || currentUser?.tm_monitor_division) hasAccess = (u.role === 'staff' || u.role === 'manager'); 
                                   else hasAccess = (u.role === 'staff');
                                   if (!hasAccess) return false;
                                   
                                   // ATURAN PEMBATASAN WILAYAH DIVISI UNTUK STAFF
                                   if (currentUser?.role === 'staff' && !currentUser?.tm_access_all_tasks) {
                                      if (u.division !== currentUser.division) return false;
                                   } else if (currentUser?.role !== 'admin' && !currentUser?.tm_access_all_tasks) {
                                      const getDepartment = (divName) => {
                                         const div = divisions.find(d => d.name === divName);
                                         return div ? div.department_name : divName;
                                      };
                                      const myDept = getDepartment(currentUser?.division);
                                      const uDept = getDepartment(u.division);
                                      const allowedCustom = currentUser?.accessible_divisions || [];
                                      if (uDept !== myDept && u.division !== currentUser?.division && !allowedCustom.includes(uDept) && !allowedCustom.includes(u.division)) return false;
                                   }

                                   if (recipientSearchQuery) return u.name.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                                   return true;
                                }).map(user => (
                                  <label key={user.id} className="flex items-center gap-2 p-2 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg cursor-pointer bg-white shadow-sm">
                                    <input type="checkbox" checked={newTask.assignedTo.includes(user.id)} onChange={(e) => setNewTask(p => ({ ...p, assignedTo: e.target.checked ? [...p.assignedTo, user.id] : p.assignedTo.filter(id => id !== user.id) }))} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                                    <span className="text-xs font-bold text-slate-700">{user.name} <span className="text-[10px] text-gray-400 font-bold ml-1">({user.division})</span></span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Detail Pekerjaan</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-regular')}
                            <textarea
                              id="new-task-desc-regular"
                              required
                              rows="4"
                              placeholder="Ketik 1. + Spasi lalu Enter untuk numbering otomatis..."
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none resize-y font-medium min-h-[110px]"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === FORM REQUEST TIKET IT === */}
                      {taskFormType === 'ticketing' && (
                        <>
                          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-2">
                             <p className="text-xs font-bold text-purple-800">Sistem akan mengirimkan laporan kendala ini secara langsung ke tim IT Pusat.</p>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kategori / Judul Kendala</label>
                            <input required type="text" placeholder="Contoh: Printer Error, Lupa Password, Jaringan Lambat..." className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Tingkat Urgensi (Prioritas)</label>
                            <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none font-bold" value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})}>
                              <option value="low">Biasa (Tidak Mengganggu Kerja Utama)</option>
                              <option value="medium">Sedang (Butuh Bantuan Segera)</option>
                              <option value="high">Darurat (Sistem Mati / Operasional Terhenti)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Detail Masalah</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-ticketing')}
                            <textarea
                              id="new-task-desc-ticketing"
                              required
                              rows="4"
                              placeholder="Jelaskan detail masalah (ketik 1. + Spasi untuk numbering otomatis)..."
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none resize-y font-medium"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === FORM KHUSUS CLEANING === */}
                      {taskFormType === 'cleaning' && (
                        <>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Area / Judul Pembersihan</label>
                            <input required type="text" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-emerald-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Keterangan Tambahan (Opsional)</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-cleaning')}
                            <textarea
                              id="new-task-desc-cleaning"
                              rows="3"
                              placeholder="Contoh: 1. Lantai lobi sudah dipel (tekan Enter otomatis jadi 2.)"
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-emerald-500 text-xs md:text-sm outline-none resize-y font-medium"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === AREA UPLOAD LAMPIRAN UNTUK SEMUA TUGAS === */}
                      <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 mt-4">
                        <div className="flex items-center justify-between mb-3">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                            {taskFormType === 'cleaning' ? 'Upload Foto Laporan OB *' : 'Lampiran Dokumen / Foto (Opsional)'}
                          </label>
                          <div className="flex gap-2">
                            <input type="file" id="upload-foto-cleaning" multiple={true} onChange={handleUploadCleaningPhoto} disabled={isUploadingPhoto} className="hidden" />
                            <label htmlFor={isUploadingPhoto ? "" : "upload-foto-cleaning"} className={`text-[10px] font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm ${isUploadingPhoto ? 'bg-slate-200 text-slate-500' : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'}`}>
                              {isUploadingPhoto ? <><Loader2 className="w-3 h-3 animate-spin"/> Uploading...</> : <><Paperclip className="w-4 h-4"/> Galeri/Multi</>}
                            </label>

                            <button
                              type="button"
                              onClick={() => openTimemarkCamera('new_task')}
                              disabled={isUploadingPhoto}
                              className={`text-[10px] font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm ${isUploadingPhoto ? 'bg-slate-200 text-slate-500' : 'bg-slate-900 text-white hover:bg-black'}`}
                            >
                              <Camera className="w-4 h-4"/> Kamera
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 mt-3">
                          {cleaningPhotos.map(photo => {
                            const isPdf = photo.name.endsWith('.pdf') || photo.type === 'application/pdf';
                            return (
                              <div key={photo.id} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 shadow-sm gap-3">
                                <div className="flex items-center gap-3 overflow-hidden">
                                  {isPdf ? (
                                    <div className="w-10 h-10 flex items-center justify-center bg-red-50 text-red-500 rounded-md border border-red-100 shrink-0"><FileText className="w-5 h-5"/></div>
                                  ) : (
                                    <img src={photo.url} alt="preview" className="w-10 h-10 object-cover rounded-md border border-slate-200 shrink-0" />
                                  )}
                                  <span className="text-xs font-bold text-slate-600 truncate">{photo.name}</span>
                                </div>
                                <button type="button" onClick={() => setCleaningPhotos(cleaningPhotos.filter(p => p.id !== photo.id))} className="text-red-500 hover:bg-red-50 p-1.5 rounded-md shrink-0"><X className="w-4 h-4"/></button>
                              </div>
                            )
                          })}
                          {cleaningPhotos.length === 0 && <p className="text-[10px] text-slate-400 font-bold text-center py-4">{taskFormType === 'cleaning' ? 'Belum ada foto. Wajib lampirkan minimal 1 foto.' : 'Belum ada lampiran yang dipilih.'}</p>}
                        </div>
                      </div>
                  </div>
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 pb-10 shrink-0">
                      <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                      <button type="submit" disabled={isSubmitting} className={`px-4 py-2.5 md:px-5 md:py-2.5 text-white rounded-xl font-bold text-xs md:text-sm shadow-md ${taskFormType === 'cleaning' ? 'bg-emerald-600 hover:bg-emerald-700' : taskFormType === 'ticketing' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
                        {taskFormType === 'cleaning' ? 'Kirim Laporan OB' : taskFormType === 'ticketing' ? 'Kirim Tiket IT' : 'Simpan Pekerjaan'}
                      </button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 3: TAMBAH PENGGUNA === */}
          {isUserModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[95vh] md:h-auto md:max-h-[90vh] md:max-w-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-full md:zoom-in duration-300 border-0 shadow-[0_-20px_50px_rgba(0,0,0,0.15)] md:shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white">
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-slate-800 flex justify-between items-center bg-slate-900 text-white shrink-0">
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">Tambah Pengguna</h3>
                     <p className="text-slate-400 text-[12px] md:text-[13px] font-medium mt-0.5">Buat akun untuk karyawan baru.</p>
                  </div>
                  <button type="button" onClick={() => setIsUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                <form onSubmit={handleCreateUser} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">  
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">NIK (Username Login)</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.nik} onChange={e => setNewUser({...newUser, nik: e.target.value})}/>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nama Lengkap</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})}/>
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:gap-5">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Role Akses</label>
                        <select className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.role} onChange={e => {
                            const role = e.target.value;
                            let perms = {};
                            if(role === 'admin') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: true, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: true, crossDivision: true, tm_view_executive_summary: true };
                            else if(role === 'direksi') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: false, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: false, crossDivision: true, tm_view_executive_summary: true };
                            else if(role === 'manager') perms = { tm_assign_tasks: true, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: true, tm_print_reports: false, tm_manage_system: false, crossDivision: false, tm_view_executive_summary: false };
                            else perms = { tm_assign_tasks: false, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: false, tm_print_reports: false, tm_manage_system: false, crossDivision: false, tm_view_executive_summary: false };
                            setNewUser({...newUser, role, ...perms});
                        }}><option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option></select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Departemen</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-white" value={newUser.department || ''} onChange={e => setNewUser({...newUser, department: e.target.value, division: ''})}>
                           <option value="">-- Pilih Departemen --</option>
                           {departments.map(dept => <option key={`new-dept-${dept}`} value={dept}>{dept}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Divisi Spesifik</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-blue-50 border-blue-200 text-blue-900" value={newUser.division} onChange={e => {
                            const division = e.target.value;
                            let extra = {};
                            if(division.toLowerCase().includes('it')) extra.tm_helpdesk_viewer = true;
                            if(division.toLowerCase().includes('cleaning') || division.toLowerCase().includes('ob')) extra.cleaningAccess = true;
                            setNewUser({...newUser, division, ...extra});
                        }}>
                           <option value="">-- Pilih Divisi --</option>
                           {divisions.filter(d => !d.name.startsWith('[DEPT_ONLY]') && d.department_name === newUser.department).map((div, index) => <option key={`new-div-${index}`} value={div.name}>{div.name}</option>)}
                        </select>
                      </div>
                    </div>
                    
                    {/* CUSTOM OVERRIDE DEPARTEMEN UNTUK ADD USER */}
                    {['manager', 'direksi', 'admin'].includes(newUser.role) && !newUser.tm_access_all_tasks && (
                      <div className="bg-indigo-50/50 p-4 border-2 border-indigo-100 rounded-2xl mt-4">
                         <h4 className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1">Akses Lintas Departemen (Opsional)</h4>
                         <p className="text-[9px] font-medium text-indigo-500 mb-3">Pilih departemen tambahan yang boleh dipantau oleh akun ini.</p>
                         
                         <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-xl border border-indigo-100 max-h-40 overflow-y-auto custom-scrollbar">
                           {departments.map(dept => (
                              <label key={dept} className="flex items-center gap-2 cursor-pointer hover:bg-indigo-50 p-1.5 rounded-lg transition-colors border border-transparent hover:border-indigo-200">
                                 <input 
                                   type="checkbox" 
                                   checked={(newUser.accessible_divisions || []).includes(dept)}
                                   onChange={(e) => {
                                      const currentAcc = newUser.accessible_divisions || [];
                                      const newAcc = e.target.checked ? [...currentAcc, dept] : currentAcc.filter(d => d !== dept);
                                      setNewUser({...newUser, accessible_divisions: newAcc});
                                   }}
                                   className="w-4 h-4 text-indigo-600 rounded border-indigo-300 cursor-pointer"
                                 />
                                 <span className="text-[10px] font-bold text-slate-700 truncate">{dept}</span>
                              </label>
                           ))}
                         </div>
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Posisi Jabatan</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.position || ''} onChange={e => setNewUser({...newUser, position: e.target.value})}/>
                    </div>

                    <div className="border-t border-slate-100 pt-5 mt-4">
                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3">Kustomisasi Hak Akses Task Manager</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_assign_tasks || false} onChange={e => setNewUser({...newUser, tm_assign_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Beri & Delegasi Tugas</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat memberikan instruksi/tugas ke pengguna lain.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_access_all_tasks || false} onChange={e => setNewUser({...newUser, tm_access_all_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Semua Pekerjaan</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat melihat tugas seluruh divisi tanpa batas wilayah.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_delete_tasks || false} onChange={e => setNewUser({...newUser, tm_delete_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Hapus Tugas (Bypass)</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat menghapus data tugas dari database secara permanen.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_helpdesk_viewer || false} onChange={e => setNewUser({...newUser, tm_helpdesk_viewer: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Admin Helpdesk IT</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu & menerima notifikasi laporan kendala IT.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_monitor_division || false} onChange={e => setNewUser({...newUser, tm_monitor_division: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Pantau Tim Divisi</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat menu pantauan KPI anggota tim.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_print_reports || false} onChange={e => setNewUser({...newUser, tm_print_reports: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Cetak Laporan Global</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat mengakses menu laporan KPI dan mengunduh rekap PDF.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_view_executive_summary || false} onChange={e => setNewUser({...newUser, tm_view_executive_summary: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Executive Summary</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat dan mengunduh ringkasan performa di Dashboard.</span>
                                </div>
                            </label>
                        </div>
                    </div>

                    <label className="flex items-center gap-3 p-4 mt-2 border-2 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl cursor-pointer transition-colors mb-2">
                      <input type="checkbox" checked={newUser.cleaningAccess || false} onChange={(e) => setNewUser({...newUser, cleaningAccess: e.target.checked})} className="w-5 h-5 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 mt-0.5 cursor-pointer"/>
                      <div>
                        <span className="text-xs md:text-sm font-black text-emerald-900 block">Beri Akses Fitur Laporan OB/Cleaning</span>
                        <span className="text-[10px] md:text-[11px] font-medium text-emerald-600 block mt-0.5">Pengguna dapat mengirim laporan kebersihan cepat tanpa batas waktu/deadline.</span>
                      </div>
                    </label>
                  </div>
                  
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 shrink-0">
                    <button type="button" onClick={() => setIsUserModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                    <button type="submit" className="px-4 py-2.5 md:px-5 md:py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl font-bold text-xs md:text-sm shadow-md">Simpan Pengguna</button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 4: EDIT PENGGUNA === */}
          {isEditUserModalOpen && editingUser && (
            <div className="fixed inset-0 bg-slate-900/70 z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[95vh] md:h-auto md:max-h-[90vh] md:max-w-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 md:zoom-in duration-300 border-0 shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white">
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-blue-600 flex justify-between items-center bg-blue-600 text-white shrink-0">
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">Edit Data Pengguna</h3>
                     <p className="text-blue-200 text-[9px] md:text-[10px] font-medium mt-0.5">Ubah informasi divisi atau jabatan.</p>
                  </div>
                  <button type="button" onClick={() => setIsEditUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                <form onSubmit={handleUpdateUser} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nama Lengkap</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.name} onChange={e => setEditingUser({...editingUser, name: e.target.value})}/>
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:gap-5">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Role Akses</label>
                        <select className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.role} onChange={e => {
                            const role = e.target.value;
                            let perms = {};
                            if(role === 'admin') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: true, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: true, crossDivision: true };
                            else if(role === 'direksi') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: false, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: false, crossDivision: true };
                            else if(role === 'manager') perms = { tm_assign_tasks: true, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: true, tm_print_reports: false, tm_manage_system: false, crossDivision: false };
                            else perms = { tm_assign_tasks: false, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: false, tm_print_reports: false, tm_manage_system: false, crossDivision: false };
                            setEditingUser({...editingUser, role, ...perms});
                        }}><option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option></select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Departemen</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-white" value={editingUser.department || getDepartment(editingUser.division)} onChange={e => setEditingUser({...editingUser, department: e.target.value, division: ''})}>
                           <option value="">-- Pilih Departemen --</option>
                           {departments.map(dept => <option key={`dept-${dept}`} value={dept}>{dept}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Divisi Spesifik</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-blue-50 border-blue-200 text-blue-900" value={editingUser.division} onChange={e => {
                            const division = e.target.value;
                            let extra = {};
                            if(division.toLowerCase().includes('it')) extra.tm_helpdesk_viewer = true;
                            if(division.toLowerCase().includes('cleaning') || division.toLowerCase().includes('ob')) extra.cleaningAccess = true;
                            setEditingUser({...editingUser, division, ...extra});
                        }}>
                           <option value="">-- Pilih Divisi --</option>
                           {divisions.filter(d => !d.name.startsWith('[DEPT_ONLY]') && d.department_name === (editingUser.department || getDepartment(editingUser.division))).map((div, index) => <option key={`edit-div-${index}`} value={div.name}>{div.name}</option>)}
                        </select>
                      </div>
                    </div>

                    {/* CUSTOM OVERRIDE DEPARTEMEN */}
                    {['manager', 'direksi', 'admin'].includes(editingUser.role) && !editingUser.tm_access_all_tasks && (
                      <div className="bg-indigo-50/50 p-4 border-2 border-indigo-100 rounded-2xl mt-4">
                         <h4 className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1">Akses Silang (Custom Override)</h4>
                         <p className="text-[9px] font-medium text-indigo-500 mb-3">Orang ini otomatis memantau divisinya. Centang departemen lain jika Anda ingin memberinya akses ekstra lintas departemen.</p>
                         
                         <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-xl border border-indigo-100 max-h-40 overflow-y-auto custom-scrollbar">
                           {departments.map(dept => (
                              <label key={dept} className="flex items-center gap-2 cursor-pointer hover:bg-indigo-50 p-1.5 rounded-lg transition-colors border border-transparent hover:border-indigo-200">
                                 <input 
                                   type="checkbox" 
                                   checked={(editingUser.accessible_divisions || []).includes(dept)}
                                   onChange={(e) => {
                                      const currentAcc = editingUser.accessible_divisions || [];
                                      const newAcc = e.target.checked ? [...currentAcc, dept] : currentAcc.filter(d => d !== dept);
                                      setEditingUser({...editingUser, accessible_divisions: newAcc});
                                   }}
                                   className="w-4 h-4 text-indigo-600 rounded border-indigo-300 cursor-pointer"
                                 />
                                 <span className="text-[10px] font-bold text-slate-700 truncate">{dept}</span>
                              </label>
                           ))}
                         </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Posisi Jabatan</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.position} onChange={e => setEditingUser({...editingUser, position: e.target.value})}/>
                    </div>

                    <div className="border-t border-slate-100 pt-5 mt-4">
                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3">Kustomisasi Hak Akses Task Manager</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_assign_tasks || false} onChange={e => setEditingUser({...editingUser, tm_assign_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Beri & Delegasi Tugas</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat memberikan instruksi/tugas ke pengguna lain.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_access_all_tasks || false} onChange={e => setEditingUser({...editingUser, tm_access_all_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Semua Pekerjaan</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat melihat tugas seluruh divisi tanpa batas wilayah.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_delete_tasks || false} onChange={e => setEditingUser({...editingUser, tm_delete_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Hapus Tugas (Bypass)</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat menghapus data tugas dari database secara permanen.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_helpdesk_viewer || false} onChange={e => setEditingUser({...editingUser, tm_helpdesk_viewer: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Admin Helpdesk IT</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu & menerima notifikasi laporan kendala IT.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_monitor_division || false} onChange={e => setEditingUser({...editingUser, tm_monitor_division: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Pantau Tim Divisi</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat menu pantauan KPI anggota tim.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_print_reports || false} onChange={e => setEditingUser({...editingUser, tm_print_reports: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Cetak Laporan Global</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat mengakses menu laporan KPI dan mengunduh rekap PDF.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_manage_system || false} onChange={e => setEditingUser({...editingUser, tm_manage_system: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Super Admin</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu Kelola Pengguna dan Konfigurasi Sistem.</span>
                                </div>
                            </label>
                        </div>
                    </div>

                    <label className="flex items-start gap-3 p-4 mt-2 border-2 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl cursor-pointer transition-colors mb-2">
                      <input 
                        type="checkbox" 
                        checked={editingUser.cleaningAccess || false} 
                        onChange={(e) => setEditingUser({...editingUser, cleaningAccess: e.target.checked})} 
                        className="w-5 h-5 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 mt-0.5 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs md:text-sm font-black text-emerald-900 block">Beri Akses Fitur Laporan OB/Cleaning</span>
                        <span className="text-[10px] md:text-[11px] font-medium text-emerald-600 block mt-0.5">Pengguna dapat mengirim laporan kebersihan cepat tanpa batas waktu/deadline.</span>
                      </div>
                    </label>

                  </div>
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 shrink-0">
                    <button type="button" onClick={() => setIsEditUserModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                    <button type="submit" className="px-4 py-2.5 md:px-5 md:py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs md:text-sm shadow-md">Simpan Perubahan</button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 5: INPUT PENGGUNA MASSAL (TABEL) === */}
          {isMassUserModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-center items-center p-4 print:hidden">
              <Card className="w-full h-[90vh] md:max-w-6xl flex flex-col overflow-hidden animate-in zoom-in duration-300 border-0 shadow-2xl rounded-2xl relative bg-slate-50"> 
                
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-emerald-500 flex justify-between items-center bg-emerald-600 text-white shrink-0">
                  <div>
                    <h3 className="font-black text-base md:text-xl tracking-tight">Input Pengguna Massal</h3>
                    <p className="text-emerald-100 text-[10px] md:text-xs font-medium mt-0.5">Ketik data langsung di tabel bawah ini. Kosongkan baris yang tidak dipakai.</p>
                  </div>
                  <button type="button" onClick={() => setIsMassUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                
                <div className="overflow-auto custom-scrollbar flex-1 p-4 md:p-6 bg-white">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-500 text-[10px] md:text-xs uppercase tracking-widest font-black border-y border-slate-200">
                        <th className="p-3 w-10 text-center">No</th>
                        <th className="p-3 w-32">NIK *</th>
                        <th className="p-3">Nama Lengkap *</th>
                        <th className="p-3 w-32">Password</th>
                        <th className="p-3 w-32">Role</th>
                        <th className="p-3 w-40">Divisi</th>
                        <th className="p-3 w-48">Jabatan</th>
                        <th className="p-3 w-12 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {massUsersData.map((row, index) => (
                        <tr key={index} className="border-b border-slate-100 hover:bg-slate-50 focus-within:bg-blue-50/30">
                          <td className="p-2 text-center font-bold text-slate-400 text-xs">{index + 1}</td>
                          <td className="p-2"><input type="text" placeholder="NIK..." value={row.nik} onChange={(e) => handleMassChange(index, 'nik', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2"><input type="text" placeholder="Nama Lengkap..." value={row.name} onChange={(e) => handleMassChange(index, 'name', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2"><input type="text" placeholder="123456" value={row.password} onChange={(e) => handleMassChange(index, 'password', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" title="Kosongkan jika ingin password default: 123456" /></td>
                          <td className="p-2">
                            <select value={row.role} onChange={(e) => handleMassChange(index, 'role', e.target.value)} className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none bg-white">
                              <option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <select value={row.division} onChange={(e) => handleMassChange(index, 'division', e.target.value)} className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none bg-white">
                              <option value="">-- Pilih --</option>
                              {divisions.filter(d => d.name).map((div, i) => <option key={`mass-${index}-${i}`} value={div.name}>{div.name}</option>)}
                            </select>
                          </td>
                          <td className="p-2"><input type="text" placeholder="Posisi..." value={row.position} onChange={(e) => handleMassChange(index, 'position', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2 text-center">
                            <button type="button" onClick={() => removeMassRow(index)} className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  <button type="button" onClick={addMassRow} className="mt-4 flex items-center gap-2 text-blue-600 font-bold text-xs md:text-sm px-4 py-2 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors border border-blue-200 border-dashed w-full justify-center">
                    <Plus className="w-4 h-4" /> Tambah Baris Kosong Baru
                  </button>
                </div>

                <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-200 bg-slate-100 shrink-0">
                  <button type="button" onClick={() => setIsMassUserModalOpen(false)} className="px-4 py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                  <button type="button" onClick={handleSaveMassTable} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs md:text-sm shadow-md flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Simpan Semua Data
                  </button>
                </div>
              </Card>
            </div>
          )}

          {/* BOTTOM NAVIGATION MOBILE */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 shadow-[0_-10px_30px_rgba(0,0,0,0.06)] z-[60] print:hidden">
            <div className="flex justify-between items-center h-[72px] pb-safe px-4">
              
              <button type="button" onClick={() => navigateTo('dashboard')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                <LayoutDashboard className={`w-6 h-6 ${activeTab === 'dashboard' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'dashboard' ? 'text-blue-600' : 'text-slate-400'}`}>Beranda</span>
              </button>
              
              <button type="button" onClick={() => navigateTo('tasks')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                <CheckSquare className={`w-6 h-6 ${activeTab === 'tasks' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'tasks' ? 'text-blue-600' : 'text-slate-400'}`}>Tugas</span>
              </button>
              
              <div className="relative -top-5 flex justify-center w-16 shrink-0 z-50">
                 <button type="button" 
                   onClick={(e) => { 
                     e.preventDefault();
                     if (activeTab === 'admin_users') {
                        setIsUserModalOpen(true); 
                     } else {
                        const mode = (currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) ? 'delegate' : 'personal';
                        handleOpenTaskModal('regular', mode); 
                     }
                   }} 
                   className="bg-blue-600 text-white w-14 h-14 rounded-full flex items-center justify-center shadow-[0_8px_20px_rgba(79,70,229,0.35)] border-4 border-slate-50 transform transition-transform hover:scale-105 active:scale-95">
                   {activeTab === 'admin_users' ? <UserPlus className="w-6 h-6" /> : <Plus className="w-7 h-7" strokeWidth={3} />}
                 </button>
              </div>

              {(currentUser.role === 'staff' && !currentUser.tm_print_reports) ? (
                <button type="button" onClick={() => navigateTo('laporan')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                  <FileText className={`w-6 h-6 ${activeTab === 'laporan' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                  <span className={`text-[10px] font-black tracking-wide ${activeTab === 'laporan' ? 'text-blue-600' : 'text-slate-400'}`}>Laporan</span>
                </button>
              ) : (
                <button type="button" onClick={() => navigateTo('division')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                  <Users className={`w-6 h-6 ${activeTab === 'division' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                  <span className={`text-[10px] font-black tracking-wide ${activeTab === 'division' ? 'text-blue-600' : 'text-slate-400'}`}>Tim</span>
                </button>
              )}
              
              <button type="button" onClick={() => navigateTo('chat')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 relative transition-colors">
                <div className="relative">
                   <MessageSquare className={`w-6 h-6 ${activeTab === 'chat' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                   {unreadNotifsCount > 0 && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>}
                </div>
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'chat' ? 'text-blue-600' : 'text-slate-400'}`}>Pesan</span>
              </button>
            </div>
          </div>

          <div className="md:hidden mt-auto pt-8 pb-8 flex flex-col items-center text-center print:hidden cursor-default opacity-80">
            <div className="h-px w-10 bg-slate-200 mb-3"></div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-tight">
              © {new Date().getFullYear()} {sysConfig.brandName}
            </p>
            <p className="text-[8px] font-bold text-slate-400 mt-1 uppercase tracking-widest">
              Crafted by <span className="font-black text-slate-500">Vanda Tech</span>
            </p>
          </div>
        </div>

        {/* --- TEMPLATE CETAK PDF SATUAN --- */}
        {selectedTask && isGeneratingSinglePDF && (() => {
          const assigneesIds = getAssigneesArray(selectedTask.assignedTo);
          const firstAssignee = users.find(u => String(u.id) === String(assigneesIds[0]));
          const picDivision = firstAssignee?.division || '-';
          const creatorUser = users.find(u => String(u.id) === String(selectedTask.assignedBy));
          const nowLocalStr = getNowStr();
          const isOverdue = selectedTask.dueDate && selectedTask.dueDate < nowLocalStr && selectedTask.status !== 'done' && selectedTask.status !== 'laporan-cleaning';
          const isDoneLate = selectedTask.status === 'done' && selectedTask.dueDate && selectedTask.completed_at && selectedTask.completed_at > selectedTask.dueDate;

          const imageAttachments = (selectedTask.attachments || []).filter(isImageFile);

          return (
            <div className="absolute top-0 left-0 w-full min-h-screen bg-white z-[999] py-4">
              <div
                id="single-task-pdf-content"
                className="w-[718px] max-w-[718px] mx-auto pt-1 px-1 pb-8 bg-white text-slate-900 overflow-visible"
              >
                {/* KOP SURAT KORPORAT RESMI */}
                <div className="border-b-[3px] border-slate-900 pb-3.5 mb-1 flex justify-between items-center gap-4 pdf-no-break">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 flex items-center justify-center shrink-0">
                      <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h1 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{sysConfig.brandName}</h1>
                      <p className="text-[10px] font-semibold text-slate-600 mt-1.5 leading-snug">
                        Komp. Ruko BSD Sektor VII, Jl. Pahlawan Seribu No.63 - 64 Blok RN,<br />
                        Lengkong Wetan, Kec. Serpong, Kota Tangerang Selatan, Banten 15310
                      </p>
                      <p className="text-[10px] font-bold text-slate-700 mt-0.5">Telp: 0800 1778889</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded pb-1.5">
                      DOKUMEN PELAPORAN PEKERJAAN
                    </span>
                    <p className="text-[9px] font-bold text-slate-500 mt-1">Ref ID: #TASK-{selectedTask.id}</p>
                    <p className="text-[8px] font-semibold text-slate-400">
                      Dicetak: {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                </div>
                <div className="border-b border-amber-500 mb-5"></div>

                {/* JUDUL FORM LAPORAN */}
                <div className="text-center mb-5 pdf-no-break">
                  <h2 className="text-base font-black text-slate-900 uppercase tracking-[0.15em]">
                    {selectedTask.status === 'laporan-cleaning'
                      ? 'FORMULIR LAPORAN KEBERSIHAN (OB)'
                      : 'FORMULIR LAPORAN DETAIL PEKERJAAN'}
                  </h2>
                  <div className="w-56 h-[1.5px] bg-slate-800 mx-auto my-1"></div>
                  <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                    Status Saat Ini:{' '}
                    <span className={
                      selectedTask.status === 'done' || selectedTask.status === 'laporan-cleaning'
                        ? 'text-emerald-700 font-black'
                        : isOverdue
                        ? 'text-red-600 font-black'
                        : 'text-blue-700 font-black'
                    }>
                      {selectedTask.status === 'done'
                        ? `SELESAI ${isDoneLate ? '(TERLAMBAT)' : '(TEPAT WAKTU)'}`
                        : selectedTask.status === 'laporan-cleaning'
                        ? 'SELESAI (LAPORAN OB)'
                        : isOverdue
                        ? `${selectedTask.status.toUpperCase()} - OVERDUE`
                        : selectedTask.status.replace('-', ' ').toUpperCase()}
                    </span>
                  </p>
                </div>

                {/* BAGIAN I: TABEL INFORMASI PEKERJAAN */}
                <div className="mb-5 pdf-no-break">
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    I. Informasi & Identitas Pekerjaan
                  </h3>
                  <div className="w-full border border-slate-400">
                    <div className="flex w-full border-b border-slate-300 text-[10px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Judul Pekerjaan
                      </div>
                      <div className="w-[76%] px-3 py-2 font-black text-slate-900 break-words leading-snug">
                        {selectedTask.title}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Diberikan Oleh
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-slate-800 border-r border-slate-300 uppercase break-words">
                        {getUserName(selectedTask.assignedBy)} {creatorUser?.division ? `(${creatorUser.division})` : ''}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Prioritas Tugas
                      </div>
                      <div className={`w-[24%] px-3 py-2 font-black uppercase ${
                        selectedTask.priority === 'high' ? 'text-red-600' : selectedTask.priority === 'medium' ? 'text-blue-700' : 'text-slate-700'
                      }`}>
                        {selectedTask.priority.toUpperCase()}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Pelaksana (PIC)
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-blue-700 border-r border-slate-300 uppercase break-words">
                        {getAssigneesNames(selectedTask.assignedTo)}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Divisi Terkait
                      </div>
                      <div className="w-[24%] px-3 py-2 font-bold text-slate-800 uppercase break-words">
                        {picDivision}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Waktu Diberikan
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-slate-800 border-r border-slate-300">
                        {selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-'}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Batas Waktu
                      </div>
                      <div className={`w-[24%] px-3 py-2 font-black ${isOverdue ? 'text-red-600' : 'text-slate-800'}`}>
                        {selectedTask.dueDate ? formatDateTime(selectedTask.dueDate) : '-'}
                      </div>
                    </div>

                    <div className="flex w-full text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Waktu Selesai
                      </div>
                      <div className="w-[32%] px-3 py-2 font-black text-emerald-700 border-r border-slate-300">
                        {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : 'Belum Selesai'}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Di-Approve Oleh
                      </div>
                      <div className="w-[24%] px-3 py-2 font-bold text-slate-800 uppercase break-words">
                        {selectedTask.approved_by ? getUserName(selectedTask.approved_by) : '-'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* BAGIAN II: DETAIL DESKRIPSI / CATATAN PEKERJAAN */}
                <div className="mb-5 pdf-no-break">
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider mb-2">
                    II. Rincian & Catatan Pekerjaan
                  </h3>
                  <div className="w-full border border-slate-400 bg-slate-50/60 p-3.5 min-h-[80px] text-[10px] font-semibold text-slate-800">
                    {renderFormattedDescription(
                      selectedTask.description,
                      'Tidak ada catatan atau deskripsi tambahan pada pekerjaan ini.',
                      true
                    )}
                  </div>
                </div>

                {/* BAGIAN III: DOKUMENTASI FOTO LAMPIRAN (KOMPAK 3 KOLOM, RASIO ASLI & CAPTION RAPI) */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1.5 pdf-no-break">
                    <h3 className="text-[9.5px] font-black text-slate-800 uppercase tracking-wider">
                      III. Dokumentasi & Lampiran Bukti Foto
                    </h3>
                    <span className="text-[8.5px] font-bold text-slate-500">
                      Total Lampiran Foto: {imageAttachments.length} Foto
                    </span>
                  </div>

                  {imageAttachments.length === 0 ? (
                    <div className="w-full border border-slate-300 bg-slate-50/40 py-4 text-center text-[9px] font-bold text-slate-400 pdf-no-break">
                      Tidak ada lampiran foto dokumentasi pada pekerjaan ini.
                    </div>
                  ) : (
                    <div>
                      {(() => {
                        const photoRows = [];
                        for (let i = 0; i < imageAttachments.length; i += 3) {
                          photoRows.push(imageAttachments.slice(i, i + 3));
                        }
                        return photoRows.map((rowImgs, rowIdx) => (
                          <div key={rowIdx} className="flex gap-2.5 mb-2.5 pdf-no-break pdf-smart-block">
                            {rowImgs.map((img, colIdx) => {
                              const globalIdx = rowIdx * 3 + colIdx;
                              const imgSrc = pdfTaskImages[img.id || img.url] || img.url;
                              return (
                                <div
                                  key={img.id || globalIdx}
                                  className="w-[231px] shrink-0 border border-slate-400 bg-white p-1.5 flex flex-col justify-between"
                                >
                                  <div className="w-full h-[145px] bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 p-0.5">
                                    <img
                                      src={imgSrc}
                                      alt={`Foto Bukti ${globalIdx + 1}`}
                                      style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', display: 'block' }}
                                      crossOrigin="anonymous"
                                    />
                                  </div>
                                  <div className="pt-1.5 pb-1.5 px-1 mt-1 border-t border-slate-200 flex items-start justify-between gap-2 text-[8px] leading-[1.4]">
                                    <span className="font-black text-slate-800 shrink-0">
                                      Foto Bukti #{globalIdx + 1}
                                    </span>
                                    <span className="font-bold text-slate-600 uppercase text-right break-words">
                                      {getUserName(img.uploaderId)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>

                {/* BAGIAN IV: BLOK PENGESAHAN / TANDA TANGAN (TUNGGAL & OTOMATIS SESUAI HIERARKI) */}
                {(() => {
                  const picUserObj = firstAssignee || creatorUser || null;
                  const picDisplayName = picUserObj?.name || getAssigneesNames(selectedTask.assignedTo).split(',')[0];
                  const picDisplayRole = picUserObj?.position || 'Pelaksana Pekerjaan (PIC)';
                  const approverInfo = resolveTaskApprover(selectedTask, picUserObj);

                  return (
                    <div className="flex justify-between items-end pt-5 pb-4 px-8 border-t border-slate-300 pdf-no-break pdf-smart-block">
                      <div className="text-center w-56">
                        <p className="text-[9.5px] font-bold text-slate-700 leading-snug">
                          Mengetahui / Menyetujui,<br />
                          <span className="font-black text-slate-900">{approverInfo.label}</span>
                        </p>
                        <div className="h-14"></div>
                        <p className={`border-t border-slate-800 pt-1.5 pb-1 uppercase text-[9.5px] leading-normal ${
                          approverInfo.isBlank ? 'font-semibold text-slate-400 tracking-widest' : 'font-black text-slate-900'
                        }`}>
                          {approverInfo.isBlank ? '( ......................................... )' : approverInfo.name}
                        </p>
                      </div>

                      <div className="text-center w-56">
                        <p className="text-[9.5px] font-bold text-slate-700 leading-snug">
                          Tangerang Selatan, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br />
                          <span className="font-black text-slate-900">{picDisplayRole}</span>
                        </p>
                        <div className="h-14"></div>
                        <p className="font-black text-slate-900 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[9.5px] leading-normal">
                          {picDisplayName}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })()}

        {/* === MODAL KAMERA LIVE TIMEMARK === */}
        {isCameraModalOpen && (
          <div className="fixed inset-0 bg-black z-[250] flex flex-col justify-between print:hidden">
            {/* TOP BAR KAMERA */}
            <div className="px-4 py-3 bg-gradient-to-b from-black/85 to-transparent flex items-center justify-between z-20 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-white rounded-lg p-1 flex items-center justify-center shrink-0">
                  <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <div>
                  <p className="text-xs font-black tracking-wider uppercase text-amber-400 leading-none">Timemark Camera</p>
                  <p className="text-[10px] text-slate-300 font-semibold mt-0.5">{sysConfig.brandName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchTimemarkLocation}
                  disabled={cameraLocation.loading}
                  className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-[10px] font-bold flex items-center gap-1.5 backdrop-blur-sm transition"
                  title="Perbarui Lokasi GPS"
                >
                  <MapPin className={`w-3.5 h-3.5 text-amber-400 ${cameraLocation.loading ? 'animate-pulse' : ''}`} />
                  <span className="hidden sm:inline">{cameraLocation.loading ? 'Mencari GPS...' : 'Refresh GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={closeTimemarkCamera}
                  disabled={isCapturingPhoto}
                  className="p-2 bg-white/15 hover:bg-red-600 text-white rounded-full transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* AREA VIEWFINDER LIVE + OVERLAY TIMEMARK */}
            <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
              {cameraError ? (
                <div className="max-w-sm mx-4 p-6 bg-slate-900 border border-slate-700 rounded-2xl text-center text-white space-y-3">
                  <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
                  <p className="text-xs font-bold leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => startTimemarkStream(cameraFacingMode)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl text-xs font-black"
                  >
                    Coba Buka Kamera Lagi
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />

                  {/* PREVIEW OVERLAY TIMEMARK (SAMA PERSIS DENGAN HASIL BURN-IN FOTO) */}
                  <div className="absolute bottom-4 left-4 right-4 md:max-w-lg bg-slate-900/75 backdrop-blur-sm border border-white/20 border-l-4 border-l-amber-500 rounded-xl p-3 flex items-center gap-3 text-white shadow-xl pointer-events-none">
                    <div className="w-12 h-12 bg-white rounded-lg p-1.5 flex items-center justify-center shrink-0">
                      <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest truncate">
                        {sysConfig.brandName}
                      </p>
                      <p className="text-lg md:text-xl font-black tracking-tight tabular-nums leading-none mt-0.5">
                        {liveClock.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':')} WIB
                      </p>
                      <p className="text-[11px] font-bold text-slate-100 mt-1">
                        {liveClock.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                      </p>
                      <p className="text-[10px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                        {cameraLocation.address}
                      </p>
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5 truncate">
                        PIC: {currentUser?.name || '-'}{cameraLocation.coordsText ? ` • GPS: ${cameraLocation.coordsText}` : ''}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* BOTTOM BAR: TOMBOL SHUTTER & PUTAR KAMERA */}
            <div className="px-6 py-5 bg-slate-950/95 border-t border-white/10 flex items-center justify-around z-20 pb-safe">
              <button
                type="button"
                onClick={() => setCameraFacingMode(prev => prev === 'environment' ? 'user' : 'environment')}
                disabled={isCapturingPhoto || !!cameraError}
                className="flex flex-col items-center gap-1 text-white/80 hover:text-white disabled:opacity-40 transition"
              >
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider">Putar</span>
              </button>

              <button
                type="button"
                onClick={handleCaptureTimemarkPhoto}
                disabled={isCapturingPhoto || !!cameraError}
                className="w-18 h-18 p-1.5 rounded-full border-4 border-white flex items-center justify-center active:scale-95 disabled:opacity-50 transition-transform"
                title="Ambil Foto Timemark"
              >
                <div className="w-14 h-14 rounded-full bg-white hover:bg-amber-400 flex items-center justify-center transition-colors">
                  {isCapturingPhoto ? (
                    <Loader2 className="w-7 h-7 text-slate-900 animate-spin" />
                  ) : (
                    <Camera className="w-7 h-7 text-slate-900" />
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={closeTimemarkCamera}
                disabled={isCapturingPhoto}
                className="flex flex-col items-center gap-1 text-white/80 hover:text-red-400 disabled:opacity-40 transition"
              >
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
                  <X className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider">Batal</span>
              </button>
            </div>
          </div>
        )}

        {/* === MODAL BACKUP & RESET DATABASE === */}
        {isBackupModalOpen && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[90] flex justify-center items-center p-4 print:hidden">
            <Card className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-300">
              <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex justify-between items-center">
                <h3 className="font-black text-lg flex items-center gap-2"><Archive className="w-5 h-5"/> Proses Backup & Reset</h3>
                {!isProcessingBackup && <button onClick={() => setIsBackupModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5"/></button>}
              </div>
              
              <div className="p-6 space-y-6">
                {/* STEP 1: DOWNLOAD PDF */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 1 ? 'border-blue-500 bg-blue-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-slate-800 mb-2">Langkah 1: Amankan File PDF</h4>
                  <p className="text-xs text-slate-600 mb-4 font-medium">Ditemukan <strong>{backupPdfs.length}</strong> file PDF terlampir. File ini akan dibungkus dalam format .zip.</p>
                  <button onClick={handleDownloadPDFs} disabled={isProcessingBackup || backupStep !== 1} className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-blue-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 1 ? 'Mendownload...' : `Download ${backupPdfs.length} PDF (.zip)`}
                  </button>
                </div>

                {/* STEP 2: DOWNLOAD EXCEL */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 2 ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-slate-800 mb-2">Langkah 2: Backup Data Utama (Excel)</h4>
                  <p className="text-xs text-slate-600 mb-4 font-medium">Download seluruh riwayat tugas beserta lampiran foto fisik ke dalam format Excel (.xlsx).</p>
                  <button onClick={handleDownloadExcel} disabled={isProcessingBackup || backupStep !== 2} className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-emerald-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 2 ? 'Menyusun Excel...' : 'Download Data ke Excel'}
                  </button>
                </div>

                {/* STEP 3: KOSONGKAN DATABASE */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 3 ? 'border-red-500 bg-red-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-red-700 mb-2 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4"/> Langkah 3: Bersihkan Database</h4>
                  <p className="text-xs text-red-600/80 mb-3 font-bold">Pastikan file Excel dan PDF sudah sukses ter-download dan bisa dibuka di laptop kamu!</p>
                  
                  <div className="bg-white p-3 rounded-lg border border-red-200 mb-3">
                    <label className="block text-xs font-black text-slate-700 mb-1.5">Hapus Semua Data Sampai Tanggal:</label>
                    <input 
                        type="date" 
                        value={deleteDateLimit} 
                        onChange={e => setDeleteDateLimit(e.target.value)} 
                        disabled={backupStep !== 3} 
                        className="w-full px-3 py-2 border-2 border-slate-200 rounded-lg focus:border-red-500 outline-none text-sm font-bold" 
                    />
                    <p className="text-[10px] text-slate-500 mt-1 font-medium">Hanya tugas yang dibuat pada dan sebelum tanggal ini yang akan dihapus.</p>
                  </div>

                  <p className="text-xs text-slate-700 mb-2 font-medium">Ketik kata <strong>kosongkan</strong> di bawah ini untuk konfirmasi.</p>
                  <input type="text" placeholder="Ketik kosongkan..." value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)} disabled={backupStep !== 3} className="w-full px-3 py-2 border-2 border-slate-300 rounded-lg focus:border-red-500 outline-none text-sm font-bold mb-3" />
                  
                  <button onClick={handleEmptyDatabase} disabled={isProcessingBackup || backupStep !== 3 || deleteConfirmText !== 'kosongkan' || !deleteDateLimit} className="w-full bg-red-600 text-white py-2.5 rounded-lg font-black text-sm hover:bg-red-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 3 ? 'Menghapus...' : 'Hapus Data Terpilih'}
                  </button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        .mb-safe { margin-bottom: env(safe-area-inset-bottom); }
        .pdf-no-break { page-break-inside: avoid !important; break-inside: avoid !important; }
        .pdf-force-break { page-break-before: always !important; break-before: page !important; }

        @media print {
          @page { size: A4 portrait; margin: 1cm; }
          body { background: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print\\:hidden { display: none !important; }
          .print-page { overflow: visible !important; height: auto !important; page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:border-none { border: none !important; }
          .print\\:rounded-none { border-radius: 0 !important; }
          .print\\:border-black { border-color: #000 !important; }
          .print\\:text-black { color: #000 !important; }
          .print\\:bg-black { background-color: #000 !important; color: white !important; }
          .print\\:bg-gray-100 { background-color: #f3f4f6 !important; }
        }
      `}} />
    </div>
  );
=======
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import OneSignal from 'react-onesignal';
import { supabase } from '../supabase';
import html2pdf from 'html2pdf.js';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { 
  Camera, LayoutDashboard, CheckSquare, Users, Plus, LogOut, Clock, CheckCircle2, AlertCircle,
  Search, Menu, X, ChevronDown, ChevronRight, MessageSquare, Paperclip, Send, FileText,
  Image as ImageIcon, BarChart3, Download, Calendar, TrendingUp, Briefcase, Printer,
  ShieldCheck, Building, Activity, Settings, UserPlus, Edit, Trash2, Bell, Lock, Check, Filter,
  Archive, DatabaseBackup, AlertTriangle, GripVertical, Loader2, PlusCircle, Info, MapPin, RefreshCw
} from 'lucide-react';


// ==========================================
// 2. KOMPONEN UI PENDUKUNG
// ==========================================
const Card = ({ children, className = '', id }) => (
  <div id={id} className={`bg-white rounded-2xl shadow-sm border border-slate-200/60 ${className}`}>
    {children}
  </div>
);

const Badge = ({ children, type }) => {
  const styles = {
    high: 'bg-red-50 text-red-600 border-red-200',
    medium: 'bg-blue-50 text-blue-600 border-blue-200',
    low: 'bg-blue-50 text-blue-600 border-blue-200',
    pending: 'bg-slate-100 text-slate-600 border-slate-200',
    'in-progress': 'bg-blue-50 text-blue-600 border-blue-200',
    'waiting-approval': 'bg-orange-100 text-orange-700 border-orange-300 animate-pulse', 
    done: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    overdue: 'bg-red-600 text-white border-red-700 font-bold',
    admin: 'bg-slate-800 text-white border-slate-900',
  };
  return (
    <span className={`px-2.5 py-1 rounded-md text-[9px] md:text-[10px] font-black tracking-widest uppercase border shadow-sm whitespace-nowrap ${styles[String(type)] || 'bg-gray-100'}`}>
      {children}
    </span>
  );
};

// ==========================================
// 3. KOMPONEN UTAMA APLIKASI
// ==========================================
export default function TaskManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const taskIdFromUrl = searchParams.get('taskId');
  const [currentUser, setCurrentUser] = useState(null);
  
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]); 
  const [notifications, setNotifications] = useState([]); 
  const [divisions, setDivisions] = useState([]);
  const prevUnreadCount = useRef(0); 
  
  // --- PEMICU SUARA NOTIFIKASI INTERNAL ---
  const isFirstLoad = useRef(true);

  // --- MINTA IZIN BROWSER UNTUK PUSH NOTIFICATION (ANTI ERROR 400) ---
  useEffect(() => {
    if (!currentUser?.id) return;
    const initOneSignal = async () => {
      try {
        if (!window.__oneSignalInitialized) {
          await OneSignal.init({
            appId: "69d9f780-2a9f-4490-8aef-a7e8fa96fe2f",
            allowLocalhostAsSecureOrigin: true,
          });
          window.__oneSignalInitialized = true;
        }
        // Gunakan prefix minimal 5 karakter agar tidak ditolak (Error 400) oleh server OneSignal
        await OneSignal.login(`syntegra_user_${currentUser.id}`);
      } catch (err) {
        console.warn("OneSignal dilewati:", err);
      }
    };
    initOneSignal();
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) return;
    const currentUnread = notifications.filter(n => n.userId === currentUser.id && !n.read).length;
    
    if (isFirstLoad.current) {
       isFirstLoad.current = false;
       prevUnreadCount.current = currentUnread;
       return; 
    }

    if (currentUnread > prevUnreadCount.current) {
      const notifSound = new Audio('/Notif_suara.mp3'); 
      notifSound.play().catch(err => console.warn("Browser butuh interaksi klik sebelum bisa memutar suara."));
    }
    prevUnreadCount.current = currentUnread;
  }, [notifications, currentUser]);

  const [roles, setRoles] = useState(['admin', 'direksi', 'manager', 'staff']);
  const [newRoleName, setNewRoleName] = useState('');

  const handleAddRole = () => {
    if (!newRoleName.trim()) return;
    const cleanRole = newRoleName.trim().toLowerCase();
    if (roles.includes(cleanRole)) return alert('Role ini sudah ada!');
    setRoles([...roles, cleanRole]);
    setNewRoleName('');
  };

  const handleDeleteRole = (roleToDelete) => {
    if (roleToDelete === 'admin' || roleToDelete === 'staff') {
      return alert('Ditolak: Role Admin dan Staff adalah role inti sistem dan tidak boleh dihapus.');
    }
    if (window.confirm(`Yakin ingin menghapus role "${roleToDelete}"?`)) {
      setRoles(roles.filter(r => r !== roleToDelete));
    }
  };

  const handleEditRole = (oldRole) => {
    if (oldRole === 'admin' || oldRole === 'staff') {
      return alert('Ditolak: Role Admin dan Staff adalah role inti sistem dan tidak boleh diubah.');
    }
    const newRole = window.prompt(`Ubah nama role "${oldRole}" menjadi:`, oldRole);
    if (newRole && newRole.trim() !== '' && newRole.trim() !== oldRole) {
       const cleanNewRole = newRole.trim().toLowerCase();
       if (roles.includes(cleanNewRole)) return alert('Nama role tersebut sudah digunakan!');
       setRoles(roles.map(r => r === oldRole ? cleanNewRole : r));
    }
  };
  
  const savedProjectCodes = localStorage.getItem('syntegra_project_codes') || 'PRJ-001, PRJ-002, PROJECT-X';
  const savedTaskCodes = localStorage.getItem('syntegra_task_codes') || 'KOMPLAIN, INSIDEN, REGULER';

  const [sysConfig, setSysConfig] = useState({ 
    brandName: 'SYNTEGRA SERVICES', 
    autoEmail: false, 
    maintenanceMode: false,
    maxUploadSize: '5',
    sessionTimeout: '60',
    strictMode: false,
    projectCodes: savedProjectCodes,
    taskCodes: savedTaskCodes
  });
  const [configForm, setConfigForm] = useState(sysConfig); 

  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [backupStep, setBackupStep] = useState(1);
  const [isProcessingBackup, setIsProcessingBackup] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [backupPdfs, setBackupPdfs] = useState([]);
  const [deleteDateLimit, setDeleteDateLimit] = useState('');

  const [activeTab, setActiveTab] = useState('dashboard');
  const [settingsActiveTab, setSettingsActiveTab] = useState('pengguna'); // <-- State baru untuk Tab Pengaturan
  const [activeChatId, setActiveChatId] = useState(null); 
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isDivMenuOpen, setIsDivMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [showKpiInfoModal, setShowKpiInfoModal] = useState(false); // <-- State Modal Info KPI
  const [showAllKpi, setShowAllKpi] = useState(false); // <-- State Papan Peringkat Extend
  const [sidebarDeptsOpen, setSidebarDeptsOpen] = useState({}); // <-- State untuk Tree Menu Departemen
  const [kpiFilterMonth, setKpiFilterMonth] = useState(''); // <-- State Filter Periode Bulan KPI
  
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [newDivName, setNewDivName] = useState('');
  // --- STATE BARU UNTUK TREE & DRAG DROP ---
  const [departments, setDepartments] = useState([]);
  const [newDeptName, setNewDeptName] = useState('');
  const [selectedDeptForDiv, setSelectedDeptForDiv] = useState('Tanpa Departemen');
  const [expandedDepts, setExpandedDepts] = useState({'Tanpa Departemen': true});
  const [movingDivName, setMovingDivName] = useState(null); // Untuk loading animasi
  const [expandedUserDepts, setExpandedUserDepts] = useState({}); // <-- State untuk Dropdown Departemen Pengguna
  
  const [selectedDivision, setSelectedDivision] = useState('Semua Divisi');
  const [dashDivFilter, setDashDivFilter] = useState('Semua Divisi');
  const [reportTargetUserId, setReportTargetUserId] = useState('ALL'); 

  const [taskFilterMonth, setTaskFilterMonth] = useState('');
  const [taskFilterDate, setTaskFilterDate] = useState('');
  const [reportFilterMonth, setReportFilterMonth] = useState('');
  
  const [taskSearchQuery, setTaskSearchQuery] = useState('');
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [isUploading, setIsUploading] = useState(false);

  // --- STATE KAMERA LIVE TIMEMARK ---
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraTargetMode, setCameraTargetMode] = useState('detail'); // 'detail' | 'new_task'
  const [cameraFacingMode, setCameraFacingMode] = useState('environment'); // 'environment' (belakang) | 'user' (depan)
  const [cameraError, setCameraError] = useState('');
  const [isCapturingPhoto, setIsCapturingPhoto] = useState(false);
  const [liveClock, setLiveClock] = useState(new Date());
  const [cameraLocation, setCameraLocation] = useState({
    address: 'Mendeteksi lokasi GPS...',
    coordsText: '',
    loading: false
  });
  const cameraVideoRef = useRef(null);
  const cameraStreamRef = useRef(null);

  const [isMassUserModalOpen, setIsMassUserModalOpen] = useState(false);
  const [massUsersData, setMassUsersData] = useState([
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' },
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' },
    { nik: '', password: '', name: '', role: 'staff', division: '', position: '' }
  ]);

  const [recipientSearchQuery, setRecipientSearchQuery] = useState(''); 

  // --- EFEK UNTUK MEMBUKA TASK DARI LINK URL ---
  useEffect(() => {
    if (taskIdFromUrl && tasks.length > 0) {
      const taskToOpen = tasks.find(t => String(t.id) === String(taskIdFromUrl));
      if (taskToOpen) {
        setActiveTab('tasks');
        setSelectedTask(taskToOpen);
        searchParams.delete('taskId');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [taskIdFromUrl, tasks, searchParams, setSearchParams]);

  // --- 1. FUNGSI PEMBANTU ---
  const getLocalTimeWithOffset = (dateObj) => {
    if (!dateObj || isNaN(dateObj.getTime())) return null;
    const offset = dateObj.getTimezoneOffset();
    const sign = offset > 0 ? '-' : '+';
    const absOffset = Math.abs(offset);
    const hours = String(Math.floor(absOffset / 60)).padStart(2, '0');
    const minutes = String(absOffset % 60).padStart(2, '0');
    const pad = (n) => String(n).padStart(2, '0');
    
    return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())}T${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}:${pad(dateObj.getSeconds())}${sign}${hours}:${minutes}`;
  };

  const getNowStr = () => getLocalTimeWithOffset(new Date());

  const formatDateTime = (val) => {
    if (!val) return '-';
    try {
      const dateObj = new Date(val);
      if (isNaN(dateObj.getTime())) {
        return val.substring(0, 16).replace('T', ' ');
      }
      const pad = (n) => String(n).padStart(2, '0');
      return `${dateObj.getFullYear()}-${pad(dateObj.getMonth() + 1)}-${pad(dateObj.getDate())} ${pad(dateObj.getHours())}:${pad(dateObj.getMinutes())}`;
    } catch (error) {
      return val.substring(0, 16).replace('T', ' ');
    }
  };

  // --- FUNGSI KAMERA LIVE TIMEMARK ---
  const stopTimemarkCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (cameraVideoRef.current) {
      cameraVideoRef.current.srcObject = null;
    }
  };

  const fetchTimemarkLocation = async () => {
    setCameraLocation(prev => ({ ...prev, address: 'Mendeteksi lokasi GPS...', loading: true }));

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setCameraLocation({ address: 'Perangkat tidak mendukung GPS', coordsText: '', loading: false });
      return;
    }

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 8000,
          maximumAge: 30000
        });
      });

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      const coordsText = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
      let resolvedAddress = `Koordinat: ${coordsText}`;

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1&accept-language=id`,
          { signal: controller.signal }
        );
        clearTimeout(timer);

        if (res.ok) {
          const geo = await res.json();
          const a = geo.address || {};
          const parts = [
            a.road || a.pedestrian || a.neighbourhood,
            a.suburb || a.village || a.town,
            a.city || a.county || a.municipality,
            a.state
          ].filter(Boolean);

          if (parts.length > 0) {
            resolvedAddress = parts.join(', ');
          } else if (geo.display_name) {
            resolvedAddress = geo.display_name.split(',').slice(0, 4).join(', ');
          }
        }
      } catch (geoErr) {
        // Fallback tetap tampilkan koordinat jika koneksi reverse geocoding lambat
      }

      setCameraLocation({ address: resolvedAddress, coordsText, loading: false });
    } catch (err) {
      setCameraLocation({
        address: 'Izin lokasi GPS belum aktif (aktifkan GPS di browser/HP)',
        coordsText: '',
        loading: false
      });
    }
  };

  const startTimemarkStream = async (facing) => {
    stopTimemarkCamera();
    setCameraError('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Browser tidak mendukung akses kamera langsung (pastikan membuka web melalui HTTPS / localhost).');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1280 },
          height: { ideal: 1280 }
        },
        audio: false
      });

      cameraStreamRef.current = stream;
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        await cameraVideoRef.current.play().catch(() => {});
      }
    } catch (err) {
      // Fallback jika kamera belakang tidak ada (misal di laptop)
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        cameraStreamRef.current = fallbackStream;
        if (cameraVideoRef.current) {
          cameraVideoRef.current.srcObject = fallbackStream;
          await cameraVideoRef.current.play().catch(() => {});
        }
      } catch (err2) {
        setCameraError('Gagal mengakses kamera. Pastikan izin Kamera sudah diizinkan di browser/HP Anda.');
      }
    }
  };

  const openTimemarkCamera = (mode) => {
    setCameraTargetMode(mode);
    setCameraFacingMode('environment');
    setLiveClock(new Date());
    setIsCameraModalOpen(true);
    fetchTimemarkLocation();
  };

  const closeTimemarkCamera = () => {
    stopTimemarkCamera();
    setIsCameraModalOpen(false);
    setCameraError('');
  };

  // Jalankan stream & jam detik live saat Modal Kamera terbuka
  useEffect(() => {
    if (!isCameraModalOpen) {
      stopTimemarkCamera();
      return;
    }
    startTimemarkStream(cameraFacingMode);
    const clockTimer = setInterval(() => setLiveClock(new Date()), 1000);

    return () => {
      clearInterval(clockTimer);
      stopTimemarkCamera();
    };
  }, [isCameraModalOpen, cameraFacingMode]);

  // Helper gambar kotak sudut melengkung di Canvas (aman di semua Android WebView)
  const drawCanvasRoundedRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  // Helper memecah alamat panjang agar rapi di dalam watermark Canvas
  const wrapCanvasLines = (ctx, text, maxWidth, maxLines = 2) => {
    const words = String(text || '').split(' ');
    const lines = [];
    let current = '';

    for (let i = 0; i < words.length; i++) {
      const testLine = current ? `${current} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && current) {
        lines.push(current);
        current = words[i];
        if (lines.length === maxLines - 1) {
          const rest = words.slice(i).join(' ');
          let trimmed = rest;
          while (ctx.measureText(trimmed + '...').width > maxWidth && trimmed.length > 5) {
            trimmed = trimmed.slice(0, -1);
          }
          lines.push(trimmed === rest ? rest : `${trimmed}...`);
          return lines;
        }
      } else {
        current = testLine;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  // Tangkap Foto dari Video -> Burn-in Timemark (Logo, Jam, Hari/Tanggal, Lokasi) -> Upload ke Supabase
  const handleCaptureTimemarkPhoto = async () => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      return alert('Kamera belum siap. Tunggu 1 detik lalu coba lagi.');
    }

    setIsCapturingPhoto(true);
    try {
      // Pertahankan rasio asli (portrait tetap portrait, landscape tetap landscape) dengan batas maksimal 1600px agar ringan
      const maxDim = 1600;
      let canvasW = video.videoWidth;
      let canvasH = video.videoHeight;
      if (Math.max(canvasW, canvasH) > maxDim) {
        const scale = maxDim / Math.max(canvasW, canvasH);
        canvasW = Math.round(canvasW * scale);
        canvasH = Math.round(canvasH * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');

      // 1. Gambar frame foto dari kamera
      ctx.drawImage(video, 0, 0, canvasW, canvasH);

      // 2. Muat Logo Perusahaan untuk di-stempel ke foto
      const logoImg = await new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = '/Logo_apps.png';
      });

      // 3. Siapkan teks Timemark
      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())} WIB`;
      const dateStr = now.toLocaleDateString('id-ID', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
      const brandStr = String(sysConfig.brandName || 'SYNTEGRA SERVICES').toUpperCase();
      const locStr = cameraLocation.address || 'Lokasi tidak tercatat';
      const picStr = `PIC: ${currentUser?.name || '-'}${cameraLocation.coordsText ? `  •  GPS: ${cameraLocation.coordsText}` : ''}`;

      // 4. Ukuran proporsional terhadap dimensi foto (bagus di portrait maupun landscape)
      const base = Math.min(canvasW, canvasH);
      const outerMargin = Math.max(14, Math.round(base * 0.028));
      const innerPad = Math.max(12, Math.round(base * 0.022));
      const accentW = Math.max(5, Math.round(base * 0.008));
      const logoBoxSize = Math.max(46, Math.round(base * 0.11));
      const gapLogoText = Math.max(12, Math.round(base * 0.02));

      const brandSize = Math.max(12, Math.round(base * 0.022));
      const timeSize = Math.max(20, Math.round(base * 0.044));
      const dateSize = Math.max(13, Math.round(base * 0.024));
      const locSize = Math.max(11, Math.round(base * 0.020));
      const picSize = Math.max(10, Math.round(base * 0.017));

      const boxW = Math.min(canvasW - outerMargin * 2, Math.round(canvasW * 0.94));
      const textStartX = outerMargin + accentW + innerPad + logoBoxSize + gapLogoText;
      const textMaxW = (outerMargin + boxW - innerPad) - textStartX;

      ctx.font = `600 ${locSize}px Arial, sans-serif`;
      const locLines = wrapCanvasLines(ctx, locStr, textMaxW, 2);

      const lineGap = Math.round(base * 0.009);
      const textBlockH =
        brandSize + lineGap +
        timeSize + lineGap +
        dateSize + lineGap +
        (locLines.length * (locSize + 4)) + lineGap +
        picSize;

      const boxH = Math.max(logoBoxSize + innerPad * 2, textBlockH + innerPad * 2);
      const boxX = outerMargin;
      const boxY = canvasH - outerMargin - boxH;

      // 5. Gambar kotak Timemark semi-transparan gelap + garis aksen emas di kiri
      ctx.save();
      drawCanvasRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(base * 0.018));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      // Garis aksen emas (khas Timemark)
      ctx.save();
      drawCanvasRoundedRect(ctx, boxX, boxY, accentW + 2, boxH, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.restore();

      // Kotak putih & Logo Perusahaan
      const logoX = boxX + accentW + innerPad;
      const logoY = boxY + Math.round((boxH - logoBoxSize) / 2);
      ctx.save();
      drawCanvasRoundedRect(ctx, logoX, logoY, logoBoxSize, logoBoxSize, Math.round(logoBoxSize * 0.16));
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();

      if (logoImg) {
        const logoPad = Math.round(logoBoxSize * 0.12);
        const avail = logoBoxSize - logoPad * 2;
        const ratio = Math.min(avail / logoImg.width, avail / logoImg.height);
        const drawW = logoImg.width * ratio;
        const drawH = logoImg.height * ratio;
        ctx.drawImage(
          logoImg,
          logoX + (logoBoxSize - drawW) / 2,
          logoY + (logoBoxSize - drawH) / 2,
          drawW,
          drawH
        );
      }

      // 6. Tulis teks Timemark ke Canvas
      ctx.textBaseline = 'top';
      let cursorY = boxY + innerPad;

      // Nama Perusahaan
      ctx.font = `900 ${brandSize}px Arial, sans-serif`;
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(brandStr, textStartX, cursorY);
      cursorY += brandSize + lineGap;

      // Jam Besar
      ctx.font = `900 ${timeSize}px Arial, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(timeStr, textStartX, cursorY);
      cursorY += timeSize + lineGap;

      // Hari & Tanggal
      ctx.font = `700 ${dateSize}px Arial, sans-serif`;
      ctx.fillStyle = '#f1f5f9';
      ctx.fillText(dateStr, textStartX, cursorY);
      cursorY += dateSize + lineGap;

      // Alamat Lokasi (maks 2 baris)
      ctx.font = `600 ${locSize}px Arial, sans-serif`;
      ctx.fillStyle = '#cbd5e1';
      locLines.forEach(line => {
        ctx.fillText(line, textStartX, cursorY);
        cursorY += locSize + 4;
      });
      cursorY += Math.round(lineGap * 0.6);

      // PIC & GPS
      ctx.font = `600 ${picSize}px Arial, sans-serif`;
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(picStr, textStartX, cursorY);

      // 7. Konversi Canvas menjadi Blob JPEG & Upload ke Supabase Storage
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
      if (!blob) throw new Error('Gagal memproses gambar dari kamera.');

      const timestampMs = Date.now();
      const storageName = `timemark_${timestampMs}_${currentUser.id}.jpg`;
      const displayName = `Timemark_${pad(now.getDate())}${pad(now.getMonth() + 1)}${now.getFullYear()}_${pad(now.getHours())}${pad(now.getMinutes())}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('task-attachments')
        .upload(storageName, blob, { contentType: 'image/jpeg' });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from('task-attachments')
        .getPublicUrl(storageName);

      const newAttachmentObj = {
        id: timestampMs,
        name: displayName,
        url: publicUrlData.publicUrl,
        type: 'image/jpeg',
        uploaderId: currentUser.id,
        uploadedAt: getNowStr(),
        locationAddress: locStr
      };

      // 8. Simpan ke Target yang sesuai ('detail' atau 'new_task')
      if (cameraTargetMode === 'detail' && selectedTask) {
        const currentAttachments = Array.isArray(selectedTask.attachments) ? selectedTask.attachments : [];
        const updatedAttachments = [...currentAttachments, newAttachmentObj];

        const { error: updateError } = await supabase
          .from('initial_tasks')
          .update({ attachments: updatedAttachments })
          .eq('id', selectedTask.id);
        if (updateError) throw updateError;

        const updatedTask = { ...selectedTask, attachments: updatedAttachments };
        setSelectedTask(updatedTask);
        setTasks(prev => prev.map(t => t.id === selectedTask.id ? updatedTask : t));

        // Kirim notifikasi lampiran baru
        const assignees = getAssigneesArray(selectedTask.assignedTo);
        const relevantUserIds = new Set([...assignees, selectedTask.assignedBy]);
        const notifsToInsert = [];
        relevantUserIds.forEach(targetUserId => {
          if (targetUserId && String(targetUserId) !== String(currentUser.id)) {
            notifsToInsert.push({
              userId: targetUserId,
              type: 'system',
              message: `📷 ${currentUser.name} mengunggah foto Timemark baru pada tugas "${selectedTask.title}"`,
              read_status: false,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              taskId: selectedTask.id
            });
          }
        });
        if (notifsToInsert.length > 0) {
          await supabase.from('notifications').insert(notifsToInsert);
        }
      } else {
        setCleaningPhotos(prev => [...prev, newAttachmentObj]);
      }

      closeTimemarkCamera();
    } catch (err) {
      alert('Gagal mengambil/upload foto Timemark: ' + err.message);
    } finally {
      setIsCapturingPhoto(false);
    }
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploadedAttachments = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop().toLowerCase();
        const isValid = file.type.startsWith('image/') || file.type === 'application/pdf' || ['jpg', 'jpeg', 'png', 'pdf'].includes(fileExt);

        if (!isValid) {
          alert(`File "${file.name}" ditolak. Hanya format JPG, PNG, atau PDF yang diizinkan.`);
          continue;
        }

        const fileName = `lampiran_${Date.now()}_${i}_${currentUser.id}.${fileExt}`;

        const { error: uploadError } = await supabase.storage.from('task-attachments').upload(fileName, file);
        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage.from('task-attachments').getPublicUrl(fileName);

        uploadedAttachments.push({
          id: Date.now() + i,
          name: file.name,
          url: publicUrlData.publicUrl,
          type: file.type,
          uploaderId: currentUser.id
        });
      }

      if (uploadedAttachments.length > 0) {
        const currentAttachments = Array.isArray(selectedTask.attachments) ? selectedTask.attachments : [];
        const updatedAttachments = [...currentAttachments, ...uploadedAttachments];

        const { error: updateError } = await supabase.from('initial_tasks').update({ attachments: updatedAttachments }).eq('id', selectedTask.id);
        if (updateError) throw updateError;

        const updatedTask = { ...selectedTask, attachments: updatedAttachments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));

        // NOTIFIKASI UPLOAD LAMPIRAN BUKTI
        const assignees = getAssigneesArray(selectedTask.assignedTo);
        const relevantUserIds = new Set([...assignees, selectedTask.assignedBy]);
        const notifsToInsert = [];
        
        relevantUserIds.forEach(targetUserId => {
          if (targetUserId && String(targetUserId) !== String(currentUser.id)) {
             notifsToInsert.push({
                userId: targetUserId,
                type: 'system',
                message: `📎 ${currentUser.name} menambahkan dokumen/foto baru pada tugas "${selectedTask.title}"`,
                read_status: false,
                time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                taskId: selectedTask.id
             });
          }
        });

        if (notifsToInsert.length > 0) {
           await supabase.from('notifications').insert(notifsToInsert);
        }
      }
    } catch (err) {
      alert('Error terhubung ke server saat upload: ' + err.message);
    } finally {
      setIsUploading(false);
      e.target.value = ''; 
    }
  };

  // 1. Fungsi Membuka Modal Backup
  const handleOpenBackup = () => {
    // Cari semua file PDF dari seluruh task
    const allPdfs = [];
    tasks.forEach(task => {
      (task.attachments || []).forEach(att => {
        if (att.type === 'application/pdf' || att.name.endsWith('.pdf')) {
          allPdfs.push(att);
        }
      });
    });
    setBackupPdfs(allPdfs);
    setBackupStep(allPdfs.length > 0 ? 1 : 2); // Jika ada PDF mulai dari step 1, jika tidak langsung step 2 (Excel)
    setDeleteConfirmText('');
    setIsBackupModalOpen(true);
  };

  // 2. Fungsi Download Semua PDF (Dijadikan .zip) - VERSI TAHAN BANTING
  const handleDownloadPDFs = async () => {
    setIsProcessingBackup(true);
    try {
      const zip = new JSZip();
      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < backupPdfs.length; i++) {
        const pdf = backupPdfs[i];
        
        try {
          // Deteksi apakah ini link Supabase
          const isSupabase = pdf.url && pdf.url.includes('/task-attachments/');
          let blob;

          if (isSupabase) {
             const urlParts = pdf.url.split('/task-attachments/');
             let storageFileName = urlParts.length > 1 ? urlParts[1] : null;
             
             if (storageFileName) {
                storageFileName = storageFileName.split('?')[0]; // Bersihkan param
                const { data, error } = await supabase.storage.from('task-attachments').download(storageFileName);
                if (error) throw error;
                blob = data;
             }
          }

          // Jika bukan Supabase atau gagal, coba fetch URL biasa
          if (!blob && pdf.url) {
             const response = await fetch(pdf.url);
             if (!response.ok) throw new Error(`Gagal akses URL (Status: ${response.status})`);
             blob = await response.blob();
          }

          // Jika berhasil dapat file-nya, masukkan ke dalam ZIP
          if (blob) {
             zip.file(pdf.name || `dokumen_${i}.pdf`, blob);
             successCount++;
          } else {
             throw new Error("File tidak ditemukan atau kosong");
          }
        } catch (fileErr) {
          // JIKA 1 FILE GAGAL, HANYA CATAT DI CONSOLE, JANGAN STOP PROSES
          console.warn(`Melewati file rusak (${pdf.name}):`, fileErr.message);
          failCount++;
        }
      }

      // Generate file ZIP jika ada minimal 1 file yang sukses didownload
      if (successCount > 0) {
        const zipContent = await zip.generateAsync({ type: 'blob' });
        saveAs(zipContent, `Backup_PDF_Tasks_${new Date().getTime()}.zip`);
      } else if (backupPdfs.length > 0) {
        alert("Perhatian: Semua file PDF gagal didownload. Kemungkinan URL di database adalah URL lama yang sudah mati.");
      }

      // Beri info jika ada file yang gagal terdownload (opsional)
      if (failCount > 0) {
         console.log(`Berhasil: ${successCount} PDF. Gagal/Dilewati: ${failCount} PDF.`);
      }

      setBackupStep(2); // Lanjut otomatis ke step download Excel
    } catch (error) {
      alert("Terjadi kesalahan sistem saat membuat file ZIP: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // 3. Fungsi Download Excel (beserta Gambar di dalamnya)
  const handleDownloadExcel = async () => {
    setIsProcessingBackup(true);
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Data Tasks');

      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Judul Tugas', key: 'title', width: 30 },
        { header: 'Deskripsi', key: 'description', width: 40 },
        { header: 'Status', key: 'status', width: 15 },
        { header: 'Dibuat Oleh', key: 'assignedBy', width: 20 },
        { header: 'Deadline', key: 'dueDate', width: 20 },
        { header: 'Lampiran Gambar', key: 'image', width: 40 }
      ];

      for (let i = 0; i < tasks.length; i++) {
        const t = tasks[i];
        const row = worksheet.addRow({
          id: t.id,
          title: t.title,
          description: t.description,
          status: t.status,
          assignedBy: getUserName(t.assignedBy),
          dueDate: t.dueDate
        });

        // Cari lampiran gambar
        const images = (t.attachments || []).filter(a => a.type?.startsWith('image/') || a.name?.match(/\.(jpeg|jpg|png)$/i));
        
        if (images.length > 0) {
          row.height = 100; // Tinggikan baris untuk gambar
          try {
            const urlParts = images[0].url.split('/task-attachments/');
            const storageFileName = urlParts.length > 1 ? urlParts[1] : null;
            
            let buffer;
            if (storageFileName) {
               // Gunakan Supabase SDK untuk menarik data gambar
               const { data, error } = await supabase.storage.from('task-attachments').download(storageFileName);
               if (error) throw error;
               buffer = await data.arrayBuffer();
            } else {
               const response = await fetch(images[0].url);
               buffer = await response.arrayBuffer();
            }

            const imageId = workbook.addImage({
              buffer: buffer,
              extension: 'png',
            });
            
            worksheet.addImage(imageId, {
              tl: { col: 6, row: row.number - 1 },
              ext: { width: 100, height: 100 }
            });
          } catch (imgErr) {
            console.warn("Gagal memuat gambar untuk excel:", imgErr);
          }
        }
      }

      const buffer = await workbook.xlsx.writeBuffer();
      saveAs(new Blob([buffer]), `Backup_Tasks_${new Date().getTime()}.xlsx`);
      setBackupStep(3); // Lanjut ke step reset database
    } catch (error) {
      alert("Gagal membuat Excel: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  // 4. Fungsi Kosongkan Database (Berdasarkan Tanggal)
  const handleEmptyDatabase = async () => {
    if (!deleteDateLimit) {
      return alert('Pilih batas tanggal penghapusan terlebih dahulu!');
    }
    if (deleteConfirmText !== 'kosongkan') {
      return alert('Ketik "kosongkan" dengan benar untuk melanjutkan!');
    }
    
    setIsProcessingBackup(true);
    try {
      // Menambahkan waktu 23:59:59 agar mencakup seluruh hari pada tanggal yang dipilih
      const cutoffDate = `${deleteDateLimit}T23:59:59.999Z`;

      // Menghapus data task yang tanggal dibuatnya (created_at) SEBELUM atau SAMA DENGAN cutoffDate
      const { error } = await supabase
        .from('initial_tasks')
        .delete()
        .lte('created_at', cutoffDate);

      if (error) throw error;
      
      alert(`Berhasil! Data pekerjaan sampai tanggal ${deleteDateLimit} telah dihapus permanen.`);
      
      // Memuat ulang data dari database agar layar langsung ter-update
      loadTasksFromDB(); 
      
      setIsBackupModalOpen(false);
      setDeleteConfirmText('');
      setDeleteDateLimit('');
    } catch (error) {
      alert("Gagal menghapus database: " + error.message);
    } finally {
      setIsProcessingBackup(false);
    }
  };

  const handleBulkDeleteUsers = async () => {
    if (selectedUsers.length === 0) return;
    if (!window.confirm(`Yakin ingin menghapus ${selectedUsers.length} pengguna secara massal? Data tidak dapat dikembalikan.`)) return;

    try {
      const { error } = await supabase.from('initial_users').delete().in('id', selectedUsers);
      if (!error) {
        setUsers(users.filter(u => !selectedUsers.includes(u.id)));
        setSelectedUsers([]); 
        alert(`${selectedUsers.length} Pengguna berhasil dihapus!`);
      } else {
        alert('Gagal menghapus: ' + error.message);
      }
    } catch (error) {
      alert('Gagal terhubung ke server database.');
    }
  };

  const handleDeleteAttachment = async (attachmentId, fileName) => {
    if (!window.confirm(`Yakin ingin menghapus dokumen "${fileName}"?`)) return;

    try {
      const filtered = (selectedTask.attachments || []).filter(a => a.id !== attachmentId);
      const { error } = await supabase.from('initial_tasks').update({ attachments: filtered }).eq('id', selectedTask.id);
      if(!error) {
        const updatedTask = { ...selectedTask, attachments: filtered };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
      } else {
        alert('Gagal menghapus: ' + error.message);
      }
    } catch (err) {
      alert('Gagal terhubung ke server saat hapus file.');
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const targetTaskId = (activeTab === 'chat' && activeChatId) ? activeChatId : selectedTask?.id;
    if (!targetTaskId) return;

    const commentObj = { 
      id: Date.now(), 
      userId: currentUser?.id, 
      text: newComment, 
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) 
    };

    let updatedCommentsArray = [];
    const targetTask = tasks.find(t => t.id === targetTaskId);
    if (!targetTask) return;

    const currentComments = Array.isArray(targetTask.comments) ? targetTask.comments : [];
    updatedCommentsArray = [...currentComments, commentObj];

    const updatedTask = { ...targetTask, comments: updatedCommentsArray };
    setTasks(tasks.map(t => t.id === targetTaskId ? updatedTask : t));
    setNewComment('');

    if (selectedTask && selectedTask.id === targetTaskId) {
        setSelectedTask(updatedTask);
    }

    const relevantUserIds = new Set([...getAssigneesArray(targetTask.assignedTo), targetTask.assignedBy]);
    const notifsToInsert = [];
    
    relevantUserIds.forEach(targetUserId => {
      if (targetUserId && String(targetUserId) !== String(currentUser.id)) {
         notifsToInsert.push({
            userId: targetUserId,
            type: 'chat',
            message: `Pesan dari ${currentUser.name}: "${commentObj.text.substring(0, 30)}..."`,
            read_status: false,
            time: commentObj.timestamp,
            taskId: targetTaskId
         });
      }
    });

    try {
      if (notifsToInsert.length > 0) {
         await supabase.from('notifications').insert(notifsToInsert);
      }
      await supabase.from('initial_tasks').update({ comments: updatedCommentsArray }).eq('id', targetTaskId);
    } catch (err) {
      console.error("Koneksi error saat simpan chat", err);
    }
  };

  // Helper Inti: Simpan Pemetaan Atasan ke Supabase (hrd_settings) + Anti Duplikat & Cek RLS
  const persistManagerSupervisorsToDB = async (dataToSave) => {
    localStorage.setItem('syntegra_manager_supervisors', JSON.stringify(dataToSave));

    const { data: existingRows, error: selectErr } = await supabase
      .from('hrd_settings')
      .select('id')
      .eq('setting_type', 'MANAGER_SUPERVISORS')
      .order('id', { ascending: false });

    if (selectErr) throw selectErr;

    if (existingRows && existingRows.length > 0) {
      const latestId = existingRows[0].id;
      const { data: updatedRows, error: updErr } = await supabase
        .from('hrd_settings')
        .update({ setting_data: dataToSave })
        .eq('id', latestId)
        .select();

      if (updErr) throw updErr;
      if (!updatedRows || updatedRows.length === 0) {
        throw new Error('Perubahan tidak tersimpan ke tabel hrd_settings (periksa izin RLS Update di Supabase).');
      }

      // Bersihkan baris duplikat lama jika ada lebih dari 1 baris MANAGER_SUPERVISORS
      if (existingRows.length > 1) {
        const dupIds = existingRows.slice(1).map(r => r.id);
        await supabase.from('hrd_settings').delete().in('id', dupIds);
      }
    } else {
      const { data: insertedRows, error: insErr } = await supabase
        .from('hrd_settings')
        .insert([{ setting_type: 'MANAGER_SUPERVISORS', setting_data: dataToSave }])
        .select();

      if (insErr) throw insErr;
      if (!insertedRows || insertedRows.length === 0) {
        throw new Error('Data gagal ditambahkan ke tabel hrd_settings (periksa izin RLS Insert di Supabase).');
      }
    }
  };

  const handleSaveConfig = async () => {
    try {
      const { error } = await supabase
        .from('settings')
        .update({
           brand_name: configForm.brandName,
           auto_email: configForm.autoEmail,
           maintenance_mode: configForm.maintenanceMode,
           max_upload_size: configForm.maxUploadSize, 
           session_timeout: configForm.sessionTimeout, 
           strict_mode: configForm.strictMode,
           project_codes: configForm.projectCodes,
           task_codes: configForm.taskCodes
        })
        .eq('id', 1);
      
      if (!error) {
        localStorage.setItem('syntegra_project_codes', configForm.projectCodes || '');
        localStorage.setItem('syntegra_task_codes', configForm.taskCodes || '');
        setSysConfig(configForm);

        // Ikut simpan pemetaan atasan saat user menekan tombol biru "Simpan Pengaturan"
        try {
          await persistManagerSupervisorsToDB(managerSupervisors);
        } catch (supErr) {
          alert('Pengaturan umum tersimpan, namun pemetaan atasan gagal disimpan ke database: ' + supErr.message);
          return;
        }

        alert('Pengaturan sistem & pemetaan atasan berhasil disimpan permanen!');
      } else {
        alert('Gagal menyimpan pengaturan: ' + error.message);
      }
    } catch (error) {
      alert('Error gagal terhubung ke server saat menyimpan pengaturan.');
    }
  };

  const handleSaveDirekturAccess = async (direktur) => {
    try {
        const { error } = await supabase.from('initial_users')
            .update({ 
                crossDivision: direktur.crossDivision, 
                accessible_divisions: direktur.accessible_divisions 
            })
            .eq('id', direktur.id);
            
        if (!error) {
            alert(`Hak akses untuk Direktur ${direktur.name} berhasil disimpan!`);
        } else {
            alert("Gagal menyimpan: " + error.message);
        }
    } catch (err) {
        alert("Error koneksi server database.");
    }
  };

  // Simpan Pemetaan Atasan Langsung (Tombol Hijau)
  const handleSaveManagerSupervisors = async () => {
    setIsSavingSupervisors(true);
    try {
      await persistManagerSupervisorsToDB(managerSupervisors);
      alert('Pemetaan atasan langsung berhasil disimpan permanen!');
    } catch (err) {
      alert('Gagal menyimpan pemetaan atasan ke database: ' + err.message);
    } finally {
      setIsSavingSupervisors(false);
    }
  };

  // Penentu Otomatis Tanda Tangan Atasan pada Laporan PDF (Manager, Staff per Divisi & Override per Orang)
  const resolveTaskApprover = (task, picUser) => {
    const picId = picUser?.id ? String(picUser.id) : null;
    const picRole = String(picUser?.role || '').toLowerCase();
    const picDivKey = picUser?.division ? `div__${picUser.division}` : '';

    // 1. Jika pembuat/pelaksana adalah level Manager / Direksi / Admin
    if (['manager', 'direksi', 'admin'].includes(picRole)) {
      const configuredSupId = picId ? managerSupervisors[picId] : '';
      if (configuredSupId && configuredSupId !== '__BLANK__') {
        const supUser = users.find(u => String(u.id) === String(configuredSupId));
        if (supUser && String(supUser.id) !== picId) {
          return {
            name: supUser.name,
            label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
            isBlank: false
          };
        }
      }
      return {
        name: '',
        label: 'Atasan Langsung / Direksi',
        isBlank: true
      };
    }

    // 2. Jika pembuat/pelaksana adalah Staff:
    // 2A. Cek pengaturan khusus untuk Staff ini terlebih dahulu
    const personalSupId = picId ? managerSupervisors[picId] : '';
    if (personalSupId === '__BLANK__') {
      return { name: '', label: 'Atasan Langsung', isBlank: true };
    }
    if (personalSupId) {
      const supUser = users.find(u => String(u.id) === String(personalSupId));
      if (supUser && String(supUser.id) !== picId) {
        return {
          name: supUser.name,
          label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
          isBlank: false
        };
      }
    }

    // 2B. Cek pengaturan Atasan Default per Divisi untuk Staff ini
    const divSupId = picDivKey ? managerSupervisors[picDivKey] : '';
    if (divSupId === '__BLANK__') {
      return { name: '', label: 'Atasan Langsung', isBlank: true };
    }
    if (divSupId) {
      const supUser = users.find(u => String(u.id) === String(divSupId));
      if (supUser && String(supUser.id) !== picId) {
        return {
          name: supUser.name,
          label: supUser.position || (supUser.role === 'direksi' ? 'Direksi' : 'Atasan Langsung'),
          isBlank: false
        };
      }
    }

    // 2C. Fallback otomatis jika divisi & staff belum diatur di panel pemetaan
    if (task.approved_by && String(task.approved_by) !== picId) {
      const approver = users.find(u => String(u.id) === String(task.approved_by));
      if (approver) {
        return {
          name: approver.name,
          label: approver.position || 'Pemberi Tugas / Atasan',
          isBlank: false
        };
      }
    }

    if (task.assignedBy && String(task.assignedBy) !== picId) {
      const assigner = users.find(u => String(u.id) === String(task.assignedBy));
      if (assigner) {
        return {
          name: assigner.name,
          label: assigner.position || 'Pemberi Tugas / Atasan',
          isBlank: false
        };
      }
    }

    if (picUser?.division) {
      const divManager =
        users.find(u => !u.isResign && u.role === 'manager' && u.division === picUser.division && String(u.id) !== picId) ||
        users.find(u => !u.isResign && u.role === 'manager' && getDepartment(u.division) === getDepartment(picUser.division) && String(u.id) !== picId);
      if (divManager) {
        return {
          name: divManager.name,
          label: divManager.position || 'Manager Divisi',
          isBlank: false
        };
      }
    }

    return {
      name: '',
      label: 'Pemberi Tugas / Atasan',
      isBlank: true
    };
  };

  const handleStatusUpdate = async (taskId, newStatus) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // ===== TAMBAHAN: VALIDASI MODE DISIPLIN =====
    if (newStatus === 'done' && sysConfig.strictMode) {
      if (!task.attachments || task.attachments.length === 0) {
        alert("MODE DISIPLIN AKTIF: Anda wajib melampirkan minimal 1 bukti (foto/dokumen) sebelum menyelesaikan tugas ini!");
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...task }); 
        }
        return; 
      }
    }
    // ============================================

    const assignees = getAssigneesArray(task.assignedTo);
    const isSelfTask = assignees.length === 1 && String(assignees[0]) === String(currentUser.id) && String(task.assignedBy) === String(currentUser.id);

    let statusToSave = newStatus;
    
    if (newStatus === 'done' && currentUser.role === 'staff' && !isSelfTask) {
      statusToSave = 'waiting-approval';
      alert("Tugas dikirim untuk menunggu persetujuan.");
    }

    try {
      const updatePayload = { status: statusToSave };
      
      if (statusToSave === 'done') {
        updatePayload.completed_at = getNowStr();
        updatePayload.approved_by = currentUser.id; 
      } else if (statusToSave !== 'waiting-approval') {
        updatePayload.completed_at = null;
        updatePayload.approved_by = null;
      }

      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        loadTasksFromDB();
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...selectedTask, ...updatePayload });
        }

        if (String(task.assignedBy) !== String(currentUser.id)) {
           await supabase.from('notifications').insert([{
              userId: task.assignedBy,
              type: 'system',
              message: `📝 ${currentUser.name} mengubah status tugas "${task.title}" menjadi ${newStatus.toUpperCase()}`,
              read_status: false,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              taskId: taskId
           }]);
        }
      } else {
        alert("Gagal mengupdate database.");
      }
    } catch (error) {
      console.error(error);
    }
  };

  const [taskFormType, setTaskFormType] = useState('regular');
  const [taskAssignMode, setTaskAssignMode] = useState('personal'); // 'personal' | 'delegate'
  const [cleaningPhotos, setCleaningPhotos] = useState([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  
  // STATE KANBAN & ANIMASI
  const [expandedTaskDates, setExpandedTaskDates] = useState({});
  const [movingTaskId, setMovingTaskId] = useState(null);

  // FUNGSI AUTO-COLLAPSE SIDEBAR SAAT BUKA DETAIL
  const handleOpenTaskDetail = (task) => {
    setSelectedTask(task);
    setIsChatOpen(false); // PASTIKAN BARIS INI ADA: Tutup chat saat buka tugas baru
    setIsEditingDesc(false);
    setEditingMsgId(null);
    if (window.innerWidth >= 768) setIsSidebarOpen(false); // Otomatis tutup sidebar di Laptop/PC
  };

  // FUNGSI OTOMATIS BUKA SIDEBAR KEMBALI SAAT TUTUP DETAIL
  const handleCloseTaskDetail = () => {
    setSelectedTask(null);
    setIsChatOpen(false);
    setIsEditingDesc(false);
    if (window.innerWidth >= 768) setIsSidebarOpen(true); // Buka kembali sidebar di Laptop/PC
  };

  // FUNGSI DRAG & DROP KANBAN TASK
  const handleDropTask = async (e, targetStatus, targetDateKey) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    setMovingTaskId(null);
    if (!taskId) return;

    const task = tasks.find(t => String(t.id) === String(taskId));
    if (!task) return;
    if (task.status === targetStatus && task.dueDate?.startsWith(targetDateKey)) return; // Tidak ada perubahan

    if (targetStatus === 'done' && sysConfig.strictMode && (!task.attachments || task.attachments.length === 0)) {
       return alert("MODE DISIPLIN AKTIF: Anda wajib melampirkan minimal 1 bukti (foto/dokumen) sebelum menyelesaikan tugas ini! Silakan klik tugas untuk melampirkan.");
    }

    const assignees = getAssigneesArray(task.assignedTo);
    const isSelfTask = assignees.length === 1 && String(assignees[0]) === String(currentUser.id) && String(task.assignedBy) === String(currentUser.id);
    
    let finalStatus = targetStatus;
    if (targetStatus === 'done' && currentUser.role === 'staff' && !isSelfTask) {
       finalStatus = 'waiting-approval';
       alert("Pekerjaan digeser ke Selesai. Menunggu persetujuan (Approval) Atasan.");
    }

    // Ganti Tanggal jika dipindah ke Accordion hari lain
    let newDueDate = task.dueDate;
    if (targetDateKey !== 'Tanpa Tanggal' && !task.dueDate?.startsWith(targetDateKey)) {
       const oldTime = task.dueDate ? task.dueDate.substring(11) : '23:59:00';
       newDueDate = `${targetDateKey}T${oldTime}`;
    }

    // Optimistic Update (Ubah di layar dulu agar cepat)
    setTasks(tasks.map(t => String(t.id) === String(taskId) ? { ...t, status: finalStatus, dueDate: newDueDate } : t));

    try {
      const updatePayload = { status: finalStatus, dueDate: newDueDate };
      if (finalStatus === 'done') {
        updatePayload.completed_at = getNowStr();
        updatePayload.approved_by = currentUser.id;
      } else if (finalStatus !== 'waiting-approval') {
        updatePayload.completed_at = null;
        updatePayload.approved_by = null;
      }
      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        // NOTIFIKASI DRAG & DROP
        if (String(task.assignedBy) !== String(currentUser.id)) {
           await supabase.from('notifications').insert([{
              userId: task.assignedBy,
              type: 'system',
              message: `📝 ${currentUser.name} memindahkan tugas "${task.title}" menjadi ${finalStatus.toUpperCase()}`,
              read_status: false,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              taskId: taskId
           }]);
        }
      } else {
        loadTasksFromDB(); // Rollback jika error
      }
    } catch (error) { loadTasksFromDB(); }
  };

  const handleOpenTaskModal = (formType, assignMode = 'personal') => {
    try {
      setTaskFormType(formType);
      setTaskAssignMode(assignMode);
      setCleaningPhotos([]); // Bersihkan sisa lampiran sebelumnya
      
      // Keamanan ekstra untuk memastikan ID User terbaca
      const safeAssignees = (assignMode === 'personal' && currentUser?.id) ? [currentUser.id] : [];
      
      setNewTask({ 
        title: '', 
        description: '', 
        assignedTo: safeAssignees, 
        priority: 'medium', 
        dueDate: '',
        projectCode: '',
        taskCode: ''
      });
      
      // Eksekusi pembukaan modal
      setIsModalOpen(true);
    } catch (error) {
      console.error("[ERROR] Gagal membuka formulir tugas:", error);
      alert("Terjadi kesalahan sistem saat membuka formulir. Silakan refresh halaman.");
    }
  };

  const handleUploadCleaningPhoto = async (e) => {
    const files = Array.from(e.target.files);
    if (!files || files.length === 0) return;
    
    setIsUploadingPhoto(true);
    try {
      const uploadedPhotos = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop().toLowerCase();
        const isValid = file.type.startsWith('image/') || file.type === 'application/pdf' || ['jpg', 'jpeg', 'png', 'pdf'].includes(fileExt);

        if (!isValid) {
          alert(`File "${file.name}" ditolak. Hanya format JPG, PNG, atau PDF yang diizinkan.`);
          continue;
        }

        const fileName = `lampiran_${Date.now()}_${i}_${currentUser.id}.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage.from('task-attachments').upload(fileName, file);
        if (uploadError) throw uploadError;
        
        const { data: publicUrlData } = supabase.storage.from('task-attachments').getPublicUrl(fileName);
        
        uploadedPhotos.push({
          id: Date.now() + i, 
          name: file.name, 
          url: publicUrlData.publicUrl, 
          type: file.type, 
          uploaderId: currentUser.id
        });
      }

      if (uploadedPhotos.length > 0) {
        setCleaningPhotos(prev => [...prev, ...uploadedPhotos]);
      }
    } catch (err) {
      alert('Gagal upload lampiran: ' + err.message);
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleApproveTask = async (taskId, isApproved) => {
    const finalStatus = isApproved ? 'done' : 'in-progress';
    try {
      const updatePayload = { 
        status: finalStatus,
        completed_at: isApproved ? getNowStr() : null,
        approved_by: isApproved ? currentUser.id : null 
      };

      const { error } = await supabase.from('initial_tasks').update(updatePayload).eq('id', taskId);
      
      if (!error) {
        alert(isApproved ? "Berhasil di-approve!" : "Tugas dikembalikan untuk direvisi.");
        loadTasksFromDB();
        if (selectedTask && selectedTask.id === taskId) {
          setSelectedTask({ ...selectedTask, ...updatePayload });
        }

        const task = tasks.find(t => t.id === taskId);
        const assignees = getAssigneesArray(task.assignedTo);
        
        const notifsToInsert = assignees
           .filter(id => String(id) !== String(currentUser.id))
           .map(id => ({
              userId: id,
              type: 'system',
              message: isApproved ? `✅ Tugas "${task.title}" telah di-approve!` : `❌ Tugas "${task.title}" ditolak dan butuh direvisi.`,
              read_status: false,
              time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
              taskId: taskId
           }));

        if (notifsToInsert.length > 0) {
           await supabase.from('notifications').insert(notifsToInsert);
        }
      } else {
        alert("Gagal memproses: " + error.message);
      }
    } catch (error) {
      alert("Koneksi bermasalah.");
    }
  };

  const handleDeleteTask = async (taskId, taskTitle) => {
    if (currentUser.role !== 'admin' && !currentUser.tm_delete_tasks) return alert("Akses ditolak. Anda tidak memiliki hak untuk menghapus tugas.");
    if (!window.confirm(`PERINGATAN: Yakin ingin menghapus tugas "${taskTitle}"?`)) return;

    try {
      const { error } = await supabase.from('initial_tasks').delete().eq('id', taskId);
      if (!error) {
        alert("Tugas berhasil dihapus permanen!");
        setTasks(prevTasks => prevTasks.filter(t => t.id !== taskId));
        if (selectedTask && selectedTask.id === taskId) handleCloseTaskDetail();
      } else {
        alert("Gagal menghapus tugas: " + error.message);
      }
    } catch (err) {
      alert("Gagal terhubung ke database saat menghapus tugas.");
    }
  };

  const loadTasksFromDB = async () => {
    try {
      const { data, error } = await supabase
        .from('initial_tasks')
        .select('*')
        .order('id', { ascending: false });
        
      if (data) {
        setTasks(data);
      }
    } catch (error) {
      console.error("Gagal memuat data tugas:", error);
      setTasks([]);
    }
  };
  
  const fetchNotifications = async () => {
    if (!currentUser) return;
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('userId', currentUser.id)
        .order('id', { ascending: false });
        
      if (data) setNotifications(data.map(n => ({ ...n, read: Boolean(n.read_status) })));
    } catch (error) {
      console.error("Gagal menarik notifikasi:", error);
    }
  };

  useEffect(() => {
    if (!currentUser) return;

    loadTasksFromDB();
    fetchNotifications();

    const notifChannel = supabase
        .channel('realtime-notifs')
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
           fetchNotifications();

           if (String(payload.new.userId) === String(currentUser.id)) {
              const notifSound = new Audio('/Notif_suara.mp3');
              notifSound.play().catch(e => console.log("Suara standby"));

              if ("Notification" in window && Notification.permission === "granted") {
                 const notifTitle = payload.new.type === 'chat' ? "Pesan Baru" : "Tugas Baru";
                 new Notification(notifTitle, {
                    body: payload.new.message,
                    icon: '/Logo_apps.png', 
                    badge: '/Logo_apps.png',
                    vibrate: [200, 100, 200] 
                 });
              }
           }
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, () => fetchNotifications())
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notifications' }, () => fetchNotifications())
        .subscribe();

    const taskChannel = supabase
      .channel('realtime-tasks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'initial_tasks' }, () => {
         loadTasksFromDB();
      })
      .subscribe();

    // Pengingat Deadline Otomatis: 3x sehari (09:00, 13:00, 15:00) selama H-3 s/d H-0 + 2 jam sebelum deadline
    const runTaskDeadlineCheck = async () => {
      try {
        const { data: openTasks } = await supabase
          .from('initial_tasks')
          .select('id, title, assignedTo, status, dueDate')
          .neq('status', 'done')
          .neq('status', 'laporan-cleaning');

        if (!openTasks || openTasks.length === 0) return;

        const now = new Date();
        const nowMs = now.getTime();
        const pad = (n) => String(n).padStart(2, '0');
        const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        const h = now.getHours();
        const timeLabel = `${pad(h)}:${pad(now.getMinutes())}`;

        let activeSlot = null;
        if (h >= 15) activeSlot = '15';
        else if (h >= 13) activeSlot = '13';
        else if (h >= 9) activeSlot = '09';

        const storageKey = `syntegra_deadline_rem_${currentUser.id}`;
        let sentLog = {};
        try { sentLog = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { sentLog = {}; }

        const toInsert = [];
        openTasks.forEach(task => {
          if (!task.dueDate) return;
          const assignees = getAssigneesArray(task.assignedTo).map(String);
          if (!assignees.includes(String(currentUser.id))) return;

          const dueObj = new Date(task.dueDate);
          if (isNaN(dueObj.getTime())) return;

          const diffMs = dueObj.getTime() - nowMs;
          if (diffMs <= 0) return;

          const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
          const startDue = new Date(dueObj.getFullYear(), dueObj.getMonth(), dueObj.getDate()).getTime();
          const diffDays = Math.round((startDue - startToday) / (1000 * 60 * 60 * 24));

          if (diffMs <= 2 * 60 * 60 * 1000) {
            const urgentKey = `2h_${task.id}_${task.dueDate}`;
            if (!sentLog[urgentKey]) {
              const minsLeft = Math.max(1, Math.round(diffMs / 60000));
              const timeText = minsLeft >= 60 ? `${Math.floor(minsLeft / 60)} jam ${minsLeft % 60} menit` : `${minsLeft} menit`;
              toInsert.push({
                userId: currentUser.id,
                type: 'deadline',
                message: `🚨 URGENT DEADLINE (${timeText} lagi): Tugas "${task.title}" segera berakhir!`,
                read_status: false,
                time: timeLabel,
                taskId: task.id
              });
              sentLog[urgentKey] = true;
            }
          }

          if (activeSlot && diffDays >= 0 && diffDays <= 3) {
            const slotKey = `d_${todayKey}_${activeSlot}_${task.id}`;
            if (!sentLog[slotKey]) {
              const dayText = diffDays === 0 ? 'HARI INI' : `${diffDays} hari lagi`;
              toInsert.push({
                userId: currentUser.id,
                type: 'deadline',
                message: `⏰ Pengingat ${activeSlot}:00 — Tugas "${task.title}" mendekati deadline (${dayText})!`,
                read_status: false,
                time: timeLabel,
                taskId: task.id
              });
              sentLog[slotKey] = true;
            }
          }
        });

        if (toInsert.length > 0) {
          localStorage.setItem(storageKey, JSON.stringify(sentLog));
          await supabase.from('notifications').insert(toInsert);
          fetchNotifications();
        }
      } catch (e) {}
    };

    runTaskDeadlineCheck();

    const fallbackInterval = setInterval(() => {
      loadTasksFromDB();
      fetchNotifications();
    }, 5000);

    const deadlineInterval = setInterval(() => {
      runTaskDeadlineCheck();
    }, 60000);

    return () => {
      supabase.removeChannel(notifChannel);
      supabase.removeChannel(taskChannel);
      clearInterval(fallbackInterval);
      clearInterval(deadlineInterval);
    };
  }, [currentUser]);
  
  const [selectedTask, setSelectedTask] = useState(null);
  const [newComment, setNewComment] = useState(''); 
  const [newTask, setNewTask] = useState({ title: '', description: '', assignedTo: [], priority: 'medium', dueDate: '', projectCode: '', taskCode: '' });
  
  // STATE BARU: UI Modal & Fitur Interaktif
  const [isChatOpen, setIsChatOpen] = useState(false); // Toggle Split View
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editDescText, setEditDescText] = useState('');
  const [editingMsgId, setEditingMsgId] = useState(null);
  const [editMsgText, setEditMsgText] = useState('');
  const [isExtending, setIsExtending] = useState(false);
  const [extendForm, setExtendForm] = useState({ date: '', reason: '' });

  // Reset state saat modal dibuka/tutup
  useEffect(() => {
    setIsChatOpen(false);
    setIsEditingDesc(false);
    setEditingMsgId(null);
    setIsExtending(false);
    setExtendForm({ date: '', reason: '' });
  }, [selectedTask?.id]);

  // --- FITUR SMART AUTO-NUMBERING, BULLET & FORMAT TEKS KETERANGAN TUGAS ---
  const handleSmartDescKeyDown = (e, currentValue, setValue) => {
    const el = e.target;
    const value = String(currentValue || '');
    const start = el.selectionStart;
    const end = el.selectionEnd;

    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const nextNewline = value.indexOf('\n', end);
    const lineEnd = nextNewline === -1 ? value.length : nextNewline;
    const lineBeforeCursor = value.slice(lineStart, start);
    const fullCurrentLine = value.slice(lineStart, lineEnd);

    // 1. Ketik "-" atau "*" di awal baris lalu Spasi -> otomatis jadi bullet "• "
    if (e.key === ' ' && start === end) {
      const bulletTrigger = lineBeforeCursor.match(/^(\s*)[-*]$/);
      if (bulletTrigger) {
        e.preventDefault();
        const indent = bulletTrigger[1];
        const nextVal = value.slice(0, lineStart) + `${indent}• ` + value.slice(end);
        const nextCursor = lineStart + indent.length + 2;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }
    }

    // 2. Tombol Tab / Shift+Tab untuk indentasi sub-poin tanpa pindah fokus
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const matchSpaces = fullCurrentLine.match(/^ {1,3}/);
        if (matchSpaces) {
          const removeLen = matchSpaces[0].length;
          const nextVal = value.slice(0, lineStart) + fullCurrentLine.slice(removeLen) + value.slice(lineEnd);
          const nextCursor = Math.max(lineStart, start - removeLen);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
          });
        }
      } else {
        const nextVal = value.slice(0, lineStart) + '   ' + value.slice(lineStart);
        const nextCursor = start + 3;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
      }
      return;
    }

    // 3. Tombol Enter: Auto-lanjutkan Numbering (1. -> 2.), Huruf (a. -> b.), atau Bullet (• -> •)
    if (e.key === 'Enter' && !e.shiftKey) {
      // A. Cek format angka: "1. "
      const numMatch = lineBeforeCursor.match(/^(\s*)(\d+)\.\s(.*)$/);
      if (numMatch) {
        e.preventDefault();
        const indent = numMatch[1];
        const num = Number(numMatch[2]);
        const isEmptyItem = fullCurrentLine.trim() === `${num}.`;

        if (isEmptyItem) {
          // Kosongkan baris list jika user menekan Enter tanpa isi teks
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const before = value.slice(0, start);
        const after = value.slice(end);
        const firstNl = after.indexOf('\n');
        const restOfLine = firstNl === -1 ? after : after.slice(0, firstNl);
        let belowText = firstNl === -1 ? '' : after.slice(firstNl + 1);

        // Auto-renumber nomor urut di bawahnya jika menyisipkan di tengah list
        if (belowText) {
          const belowLines = belowText.split('\n');
          let expected = num + 1;
          for (let i = 0; i < belowLines.length; i++) {
            const m = belowLines[i].match(/^(\s*)(\d+)\.(\s.*)$/);
            if (m && m[1] === indent && Number(m[2]) === expected) {
              belowLines[i] = `${m[1]}${expected + 1}.${m[3]}`;
              expected++;
            } else {
              break;
            }
          }
          belowText = '\n' + belowLines.join('\n');
        }

        const insertion = `\n${indent}${num + 1}. `;
        const nextVal = before + insertion + restOfLine.replace(/^\s+/, '') + belowText;
        const nextCursor = before.length + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }

      // B. Cek format huruf: "a. " atau "A. "
      const letterMatch = lineBeforeCursor.match(/^(\s*)([a-yA-Y])\.\s(.*)$/);
      if (letterMatch) {
        e.preventDefault();
        const indent = letterMatch[1];
        const letter = letterMatch[2];
        const isEmptyItem = fullCurrentLine.trim() === `${letter}.`;

        if (isEmptyItem) {
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const nextChar = String.fromCharCode(letter.charCodeAt(0) + 1);
        const insertion = `\n${indent}${nextChar}. `;
        const nextVal = value.slice(0, start) + insertion + value.slice(end).replace(/^ +/, '');
        const nextCursor = start + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }

      // C. Cek format bullet: "• ", "- ", atau "* "
      const bulletMatch = lineBeforeCursor.match(/^(\s*)(•|-|\*)\s(.*)$/);
      if (bulletMatch) {
        e.preventDefault();
        const indent = bulletMatch[1];
        const sym = bulletMatch[2];
        const isEmptyItem = fullCurrentLine.trim() === sym;

        if (isEmptyItem) {
          const nextVal = value.slice(0, lineStart) + value.slice(lineEnd);
          setValue(nextVal);
          requestAnimationFrame(() => {
            if (el) { el.selectionStart = lineStart; el.selectionEnd = lineStart; }
          });
          return;
        }

        const insertion = `\n${indent}• `;
        const nextVal = value.slice(0, start) + insertion + value.slice(end).replace(/^ +/, '');
        const nextCursor = start + insertion.length;
        setValue(nextVal);
        requestAnimationFrame(() => {
          if (el) { el.selectionStart = nextCursor; el.selectionEnd = nextCursor; }
        });
        return;
      }
    }
  };

  // Helper Tombol Cepat Mini Toolbar (Numbering, Bullet, Tebal)
  const applyDescFormatTool = (toolType, currentValue, setValue, textareaId) => {
    const el = document.getElementById(textareaId);
    const value = String(currentValue || '');
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;

    let nextVal = value;
    let nextCursor = end;

    if (toolType === 'bold') {
      const selected = value.slice(start, end) || 'teks tebal';
      nextVal = value.slice(0, start) + `**${selected}**` + value.slice(end);
      nextCursor = start + selected.length + 4;
    } else {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const nextNl = value.indexOf('\n', end);
      const lineEnd = nextNl === -1 ? value.length : nextNl;
      const selectedBlock = value.slice(lineStart, lineEnd);
      const lines = selectedBlock.split('\n');

      // Cek apakah baris sebelumnya sudah bernomor agar melanjutkan angka berikutnya
      let startNum = 1;
      if (toolType === 'number' && lineStart > 0) {
        const prevLineEnd = lineStart - 1;
        const prevLineStart = value.lastIndexOf('\n', prevLineEnd - 1) + 1;
        const prevLine = value.slice(prevLineStart, prevLineEnd);
        const prevMatch = prevLine.match(/^\s*(\d+)\.\s/);
        if (prevMatch) startNum = Number(prevMatch[1]) + 1;
      }

      const formattedLines = lines.map((line, idx) => {
        const cleaned = line.replace(/^\s*(?:\d+\.|[a-zA-Z]\.|•|-|\*)\s+/, '');
        return toolType === 'number' ? `${startNum + idx}. ${cleaned}` : `• ${cleaned}`;
      });

      const replacement = formattedLines.join('\n');
      nextVal = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
      nextCursor = lineStart + replacement.length;
    }

    setValue(nextVal);
    requestAnimationFrame(() => {
      const target = document.getElementById(textareaId);
      if (target) {
        target.focus();
        target.selectionStart = nextCursor;
        target.selectionEnd = nextCursor;
      }
    });
  };

  // Komponen Mini Toolbar di Atas Textarea
  const renderDescToolbar = (currentValue, setValue, textareaId) => (
    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-2 py-1.5 bg-slate-100 border border-slate-200 rounded-xl">
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => applyDescFormatTool('number', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Format Numbering Otomatis (atau ketik 1. lalu Spasi)"
        >
          1. Numbering
        </button>
        <button
          type="button"
          onClick={() => applyDescFormatTool('bullet', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-700 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Format Bullet (atau ketik - lalu Spasi)"
        >
          • Bullet
        </button>
        <button
          type="button"
          onClick={() => applyDescFormatTool('bold', currentValue, setValue, textareaId)}
          className="px-2 py-1 bg-white hover:bg-blue-50 text-slate-800 hover:text-blue-700 border border-slate-200 rounded-lg text-[10px] font-black transition-colors"
          title="Tebalkan Teks (**teks**)"
        >
          B
        </button>
      </div>
    </div>
  );

  // Renderer Tampilan Keterangan Tugas & PDF (Rapi dengan Hanging Indent + Support Bold)
  const renderFormattedDescription = (rawText, emptyFallback = 'Tidak ada deskripsi tambahan.', isPdf = false) => {
    if (!rawText || !String(rawText).trim()) {
      return <span className="text-slate-400 italic">{emptyFallback}</span>;
    }

    const renderInlineBold = (str) => {
      const parts = String(str).split(/(\*\*[^*]+\*\*)/g);
      return parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
          <strong key={i} className="font-black text-slate-900">{part.slice(2, -2)}</strong>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      );
    };

    const lines = String(rawText).split('\n');
    return (
      <div className={isPdf ? 'space-y-0.5 leading-relaxed' : 'space-y-1 leading-relaxed'}>
        {lines.map((line, idx) => {
          if (!line.trim()) {
            return <div key={idx} className={isPdf ? 'h-1.5' : 'h-2'} />;
          }

          // Numbered list: 1. ...
          const numMatch = line.match(/^(\s*)(\d+\.)\s+(.*)$/);
          if (numMatch) {
            const indentPx = Math.min(Math.floor(numMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-black text-slate-900 shrink-0 min-w-[18px]">{numMatch[2]}</span>
                <span className="flex-1 break-words">{renderInlineBold(numMatch[3])}</span>
              </div>
            );
          }

          // Lettered list: a. ...
          const letterMatch = line.match(/^(\s*)([a-zA-Z]\.)\s+(.*)$/);
          if (letterMatch) {
            const indentPx = Math.min(Math.floor(letterMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-bold text-slate-800 shrink-0 min-w-[16px]">{letterMatch[2]}</span>
                <span className="flex-1 break-words">{renderInlineBold(letterMatch[3])}</span>
              </div>
            );
          }

          // Bulleted list: • / - / *
          const bulletMatch = line.match(/^(\s*)(?:•|-|\*)\s+(.*)$/);
          if (bulletMatch) {
            const indentPx = Math.min(Math.floor(bulletMatch[1].length / 2), 4) * 14;
            return (
              <div key={idx} className="flex items-start gap-1.5" style={{ paddingLeft: `${indentPx}px` }}>
                <span className="font-black text-slate-800 shrink-0 min-w-[12px]">•</span>
                <span className="flex-1 break-words">{renderInlineBold(bulletMatch[2])}</span>
              </div>
            );
          }

          return (
            <p key={idx} className="break-words">
              {renderInlineBold(line)}
            </p>
          );
        })}
      </div>
    );
  };

  // FUNGSI UPDATE KETERANGAN TUGAS
  const handleSaveDescription = async () => {
    if (!selectedTask || !editDescText.trim()) return;
    try {
      const { error } = await supabase.from('initial_tasks').update({ description: editDescText }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, description: editDescText };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
        setIsEditingDesc(false);
      }
    } catch (err) { alert("Gagal update keterangan."); }
  };

  // FUNGSI PENGAJUAN PERPANJANGAN WAKTU (DEADLINE)
  const handleExtendDeadline = async (e) => {
    e.preventDefault();
    if (!extendForm.date || !extendForm.reason.trim()) return alert('Pilih tanggal baru dan isi alasan perpanjangan!');

    const newDueDate = getLocalTimeWithOffset(new Date(extendForm.date));
    const reasonText = extendForm.reason.trim();
    
    try {
       const { error } = await supabase.from('initial_tasks').update({ dueDate: newDueDate }).eq('id', selectedTask.id);
       if (!error) {
          // Buat Log Sistem di Komentar (Chat) agar semua orang tahu
          const logMsg = {
            id: Date.now(),
            userId: currentUser?.id,
            text: `🕒 [PENGAJUAN PERPANJANGAN WAKTU]\nDeadline tugas diubah menjadi: ${formatDateTime(newDueDate)}\nAlasan Pengajuan: "${reasonText}"`,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            isSystem: true
          };

          const currentComments = Array.isArray(selectedTask.comments) ? selectedTask.comments : [];
          const updatedCommentsArray = [...currentComments, logMsg];
          
          await supabase.from('initial_tasks').update({ comments: updatedCommentsArray }).eq('id', selectedTask.id);
          
          // Update State Lokal
          const updatedTask = { ...selectedTask, dueDate: newDueDate, comments: updatedCommentsArray };
          setSelectedTask(updatedTask);
          setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
          
          setIsExtending(false);
          setExtendForm({ date: '', reason: '' });
          alert('Berhasil! Tenggat waktu telah diperpanjang dan riwayatnya telah dicatat di kolom Chat.');

          // Broadcast Notif ke pembuat tugas (jika yang mengubah bukan yang buat)
          if (String(selectedTask.assignedBy) !== String(currentUser.id)) {
             await supabase.from('notifications').insert([{
                userId: selectedTask.assignedBy,
                type: 'system',
                message: `🕒 ${currentUser.name} memperpanjang deadline tugas "${selectedTask.title}".`,
                read_status: false,
                time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
                taskId: selectedTask.id
             }]);
          }
       } else {
         alert("Gagal memperpanjang deadline: " + error.message);
       }
    } catch (err) {
       alert("Gagal terhubung ke database server.");
    }
  };

  // FUNGSI HAPUS PESAN
  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm("Yakin ingin menghapus pesan ini?")) return;
    try {
      const newComments = selectedTask.comments.filter(c => c.id !== msgId);
      const { error } = await supabase.from('initial_tasks').update({ comments: newComments }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, comments: newComments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
      }
    } catch (err) { alert("Gagal menghapus pesan."); }
  };

  // FUNGSI EDIT PESAN
  const handleSaveEditMessage = async (msgId) => {
    if (!editMsgText.trim()) return;
    try {
      const newComments = selectedTask.comments.map(c => c.id === msgId ? { ...c, text: editMsgText, isEdited: true } : c);
      const { error } = await supabase.from('initial_tasks').update({ comments: newComments }).eq('id', selectedTask.id);
      if (!error) {
        const updatedTask = { ...selectedTask, comments: newComments };
        setSelectedTask(updatedTask);
        setTasks(tasks.map(t => t.id === selectedTask.id ? updatedTask : t));
        setEditingMsgId(null);
      }
    } catch (err) { alert("Gagal mengedit pesan."); }
  };
  const [newUser, setNewUser] = useState({ nik: '', password: '', name: '', role: 'staff', division: '', position: '' });
  const [showMobileChat, setShowMobileChat] = useState(false);

  useEffect(() => {
    setShowMobileChat(false);
  }, [selectedTask]);

  const chatEndRef = useRef(null);

  useEffect(() => {
    const activeSession = localStorage.getItem('syntegra_user_session');
    if (activeSession) {
      setCurrentUser(JSON.parse(activeSession)); 
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (selectedTask) setNotifications(prev => prev.filter(n => n.taskId !== selectedTask.id));
  }, [selectedTask]);

  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => setIsMobile(window.innerWidth < 768);
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data, error } = await supabase.from('settings').select('*').eq('id', 1).single();
        if (data) {
          const mappedSettings = { 
            brandName: data.brand_name, 
            autoEmail: data.auto_email, 
            maintenanceMode: data.maintenance_mode,
            maxUploadSize: data.max_upload_size,
            sessionTimeout: data.session_timeout,
            strictMode: data.strict_mode,
            projectCodes: data.project_codes || '',
            taskCodes: data.task_codes || ''
          };
          setSysConfig(mappedSettings);
          setConfigForm(mappedSettings); 
        }
        const { data: supRows, error: supErr } = await supabase
          .from('hrd_settings')
          .select('id, setting_data')
          .eq('setting_type', 'MANAGER_SUPERVISORS')
          .order('id', { ascending: false })
          .limit(1);

        if (!supErr && supRows && supRows.length > 0 && supRows[0].setting_data != null) {
          let parsedSup = supRows[0].setting_data;
          if (typeof parsedSup === 'string') {
            try { parsedSup = JSON.parse(parsedSup); } catch { parsedSup = null; }
          }
          if (parsedSup && typeof parsedSup === 'object') {
            setManagerSupervisors(parsedSup);
            localStorage.setItem('syntegra_manager_supervisors', JSON.stringify(parsedSup));
          }
        }
      } catch (error) {
        console.error("Gagal menarik pengaturan sistem", error);
      }
    };
    fetchSettings();
  }, []);

  useEffect(() => {
    if (chatEndRef.current) {
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 150); // Jeda agar scroll tidak nyangkut di atas
    }
  }, [selectedTask?.comments, selectedTask?.id, isChatOpen]);

  useEffect(() => {
        const fetchInitialGlobalData = async () => {
          try {
            // Hapus pembatasan agar riwayat nama orang resign tetap aman di tugas lama
            const { data, error } = await supabase.from('initial_users').select('*');
            if (data) {
              const processedUsers = data.map(u => {
                const nameParts = (u.name || 'User').trim().split(/\s+/);
                const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
                // Deteksi otomatis jika karyawan Resign / Nonaktif dari HRD
                const isResign = (u.status || '').toLowerCase() === 'resign' || (u.status || '').toLowerCase() === 'nonaktif' || u.can_access_task === false;
                return { ...u, avatar: initials, isResign };
              });
              setUsers(processedUsers);
            }
          } catch (error) {
            console.error('Gagal mengambil data users:', error);
          }
        };
        fetchInitialGlobalData();
      }, []);

  useEffect(() => {
    const fetchDivisions = async () => {
      try {
        const { data, error } = await supabase.from('initial_divisions').select('*');
        if (data) {
          // Gunakan .startsWith agar semua yang berawalan [DEPT_ONLY] disembunyikan
          const validDivs = data.filter(d => !d.name.startsWith('[DEPT_ONLY]')); 
          setDivisions(validDivs);

          // Kumpulkan semua nama departemen unik
          const depts = [...new Set(data.filter(d => d.name !== '[DEPT_ONLY]' && d.name).map(d => d.department_name || 'Tanpa Departemen'))];
          setDepartments(depts);
        }
      } catch (error) {
        console.error("Gagal ambil divisi:", error);
      }
    };
    fetchDivisions();
  }, []);

  // --- FUNGSI PEMBANTU DEPARTEMEN ---
  const getDepartment = (divName) => {
     if (!divName) return 'Tanpa Departemen';
     const div = divisions.find(d => d.name === divName);
     return div ? (div.department_name || 'Tanpa Departemen') : 'Tanpa Departemen'; 
  };

  // --- FUNGSI DRAG & DROP PENGGUNA (SATUAN & MASSAL) ---
  const handleDropUser = async (e, targetDept) => {
    e.preventDefault();
    const draggedUserId = e.dataTransfer.getData('userId');
    if (!draggedUserId) return;

    // Tentukan siapa saja yang mau dipindah (Jika yang ditarik ada di dalam checkbox terpilih, pindahkan semua yang dicentang!)
    let usersToMove = [];
    if (selectedUsers.includes(Number(draggedUserId)) || selectedUsers.includes(String(draggedUserId))) {
       usersToMove = users.filter(u => selectedUsers.includes(u.id) || selectedUsers.includes(String(u.id)));
    } else {
       usersToMove = users.filter(u => String(u.id) === String(draggedUserId));
    }

    // Filter: Hanya proses karyawan yang departemen asalnya berbeda dengan departemen target
    usersToMove = usersToMove.filter(u => getDepartment(u.division) !== targetDept);
    if (usersToMove.length === 0) return;

    // Cari divisi pertama yang ada di departemen target untuk dijadikan default sementara
    const targetDivisions = divisions.filter(d => d.department_name === targetDept && !d.name.startsWith('[DEPT_ONLY]'));
    const defaultDiv = targetDivisions.length > 0 ? targetDivisions[0].name : '';

    if (!defaultDiv) {
       alert(`Departemen ${targetDept} belum memiliki divisi aktif. Buat divisi terlebih dahulu.`);
       return;
    }

    const isBulkMode = usersToMove.length > 1;
    if (isBulkMode) {
       if (!window.confirm(`Mutasi Massal: Pindahkan ${usersToMove.length} karyawan terpilih ke Departemen ${targetDept} (Divisi Default: ${defaultDiv})?`)) return;
    }

    try {
      const userIds = usersToMove.map(u => u.id);
      const userNiks = usersToMove.map(u => u.nik).filter(Boolean);

      // Update Database Task Management
      const { error } = await supabase.from('initial_users').update({ division: defaultDiv }).in('id', userIds);
      
      if (!error) {
        // Update State Lokal
        setUsers(users.map(u => userIds.includes(u.id) ? { ...u, division: defaultDiv } : u));
        
        // Sinkronisasi Massal ke HRIS Induk
        if (userNiks.length > 0) {
           await supabase.from('candidates').update({ bidang_jasa: defaultDiv }).in('nik_karyawan', userNiks);
        }
        
        setSelectedUsers([]); // Bersihkan centang setelah berhasil

        if (isBulkMode) {
           alert(`${usersToMove.length} karyawan berhasil dimutasi ke departemen ${targetDept}. Jika ada spesialisasi divisi, silakan edit manual satu per satu.`);
        } else {
           // Jika hanya 1 orang, buka otomatis Modal Edit agar Admin bisa langsung menyesuaikan Divisi aslinya
           setEditingUser({ ...usersToMove[0], division: defaultDiv, department: targetDept });
           setIsEditUserModalOpen(true);
        }
      }
    } catch (err) {}
  };

  // --- FUNGSI MENCARI DATA USER & TUGAS ---
  const getAssigneesArray = (assignedTo) => {
    if (!assignedTo) return [];
    if (typeof assignedTo === 'string') {
      try { return JSON.parse(assignedTo).map(Number); } catch (e) { return [Number(assignedTo)]; }
    }
    return Array.isArray(assignedTo) ? assignedTo.map(Number) : [Number(assignedTo)];
  };

  const getUserName = (id) => users.find(u => String(u.id) === String(id))?.name || 'Unknown';
  const getAvatar = (id) => users.find(u => String(u.id) === String(id))?.avatar || '??';
  const getAssigneesNames = (assignedTo) => getAssigneesArray(assignedTo).map(id => getUserName(id)).filter(name => name !== 'Unknown').join(', ') || 'Belum Ada';

  // State untuk memisahkan tab "Tugas Saya" dan "Monitoring Delegasi" di halaman Tugas
  const [taskViewMode, setTaskViewMode] = useState('my_tasks'); // 'my_tasks' | 'monitoring'

  // Fungsi Validasi: Hanya bernilai TRUE jika tugas benar-benar dikerjakan oleh targetUserId
  // Jika targetUserId adalah pemberi tugas (assignedBy) kepada orang lain, maka bernilai FALSE (Hanya Monitoring)
  const isTaskForUser = (task, targetUserId) => {
    if (!task || !targetUserId) return false;
    const assignees = getAssigneesArray(task.assignedTo).map(String);
    const uid = String(targetUserId);
    const creatorId = String(task.assignedBy);

    // 1. User harus terdaftar di dalam assignedTo
    if (!assignees.includes(uid)) return false;

    // 2. Jika user adalah pembuat tugas (assignedBy), tapi tugas ini diberikan ke orang lain juga,
    // maka user tersebut berstatus Pemberi Tugas (Monitoring), bukan pemilik beban tugas.
    const hasOtherAssignees = assignees.some(id => id !== uid);
    if (creatorId === uid && hasOtherAssignees) return false;

    return true;
  };
  
  const handleLogout = () => {
    localStorage.removeItem('syntegra_user_session');
    localStorage.removeItem('isAuthenticated');
    setCurrentUser(null);
    navigate('/login');
  };

  const navigateTo = (tab, customAction = null) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
    handleCloseTaskDetail(); 
    if (customAction) customAction();
  };

  const handleReadNotification = async (notif) => {
    setNotifications(prev => prev.filter(n => n.id !== notif.id));
    try { 
      await supabase
        .from('notifications')
        .delete()
        .eq('id', notif.id); 
    } catch (err) {
      console.error("Gagal menghapus notifikasi:", err);
    }
    if (notif.taskId) {
      const task = tasks.find(t => t.id === notif.taskId);
      if (task) {
        setSelectedTask(task);
        setIsNotifOpen(false); 
        if (notif.type === 'chat') {
          navigateTo('chat');       
          setShowMobileChat(true);  
        } else {
          navigateTo('tasks');      
        }
      }
    }
  };

  const handleReadAllNotifs = async () => {
    setNotifications([]);
    try { 
      await supabase
        .from('notifications')
        .delete()
        .eq('userId', currentUser.id); 
    } catch (err) {
      console.error("Gagal membersihkan semua notifikasi:", err);
    }
    setIsNotifOpen(false);
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    let taskData = {};
    let assignedUserIds = [];

    if (taskFormType === 'cleaning') {
      if (cleaningPhotos.length === 0) {
        setIsSubmitting(false);
        return alert("Mohon lampirkan minimal 1 foto laporan hasil kerja!");
      }
      taskData = {
        title: newTask.title,
        description: newTask.description,
        assignedTo: [currentUser.id], 
        assignedBy: currentUser.id,
        priority: 'low',
        dueDate: getNowStr(), 
        completed_at: getNowStr(), 
        status: 'laporan-cleaning', 
        comments: [],
        attachments: cleaningPhotos
      };
    } 
    else if (taskFormType === 'ticketing') {
      const itUsers = users.filter(u => !u.isResign && (u.role === 'admin' || (u.division && u.division.toLowerCase() === 'it'))).map(u => u.id);
      
      if (itUsers.length === 0) {
        setIsSubmitting(false);
        return alert("Maaf, belum ada akun Tim IT yang menerima tiket.");
      }

      assignedUserIds = itUsers;

      taskData = {
        title: `[TIKET IT] ${newTask.title}`,
        description: newTask.description,
        assignedTo: assignedUserIds,
        assignedBy: currentUser.id,
        priority: newTask.priority,
        dueDate: getNowStr(),
        status: 'pending', 
        comments: [],
        attachments: cleaningPhotos
      };
    }
    else {
      assignedUserIds = (taskAssignMode === 'personal') ? [currentUser.id] : newTask.assignedTo;
      if (taskAssignMode === 'delegate' && assignedUserIds.length === 0) {
         setIsSubmitting(false);
         return alert("Pilih minimal satu anggota atau tim untuk didelegasikan!");
      }
      const prefixTitle = (newTask.projectCode || newTask.taskCode) ? `[${newTask.projectCode || '-'}] [${newTask.taskCode || '-'}] ` : '';
      const prefixDesc = (newTask.projectCode || newTask.taskCode) ? `📌 KODE PROJECT: ${newTask.projectCode || '-'}\n📌 KODE TUGAS: ${newTask.taskCode || '-'}\n\n` : '';

      taskData = {
        title: prefixTitle + newTask.title,
        description: prefixDesc + newTask.description,
        assignedTo: assignedUserIds,
        assignedBy: currentUser.id,
        priority: newTask.priority,
        dueDate: newTask.dueDate ? getLocalTimeWithOffset(new Date(newTask.dueDate)) : null, 
        status: 'pending',
        comments: [],
        attachments: cleaningPhotos
      };
    }

    try {
      const { data: newTasks, error } = await supabase.from('initial_tasks').insert([taskData]).select();
      if (!error && newTasks && newTasks.length > 0) {
        setIsModalOpen(false);
        setNewTask({ title: '', description: '', assignedTo: [], priority: 'medium', dueDate: '' });
        setCleaningPhotos([]); 
        setTaskFormType('regular'); 
        loadTasksFromDB();

        if (taskFormType !== 'cleaning') {
          const insertedTask = newTasks[0];
          const notifsToInsert = assignedUserIds.filter(id => String(id) !== String(currentUser.id)).map(id => ({
            userId: id, type: 'task', message: taskFormType === 'ticketing' ? `🚨 Tiket IT Baru: "${insertedTask.title}"` : `Tugas Baru: "${insertedTask.title}"`, read_status: false,
            time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }), taskId: insertedTask.id
          }));
          if (notifsToInsert.length > 0) {
             await supabase.from('notifications').insert(notifsToInsert);
          }
          
          if (taskFormType === 'ticketing') alert("Tiket IT berhasil dikirim. Tim akan segera mengecek!");
        } else {
          alert("Laporan Cleaning berhasil dikirim!");
        }
      } else {
        alert("Gagal menyimpan: " + error?.message);
      }
    } catch (error) {
      alert("Error gagal terhubung ke server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- FUNGSI TREE DEPARTEMEN & DIVISI ---
  const toggleDept = (dept) => setExpandedDepts(prev => ({...prev, [dept]: !prev[dept]}));

  const handleAddDepartment = async () => {
    if(!newDeptName.trim()) return;
    try {
      // Buat nama bayangan menjadi unik dengan menyisipkan nama departemennya
      const uniqueDummyName = `[DEPT_ONLY] - ${newDeptName.trim()}`;
      
      const { error } = await supabase.from('initial_divisions').insert([{ name: uniqueDummyName, department_name: newDeptName.trim() }]);
      if (!error) {
        setDepartments(prev => [...new Set([...prev, newDeptName.trim()])]);
        setExpandedDepts(prev => ({...prev, [newDeptName.trim()]: true}));
        setNewDeptName('');
      } else {
        alert("Gagal menambah departemen. Pastikan nama departemen tidak duplikat.");
      }
    } catch (err) {}
  };

  const handleAddDivision = async () => {
    if(!newDivName.trim()) return;
    try {
      const { error } = await supabase.from('initial_divisions').insert([{ name: newDivName.trim(), department_name: selectedDeptForDiv }]);
      if (!error) {
        setDivisions([...divisions, { name: newDivName.trim(), department_name: selectedDeptForDiv }]);
        setExpandedDepts(prev => ({...prev, [selectedDeptForDiv]: true}));
        setNewDivName('');
      } else alert("Gagal menambah divisi.");
    } catch (error) {}
  };

  const handleDeleteDivision = async (divName) => {
    if(!window.confirm(`Hapus divisi ${divName}?`)) return;
    try {
      const { error } = await supabase.from('initial_divisions').delete().eq('name', divName);
      if (!error) setDivisions(divisions.filter(d => d.name !== divName));
    } catch (error) {}
  };

  // --- FUNGSI DRAG AND DROP ---
  const handleDragStart = (e, divName, sourceDept) => {
    e.dataTransfer.setData('divName', divName);
    e.dataTransfer.setData('sourceDept', sourceDept);
  };

  const handleDrop = async (e, targetDept) => {
    e.preventDefault();
    const divName = e.dataTransfer.getData('divName');
    const sourceDept = e.dataTransfer.getData('sourceDept');
    
    if (sourceDept === targetDept || !divName) return; // Tidak ada perubahan

    setMovingDivName(divName); // Tampilkan animasi loading
    
    try {
      const { error } = await supabase.from('initial_divisions').update({ department_name: targetDept }).eq('name', divName);
      if (!error) {
        // Update state lokal tanpa refresh layar utuh
        setDivisions(divisions.map(d => d.name === divName ? { ...d, department_name: targetDept } : d));
        setExpandedDepts(prev => ({...prev, [targetDept]: true})); // Buka folder target otomatis
      } else alert("Gagal memindahkan divisi.");
    } catch (err) {
    } finally {
      setMovingDivName(null); // Matikan loading
    }
  };

  const handleDragOver = (e) => e.preventDefault(); // Wajib agar onDrop bisa berjalan

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const isExist = users.some(u => u.nik === newUser.nik.trim() || u.name.toLowerCase() === newUser.name.trim().toLowerCase());
    if (isExist) return alert(`Pendaftaran Dibatalkan!\nNIK atau Nama Karyawan "${newUser.name}" sudah terdaftar.`);

    try {
      const nameParts = (newUser.name || 'User').trim().split(/\s+/);
      const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
      const userToInsert = { 
        ...newUser, 
        avatar: initials,
        tm_access_all_tasks: newUser.tm_access_all_tasks || false,
        tm_delete_tasks: newUser.tm_delete_tasks || false,
        tm_helpdesk_viewer: newUser.tm_helpdesk_viewer || false,
        tm_monitor_division: newUser.tm_monitor_division || false,
        tm_print_reports: newUser.tm_print_reports || false,
        tm_manage_system: newUser.tm_manage_system || false,
        tm_assign_tasks: newUser.tm_assign_tasks || false,
        tm_view_executive_summary: newUser.tm_view_executive_summary || false,
      };
      const { data, error } = await supabase.from('initial_users').insert([userToInsert]).select();
      
      if (!error && data) {
        setUsers([...users, data[0]]);
        setIsUserModalOpen(false);
        setNewUser({ nik: '', password: '', name: '', role: 'staff', division: '', position: '' });
        alert('Pengguna baru berhasil ditambahkan!');
      } else {
        alert('Gagal: ' + error?.message);
      }
    } catch (err) { alert('Gagal terhubung ke database.'); }
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    try {
      const nameParts = (editingUser.name || 'User').trim().split(/\s+/);
      const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();
      const userToUpdate = { 
        name: editingUser.name, role: editingUser.role, division: editingUser.division, 
        position: editingUser.position, crossDivision: editingUser.crossDivision,
        accessible_divisions: editingUser.accessible_divisions,
        avatar: initials,
        cleaningAccess: editingUser.cleaningAccess,
        tm_access_all_tasks: editingUser.tm_access_all_tasks || false,
        tm_delete_tasks: editingUser.tm_delete_tasks || false,
        tm_helpdesk_viewer: editingUser.tm_helpdesk_viewer || false,
        tm_monitor_division: editingUser.tm_monitor_division || false,
        tm_print_reports: editingUser.tm_print_reports || false,
        tm_manage_system: editingUser.tm_manage_system || false,
        tm_assign_tasks: editingUser.tm_assign_tasks || false,
        tm_view_executive_summary: editingUser.tm_view_executive_summary || false,
      };

      // 1. Update ke database Task Management
      const { error } = await supabase.from('initial_users').update(userToUpdate).eq('id', editingUser.id);
      
      if (!error) {
        // 2. SINKRONISASI 2 ARAH: Update juga ke database HRIS Induk jika punya NIK
        if (editingUser.nik) {
           await supabase.from('candidates').update({
              nama_lengkap: editingUser.name,
              level_jabatan: editingUser.role,
              bidang_jasa: editingUser.division,
              posisi_jabatan: editingUser.position
           }).eq('nik_karyawan', editingUser.nik);
        }

        setUsers(users.map(u => u.id === editingUser.id ? { ...editingUser, avatar: initials } : u));
        setIsEditUserModalOpen(false);
        alert('Perubahan data berhasil disimpan dan otomatis disinkronkan ke HRIS!');
      } else {
        alert('Gagal mengupdate: ' + error.message);
      }
    } catch (err) { alert('Gagal terhubung ke server database.'); }
  }; 

  const handleDeleteUser = async (userId) => {
    if(window.confirm('Cabut hak akses karyawan ini dari Task Management? \n\n(Data inti HRIS tetap aman, ia hanya disembunyikan dari modul ini)')) {
      try {
        // Ganti delete() menjadi update() can_access_task ke false
        const { error } = await supabase.from('initial_users').update({ can_access_task: false }).eq('id', userId);
        if (!error) {
          setUsers(users.filter(u => u.id !== userId));
          alert('Akses Task Management berhasil dicabut!');
        } else {
          alert('Gagal menghapus user.');
        }
      } catch (error) { alert('Gagal terhubung ke database.'); }
    }
  };
  
  const handleDownloadExecutiveSummary = () => {
    setIsGeneratingPDF(true);
    setTimeout(async () => {
      try {
        const element = document.getElementById('executive-summary-print');
        if (!element) {
          alert('Gagal memproses: Elemen Executive Summary tidak ditemukan.');
          return setIsGeneratingPDF(false);
        }
        const opt = {
          margin:       [10, 10, 12, 10], 
          filename:     `Executive_Summary_${new Date().toISOString().split('T')[0]}.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, logging: false, letterRendering: true, windowWidth: 794, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], avoid: ['.pdf-no-break', 'tr'] }
        };
        await html2pdf().set(opt).from(element).save();
        setIsGeneratingPDF(false); 
      } catch (error) {
        console.error("Error:", error);
        setIsGeneratingPDF(false); 
      }
    }, 800); 
  };

  const handleDownloadPDF = () => {
    window.scrollTo(0, 0);
    setIsGeneratingPDF(true);
    setTimeout(async () => {
      try {
        const element = document.getElementById('report-pdf-content');
        if (!element) {
          alert('Gagal memproses: Elemen Laporan tidak ditemukan.');
          return setIsGeneratingPDF(false);
        }
        const opt = {
          margin:       [8, 10, 10, 10], 
          filename:     `Laporan_Kinerja_${new Date().toISOString().split('T')[0]}.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, logging: false, letterRendering: true, windowWidth: 794, scrollX: 0, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], avoid: ['.pdf-no-break'] }
        };
        await html2pdf().set(opt).from(element).save();
        setIsGeneratingPDF(false); 
      } catch (error) {
        console.error("Error:", error);
        setIsGeneratingPDF(false); 
      }
    }, 800); 
  };

  const [isGeneratingSinglePDF, setIsGeneratingSinglePDF] = useState(false);
  // Pemetaan Atasan Langsung untuk setiap Manager { [managerId]: superiorUserId }
  const [managerSupervisors, setManagerSupervisors] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('syntegra_manager_supervisors') || '{}');
    } catch {
      return {};
    }
  });
  const [isSavingSupervisors, setIsSavingSupervisors] = useState(false);
  const [supervisorViewTab, setSupervisorViewTab] = useState('staff'); // 'staff' | 'manager'
  const [supervisorSearch, setSupervisorSearch] = useState('');
  const [expandedSupDivs, setExpandedSupDivs] = useState({});
  const [pdfTaskImages, setPdfTaskImages] = useState({});

  const isImageFile = (file) => {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    const url = String(file.url || '').toLowerCase().split('?')[0];
    const exts = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    return type.startsWith('image/') || exts.some(ext => name.endsWith(ext) || url.endsWith(ext));
  };

  const handleDownloadSingleTaskPDF = async () => {
    if (!selectedTask) return;
    setIsGeneratingPDF(true);
    setIsGeneratingSinglePDF(true);

    // 1. Konversi foto lampiran ke Base64 agar 100% tampil di PDF
    const imageAttachments = (selectedTask.attachments || []).filter(isImageFile);

    const loadedImages = {};
    for (const img of imageAttachments) {
      try {
        let blob = null;
        if (img.url && img.url.includes('/task-attachments/')) {
          const storageFileName = img.url.split('/task-attachments/')[1]?.split('?')[0];
          if (storageFileName) {
            const { data, error } = await supabase.storage.from('task-attachments').download(decodeURIComponent(storageFileName));
            if (!error && data) blob = data;
          }
        }
        if (!blob && img.url) {
          const response = await fetch(img.url, { mode: 'cors' });
          if (response.ok) blob = await response.blob();
        }
        if (blob) {
          const base64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve(img.url);
            reader.readAsDataURL(blob);
          });
          loadedImages[img.id || img.url] = base64;
        } else {
          loadedImages[img.id || img.url] = img.url;
        }
      } catch (err) {
        loadedImages[img.id || img.url] = img.url;
      }
    }
    setPdfTaskImages(loadedImages);

    // 2. Scroll ke atas, cek batas halaman A4 agar foto & tanda tangan tidak terpotong, lalu cetak PDF
    window.scrollTo(0, 0);
    setTimeout(async () => {
      try {
        const element = document.getElementById('single-task-pdf-content');
        if (!element) {
          alert('Gagal memproses: Template PDF tidak ditemukan.');
          setIsGeneratingSinglePDF(false);
          setIsGeneratingPDF(false);
          return;
        }

        const pageHeightPx = 1020;
        let extraOffset = 0;
        const smartBlocks = element.querySelectorAll('.pdf-smart-block');

        smartBlocks.forEach((block) => {
          block.classList.remove('pdf-force-break');
          block.style.paddingTop = '';
          const topPos = block.offsetTop + extraOffset;
          const blockHeight = block.offsetHeight;
          const posInPage = topPos % pageHeightPx;

          if (posInPage > 0 && posInPage + blockHeight > pageHeightPx) {
            block.classList.add('pdf-force-break');
            block.style.paddingTop = '16px';
            extraOffset += (pageHeightPx - posInPage);
          }
        });

        const opt = {
          margin:       [8, 10, 8, 10],
          filename:     `Laporan_Pekerjaan.pdf`,
          image:        { type: 'jpeg', quality: 0.98 },
          html2canvas:  { scale: 2, useCORS: true, allowTaint: true, logging: false, letterRendering: true, windowWidth: 794, scrollX: 0, scrollY: 0 },
          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' },
          pagebreak:    { mode: ['css', 'legacy'], before: '.pdf-force-break', avoid: ['.pdf-no-break'] }
        };
        await html2pdf().set(opt).from(element).save();
      } catch (error) {
        console.error('Error:', error);
        alert('Gagal membuat PDF: ' + error.message);
      } finally {
        setIsGeneratingSinglePDF(false);
        setIsGeneratingPDF(false);
      }
    }, 700);
  };

  const handleDownloadTemplateCSV = () => {
    const headers = "nik,password,name,role,division,position\n";
    const sampleData = "STF099,password123,Nama Lengkap,staff,Pusat,Staff Keamanan\n";
    const blob = new Blob([headers + sampleData], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Format_Tambah_Massal_User.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleMassUploadCSV = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.name.endsWith('.csv')) return alert("Harap unggah file dengan format .csv");

    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target.result;
      const lines = text.split('\n').filter(line => line.trim() !== ''); 
      const uniqueNewUsers = [];
      const duplicateNames = [];

      for(let i = 1; i < lines.length; i++) {
        const [nik, password, name, role, division, position] = lines[i].split(',');
        if (nik && name) {
          const uNik = nik.trim();
          const uName = name.trim();
          const nameParts = uName.split(/\s+/);
          const initials = nameParts.map(n => n[0]).join('').substring(0, 2).toUpperCase();

          const isExistInDB = users.some(existing => existing.nik === uNik || existing.name.toLowerCase() === uName.toLowerCase());
          const isExistInBatch = uniqueNewUsers.some(newU => newU.nik === uNik || newU.name.toLowerCase() === uName.toLowerCase());

          if (isExistInDB || isExistInBatch) duplicateNames.push(uName);
          else {
            uniqueNewUsers.push({
              nik: uNik, password: password ? password.trim() : '123456', name: uName,
              role: role ? role.trim().toLowerCase() : 'staff', division: division ? division.trim() : 'Pusat',
              position: position ? position.trim() : '-', avatar: initials
            });
          }
        }
      }

      if (uniqueNewUsers.length === 0) return alert("Upload dibatalkan!\nSemua data di dalam CSV (NIK/Nama) sudah terdaftar di sistem.");

      try {
        const { data, error } = await supabase.from('initial_users').insert(uniqueNewUsers).select();
        if (!error && data) {
          setUsers([...users, ...data]);
          let msg = `Berhasil mengimpor ${uniqueNewUsers.length} pengguna dari CSV!`;
          if (duplicateNames.length > 0) msg += `\n\nDIABAIKAN (${duplicateNames.length} data duplikat):\n- ${duplicateNames.join('\n- ')}`;
          alert(msg);
        } else alert("Gagal menyimpan ke database: " + error?.message);
      } catch (err) { alert("Gagal terhubung ke server database."); }
    };
    reader.readAsText(file); 
    e.target.value = ''; 
  };

  const handleMassChange = (index, field, value) => {
    const newData = [...massUsersData];
    newData[index][field] = value;
    setMassUsersData(newData);
  };

  const addMassRow = () => setMassUsersData([...massUsersData, { nik: '', password: '', name: '', role: 'staff', division: '', position: '' }]);
  const removeMassRow = (index) => setMassUsersData(massUsersData.filter((_, i) => i !== index));

  const handleSaveMassTable = async () => {
    const validUsers = massUsersData.filter(u => u.nik.trim() !== '' && u.name.trim() !== '');
    if (validUsers.length === 0) return alert("Isi minimal 1 data pengguna (NIK & Nama)!");

    const uniqueNewUsers = [];
    const duplicateNames = [];

    validUsers.forEach(u => {
      const uNik = u.nik.trim();
      const uName = u.name.trim();
      const isExistInDB = users.some(existing => existing.nik === uNik || existing.name.toLowerCase() === uName.toLowerCase());
      const isExistInBatch = uniqueNewUsers.some(newU => newU.nik === uNik || newU.name.toLowerCase() === uName.toLowerCase());

      if (isExistInDB || isExistInBatch) duplicateNames.push(uName); 
      else {
        uniqueNewUsers.push({
          nik: uNik, password: u.password.trim() || '123456', name: uName,
          role: u.role || 'staff', division: u.division || 'Pusat',
          position: u.position.trim() || '-', avatar: uName.substring(0,2).toUpperCase()
        });
      }
    });

    if (uniqueNewUsers.length === 0) return alert("Upload dibatalkan!\nSemua data sudah terdaftar.");

    try {
      const { data, error } = await supabase.from('initial_users').insert(uniqueNewUsers).select();
      if (!error && data) {
        setUsers([...users, ...data]);
        setIsMassUserModalOpen(false);
        let msg = `Berhasil menyimpan ${uniqueNewUsers.length} pengguna!`;
        if (duplicateNames.length > 0) msg += `\n\nDIABAIKAN (${duplicateNames.length} duplikat):\n- ${duplicateNames.join('\n- ')}`;
        alert(msg);
        setMassUsersData([{ nik: '', password: '', name: '', role: 'staff', division: '', position: '' }]);
      } else alert("Gagal: " + error?.message);
    } catch (err) { alert("Gagal terhubung ke server database."); }
  };

  // ==========================================
  // LOGIKA HAK AKSES TINGKAT LANJUT (OCCUPATION)
  // ==========================================
  if (!currentUser) {
    return <div className="min-h-screen w-full flex items-center justify-center bg-slate-50"><div className="animate-spin w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full"></div></div>;
  }
  
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  
  const myTasks = safeTasks.filter(t => {
    if (!t) return false;
    const assignees = getAssigneesArray(t.assignedTo);
    const creator = users.find(u => String(u.id) === String(t.assignedBy)) || {};
    const assigneesData = assignees.map(id => users.find(u => String(u.id) === String(id)) || {});

    if (currentUser.role === 'admin' || currentUser.tm_access_all_tasks) return true;

    const isMyOwnTask = assignees.includes(currentUser.id) || String(t.assignedBy) === String(currentUser.id);

    if (currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) {
      const isTaskAdmin = creator.role === 'admin' || assigneesData.some(u => u.role === 'admin');
      if (isTaskAdmin && !isMyOwnTask && !currentUser.tm_access_all_tasks) return false; 
      
      // 1. Cek Hierarki Departemen (Otomatis)
      const getDepartment = (divName) => {
         const div = divisions.find(d => d.name === divName);
         return div ? div.department_name : divName; 
      };
      
      const myDept = getDepartment(currentUser.division);
      const isMyDepartment = myDept && (
         getDepartment(creator.division) === myDept || 
         assigneesData.some(u => getDepartment(u.division) === myDept)
      );
      
      // 2. Cek Divisi Langsung
      const isMyDivision = creator.division === currentUser.division || assigneesData.some(u => u.division === currentUser.division);
      
      // 3. Cek Custom Override (Hak Akses Tambahan Lintas Departemen)
      const allowedCustom = currentUser.accessible_divisions || [];
      const hasCustomAccess = allowedCustom.length > 0 && (
         allowedCustom.includes(creator.division) || allowedCustom.includes(getDepartment(creator.division)) ||
         assigneesData.some(u => allowedCustom.includes(u.division) || allowedCustom.includes(getDepartment(u.division)))
      );

      // Gabungkan semua izin (Dengan pengamanan ekstra untuk level Staff)
      if (currentUser.role === 'staff') {
         // Staff HANYA diizinkan melihat tugas dari divisi yang spesifik sama dengannya
         if (isMyDivision) return true;
      } else {
         // Manager / Direksi bebas melihat seluruh Departemennya dan akses silang tambahan
         if (isMyDivision || isMyDepartment || hasCustomAccess) return true; 
      }
    }

    return isMyOwnTask;
  });

  // Hanya tugas milik sendiri & tugas yang diberikan kepada saya (TIDAK termasuk tugas yang didelegasikan ke orang lain)
  const myOwnTasks = safeTasks.filter(t => isTaskForUser(t, currentUser.id));

  // Tugas yang saya berikan ke orang lain / pantauan divisi (Hanya untuk Monitoring)
  const monitoredTasks = myTasks.filter(t => !isTaskForUser(t, currentUser.id));

  // Gunakan myOwnTasks untuk status, jumlah tugas, dan KPI pribadi
  const activeTasks = myOwnTasks;
  const isHelpdeskViewer = currentUser?.division?.toLowerCase() === 'it' || ['admin', 'direksi', 'manager'].includes(currentUser?.role) || currentUser?.tm_helpdesk_viewer;
  const urgentTasks = activeTasks.filter(t => {
    if (t.status === 'done') return false; 
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(t.dueDate);
    const diffTime = due - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays <= 3;
  }).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const myNotifications = notifications.filter(n => String(n.userId) === String(currentUser.id));
  const unreadNotifsCount = myNotifications.filter(n => !n.read).length;

  return (
    <div className={`${isGeneratingPDF ? 'min-h-screen h-auto overflow-visible' : 'h-screen overflow-hidden'} bg-slate-50 font-sans text-slate-800 flex flex-col md:flex-row print:bg-white print:block`}>
      
      {/* HEADER MOBILE GLOBAL */}
        <div className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-xl border-b border-slate-100 px-4 py-3 flex justify-between items-center shadow-sm print:hidden">
          <button type="button" onClick={() => setMobileMenuOpen(true)} className="flex items-center gap-2.5 active:scale-95 transition-transform text-left">
            <div className="bg-gradient-to-br from-yellow-500 to-yellow-400 p-2 rounded-xl shadow-sm shrink-0">
              <img src="/Logo_apps.png" alt="Logo" className="w-4 h-4 object-contain" />
            </div>
            <div className="flex flex-col overflow-hidden">
              <span className="font-black text-xs tracking-tight text-yellow-500 uppercase leading-none truncate">{sysConfig.brandName}</span>
              <span className="text-[8px] font-black text-slate-800 uppercase tracking-widest mt-0.5 truncate">Task Management</span>
            </div>
          </button>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setShowKpiInfoModal(true)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors" title="Info Perhitungan KPI">
              <Info className="w-5 h-5" />
            </button>
            <button type="button" onClick={() => setIsNotifOpen(!isNotifOpen)} className="relative p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full transition-colors">
              <Bell className="w-5 h-5" />
              {unreadNotifsCount > 0 && <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 border-2 border-white rounded-full animate-pulse"></span>}
            </button>
          </div>
        </div>

        <div className={`fixed inset-0 bg-slate-900/40 z-[70] md:hidden backdrop-blur-sm transition-opacity duration-300 ${mobileMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`} onClick={() => setMobileMenuOpen(false)}></div>

        {/* SIDEBAR NAVIGASI */}
        <aside className={`fixed md:relative top-0 bottom-0 left-0 bg-white/95 md:bg-white backdrop-blur-xl border-r border-slate-200/60 flex flex-col z-[80] transition-all duration-300 ease-in-out print:hidden ${mobileMenuOpen ? 'translate-x-0 w-72' : '-translate-x-full w-72'} ${isSidebarOpen ? 'md:w-72 md:translate-x-0' : 'md:w-20 md:translate-x-0'}`}>
        
        <div className={`p-4 md:p-6 border-b border-slate-100 flex items-center justify-between`}>
          <div onClick={() => window.innerWidth >= 768 && setIsSidebarOpen(!isSidebarOpen)} className={`flex items-center gap-3 cursor-pointer group w-full ${!isSidebarOpen ? 'justify-center' : ''}`} title="Klik untuk Buka/Tutup Menu">
            <div className="bg-gradient-to-br from-yellow-500 to-yellow-400 p-2 md:p-2.5 rounded-xl md:rounded-2xl shadow-md shrink-0 transition-transform duration-300 group-hover:scale-110 group-active:scale-95">
              <img src="/Logo_apps.png" alt="Logo" className="w-5 h-5 md:w-6 md:h-6 object-contain" />
            </div>
            {isSidebarOpen && (
              <div className="flex flex-col animate-in fade-in duration-300 overflow-hidden">
                <span className="font-black text-sm md:text-base tracking-tight text-yellow-500 uppercase leading-tight truncate">{sysConfig.brandName}</span>
                <span className="text-[9px] md:text-[10px] font-black text-slate-800 uppercase tracking-widest mt-0.5 truncate">Task Management</span>
              </div>
            )}
          </div>
          <button type="button" className="md:hidden p-2 bg-slate-100 text-slate-600 rounded-full shrink-0 ml-2" onClick={() => setMobileMenuOpen(false)}><X className="w-4 h-4" /></button>
        </div>
        
        <nav className="flex-1 p-3 md:p-4 space-y-1.5 overflow-y-auto custom-scrollbar overflow-x-hidden">
            {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 mt-2 whitespace-nowrap">Menu Navigasi</p>}
            
            <button type="button" title="Dashboard Kinerja" onClick={() => navigateTo('dashboard')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'dashboard' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <LayoutDashboard className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Dashboard Kinerja</span>}
            </button>
            
            <button type="button" title="Manajemen Pekerjaan" onClick={() => navigateTo('tasks')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'tasks' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <CheckSquare className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Manajemen Pekerjaan</span>}
            </button>
            
            <button type="button" title="Pusat Pesan" onClick={() => navigateTo('chat')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'chat' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
              <MessageSquare className="w-5 h-5 shrink-0" /> 
              {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Pusat Pesan</span>}
            </button>

            {/* MENU BARU: HELPDESK IT */}
            {isHelpdeskViewer && (
              <button type="button" title="Helpdesk IT" onClick={() => navigateTo('tiket_it')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'tiket_it' ? 'bg-purple-50 text-purple-700 border border-purple-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Activity className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Helpdesk IT</span>}
              </button>
            )}

            {!(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="Laporan Hasil Saya" onClick={() => navigateTo('laporan')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'laporan' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <FileText className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Laporan Hasil Saya</span>}
              </button>
            )}
            
            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="Laporan & Cetak" onClick={() => navigateTo('laporan', () => setReportTargetUserId('ALL'))} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'laporan' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>
                <Printer className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Laporan & Cetak</span>}
              </button>
            )}

            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_print_reports) && (
              <button type="button" title="History KPI" onClick={() => alert("Menu Riwayat KPI akan aktif. Data bulan ini akan diarsipkan ke mari secara otomatis pada akhir bulan untuk evaluasi HRD.")} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all text-slate-500 hover:bg-slate-50`}>
                <BarChart3 className="w-5 h-5 shrink-0" /> 
                {isSidebarOpen && <span className="ml-3 whitespace-nowrap">History KPI</span>}
              </button>
            )}
            
            {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (
              <div className={`pt-4 border-t border-slate-100 mt-4 ${!isSidebarOpen && 'flex flex-col items-center'}`}>
                {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 whitespace-nowrap">Organisasi</p>}
                
                <button type="button" title="Pantau Tim Divisi" 
                  onClick={() => { 
                    if(!isSidebarOpen) setIsSidebarOpen(true); 
                    setIsDivMenuOpen(!isDivMenuOpen); 
                  }} 
                  className={`w-full flex items-center ${isSidebarOpen ? 'justify-between px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'division' ? 'bg-blue-50 text-blue-700' : 'text-slate-500 hover:bg-slate-50'}`}>
                  <div className="flex items-center gap-3"><Users className="w-5 h-5 shrink-0" /> {isSidebarOpen && <span className="whitespace-nowrap">Pantau Tim Divisi</span>}</div>
                  {isSidebarOpen && (isDivMenuOpen ? <ChevronDown className="w-4 h-4 shrink-0"/> : <ChevronRight className="w-4 h-4 shrink-0"/>)}
                </button>
                
                {/* LIST DIVISI (TREE STRUCTURE) */}
                <div className={`transition-all duration-300 ${isDivMenuOpen && isSidebarOpen ? 'max-h-[600px] overflow-y-auto custom-scrollbar mt-2' : 'max-h-0 overflow-hidden'}`}>
                  <div className="ml-5 pl-3 border-l-2 border-slate-100 space-y-1.5 py-1 pr-1">
                    <button type="button" onClick={() => { navigateTo('division'); setSelectedDivision('Semua Divisi'); }} className={`w-full text-left px-3 py-2 rounded-lg text-xs md:text-sm transition-all whitespace-nowrap ${selectedDivision === 'Semua Divisi' && activeTab === 'division' ? 'text-blue-700 bg-blue-50 font-black' : 'text-slate-500 hover:bg-slate-50 font-bold'}`}>Semua Pantauan Tim</button>
                    
                    {departments.filter(dept => {
                       if (currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks) return true;
                       const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                       const myDept = getDept(currentUser?.division);
                       const allowedCustom = currentUser?.accessible_divisions || [];
                       if (currentUser?.role === 'staff') return dept === myDept; 
                       return dept === myDept || allowedCustom.includes(dept) || divisions.some(d => d.department_name === dept && allowedCustom.includes(d.name));
                    }).map(dept => {
                       const isOpen = sidebarDeptsOpen[dept];
                       // Cari divisi yang boleh dilihat user di departemen ini
                       const deptDivs = divisions.filter(d => d.department_name === dept && (
                           currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks || 
                           (currentUser?.role === 'staff' ? d.name === currentUser?.division : true) 
                       ));

                       if (deptDivs.length === 0) return null;

                       return (
                         <div key={dept} className="mt-1">
                           {/* HEADER DEPARTEMEN */}
                           <button type="button" onClick={() => setSidebarDeptsOpen(p => ({...p, [dept]: !p[dept]}))} className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[10px] font-black text-slate-700 hover:bg-slate-100 transition-colors uppercase tracking-widest border border-transparent hover:border-slate-200">
                             <span className="flex items-center gap-2 truncate"><Building size={12} className="text-blue-500 shrink-0"/> {dept}</span>
                             {isOpen ? <ChevronDown size={14} className="shrink-0 text-slate-400"/> : <ChevronRight size={14} className="shrink-0 text-slate-400"/>}
                           </button>
                           
                           {/* ANAK DIVISI */}
                           <div className={`ml-4 pl-3 border-l-2 border-slate-200 mt-1 space-y-1 transition-all duration-300 ${isOpen ? 'block' : 'hidden'}`}>
                             {deptDivs.map(div => (
                                <button type="button" key={div.name} onClick={() => { navigateTo('division'); setSelectedDivision(div.name); }} className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-all whitespace-nowrap ${selectedDivision === div.name && activeTab === 'division' ? 'text-blue-700 bg-blue-50 font-black shadow-sm' : 'text-slate-500 hover:bg-slate-50 font-bold'}`}>{div.name}</button>
                             ))}
                           </div>
                         </div>
                       )
                    })}
                  </div>
                </div>
              </div>
            )}

            {(currentUser.role === 'admin' || currentUser.tm_manage_system) && (
              <div className={`pt-4 border-t border-slate-100 mt-4 ${!isSidebarOpen && 'flex flex-col items-center'}`}>
                 {isSidebarOpen && <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-3 whitespace-nowrap">Sistem Super Admin</p>}
                 <button type="button" title="Konfigurasi & Pengguna" onClick={() => navigateTo('admin_settings')} className={`w-full flex items-center ${isSidebarOpen ? 'justify-start px-4' : 'justify-center px-0'} py-3 rounded-xl text-sm font-bold transition-all ${activeTab === 'admin_settings' ? 'bg-blue-50 text-blue-700 border border-blue-100/50 shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}><Settings className="w-5 h-5 shrink-0" /> {isSidebarOpen && <span className="ml-3 whitespace-nowrap">Konfigurasi Sistem</span>}</button>
              </div>
            )}
        </nav>

        <div className="p-3 md:p-5 border-t border-slate-200 bg-slate-50/50 shrink-0 mb-10 md:mb-0">
          <div className={`flex items-center ${isSidebarOpen ? 'gap-3 px-2' : 'justify-center px-0'} mb-4`}>
            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl flex items-center justify-center font-black text-white text-sm md:text-lg shadow-md shrink-0 ${currentUser.role === 'admin' ? 'bg-slate-800' : currentUser.role === 'direksi' ? 'bg-purple-600' : currentUser.role === 'manager' ? 'bg-blue-600' : 'bg-emerald-600'}`}>
              {currentUser.avatar}
            </div>
            {isSidebarOpen && (
              <div className="flex-1 overflow-hidden animate-in fade-in duration-300">
                <p className="font-extrabold text-xs md:text-sm text-slate-800 truncate">{currentUser.name}</p>
                <p className="text-[9px] md:text-[10px] font-bold text-slate-500 uppercase tracking-widest truncate">{currentUser.role} • {currentUser.division}</p>
              </div>
            )}
          </div>
          <div className='mt-4'>
            <button onClick={() => navigate('/')} className="w-full flex items-center justify-center gap-2 bg-white text-amber-500 border border-amber-500 py-2.5 rounded-xl text-xs font-black mb-4 hover:bg-red-50 transition-all">
              <LayoutDashboard size={16} /> KEMBALI KE DASHBOARD UTAMA
            </button>
          </div>
          
        </div>
      </aside>

      {/* KONTEN UTAMA */}
      <main className={`flex-1 w-full ${isGeneratingPDF ? 'h-auto overflow-visible' : 'h-full overflow-y-auto'} custom-scrollbar bg-slate-50 print:m-0 print:p-0 print:bg-white relative`}>
        <div className="p-3 pb-32 md:p-6 md:pb-6 w-full max-w-[1600px] mx-auto h-full flex flex-col">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 md:mb-8 print:hidden">
            <div>
              <h1 className="text-xl md:text-4xl font-black text-slate-900 tracking-tight">
                {activeTab === 'dashboard' && 'Beranda Kinerja'}
                {activeTab === 'tasks' && (currentUser.role === 'admin' || currentUser.tm_access_all_tasks ? 'Seluruh Daftar Pekerjaan' : 'Daftar Pekerjaan')}
                {activeTab === 'laporan' && 'Laporan Kinerja'}
                {activeTab === 'division' && `Pantauan: ${selectedDivision}`}
                {activeTab === 'admin_users' && 'Manajemen Pengguna'}
                {activeTab === 'admin_settings' && 'Pengaturan Sistem'}
              </h1>
              <p className="text-slate-500 mt-1 md:mt-2 font-medium flex items-center gap-2 text-xs md:text-sm">
                <Calendar className="w-3.5 h-3.5 md:w-4 md:h-4 text-blue-500" /> {new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </p>
            </div>
            
            <div className="flex flex-row items-center gap-2 md:gap-4 w-full md:w-auto overflow-visible">
               <div className="relative hidden md:flex items-center gap-3">
                 <button type="button" onClick={() => setShowKpiInfoModal(true)} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm flex items-center gap-2" title="Informasi Sistem KPI">
                   <Info className="w-5 h-5" /> <span className="text-xs font-bold hidden lg:inline">Info KPI</span>
                 </button>
                 <button type="button" onClick={() => setIsNotifOpen(!isNotifOpen)} className="p-3 bg-white border border-slate-200 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition-all shadow-sm relative">
                   <Bell className="w-5 h-5" />
                   {unreadNotifsCount > 0 && <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white animate-pulse">{unreadNotifsCount}</span>}
                 </button>
               </div>
               
               {isNotifOpen && (
                   <>
                   <div className="fixed inset-0 z-[90] cursor-default" onClick={() => setIsNotifOpen(false)}></div>
                   <div className="fixed top-20 left-4 right-4 md:absolute md:inset-auto md:top-14 md:right-0 md:w-[400px] bg-white border border-slate-200/80 rounded-2xl shadow-2xl z-[100] overflow-hidden transform origin-top md:origin-top-right transition-all animate-in fade-in zoom-in-95">
                     
                     <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/90 backdrop-blur-md">
                       <h4 className="font-black text-slate-800 text-sm md:text-base">Notifikasi Baru</h4>
                       {unreadNotifsCount > 0 && (
                         <button type="button" onClick={handleReadAllNotifs} className="text-[10px] font-black text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg uppercase tracking-wider transition-colors shadow-sm">
                           Bersihkan Semua
                         </button>
                       )}
                     </div>
                     
                     <div className="max-h-[60vh] md:max-h-[450px] overflow-y-auto custom-scrollbar bg-white">
                       {myNotifications.filter(n => !n.read).length === 0 ? (
                         <div className="p-10 flex flex-col items-center justify-center text-center">
                           <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                             <Bell className="w-6 h-6 text-blue-300 animate-bounce" />
                           </div>
                           <p className="text-slate-500 text-xs md:text-sm font-bold">Semua pesan sudah dibaca.</p>
                         </div>
                       ) : (
                         myNotifications.filter(n => !n.read).map(notif => (
                           <div key={notif.id} onClick={() => handleReadNotification(notif)} className="p-4 border-b border-slate-50 hover:bg-blue-50/30 transition-colors cursor-pointer flex gap-3.5 bg-blue-50/10">
                             <div className={`w-10 h-10 md:w-12 md:h-12 rounded-full shrink-0 shadow-sm border-2 border-white flex items-center justify-center ${notif.type === 'chat' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}`}>
                               {notif.type === 'chat' ? <MessageSquare className="w-4 h-4 md:w-5 md:h-5" /> : <CheckSquare className="w-4 h-4 md:w-5 md:h-5" />}
                             </div>
                             <div className="flex-1 min-w-0">
                               <p className="text-xs md:text-sm leading-snug line-clamp-2 pr-2 font-black text-slate-800">{notif.message}</p>
                               <p className="text-[9px] md:text-[10px] text-slate-400 mt-1.5 flex items-center gap-1 font-bold tracking-wide">
                                 <Clock className="w-3 h-3"/> {notif.time}
                               </p>
                             </div>
                             <div className="w-2 h-2 rounded-full bg-blue-500 mt-2 shrink-0"></div>
                           </div>
                         ))
                       )}
                     </div>
                   </div>
                  </>
               )}

               {/* AREA TOMBOL ATAS TELAH DIPINDAHKAN KE DALAM MENU MANAJEMEN TUGAS */}

               {activeTab === 'admin_settings' && settingsActiveTab === 'pengguna' && (
                <div className="flex flex-wrap items-center gap-2 flex-1 justify-end md:flex-none animate-in fade-in zoom-in duration-300">
                  <button type="button" onClick={() => setIsMassUserModalOpen(true)} className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm">
                    <Users className="w-4 h-4" /> Input Tabel
                  </button>
                  <button type="button" onClick={handleDownloadTemplateCSV} className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm">
                    <Download className="w-4 h-4" /> Template CSV
                  </button>
                  <input type="file" id="upload-massal-user" accept=".csv" onChange={handleMassUploadCSV} className="hidden" />
                  <label htmlFor="upload-massal-user" className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 px-3 py-2 md:px-4 md:py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition-all text-xs md:text-sm cursor-pointer">
                    <Paperclip className="w-4 h-4" /> Import CSV
                  </label>
                  <button type="button" onClick={() => setIsUserModalOpen(true)} className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 md:px-6 md:py-3 rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg transition-all text-xs md:text-sm">
                    <UserPlus className="w-4 h-4 md:w-5 md:h-5" /> Tambah Manual
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* TAB: INBOX PESAN */}
          {activeTab === 'chat' && (
            <div className="bg-white md:rounded-2xl shadow-sm md:border border-slate-200 overflow-hidden flex flex-col md:flex-row h-[calc(100vh-100px)] md:h-[calc(100vh-140px)] animate-in fade-in duration-300 print:hidden -mx-4 md:mx-0 mt-[-16px] md:mt-0 border-t">
              <div className={`w-full md:w-1/3 border-r border-slate-200 flex flex-col bg-slate-50 ${selectedTask ? 'hidden md:flex' : 'flex'}`}>
                <div className="p-3 md:p-5 border-b border-slate-200 bg-white shrink-0">
                  <h3 className="font-black text-base md:text-lg text-slate-800 flex items-center gap-2 mb-3"><MessageSquare className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Pesan Aktif</h3>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input type="text" placeholder="Cari judul pesan..." value={chatSearchQuery} onChange={(e) => setChatSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs md:text-sm font-bold focus:border-blue-500 outline-none bg-slate-50 focus:bg-white transition-colors" />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                  {myTasks
                    .filter(t => Array.isArray(t.comments) && t.comments.length > 0)
                    .sort((a, b) => b.comments[b.comments.length - 1].id - a.comments[a.comments.length - 1].id) 
                    .map(task => {
                      const latestChat = task.comments[task.comments.length - 1];
                      const isMe = String(latestChat.userId) === String(currentUser.id);
                      const isActive = selectedTask?.id === task.id; 
                      
                      return (
                        <div key={task.id} onClick={() => isActive ? handleCloseTaskDetail() : handleOpenTaskDetail(task)} className={`p-3 md:p-4 border-b border-slate-100 cursor-pointer transition-colors ${isActive ? 'bg-blue-50 border-l-4 border-l-blue-500' : 'bg-white hover:bg-slate-50 border-l-4 border-l-transparent'}`}>
                          <h4 className="font-bold text-xs md:text-sm text-slate-800 line-clamp-1">{task.title}</h4>
                          <p className="text-[10px] md:text-xs text-slate-500 mt-1 font-medium line-clamp-1 md:line-clamp-2">
                            <span className="font-black text-slate-700">{isMe ? 'Anda' : getUserName(latestChat.userId)}:</span> {latestChat.text}
                          </p>
                          <p className="text-[8px] md:text-[9px] text-slate-400 font-bold mt-1.5 flex items-center gap-1"><Clock className="w-2.5 h-2.5 md:w-3 md:h-3"/> {latestChat.timestamp}</p>
                        </div>
                      )
                    })
                  }
                </div>
              </div>

              <div className={`w-full md:w-2/3 flex flex-col bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed opacity-95 h-full ${!selectedTask ? 'hidden md:flex' : 'flex'}`}>
                {selectedTask ? (
                  <>
                    <div onClick={() => window.innerWidth < 768 && setSelectedTask(null)} className="px-3 py-2.5 md:px-6 md:py-4 border-b border-slate-200 bg-white shadow-sm flex items-center gap-2 md:gap-3 shrink-0 md:cursor-default cursor-pointer active:bg-slate-50">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setSelectedTask(null); }} className="md:hidden p-1.5 bg-slate-100 rounded-lg text-slate-600 hover:bg-slate-200"><ChevronRight className="w-4 h-4 md:w-5 md:h-5 rotate-180" /></button>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-black text-xs md:text-base text-slate-800 line-clamp-1">{selectedTask.title}</h3>
                        <span className="text-[8px] md:text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1 mt-0.5 truncate"><Users className="w-2.5 h-2.5 md:w-3 md:h-3 shrink-0"/> {getAssigneesNames(selectedTask.assignedTo)}</span>
                      </div>
                    </div>
                    
                    <div className="flex-1 p-3 md:p-6 overflow-y-auto space-y-3 md:space-y-4 custom-scrollbar bg-slate-100/50">
                      {(Array.isArray(selectedTask?.comments) ? selectedTask.comments : []).map((chat, idx) => {
                        const isMe = String(chat?.userId) === String(currentUser?.id);
                        return (
                          <div key={idx} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                            <div className={`p-2.5 md:p-4 rounded-2xl shadow-sm max-w-[85%] ${isMe ? 'bg-blue-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                              <p className="text-[10px] md:text-sm font-medium leading-relaxed">{chat?.text || ''}</p>
                            </div>
                            <span className="text-[7px] md:text-[10px] font-black tracking-widest text-slate-400 mt-1 px-1 uppercase">{isMe ? 'Anda' : getUserName(chat?.userId)} • {chat?.timestamp || ''}</span>
                          </div>
                        );
                      })}
                      <div ref={chatEndRef} />
                    </div>

                    <div className="p-2 md:p-5 bg-white border-t border-slate-200 pb-20 md:pb-safe shrink-0">
                      <form onSubmit={handleAddComment} className="flex gap-2 items-center md:pb-safe">
                        <input type="text" value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Ketik balasan diskusi..." className="flex-1 px-3 py-2 md:px-4 md:py-3.5 border border-slate-300 rounded-xl focus:outline-none focus:border-blue-500 text-[10px] md:text-sm bg-slate-50 focus:bg-white font-medium" />
                        <button type="submit" disabled={!newComment.trim()} className="bg-blue-600 text-white p-2 md:p-3.5 rounded-xl hover:bg-blue-700 disabled:opacity-50 transform hover:-translate-y-0.5 shadow-sm shrink-0"><Send className="w-3.5 h-3.5 md:w-5 md:h-5 ml-0.5" /></button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                    <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-200 rounded-full flex items-center justify-center mb-3 md:mb-4"><MessageSquare className="w-8 h-8 md:w-10 md:h-10 text-slate-400"/></div>
                    <h3 className="font-black text-lg md:text-xl text-slate-700">Pilih Pesan</h3>
                    <p className="text-xs md:text-sm font-bold text-slate-500 mt-2 max-w-[250px] md:max-w-none">Klik salah satu daftar diskusi di sebelah kiri untuk mulai membaca dan membalas pesan.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6 md:space-y-8 print:hidden animate-in fade-in duration-300 pb-20 md:pb-0 mb-5">
              
              <div className="md:hidden flex justify-between items-center bg-white p-4 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center gap-3.5">
                   <div className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-black text-xl shadow-inner ${currentUser.role === 'admin' ? 'bg-slate-800' : currentUser.role === 'direksi' ? 'bg-purple-600' : currentUser.role === 'manager' ? 'bg-blue-600' : 'bg-emerald-600'}`}>{currentUser.avatar}</div>
                   <div>
                     <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Selamat Datang,</p>
                     <h2 className="text-sm font-black text-slate-800 leading-none">{currentUser.name}</h2>
                   </div>
                </div>
                <Badge type="low">{currentUser.role}</Badge>
              </div>

              {/* === EXECUTIVE SUMMARY BLOCK (ENTERPRISE EDITION) === */}
              {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.tm_view_executive_summary) && (() => {
                const totalExec = activeTasks.length;
                let doneOnTimeExec = 0;
                let doneLateExec = 0;
                let progressExec = 0;
                let pendingExec = 0;
                let overdueExec = 0;
                let highPriorityExec = 0;
                let highPriorityTasksList = []; // Array untuk menampung data tugas prioritas
                const nowStrExec = getNowStr();

                activeTasks.forEach(t => {
                   // Hanya hitung dan masukkan ke daftar jika prioritas High DAN status belum Selesai
                   if (t.priority === 'high' && t.status !== 'done') {
                      highPriorityExec++;
                      highPriorityTasksList.push(t);
                   }

                   const hasDue = !!t.dueDate;
                   if (t.status === 'done') {
                      if (hasDue && t.completed_at && t.completed_at > t.dueDate) doneLateExec++;
                      else doneOnTimeExec++;
                   } else if (t.status === 'laporan-cleaning') {
                      doneOnTimeExec++; // Laporan OB dihitung tepat waktu
                   } else if (t.status === 'pending') {
                      if (hasDue && t.dueDate < nowStrExec) overdueExec++;
                      else pendingExec++;
                   } else {
                      if (hasDue && t.dueDate < nowStrExec) overdueExec++;
                      else progressExec++;
                   }
                });

                const totalDoneExec = doneOnTimeExec + doneLateExec;
                const kpiRateExec = totalExec === 0 ? 0 : Math.round(((doneOnTimeExec * 1) + (doneLateExec * 0.5)) / totalExec * 100);
                const completionRateExec = totalExec === 0 ? 0 : Math.round((totalDoneExec / totalExec) * 100);
                const healthRisk = overdueExec > 0 ? (overdueExec / totalExec * 100) : 0;

                return (
                  <div className="mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div id="executive-summary-print" className={`bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden ${isGeneratingPDF ? 'p-8' : ''}`}>
                      
                      {/* 1. Header Laporan Eksekutif */}
                      <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between bg-slate-900 text-white gap-4 relative overflow-hidden">
                        <div className="absolute right-0 top-0 w-64 h-64 bg-blue-500/10 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
                        <div className="flex items-center gap-4 relative z-10">
                          <div className="w-12 h-12 bg-gradient-to-br from-amber-400 to-amber-600 text-slate-900 rounded-xl flex items-center justify-center shadow-inner shrink-0">
                             <TrendingUp className="w-6 h-6"/>
                          </div>
                          <div>
                            <h3 className="font-black text-lg md:text-2xl tracking-tight uppercase">Executive Summary Report</h3>
                            <p className="text-[10px] md:text-xs text-slate-400 mt-1 font-bold tracking-wider">
                               OPERATIONAL PERFORMANCE • {(currentUser.role === 'admin' || currentUser.role === 'direksi') ? 'GLOBAL SYSTEM' : 'INDIVIDUAL/TEAM'}
                            </p>
                          </div>
                        </div>
                        {!isGeneratingPDF && (
                          <button onClick={handleDownloadExecutiveSummary} className="relative z-10 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-[0_4px_15px_rgba(37,99,235,0.3)] hover:-translate-y-0.5">
                            <Download className="w-4 h-4"/> Unduh Laporan (PDF)
                          </button>
                        )}
                      </div>
                      
                      {/* 2. Key Performance Indicators (Highlight) */}
                      <div className="p-6 md:p-8 grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 bg-slate-50/50">
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className={`absolute top-0 w-full h-1.5 ${kpiRateExec >= 80 ? 'bg-emerald-500' : kpiRateExec >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><BarChart3 className="w-3 h-3"/> Score KPI Aktual</span>
                            <span className={`text-4xl md:text-5xl font-black tracking-tighter ${kpiRateExec >= 80 ? 'text-emerald-500' : kpiRateExec >= 50 ? 'text-amber-500' : 'text-red-500'}`}>{kpiRateExec}%</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">Indeks Kinerja Utama</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-blue-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><CheckCircle2 className="w-3 h-3"/> Completion Rate</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-blue-600">{completionRateExec}%</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">{totalDoneExec} dari {totalExec} Selesai</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-orange-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><AlertCircle className="w-3 h-3"/> Health Risk / Overdue</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-slate-800">{overdueExec} <span className="text-lg text-slate-400">Tgs</span></span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">{healthRisk.toFixed(1)}% Risiko Keterlambatan</span>
                         </div>
                         <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center relative overflow-hidden">
                            <div className="absolute top-0 w-full h-1.5 bg-purple-500"></div>
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1"><Activity className="w-3 h-3"/> High Priority Active</span>
                            <span className="text-4xl md:text-5xl font-black tracking-tighter text-slate-800">{highPriorityExec}</span>
                            <span className="text-[9px] font-bold text-slate-400 mt-2 bg-slate-50 px-2 py-1 rounded-md">Membutuhkan Perhatian</span>
                         </div>
                      </div>

                      {/* 3. Operational Health & Breakdown */}
                      <div className="px-6 md:px-8 pb-6 bg-slate-50/50">
                        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                           <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Operational Status Breakdown</h4>
                           
                           {/* Custom Progress Bar Chart */}
                           <div className="w-full h-4 md:h-6 flex rounded-full overflow-hidden mb-4 bg-slate-100 shadow-inner">
                             <div style={{ width: `${totalExec === 0 ? 0 : (doneOnTimeExec/totalExec)*100}%` }} className="bg-emerald-500 h-full transition-all duration-1000" title="Tepat Waktu"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (doneLateExec/totalExec)*100}%` }} className="bg-amber-400 h-full transition-all duration-1000" title="Selesai Telat"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (progressExec/totalExec)*100}%` }} className="bg-blue-500 h-full transition-all duration-1000" title="Sedang Diproses"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (overdueExec/totalExec)*100}%` }} className="bg-red-500 h-full transition-all duration-1000" title="Terlambat (Overdue)"></div>
                             <div style={{ width: `${totalExec === 0 ? 0 : (pendingExec/totalExec)*100}%` }} className="bg-slate-300 h-full transition-all duration-1000" title="Pending"></div>
                           </div>

                           <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-emerald-600">{doneOnTimeExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Tepat Waktu</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-amber-500">{doneLateExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Selesai Telat</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-blue-600">{progressExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Sedang Proses</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl"><span className="block text-xl font-black text-red-500">{overdueExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Lewat Batas</span></div>
                             <div className="bg-slate-50 p-2 rounded-xl col-span-2 md:col-span-1"><span className="block text-xl font-black text-slate-500">{pendingExec}</span><span className="text-[9px] font-bold text-slate-500 uppercase">Belum Mulai</span></div>
                           </div>
                        </div>
                      </div>

                      {/* 4. Daftar High Priority Aktif (MUNCUL JIKA ADA TUGAS HIGH PRIORITY SAJA) */}
                      {highPriorityTasksList.length > 0 && (
                        <div className="px-6 md:px-8 pb-6 bg-slate-50/50 print:hidden">
                           <h4 className="text-[10px] font-black text-purple-700 uppercase tracking-widest mb-3 flex items-center gap-2"><Activity className="w-3.5 h-3.5"/> Pekerjaan Prioritas Darurat (High Priority)</h4>
                           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                             {highPriorityTasksList.map(t => (
                               <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="bg-white p-3 md:p-4 rounded-xl border border-purple-200 shadow-sm cursor-pointer hover:border-purple-500 hover:shadow-md transition-all group flex flex-col gap-2 relative overflow-hidden">
                                 <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
                                 <div className="flex justify-between items-start pl-2">
                                    <h5 className="font-bold text-xs text-slate-800 line-clamp-2 group-hover:text-purple-700 transition-colors">{t.title}</h5>
                                    <span className="bg-red-100 text-red-600 px-2 py-0.5 rounded text-[8px] font-black tracking-widest uppercase shrink-0">High</span>
                                 </div>
                                 <div className="pl-2 mt-auto pt-2 border-t border-slate-50 flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                       <Users className="w-3 h-3 text-slate-400"/>
                                       <span className="text-[9px] font-bold text-blue-600 truncate max-w-[150px]">{getAssigneesNames(t.assignedTo)}</span>
                                    </div>
                                    <span className="text-[9px] font-bold text-purple-500 flex items-center gap-1 group-hover:translate-x-1 transition-transform">Buka <ChevronRight className="w-3 h-3"/></span>
                                 </div>
                               </div>
                             ))}
                           </div>
                        </div>
                      )}

                      {/* 5. Detail Table in Executive Summary */}
                      <div className="p-6 md:p-8 border-t border-slate-100 bg-white">
                         <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest mb-4 flex items-center gap-2">
                           <FileText className="w-4 h-4 text-blue-500"/> Critical Action Items (Status Aktif)
                         </h4>
                         <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="text-[9px] uppercase tracking-widest font-black text-slate-400 border-b border-slate-200">
                                   <th className="pb-3 px-2">Keterangan Pekerjaan</th>
                                   <th className="pb-3 px-2 hidden md:table-cell">PIC / Penanggung Jawab</th>
                                   <th className="pb-3 px-2">Tenggat Waktu</th>
                                   <th className="pb-3 px-2 text-center">Status Laporan</th>
                                </tr>
                              </thead>
                              <tbody>
                                {activeTasks.filter(t => t.status !== 'done').slice(0, 10).map(t => {
                                   const isOverdue = t.dueDate < nowStrExec && t.status !== 'done';
                                   return (
                                     <tr key={t.id} onClick={() => handleOpenTaskDetail(t)} className="border-b border-slate-100 hover:bg-blue-50 transition-colors cursor-pointer group">
                                        <td className="py-3 px-2">
                                           <div className="font-bold text-slate-800 text-[10px] md:text-xs truncate max-w-[250px] md:max-w-[400px] group-hover:text-blue-700 transition-colors">{t.title}</div>
                                           <div className="text-[9px] text-slate-400 font-bold md:hidden mt-0.5 group-hover:text-blue-500">{getAssigneesNames(t.assignedTo)}</div>
                                        </td>
                                        <td className="py-3 px-2 font-bold text-blue-600 text-[10px] md:text-xs hidden md:table-cell">{getAssigneesNames(t.assignedTo)}</td>
                                        <td className="py-3 px-2 font-bold text-slate-500 text-[10px] md:text-xs flex items-center gap-1.5"><Clock className="w-3 h-3"/> {formatDateTime(t.dueDate)}</td>
                                        <td className="py-3 px-2 text-center">
                                           {isOverdue ? <span className="bg-red-100 text-red-700 px-2.5 py-1 rounded text-[9px] font-black uppercase tracking-widest border border-red-200 shadow-sm">OVERDUE</span> : <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>}
                                        </td>
                                     </tr>
                                   )
                                })}
                                {activeTasks.filter(t => t.status !== 'done').length === 0 && <tr><td colSpan="4" className="py-8 text-center text-xs font-bold text-slate-400 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">Semua tugas kritis telah diselesaikan. Luar biasa!</td></tr>}
                              </tbody>
                            </table>
                         </div>
                      </div>

                    </div>
                  </div>
                );
              })()}

              {/* === MODAL INFO KPI (MUNCUL JIKA TOMBOL INFO DIKLIK) === */}
              {showKpiInfoModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md animate-fade-in print:hidden">
                  <div className="bg-white w-full max-w-3xl rounded-3xl shadow-2xl overflow-hidden flex flex-col relative transform transition-all max-h-[95vh]">
                     <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 md:p-8 text-white text-center relative overflow-hidden shrink-0">
                        <button onClick={() => setShowKpiInfoModal(false)} className="absolute top-4 right-4 bg-white/20 hover:bg-white/40 p-2 rounded-full transition-colors z-10"><X size={20}/></button>
                        <div className="relative z-10">
                           <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm border border-white/30 shadow-inner"><Info size={28}/></div>
                           <h2 className="text-xl md:text-2xl font-black tracking-tight mb-1">Panduan Perhitungan & Metrik Dashboard</h2>
                           <p className="text-blue-100 text-[10px] md:text-xs font-medium">Penjelasan Indikator Kinerja Utama (KPI) & Executive Summary</p>
                        </div>
                     </div>
                     
                     <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar bg-slate-50 space-y-6 flex-1">
                        
                        {/* BAGIAN 1: RUMUS KPI */}
                        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                           <h3 className="font-black text-slate-800 text-sm mb-3 border-b border-slate-100 pb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-blue-500"/> Bagaimana Sistem Menghitung Skor KPI?</h3>
                           <p className="text-xs text-slate-600 leading-relaxed mb-4">Sistem Syntegra menggunakan perhitungan otomatis berbasis <b>Tenggat Waktu (Deadline)</b>. Setiap tugas dievaluasi saat statusnya diubah menjadi Selesai (Done).</p>
                           
                           <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
                              <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-100">
                                 <div className="bg-emerald-500 text-white rounded-md p-1.5 w-fit mb-2"><CheckCircle2 size={14}/></div>
                                 <p className="text-[11px] font-black text-emerald-800 leading-tight">Tepat Waktu (Nilai 100%)</p>
                                 <p className="text-[9px] text-emerald-600 mt-1 font-bold">Tugas selesai SEBELUM melewati batas deadline.</p>
                              </div>
                              <div className="bg-amber-50 p-3 rounded-xl border border-amber-100">
                                 <div className="bg-amber-500 text-white rounded-md p-1.5 w-fit mb-2"><Clock size={14}/></div>
                                 <p className="text-[11px] font-black text-amber-800 leading-tight">Terlambat Selesai (Nilai 50%)</p>
                                 <p className="text-[9px] text-amber-600 mt-1 font-bold">Tugas diselesaikan SETELAH melewati batas deadline.</p>
                              </div>
                              <div className="bg-red-50 p-3 rounded-xl border border-red-100">
                                 <div className="bg-red-500 text-white rounded-md p-1.5 w-fit mb-2"><AlertCircle size={14}/></div>
                                 <p className="text-[11px] font-black text-red-800 leading-tight">Belum Selesai (Nilai 0%)</p>
                                 <p className="text-[9px] text-red-600 mt-1 font-bold">Tugas berstatus Pending, Proses, atau Overdue.</p>
                              </div>
                           </div>

                           <div className="bg-slate-900 p-4 rounded-xl text-white shadow-md text-center mt-2">
                              <h3 className="font-black text-amber-400 text-[10px] uppercase tracking-widest mb-2 border-b border-slate-700 pb-2">Rumus Baku Sistem</h3>
                              <div className="inline-block w-full bg-slate-800 px-4 py-2.5 rounded-lg border border-slate-700 text-[10px] md:text-xs font-black text-emerald-400 shadow-inner">
                                 Skor KPI = [ (Tepat Waktu x 1) + (Terlambat x 0.5) ]<br/> <span className="text-slate-400 block my-1 border-b border-slate-600 w-1/2 mx-auto"></span> Total Seluruh Pekerjaan (Selesai + Aktif)
                              </div>
                           </div>
                        </div>

                        {/* BAGIAN 2: PENJELASAN EXECUTIVE SUMMARY */}
                        <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                           <h3 className="font-black text-slate-800 text-sm mb-3 border-b border-slate-100 pb-3 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-purple-500"/> Arti Komponen Laporan Executive</h3>
                           <p className="text-xs text-slate-600 leading-relaxed mb-4">Berikut adalah penjelasan metrik Enterprise standar yang muncul di Dashboard Laporan Eksekutif Anda:</p>
                           
                           <div className="space-y-4">
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-blue-700 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5"/> Completion Rate (Tingkat Penyelesaian)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Menunjukkan persentase total tugas yang sudah berstatus <b>Selesai</b> (baik tepat waktu maupun terlambat) dibandingkan dengan keseluruhan total tugas. Fokus utamanya adalah melihat "seberapa banyak target pekerjaan yang telah dituntaskan".</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-orange-600 flex items-center gap-1.5"><AlertCircle className="w-3.5 h-3.5"/> Health Risk / Overdue (Risiko Operasional)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Persentase tingkat bahaya operasional. Dihitung dari jumlah tugas yang sudah <b>melewati batas waktu (Overdue) tapi belum dikerjakan/selesai</b>. Semakin tinggi persentasenya, semakin berisiko kinerja divisi tersebut (indikator Bottleneck).</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-purple-600 flex items-center gap-1.5"><Activity className="w-3.5 h-3.5"/> High Priority Active (Prioritas Tinggi)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Total pekerjaan berlabel <b>Tinggi (High Priority)</b> yang saat ini masih aktif (belum selesai). Angka ini menjadi acuan utama bagi Direksi/Manager untuk segera menegur atau mengeksekusi pekerjaan yang paling mendesak di lapangan.</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-slate-700 flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5"/> Operational Status Breakdown (Grafik Bar)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Visualisasi warna yang merepresentasikan rasio kesehatan tugas. <b>Hijau</b> (Tepat), <b>Kuning</b> (Telat), <b>Biru</b> (Diproses), <b>Merah</b> (Bahaya/Overdue), dan <b>Abu-abu</b> (Belum Dimulai). Berguna untuk *scanning* kondisi lapangan dalam hitungan detik.</p>
                              </div>
                              <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                                 <h4 className="text-xs font-black text-red-600 flex items-center gap-1.5"><FileText className="w-3.5 h-3.5"/> Critical Action Items (Tabel Tugas Aktif)</h4>
                                 <p className="text-[10px] text-slate-600 mt-1.5 leading-relaxed font-medium">Menampilkan maksimal 10 daftar pekerjaan yang <b>belum selesai / Overdue</b>. Sangat penting untuk pelacakan (<i>tracking</i>) detail tentang pekerjaan apa yang tertunda beserta siapa Penanggung Jawabnya (PIC).</p>
                              </div>
                           </div>
                        </div>

                     </div>
                     <div className="p-4 md:p-5 border-t border-slate-100 bg-white text-center shrink-0">
                        <button onClick={() => setShowKpiInfoModal(false)} className="bg-slate-900 hover:bg-black text-white px-8 py-3.5 rounded-xl font-bold text-xs transition shadow-md w-full md:w-auto">SAYA MENGERTI, TUTUP PANDUAN</button>
                     </div>
                  </div>
                </div>
              )}

              {urgentTasks.length > 0 && (
                <div className="space-y-3 animate-in slide-in-from-top-4 duration-500">
                  <div className="flex items-center justify-between px-2">
                    <h3 className="font-black text-sm md:text-base text-red-600 flex items-center gap-2">
                      <AlertCircle className="w-5 h-5 animate-pulse" /> Perhatian Khusus ({urgentTasks.length})
                    </h3>
                  </div>
                  <div className="flex gap-4 overflow-x-auto pb-2 px-1 custom-scrollbar">
                    {urgentTasks.map(t => {
                       const nowLocalStr = getNowStr();
                       const isOverdue = t.dueDate < nowLocalStr && t.status !== 'done' && t.status !== 'laporan-cleaning';
                       return (
                         <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className={`min-w-[280px] md:min-w-[320px] p-4 rounded-[1.5rem] border-2 shadow-md cursor-pointer transition-all active:scale-95 bg-white ${isOverdue ? 'border-red-200' : 'border-orange-200'}`}>
                            <div className="flex justify-between items-start mb-3">
                              <span className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider ${isOverdue ? 'bg-red-600 text-white' : 'bg-orange-100 text-orange-700'}`}>
                                {isOverdue ? 'Sudah Lewat Deadline' : 'Mendekati Deadline'}
                              </span>
                              <Badge type={t.priority}>{t.priority}</Badge>
                            </div>
                            <h4 className="text-sm font-black text-slate-800 line-clamp-1 mb-2">{t.title}</h4>
                            <div className="flex items-center justify-between mt-4 pt-3 border-t border-slate-50">
                               <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                                 <Clock className={`w-3.5 h-3.5 ${isOverdue ? 'text-red-500' : 'text-orange-500'}`} />
                                 {formatDateTime(t.dueDate)}
                               </div>
                               <span className="text-[10px] font-bold text-blue-500">Klik Detail &rarr;</span>
                            </div>
                         </div>
                       )
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-3 md:gap-6">
                {[
                  { title: 'Pending', count: activeTasks.filter(t => t.status === 'pending').length, color: 'text-blue-600', bg: 'bg-blue-100' },
                  { title: 'Diproses', count: activeTasks.filter(t => t.status === 'in-progress').length, color: 'text-blue-600', bg: 'bg-blue-100' },
                  { title: 'Selesai', count: activeTasks.filter(t => t.status === 'done').length, color: 'text-emerald-600', bg: 'bg-emerald-100' },
                ].map((stat, i) => (
                  <div key={i} className="bg-white p-4 md:p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col items-center text-center justify-center gap-2">
                    <div className={`w-10 h-10 md:w-14 md:h-14 rounded-full ${stat.bg} ${stat.color} flex items-center justify-center font-black text-lg md:text-2xl`}>
                      {stat.count}
                    </div>
                    <span className="text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest">{stat.title}</span>
                  </div>
                ))}
              </div>

              {/* === TABEL LEADERBOARD KPI KARYAWAN (RUMUS KEADILAN) === */}
              {(currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (() => {
                 const staffKpiData = users.filter(u => {
                    if (u.isResign) return false; 
                    if (u.role === 'admin' || u.role === 'direksi') return false; 
                    if (['admin', 'direksi'].includes(currentUser.role) || currentUser.tm_access_all_tasks) return true;
                    
                    const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                    const myDept = getDept(currentUser.division);
                    const uDept = getDept(u.division);
                    const allowedCustom = currentUser.accessible_divisions || [];
                    
                    return (uDept === myDept || u.division === currentUser.division || allowedCustom.includes(uDept) || allowedCustom.includes(u.division));
                 }).map(u => {
                    // Filter hanya tugas milik karyawan tersebut (Tugas yang ia berikan ke orang lain tidak dihitung ke KPI-nya)
                    const uTasks = tasks.filter(t => {
                        if (!isTaskForUser(t, u.id)) return false;
                        if (kpiFilterMonth && (!t.dueDate || !t.dueDate.startsWith(kpiFilterMonth))) return false;
                        return true;
                    });
                    
                    let uPending = 0, uProgress = 0, uOnTime = 0, uLate = 0, uOverdue = 0;
                    const now = getNowStr();
                    
                    uTasks.forEach(t => {
                        const hasDue = !!t.dueDate;
                        if (t.status === 'done') {
                            if (hasDue && t.completed_at && t.completed_at > t.dueDate) uLate++; else uOnTime++;
                        } else if (t.status === 'laporan-cleaning') {
                            uOnTime++;
                        } else if (t.status === 'pending') {
                            if (hasDue && t.dueDate < now) uOverdue++; else uPending++;
                        } else {
                            if (hasDue && t.dueDate < now) uOverdue++; else uProgress++;
                        }
                    });
                    
                    const totalTugas = uTasks.length;
                    
                    // RUMUS KEADILAN: Menilai Kuantitas (Poin) & Kualitas (%)
                    const totalPoin = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
                    const totalMaxPoin = (uOnTime + uLate + uOverdue) * 10 || 1; 
                    let persentaseKualitas = Math.round((totalPoin / totalMaxPoin) * 100);
                    if (persentaseKualitas < 0) persentaseKualitas = 0;
                    if (totalTugas === 0) persentaseKualitas = 0;

                    return { ...u, uPending, uProgress, uOnTime, uLate, uOverdue, totalTugas, totalPoin, persentaseKualitas };
                 }).sort((a, b) => b.totalPoin - a.totalPoin); 

                 return (
                   <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden w-full mb-8 relative">
                      <div className="p-5 md:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50">
                        <div>
                           <h3 className="font-black text-sm md:text-base text-slate-800 flex items-center gap-2"><BarChart3 className="w-5 h-5 text-indigo-600"/> Papan Peringkat KPI ({kpiFilterMonth ? `Periode ${kpiFilterMonth}` : 'Semua Waktu'})</h3>
                           <p className="text-[10px] text-slate-500 font-bold mt-1 tracking-wide">Poin Produktivitas Adil: Tepat Wkt <span className="text-emerald-600">(+10)</span>, Telat <span className="text-amber-500">(+5)</span>, Overdue <span className="text-red-500">(-5)</span></p>
                        </div>
                        <div className="flex flex-col md:flex-row md:items-center gap-2 shrink-0">
                           <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Filter Periode:</span>
                           <div className="flex items-center gap-2">
                              <input type="month" value={kpiFilterMonth} onChange={(e) => setKpiFilterMonth(e.target.value)} className="px-3 py-2 md:py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-slate-600 focus:outline-none focus:border-indigo-500 shadow-sm" />
                              {kpiFilterMonth && <button onClick={() => setKpiFilterMonth('')} className="text-xs font-bold text-red-500 hover:bg-red-50 px-3 py-2 md:py-1.5 rounded-lg transition-colors border border-red-200 bg-white">Reset</button>}
                           </div>
                        </div>
                      </div>
                      
                      <div className={`overflow-x-auto custom-scrollbar relative ${showAllKpi ? 'pb-4' : 'pb-0'}`}>
                        <table className="w-full text-left border-collapse min-w-[1100px]">
                          <thead>
                            <tr className="bg-white text-[9px] uppercase tracking-widest font-black text-slate-400 border-b border-slate-100">
                               <th className="p-4 w-12 text-center">Rank</th>
                               <th className="p-4 w-56">Karyawan & NIK</th>
                               <th className="p-4 w-48">Departemen (Div)</th>
                               <th className="p-4 text-center bg-slate-50 text-slate-700">Total Kerja</th>
                               <th className="p-4 text-center text-slate-500">Pending</th>
                               <th className="p-4 text-center text-blue-500">Progress</th>
                               <th className="p-4 text-center text-emerald-500">Tepat Wkt</th>
                               <th className="p-4 text-center text-amber-500">Telat Sls</th>
                               <th className="p-4 text-center text-red-500">Overdue</th>
                               <th className="p-4 text-center bg-indigo-50 border-l border-indigo-100 text-indigo-700 w-40">Skor Kinerja</th>
                            </tr>
                          </thead>
                          <tbody>
                             {staffKpiData.slice(0, showAllKpi ? staffKpiData.length : 11).map((staff, idx) => {
                               const isBlurred = !showAllKpi && idx === 10;
                               return (
                               <tr key={staff.id} className={`border-b border-slate-50 transition-all duration-300 ${isBlurred ? 'blur-[3px] opacity-40 select-none pointer-events-none' : 'hover:bg-slate-50'}`}>
                                  <td className="p-4 text-center">
                                    <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-black text-[10px] shadow-sm ${idx === 0 ? 'bg-yellow-400 text-slate-900 border-2 border-yellow-200' : idx === 1 ? 'bg-slate-300 text-slate-800' : idx === 2 ? 'bg-orange-300 text-orange-900' : 'bg-slate-100 text-slate-500'}`}>{idx + 1}</div>
                                  </td>
                                  <td className="p-4">
                                     <p className="font-black text-slate-800 text-xs truncate">{staff.name}</p>
                                     <p className="text-[9px] font-bold text-slate-400 mt-1 uppercase tracking-wider">NIK: {staff.nik || '-'}</p>
                                  </td>
                                  <td className="p-4">
                                     <p className="font-bold text-slate-700 text-[10px] uppercase truncate">{getDepartment(staff.division)}</p>
                                     <p className="text-[9px] font-bold text-slate-400 mt-1 truncate">({staff.division})</p>
                                  </td>
                                  <td className="p-4 text-center font-black text-slate-800 bg-slate-50/50">{staff.totalTugas}</td>
                                  <td className="p-4 text-center font-bold text-slate-500">{staff.uPending}</td>
                                  <td className="p-4 text-center font-bold text-blue-600">{staff.uProgress}</td>
                                  <td className="p-4 text-center font-black text-emerald-600">{staff.uOnTime}</td>
                                  <td className="p-4 text-center font-bold text-amber-600">{staff.uLate}</td>
                                  <td className="p-4 text-center font-black text-red-600">{staff.uOverdue}</td>
                                  <td className="p-4 text-center bg-indigo-50/50 border-l border-indigo-100">
                                     <p className="font-black text-indigo-700 text-lg leading-none mb-1">{staff.totalPoin}</p>
                                     {staff.totalTugas === 0 ? (
                                        <Badge type="pending">N/A (Belum Ada Data)</Badge>
                                     ) : (
                                        <Badge type={staff.persentaseKualitas >= 80 ? 'done' : staff.persentaseKualitas >= 50 ? 'waiting-approval' : 'overdue'}>Kual: {staff.persentaseKualitas}%</Badge>
                                     )}
                                  </td>
                               </tr>
                             )})}
                             {staffKpiData.length === 0 && <tr><td colSpan="10" className="p-8 text-center text-xs font-bold text-slate-400">Belum ada aktivitas tugas dari tim bulan ini.</td></tr>}
                          </tbody>
                        </table>

                        {/* --- TOMBOL OVERLAY TAMPILKAN SELURUH (BLUR EFFECT) --- */}
                        {!showAllKpi && staffKpiData.length > 10 && (
                           <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-white via-white/80 to-transparent flex items-end justify-center pb-6 z-10 pointer-events-none">
                              <button 
                                onClick={() => setShowAllKpi(true)} 
                                className="pointer-events-auto bg-white/90 backdrop-blur-md border border-indigo-200 text-indigo-700 font-black px-6 py-2.5 rounded-full shadow-[0_8px_30px_rgba(79,70,229,0.15)] hover:bg-indigo-50 hover:text-indigo-800 hover:scale-105 active:scale-95 transition-all text-xs flex items-center gap-2"
                              >
                                 <ChevronDown className="w-4 h-4"/> Tampilkan Seluruh Peringkat ({staffKpiData.length} Karyawan)
                              </button>
                           </div>
                        )}

                      </div>

                      {/* --- TOMBOL TUTUP/COLLAPSE JIKA SEDANG EXTEND --- */}
                      {showAllKpi && staffKpiData.length > 10 && (
                         <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-center">
                            <button 
                              onClick={() => setShowAllKpi(false)} 
                              className="bg-white border border-slate-300 text-slate-600 font-black px-6 py-2 rounded-full shadow-sm hover:bg-slate-100 transition-all text-xs flex items-center gap-2"
                            >
                               <ChevronDown className="w-4 h-4 rotate-180"/> Sembunyikan Peringkat
                            </button>
                         </div>
                      )}
                   </div>
                 );
              })()}

              <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden w-full">
                <div className="p-5 md:p-6 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-black text-base md:text-lg text-slate-800">Semua Aktivitas</h3>
                  <button onClick={() => navigateTo('tasks')} className="text-xs font-bold text-blue-600">Lihat Semua</button>
                </div>
                <div className="p-2 md:p-4 mb-5">
                  {activeTasks.slice(0, 5).map((t) => (
                    <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="flex items-center justify-between p-3 md:p-4 hover:bg-slate-50 rounded-2xl cursor-pointer border border-transparent">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-[1rem] flex items-center justify-center shrink-0 shadow-sm ${t.status === 'done' ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                          {t.status === 'done' ? <CheckCircle2 className="w-6 h-6" /> : <FileText className="w-6 h-6" />}
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-slate-800 line-clamp-1">{t.title}</h4>
                          <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tight">Deadline: {formatDateTime(t.dueDate)}</p>
                        </div>
                      </div>
                      <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB: TASKS (KANBAN BOARD VIEW) */}
          {activeTab === 'tasks' && (
            <div className="space-y-4 md:space-y-6 print:hidden animate-in fade-in slide-in-from-bottom-4 duration-500 pb-20 md:pb-0">
               
               {/* BARIS TOMBOL PEMBUATAN TUGAS BARU */}
               <div className="bg-white p-3 md:p-4 rounded-2xl shadow-sm border border-slate-200/60 flex flex-wrap items-center gap-2 md:gap-3 relative z-[60]">
                 <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden md:block mr-2">BUAT TUGAS :</span>
                 
                 {(currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) ? (
                   <>
                     <button type="button" onClick={() => handleOpenTaskModal('regular', 'personal')} className="bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-sm transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                       <CheckSquare className="w-4 h-4 pointer-events-none" /> Tugas Saya
                     </button>
                     <button type="button" onClick={() => handleOpenTaskModal('regular', 'delegate')} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                       <Users className="w-4 h-4 pointer-events-none" /> Beri Tugas
                     </button>
                   </>
                 ) : (
                   <button type="button" onClick={() => handleOpenTaskModal('regular', 'personal')} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                     <Plus className="w-4 h-4 pointer-events-none" /> Tugas Baru
                   </button>
                 )}
                 
                 <button type="button" onClick={() => handleOpenTaskModal('ticketing', 'personal')} className="bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-sm transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                   <Activity className="w-4 h-4 pointer-events-none" /> Request IT
                 </button>
                 
                 {currentUser?.cleaningAccess && (
                   <button type="button" onClick={() => handleOpenTaskModal('cleaning', 'personal')} className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-md transition-all text-xs md:text-sm active:scale-95 cursor-pointer">
                     <Camera className="w-4 h-4 pointer-events-none" /> Laporan OB
                   </button>
                 )}
               </div>

               {/* BARIS PENCARIAN & FILTER */}
               <div className="bg-white p-2 md:p-3 rounded-2xl shadow-sm border border-slate-200/60 flex flex-col md:flex-row items-center gap-2">
                 <div className="flex w-full items-center bg-slate-50 rounded-xl px-4 py-2 border border-slate-100 focus-within:border-blue-300 focus-within:bg-white transition-colors">
                   <Search className="w-5 h-5 text-slate-400 shrink-0" />
                   <input type="text" placeholder="Cari pekerjaan atau PIC..." value={taskSearchQuery} onChange={(e) => setTaskSearchQuery(e.target.value)} className="w-full bg-transparent border-none outline-none pl-3 text-sm font-bold text-slate-700 placeholder:text-slate-400" />
                 </div>
                 
                 <div className="flex w-full md:w-auto gap-2">
                   <input type="month" value={taskFilterMonth} onChange={(e) => {setTaskFilterMonth(e.target.value); setTaskFilterDate('');}} className="w-full md:w-auto px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:border-blue-300" />
                   {(taskFilterMonth || taskFilterDate || taskSearchQuery) && (
                     <button type="button" onClick={() => {setTaskSearchQuery(''); setTaskFilterMonth(''); setTaskFilterDate('');}} className="px-4 py-2 bg-red-50 text-red-600 font-bold text-xs rounded-xl hover:bg-red-100 shrink-0">Reset</button>
                   )}
                 </div>
                 
                 {currentUser?.role === 'admin' && (
                   <div className="flex w-full md:w-auto mt-2 md:mt-0 md:ml-auto">
                      <button type="button" onClick={handleOpenBackup} className="w-full md:w-auto px-4 py-2 bg-slate-800 text-white font-bold text-xs md:text-sm rounded-xl hover:bg-black shadow-md flex items-center justify-center gap-2 transition-all">
                        <DatabaseBackup className="w-4 h-4"/> Backup DB
                      </button>
                   </div>
                 )}
               </div>

               {/* KANBAN BOARD GROUPED BY DATE */}
               {/* PILIHAN MODE: TUGAS SAYA VS MONITORING DELEGASI */}
                <div className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl shadow-sm border border-slate-200/60 w-fit">
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('my_tasks')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${taskViewMode === 'my_tasks' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                  >
                    <CheckSquare className="w-4 h-4" /> Tugas Saya ({myOwnTasks.filter(t => !(isHelpdeskViewer && t.title?.startsWith('[TIKET IT]'))).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('monitoring')}
                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${taskViewMode === 'monitoring' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-100'}`}
                  >
                    <Users className="w-4 h-4" /> Monitoring Delegasi / Tim ({monitoredTasks.filter(t => !(isHelpdeskViewer && t.title?.startsWith('[TIKET IT]'))).length})
                  </button>
                </div>

                {/* KANBAN BOARD GROUPED BY DATE */}
                <div className="min-h-[60vh]">
                  {(() => {
                      // Gunakan sumber data sesuai tab (Tugas Saya vs Monitoring)
                      const baseKanbanTasks = taskViewMode === 'my_tasks' ? myOwnTasks : monitoredTasks;

                      // Filter Tugas
                      const filteredKanbanTasks = baseKanbanTasks.filter(t => {
                        if (isHelpdeskViewer && t.title && t.title.startsWith('[TIKET IT]')) return false;
                        if (taskSearchQuery) {
                          const query = taskSearchQuery.toLowerCase();
                          return t.title.toLowerCase().includes(query) || getAssigneesNames(t.assignedTo).toLowerCase().includes(query);
                        }
                        if (taskFilterMonth && !t.dueDate?.startsWith(taskFilterMonth)) return false;
                        return true;
                     });

                     // Kelompokkan Berdasarkan Tanggal
                     const groupedByDate = filteredKanbanTasks.reduce((acc, t) => {
                        const dateKey = t.dueDate ? t.dueDate.substring(0, 10) : 'Tanpa Tanggal';
                        if (!acc[dateKey]) acc[dateKey] = [];
                        acc[dateKey].push(t);
                        return acc;
                     }, {});

                     // Urutkan Tanggal (Terbaru di atas)
                     const sortedDates = Object.keys(groupedByDate).sort((a,b) => {
                        if (a === 'Tanpa Tanggal') return 1;
                        if (b === 'Tanpa Tanggal') return -1;
                        return new Date(b) - new Date(a); 
                     });

                     if (sortedDates.length === 0) return <div className="bg-white p-10 text-center rounded-[2rem] border border-slate-200 shadow-sm text-slate-400 font-bold text-sm">Tidak ada pekerjaan ditemukan.</div>;

                     return sortedDates.map((dateKey, index) => {
                        const isExpanded = expandedTaskDates[dateKey] !== false; // Default Terbuka
                        const tasksInDate = groupedByDate[dateKey];
                        const dateLabel = dateKey === 'Tanpa Tanggal' ? dateKey : new Date(dateKey).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

                        // Komponen Card Kecil
                        const renderKanbanCard = (t) => {
                           const isOverdue = t.dueDate < getNowStr() && t.status !== 'done';
                           return (
                             <div 
                               key={t.id}
                               draggable
                               onDragStart={(e) => { e.dataTransfer.setData('taskId', t.id); setMovingTaskId(t.id); }}
                               onDragEnd={() => setMovingTaskId(null)}
                               onClick={() => handleOpenTaskDetail(t)}
                               className={`bg-white p-3 md:p-4 rounded-2xl shadow-sm border cursor-grab active:cursor-grabbing hover:-translate-y-1 hover:shadow-md transition-all group flex flex-col gap-2 ${movingTaskId === t.id ? 'opacity-50 border-blue-400 scale-95' : isOverdue ? 'border-red-200' : 'border-slate-200'}`}
                             >
                                <div className="flex justify-between items-start mb-1">
                                   <Badge type={t.priority}>{t.priority}</Badge>
                                   {isOverdue && <AlertCircle className="w-3.5 h-3.5 text-red-500 animate-pulse"/>}
                                   {t.status === 'waiting-approval' && <ShieldCheck className="w-3.5 h-3.5 text-orange-500"/>}
                                </div>
                                <h5 className="font-bold text-xs md:text-sm text-slate-800 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">{t.title}</h5>
                                <div className="flex items-center justify-between mt-auto pt-2 border-t border-slate-50">
                                   <div className="flex -space-x-2">
                                      {getAssigneesArray(t.assignedTo).slice(0,3).map(id => <div key={id} title={getUserName(id)} className="w-6 h-6 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center font-black text-[8px] border-2 border-white shadow-sm">{getAvatar(id)}</div>)}
                                      {getAssigneesArray(t.assignedTo).length > 3 && <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-black text-[8px] border-2 border-white shadow-sm">+{getAssigneesArray(t.assignedTo).length - 3}</div>}
                                   </div>
                                   {t.dueDate && <span className={`text-[9px] font-black tracking-widest ${isOverdue ? 'text-red-500' : 'text-slate-400'}`}>{t.dueDate.substring(11, 16)}</span>}
                                </div>
                             </div>
                           )
                        };

                        return (
                          <div key={dateKey} className="mb-4 bg-white rounded-[2rem] shadow-sm border border-slate-200 overflow-hidden">
                             {/* ACCORDION HEADER */}
                             <button 
                               onClick={() => setExpandedTaskDates(prev => ({...prev, [dateKey]: !isExpanded}))}
                               className="w-full bg-slate-50/80 px-5 py-4 flex items-center justify-between border-b border-slate-100 hover:bg-blue-50/50 transition-colors"
                             >
                                <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-inner shrink-0"><Calendar className="w-4 h-4"/></div>
                                   <h4 className="font-black text-slate-800 text-sm tracking-tight">{dateLabel}</h4>
                                   <span className="bg-white border border-slate-200 text-slate-500 text-[10px] font-black px-2 py-0.5 rounded-md shadow-sm">{tasksInDate.length} Tugas</span>
                                </div>
                                {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400"/> : <ChevronRight className="w-5 h-5 text-slate-400"/>}
                             </button>

                             {/* KANBAN COLUMNS */}
                             <div className={`transition-all duration-500 ${isExpanded ? 'p-4 md:p-6 block' : 'hidden'}`}>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                                   
                                   {/* KOLOM PENDING */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'pending', dateKey)}
                                      className="bg-slate-50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-slate-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-slate-500 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-slate-200">
                                         <span className="w-2 h-2 rounded-full bg-slate-400"></span> Pending <span className="ml-auto bg-slate-200 text-slate-600 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'pending').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'pending').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'pending').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-slate-300 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                   {/* KOLOM IN PROGRESS */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'in-progress', dateKey)}
                                      className="bg-blue-50/50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-blue-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-blue-600 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-blue-100">
                                         <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span> Sedang Diproses <span className="ml-auto bg-blue-200 text-blue-700 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'in-progress').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'in-progress').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'in-progress').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-blue-300/50 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                   {/* KOLOM DONE & WAITING */}
                                   <div 
                                      onDragOver={(e) => e.preventDefault()} 
                                      onDrop={(e) => handleDropTask(e, 'done', dateKey)}
                                      className="bg-emerald-50/50 rounded-[1.5rem] p-3 md:p-4 border-2 border-dashed border-emerald-200 min-h-[150px] flex flex-col"
                                   >
                                      <h4 className="font-black text-emerald-600 uppercase text-[10px] tracking-widest mb-4 flex items-center gap-2 pb-2 border-b border-emerald-100">
                                         <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Selesai / Review <span className="ml-auto bg-emerald-200 text-emerald-700 px-1.5 rounded">{tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').length}</span>
                                      </h4>
                                      <div className="space-y-3 flex-1">
                                         {tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').map(renderKanbanCard)}
                                         {tasksInDate.filter(t => t.status === 'done' || t.status === 'waiting-approval').length === 0 && <div className="h-full flex items-center justify-center text-[10px] font-bold text-emerald-300/50 uppercase">Tarik Ke Sini</div>}
                                      </div>
                                   </div>

                                </div>
                             </div>
                          </div>
                        );
                     });
                  })()}
               </div>
            </div>
          )}

          {/* TAB: HELPDESK IT (KHUSUS TIM IT & MANAGER) */}
          {activeTab === 'tiket_it' && isHelpdeskViewer && (
            <div className="space-y-4 print:hidden animate-in fade-in duration-300 pb-20 md:pb-0">
               <div className="bg-white p-2 md:p-3 rounded-2xl shadow-sm border border-purple-200/60 flex flex-col md:flex-row items-center gap-2">
                 <div className="flex w-full items-center bg-purple-50/50 rounded-xl px-4 py-2 border border-purple-100 focus-within:border-purple-300 focus-within:bg-white transition-colors">
                   <Search className="w-5 h-5 text-purple-400 shrink-0" />
                   <input type="text" placeholder="Cari laporan kendala IT..." value={taskSearchQuery} onChange={(e) => setTaskSearchQuery(e.target.value)} className="w-full bg-transparent border-none outline-none pl-3 text-sm font-bold text-slate-700 placeholder:text-slate-400" />
                 </div>
                 
                 <div className="flex w-full md:w-auto gap-2">
                   <input type="month" value={taskFilterMonth} onChange={(e) => {setTaskFilterMonth(e.target.value); setTaskFilterDate('');}} className="w-full md:w-auto px-4 py-2 bg-purple-50/50 border border-purple-100 rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:border-purple-300" />
                   {(taskFilterMonth || taskFilterDate || taskSearchQuery) && (
                     <button type="button" onClick={() => {setTaskSearchQuery(''); setTaskFilterMonth(''); setTaskFilterDate('');}} className="px-4 py-2 bg-red-50 text-red-600 font-bold text-xs rounded-xl hover:bg-red-100 shrink-0">Reset</button>
                   )}
                 </div>
               </div>

               <div className="bg-white rounded-[2rem] shadow-sm border border-purple-200/60 p-3 md:p-6 min-h-[50vh] pb-20 md:pb-6">
                 <h3 className="px-2 text-xs md:text-sm font-black text-purple-600 uppercase tracking-widest mb-4 border-b border-purple-100 pb-3 flex items-center gap-2">
                    <Activity className="w-4 h-4"/> Daftar Tiket & Kendala Sistem
                 </h3>
                 <div className="space-y-1 overflow-y-auto custom-scrollbar">
                  {myTasks.filter(t => {
                    // HANYA TAMPILKAN YANG JUDULNYA TIKET IT
                    if (!t.title || !t.title.startsWith('[TIKET IT]')) return false; 
                    
                    if (taskSearchQuery) {
                      const query = taskSearchQuery.toLowerCase();
                      const matchTitle = t.title.toLowerCase().includes(query);
                      const assigneesNames = getAssigneesNames(t.assignedTo).toLowerCase();
                      const matchAssignee = assigneesNames.includes(query);
                      if (!matchTitle && !matchAssignee) return false;
                    }
                    if (taskFilterMonth && !t.dueDate.startsWith(taskFilterMonth)) return false;
                    return true;
                  }).map(t => {
                    const nowLocalStr = getNowStr();
                    const isOverdue = t.dueDate < nowLocalStr && t.status !== 'done';
                    const assigneesArr = getAssigneesArray(t.assignedTo);
                    
                    return (  
                      <div key={t.id} onClick={() => handleOpenTaskDetail(t)} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 md:p-4 hover:bg-purple-50/30 rounded-2xl cursor-pointer transition-colors border border-transparent hover:border-purple-100 gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          <div className={`w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm border border-white ${isOverdue ? 'bg-red-100 text-red-600' : t.status === 'done' ? 'bg-emerald-100 text-emerald-600' : 'bg-purple-100 text-purple-600'}`}>
                            {t.status === 'done' ? <CheckCircle2 className="w-6 h-6" /> : isOverdue ? <AlertCircle className="w-6 h-6"/> : <Activity className="w-6 h-6" />}
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="text-sm md:text-base font-black text-slate-800 line-clamp-1 mb-1">{t.title.replace('[TIKET IT] ', '')}</h4>
                            <div className="flex items-center gap-2 text-[10px] md:text-xs font-bold text-slate-400">
                              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5"/> {formatDateTime(t.dueDate)}</span>
                              <span>•</span>
                              <span className="truncate">Pelapor: {getUserName(t.assignedBy)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-row sm:flex-col items-center sm:items-end gap-2 shrink-0 pl-16 sm:pl-0">
                          {isOverdue && <span className="text-[9px] font-black text-white bg-red-600 px-2 py-1 rounded-md uppercase tracking-wider shadow-sm">Overdue</span>}
                          {!isOverdue && <Badge type={t.status}>{t.status.replace('-', ' ')}</Badge>}
                          <div className="hidden sm:flex -space-x-2 mt-1">
                            {assigneesArr.slice(0,3).map(id => <div key={id} title={getUserName(id)} className="w-6 h-6 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center font-black text-[9px] border-2 border-white relative z-10">{getAvatar(id)}</div>)}
                            {assigneesArr.length > 3 && <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center font-black text-[9px] border-2 border-white relative z-0">+{assigneesArr.length - 3}</div>}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                  {myTasks.filter(t => t.title && t.title.startsWith('[TIKET IT]')).length === 0 && <div className="p-10 text-center text-sm font-bold text-slate-400">Belum ada kendala IT yang dilaporkan.</div>}
                 </div>
               </div>
            </div>
          )}

          {/* TAB: LAPORAN */}
          {activeTab === 'laporan' && (
            <div className="space-y-4 md:space-y-6 animate-in fade-in duration-300 print:space-y-0 pb-24 md:pb-0">
              {/* Notifikasi khusus HP */}
              <div className="md:hidden bg-blue-50 border border-blue-200 p-4 rounded-2xl mb-4 shadow-sm text-center">
                 <Printer className="w-8 h-8 text-blue-500 mx-auto mb-2" />
                 <h4 className="text-blue-800 font-black text-sm">Mode Cetak Aktif</h4>
                 <p className="text-blue-600 font-medium text-[10px] mt-1">Disarankan mengunduh PDF melalui perangkat Komputer/Laptop untuk hasil terbaik.</p>
              </div>

              <Card className="p-3 md:p-4 mb-3 md:mb-4 bg-white border-blue-200 border-2 shadow-sm print:hidden">
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-end justify-between">
                  <div className="w-full md:w-1/2">
                    <h3 className="font-black text-sm md:text-base text-slate-800 mb-3 md:mb-4 flex items-center gap-2"><Filter className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Filter Periode Laporan</h3>
                    <div className="flex items-center gap-3">
                      <input type="month" value={reportFilterMonth} onChange={(e) => setReportFilterMonth(e.target.value)} className="w-full md:w-2/3 px-3 py-2 md:px-4 md:py-3 border border-slate-300 rounded-xl font-bold text-sm md:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-sm" />
                      {reportFilterMonth && <button type="button" onClick={() => setReportFilterMonth('')} className="text-xs md:text-sm font-bold text-red-500 hover:text-red-700 bg-red-50 px-3 py-2 rounded-xl">Reset</button>}
                    </div>
                  </div>

                  {(currentUser.role !== 'staff' || currentUser.tm_print_reports) && (
                    <div className="w-full md:w-1/2">
                      <h3 className="font-black text-sm md:text-base text-slate-800 mb-3 md:mb-4 flex items-center gap-2"><Users className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Pilih Laporan Karyawan</h3>
                      <select value={reportTargetUserId} onChange={(e) => setReportTargetUserId(e.target.value)} className="w-full px-3 py-2 md:px-4 md:py-3 border border-slate-300 flex items-center rounded-xl font-bold text-sm md:text-base text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-sm">
                         <option value="ALL">-- CETAK LAPORAN SEMUA KARYAWAN --</option>
                         {users.filter(u => {
                            if (u.isResign) return false; // Sembunyikan dari pilihan Laporan
                            if (u.role === 'admin' || u.role === 'direksi') return false; // Abaikan level atas
                            if (['admin', 'direksi', 'manager'].includes(currentUser.role) || currentUser.tm_access_all_tasks || currentUser.tm_print_reports) return true;
                            return u.division === currentUser.division;
                         }).map(u => (
                           <option key={u.id} value={u.id}>{u.name} - {u.role.toUpperCase()} (Divisi {u.division})</option>
                         ))}
                      </select>
                    </div>
                  )}
                </div>
              </Card>

              {(() => {
                const isGlobalMode = (currentUser.role !== 'staff' || currentUser.tm_print_reports) && (reportTargetUserId === 'ALL');
                let targetUser = null;

                if (isGlobalMode) {
                  targetUser = { id: 'ALL', name: 'Semua Karyawan & Staff', position: 'Berbagai Posisi', division: 'Seluruh Divisi' };
                } else if (currentUser.role === 'staff' && !currentUser.tm_print_reports) {
                  targetUser = currentUser; 
                } else {
                  targetUser = users.find(u => String(u.id) === String(reportTargetUserId));
                }
                
                if (!targetUser) return (
                   <div className="p-6 text-center bg-white rounded-2xl border border-slate-200 shadow-sm print:hidden">
                      <p className="text-slate-500 font-bold text-sm">Silakan pilih karyawan di atas.</p>
                   </div>
                );

                let targetTasks = isGlobalMode ? tasks : tasks.filter(t => isTaskForUser(t, targetUser.id));
                if (reportFilterMonth) {
                  targetTasks = targetTasks.filter(t => t.dueDate.startsWith(reportFilterMonth));
                }

                const tTotal = targetTasks.length;
                let totalKpiScore = 0;
                let tDoneOnTime = 0;
                let tDoneLate = 0;

                targetTasks.forEach(t => {
                  const hasDue = !!t.dueDate;
                  if (t.status === 'done') {
                    if (hasDue && t.completed_at && t.completed_at > t.dueDate) {
                      tDoneLate++;
                      totalKpiScore += 0.5; 
                    } else {
                      tDoneOnTime++;
                      totalKpiScore += 1;   
                    }
                  }
                });

                const tRate = tTotal === 0 ? 0 : Math.round((totalKpiScore / tTotal) * 100);
                const tDoneTotal = tDoneOnTime + tDoneLate;
                const periodeCetak = reportFilterMonth 
                  ? new Date(reportFilterMonth + '-01').toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) 
                  : new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

                let individualKpis = [];
                if (isGlobalMode) {
                   individualKpis = users.filter(u => !u.isResign && (u.role === 'staff' || u.role === 'manager')).map(user => {
                      let uTasks = tasks.filter(t => isTaskForUser(t, user.id));
                      if (reportFilterMonth) uTasks = uTasks.filter(t => t.dueDate && t.dueDate.startsWith(reportFilterMonth));
                      
                      const utTotal = uTasks.length;
                      let utScore = 0; let utOnTime = 0; let utLate = 0;
                      
                      uTasks.forEach(t => {
                         const hasDue = !!t.dueDate;
                         if (t.status === 'done') {
                            if (hasDue && t.completed_at && t.completed_at > t.dueDate) { utLate++; utScore += 0.5; }
                            else { utOnTime++; utScore += 1; }
                         } else if (t.status === 'laporan-cleaning') {
                            utOnTime++; utScore += 1;
                         }
                      });
                      const utRate = utTotal === 0 ? 0 : Math.round((utScore / utTotal) * 100);
                      return { ...user, total: utTotal, onTime: utOnTime, late: utLate, rate: utRate };
                   }).sort((a, b) => b.rate - a.rate); // Otomatis ranking dari yang tertinggi
                }

                return (
                  <div className={`${isGeneratingPDF ? '' : 'max-h-[calc(100vh-260px)] overflow-y-auto custom-scrollbar'} pb-10`}>
                    
                    {!isGeneratingPDF && (
                      <div className="flex justify-between items-center bg-slate-900 text-white px-5 py-3.5 rounded-2xl mb-4 shadow-md print:hidden max-w-[794px] mx-auto">
                        <div className="flex items-center gap-3">
                          <Printer className="w-5 h-5 text-amber-400 shrink-0" />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider">Pratinjau Dokumen A4 Portrait</p>
                            <p className="text-[10px] text-slate-400 font-medium">Tata letak laporan telah disesuaikan secara presisi untuk kertas A4 Portrait.</p>
                          </div>
                        </div>
                        <button type="button" onClick={handleDownloadPDF} className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 text-white hover:bg-blue-500 rounded-xl font-black text-xs shadow-md transition-all shrink-0 cursor-pointer">
                          <Download className="w-4 h-4"/> Unduh PDF (A4)
                        </button>
                      </div>
                    )}

                    <Card
                      id="report-pdf-content"
                      className={`bg-white mx-auto ${
                        isGeneratingPDF
                          ? 'w-[718px] max-w-[718px] pt-1 px-1 pb-8 border-0 shadow-none rounded-none text-slate-900 overflow-visible'
                          : 'w-full max-w-[794px] p-6 md:p-10 border border-slate-200 shadow-lg rounded-xl overflow-hidden'
                      }`}
                    >
                      {/* KOP SURAT KORPORAT RESMI */}
                      <div className="border-b-[3px] border-slate-900 pb-3.5 mb-1 flex justify-between items-center gap-4 pdf-no-break">
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 flex items-center justify-center shrink-0">
                            <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                          </div>
                          <div>
                            <h1 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{sysConfig.brandName}</h1>
                            <p className="text-[10px] font-semibold text-slate-600 mt-1.5 leading-snug">
                              Komp. Ruko BSD Sektor VII, Jl. Pahlawan Seribu No.63 - 64 Blok RN,<br />
                              Lengkong Wetan, Kec. Serpong, Kota Tangerang Selatan, Banten 15310
                            </p>
                            <p className="text-[10px] font-bold text-slate-700 mt-0.5">Telp: 0800 1778889</p>
                          </div>
                        </div>
                      </div>
                      <div className="border-b border-amber-500 mb-5"></div>

                      {/* JUDUL LAPORAN */}
                      <div className="text-center mb-5 pdf-no-break">
                        <h2 className="text-base font-black text-slate-900 uppercase tracking-[0.15em]">
                          {isGlobalMode ? 'LAPORAN KINERJA GLOBAL' : 'LAPORAN KINERJA KARYAWAN'}
                        </h2>
                        <div className="w-48 h-[1.5px] bg-slate-800 mx-auto my-1"></div>
                        <p className="text-[11px] text-slate-600 font-bold">Periode Evaluasi: {periodeCetak}</p>
                      </div>

                      {/* KOTAK INFORMASI KARYAWAN / TARGET */}
                      <div className="mb-6 border border-slate-300 rounded-lg overflow-hidden bg-slate-50/60 pdf-no-break">
                        <div className="grid grid-cols-4 divide-x divide-slate-300">
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Karyawan / Target</span>
                            <span className="font-black text-slate-900 text-xs block mt-1 leading-snug break-words">{targetUser.name}</span>
                          </div>
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Posisi Jabatan</span>
                            <span className="font-bold text-slate-800 text-xs block mt-1 leading-snug break-words">{targetUser.position || '-'}</span>
                          </div>
                          <div className="p-3">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Departemen / Divisi</span>
                            <span className="font-bold text-slate-800 text-xs block mt-1 leading-snug break-words">{targetUser.division || '-'}</span>
                          </div>
                          <div className="p-3 bg-white">
                            <span className="block text-[8px] font-black text-slate-400 uppercase tracking-widest">Pencapaian (KPI)</span>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className={`font-black text-lg leading-none ${tRate >= 80 ? 'text-emerald-600' : tRate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>{tRate}%</span>
                              <span className="text-[8px] font-bold text-slate-500">({tDoneTotal}/{tTotal} Selesai)</span>
                            </div>
                            <span className="block text-[8px] font-bold text-slate-500 mt-1">
                              Tepat: {tDoneOnTime} | Telat: {tDoneLate} | Total: {tTotal}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* REKAP KPI PERORANGAN (JIKA MODE GLOBAL) */}
                      {isGlobalMode && (
                        <div className="w-full mb-6">
                          <div className="flex items-center justify-between mb-2 pdf-no-break">
                            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                              <BarChart3 className="w-3.5 h-3.5 text-slate-700"/> I. Rekapitulasi KPI Perorangan
                            </h3>
                            <span className="text-[9px] font-bold text-slate-500">Total Personel: {individualKpis.length}</span>
                          </div>

                          <div className="w-full">
                            {/* Header Rekap */}
                            <div className="grid grid-cols-12 bg-slate-800 text-white uppercase tracking-wider font-black text-[8px] border border-slate-800 pdf-no-break">
                              <div className="col-span-1 px-2 py-2 text-center border-r border-slate-700">No</div>
                              <div className="col-span-4 px-2.5 py-2 border-r border-slate-700">Nama Karyawan</div>
                              <div className="col-span-2 px-2 py-2 border-r border-slate-700">Divisi</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Total</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Tepat</div>
                              <div className="col-span-1 px-1.5 py-2 text-center border-r border-slate-700">Telat</div>
                              <div className="col-span-2 px-2 py-2 text-center">Skor KPI</div>
                            </div>

                            {/* Body Rekap */}
                            {individualKpis.length === 0 ? (
                              <div className="py-4 text-center text-[10px] font-bold text-slate-400 border border-t-0 border-slate-300">Belum ada data.</div>
                            ) : individualKpis.map((kpi, idx) => (
                              <div
                                key={kpi.id}
                                className={`grid grid-cols-12 text-[9px] border border-slate-300 -mt-[1px] pdf-no-break ${idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}`}
                              >
                                <div className="col-span-1 px-2 py-1.5 font-bold text-slate-600 border-r border-slate-300 text-center">{idx + 1}</div>
                                <div className="col-span-4 px-2.5 py-1.5 font-bold text-slate-800 border-r border-slate-300 break-words">{kpi.name}</div>
                                <div className="col-span-2 px-2 py-1.5 font-semibold text-slate-600 border-r border-slate-300 break-words">{kpi.division}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-blue-700 border-r border-slate-300 text-center">{kpi.total}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-emerald-700 border-r border-slate-300 text-center">{kpi.onTime}</div>
                                <div className="col-span-1 px-1.5 py-1.5 font-bold text-amber-600 border-r border-slate-300 text-center">{kpi.late}</div>
                                <div className={`col-span-2 px-2 py-1.5 font-black text-center ${kpi.rate >= 80 ? 'text-emerald-600' : kpi.rate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>{kpi.rate}%</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* RINCIAN AKTIVITAS PEKERJAAN */}
                      <div className="w-full">
                        <div className="flex items-center justify-between mb-2 pdf-no-break">
                          <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-slate-700"/> {isGlobalMode ? 'II. Rincian Aktivitas Pekerjaan' : 'Rincian Aktivitas Pekerjaan'}
                          </h3>
                          <span className="text-[9px] font-bold text-slate-500">Total Aktivitas: {targetTasks.length} Tugas</span>
                        </div>

                        <div className="w-full">
                          {/* Table Header (Self-contained Grid Row) */}
                          <div className="flex w-full bg-slate-800 text-white uppercase tracking-wider font-black text-[8px] border border-slate-800 pdf-no-break">
                            <div className="w-[5%] px-1.5 py-2 text-center border-r border-slate-700 shrink-0">No</div>
                            <div className="w-[30%] px-2.5 py-2 border-r border-slate-700 shrink-0">Deskripsi Tugas</div>
                            <div className="w-[17%] px-2 py-2 border-r border-slate-700 shrink-0">Dikerjakan Oleh</div>
                            <div className="w-[21%] px-2 py-2 border-r border-slate-700 shrink-0">Pemberi & Waktu</div>
                            <div className="w-[16%] px-2 py-2 border-r border-slate-700 shrink-0">Data Approval</div>
                            <div className="w-[11%] px-1.5 py-2 text-center shrink-0">Status</div>
                          </div>

                          {/* Table Body (Each Row has full 4-side border so page breaks never leave hanging lines) */}
                          {targetTasks.length === 0 ? (
                            <div className="py-6 text-center text-[10px] font-bold text-slate-400 border border-t-0 border-slate-300">
                              Tidak ada rincian pekerjaan pada periode ini.
                            </div>
                          ) : targetTasks.map((t, index) => {
                            const nowLocalStr = getNowStr();
                            const isNotDoneOverdue = t.dueDate && t.dueDate < nowLocalStr && t.status !== 'done' && t.status !== 'laporan-cleaning';
                            const isDoneLate = t.status === 'done' && t.dueDate && t.completed_at && t.completed_at > t.dueDate;
                            const statusLabel = t.status === 'done' ? 'SELESAI' : t.status === 'in-progress' ? 'IN-PROGRESS' : t.status === 'waiting-approval' ? 'WAITING' : t.status === 'laporan-cleaning' ? 'SELESAI (OB)' : String(t.status).toUpperCase();

                            return (
                              <div
                                key={t.id}
                                onClick={() => !isGeneratingPDF && handleOpenTaskDetail(t)}
                                className={`flex w-full text-[9px] border border-slate-300 -mt-[1px] pdf-no-break transition-colors ${
                                  index % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                                } ${!isGeneratingPDF ? 'cursor-pointer hover:bg-blue-50/40' : ''}`}
                              >
                                <div className="w-[5%] px-1.5 py-2 font-bold text-slate-600 border-r border-slate-300 text-center shrink-0">
                                  {index + 1}
                                </div>

                                <div className="w-[30%] px-2.5 py-2 font-bold text-slate-800 border-r border-slate-300 break-words leading-snug shrink-0">
                                  {t.title}
                                </div>

                                <div className="w-[17%] px-2 py-2 font-bold text-blue-700 border-r border-slate-300 break-words leading-snug uppercase shrink-0">
                                  {getAssigneesNames(t.assignedTo)}
                                </div>

                                <div className="w-[21%] px-2 py-2 border-r border-slate-300 shrink-0">
                                  <div className="flex flex-col gap-0.5 leading-tight">
                                    <span className="text-slate-600">Oleh: <span className="font-bold text-slate-900 uppercase">{getUserName(t.assignedBy)}</span></span>
                                    <span className="text-slate-600">Diberikan: <span className="font-bold text-slate-800">{t.created_at ? formatDateTime(t.created_at) : '-'}</span></span>
                                    <span className="text-slate-600">Deadline: <span className={`font-bold ${isNotDoneOverdue ? 'text-red-600' : 'text-slate-800'}`}>{t.dueDate ? formatDateTime(t.dueDate) : '-'}</span></span>
                                  </div>
                                </div>

                                <div className="w-[16%] px-2 py-2 border-r border-slate-300 shrink-0">
                                  <div className="flex flex-col gap-0.5 leading-tight">
                                    <span className="text-slate-600">Selesai: <span className="font-bold text-emerald-700">{t.completed_at ? formatDateTime(t.completed_at) : '-'}</span></span>
                                    <span className="text-slate-600">Approve: <span className="font-bold text-blue-700 uppercase">{t.approved_by ? getUserName(t.approved_by) : '-'}</span></span>
                                  </div>
                                </div>

                                <div className="w-[11%] px-1.5 py-2 text-center uppercase tracking-wider shrink-0 flex flex-col items-center justify-center">
                                  <span className={`text-[8.5px] font-black leading-snug ${
                                    t.status === 'done' || t.status === 'laporan-cleaning'
                                      ? 'text-emerald-700'
                                      : t.status === 'in-progress'
                                      ? 'text-blue-700'
                                      : t.status === 'waiting-approval'
                                      ? 'text-amber-600'
                                      : 'text-slate-600'
                                  }`}>
                                    {statusLabel}
                                  </span>
                                  {isDoneLate && (
                                    <span className="text-[7px] font-extrabold text-amber-600 leading-tight mt-0.5">
                                      (Telat)
                                    </span>
                                  )}
                                  {isNotDoneOverdue && (
                                    <span className="text-[7px] font-extrabold text-red-600 leading-tight mt-0.5">
                                      (Overdue)
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* BLOK PENGESAHAN / TANDA TANGAN */}
                      <div className="flex justify-between items-end pt-7 pb-6 px-6 pdf-no-break">
                        <div className="text-center w-52">
                          <p className="text-[10px] font-bold text-slate-700 leading-snug">
                            Mengetahui,<br/>
                            <span className="font-black text-slate-900">{isGlobalMode ? 'Direktur Utama' : 'Manager Divisi'}</span>
                          </p>
                          <div className="h-14"></div>
                          <p className="font-bold text-slate-800 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[10px] leading-normal">
                            ( ......................................... )
                          </p>
                        </div>

                        <div className="text-center w-52">
                          <p className="text-[10px] font-bold text-slate-700 leading-snug">
                            Tangerang Selatan, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br/>
                            <span className="font-black text-slate-900">{isGlobalMode ? 'System Admin' : 'Pembuat Laporan'}</span>
                          </p>
                          <div className="h-14"></div>
                          <p className="font-black text-slate-900 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[10px] leading-normal">
                            {isGlobalMode ? currentUser.name : targetUser.name}
                          </p>
                        </div>
                      </div>
                    </Card>
                  </div>
                )
              })()}
            </div>
          )}

          {/* TAB: TIM DIVISI (GROUPED VIEW & PROFESSIONAL CARDS) */}
          {activeTab === 'division' && (currentUser.role === 'admin' || currentUser.role === 'direksi' || currentUser.role === 'manager' || currentUser.tm_monitor_division) && (() => {
              // 1. Saring Karyawan yang boleh dilihat
              const filteredStaff = users.filter(u => {
                 if (u.isResign) return false; // Sembunyikan kartu karyawan resign dari layar pantau
                 if (!(u.role === 'staff' || u.role === 'manager')) return false;
                 if (selectedDivision !== 'Semua Divisi') return u.division === selectedDivision;
                 if (currentUser.role === 'admin' || currentUser.tm_access_all_tasks) return true;

                 const getDept = (divName) => { const d = divisions.find(x => x.name === divName); return d ? d.department_name : divName; };
                 const uDept = getDept(u.division);
                 const myDept = getDept(currentUser.division);

                 if (currentUser.role === 'staff') return u.division === currentUser.division;
                 const allowedCustom = currentUser.accessible_divisions || [];
                 return (uDept === myDept || u.division === currentUser.division || allowedCustom.includes(uDept) || allowedCustom.includes(u.division));
              });

              // 2. Kelompokkan berdasarkan Departemen -> Divisi
              const groupedData = {};
              filteredStaff.forEach(staff => {
                  const dept = getDepartment(staff.division) || 'Tanpa Departemen';
                  const div = staff.division || 'Tanpa Divisi';
                  if (!groupedData[dept]) groupedData[dept] = {};
                  if (!groupedData[dept][div]) groupedData[dept][div] = [];
                  groupedData[dept][div].push(staff);
              });

              if (Object.keys(groupedData).length === 0) {
                 return <div className="p-10 text-center text-slate-400 font-bold bg-white rounded-2xl border border-slate-200 m-6">Tidak ada karyawan yang ditemukan di area pantauan Anda.</div>;
              }

              return (
                <div className="print:hidden animate-in fade-in duration-300 md:p-8">
                  {/* --- FILTER PERIODE KPI UNTUK PANTAU DIVISI --- */}
                  <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-[2rem] shadow-sm border border-slate-200">
                     <div className="flex items-center gap-3">
                        <div className="bg-indigo-100 text-indigo-600 p-2 rounded-xl"><Filter size={18}/></div>
                        <div>
                          <h3 className="font-black text-sm text-slate-800 tracking-tight">Filter Periode KPI Karyawan</h3>
                          <p className="text-[10px] text-slate-500 font-bold mt-0.5 uppercase tracking-widest">{kpiFilterMonth ? `Data ditampilkan: ${kpiFilterMonth}` : 'Menampilkan Semua Waktu (All-Time)'}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-2 w-full md:w-auto">
                        <input type="month" value={kpiFilterMonth} onChange={(e) => setKpiFilterMonth(e.target.value)} className="w-full md:w-auto px-4 py-2 border border-slate-300 rounded-xl text-xs md:text-sm font-bold text-slate-700 focus:outline-none focus:border-indigo-500 shadow-sm" />
                        {kpiFilterMonth && <button onClick={() => setKpiFilterMonth('')} className="px-4 py-2 text-xs font-bold text-red-500 hover:bg-red-50 border border-red-200 bg-white rounded-xl transition-colors shadow-sm">Reset</button>}
                     </div>
                  </div>

                  {Object.keys(groupedData).sort().map(dept => (
                    <div key={dept} className="mb-12 bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-200">
                       <h2 className="text-lg md:text-xl font-black text-slate-800 mb-6 pb-3 border-b-[3px] border-slate-100 flex items-center gap-3 uppercase tracking-tight">
                          <div className="bg-blue-100 text-blue-600 p-2 rounded-xl"><Building size={20}/></div>
                          DEPARTEMEN {dept}
                       </h2>
                       
                       <div className="space-y-8">
                          {Object.keys(groupedData[dept]).sort().map(div => (
                             <div key={div}>
                                <h3 className="text-xs md:text-sm font-black text-slate-500 mb-4 ml-2 border-l-4 border-amber-500 pl-3 uppercase tracking-widest flex items-center gap-2">
                                  <Users size={14}/> DIVISI {div}
                                </h3>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-5">
                                  {groupedData[dept][div].map(staff => {
                                      // Gunakan filter periode jika ada, jika tidak tampilkan Semua Waktu
                                      const filteredTasks = tasks.filter(t => {
                                          if (!isTaskForUser(t, staff.id)) return false;
                                          if (kpiFilterMonth && (!t.dueDate || !t.dueDate.startsWith(kpiFilterMonth))) return false;
                                          return true;
                                      });
                                      
                                      let uOnTime = 0, uLate = 0, uOverdue = 0;
                                      let uPendingCount = 0, uProgressCount = 0, uDoneCount = 0; // Untuk Card Bottom Stats
                                      const now = getNowStr();
                                      
                                      filteredTasks.forEach(t => {
                                          const hasDue = !!t.dueDate;
                                          if (t.status === 'done') {
                                              uDoneCount++;
                                              if (hasDue && t.completed_at && t.completed_at > t.dueDate) uLate++; else uOnTime++;
                                          } else if (t.status === 'laporan-cleaning') {
                                              uDoneCount++;
                                              uOnTime++;
                                          } else if (t.status === 'pending') {
                                              uPendingCount++;
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          } else if (t.status === 'in-progress') {
                                              uProgressCount++;
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          } else {
                                              if (hasDue && t.dueDate < now) uOverdue++;
                                          }
                                      });
                                      
                                      const totalPoin = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
                                      const totalMaxPoin = (uOnTime + uLate + uOverdue) * 10 || 1;
                                      let persentaseKualitas = Math.round((totalPoin / totalMaxPoin) * 100);
                                      if (persentaseKualitas < 0) persentaseKualitas = 0;
                                      if (filteredTasks.length === 0) persentaseKualitas = 0;

                                      return (
                                        <Card key={staff.id} className="p-0 flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all border border-slate-200 overflow-hidden bg-white group">
                                          {/* TOP HEADER: BADGES */}
                                          <div className={`p-4 border-b border-slate-100 flex justify-between items-center transition-colors ${filteredTasks.length === 0 ? 'bg-slate-50' : persentaseKualitas >= 80 ? 'bg-emerald-50/50' : persentaseKualitas >= 50 ? 'bg-amber-50/50' : 'bg-red-50/50'}`}>
                                             <div className="flex flex-col">
                                               <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Skor Akurasi</span>
                                               <span className={`font-black text-lg md:text-xl leading-none ${filteredTasks.length === 0 ? 'text-slate-400' : persentaseKualitas >= 80 ? 'text-emerald-600' : persentaseKualitas >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                                 {filteredTasks.length === 0 ? 'N/A' : `${persentaseKualitas}%`}
                                               </span>
                                             </div>
                                             <div className="flex flex-col items-end">
                                               <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest mb-0.5">Total Poin</span>
                                               <span className="font-black text-lg md:text-xl leading-none text-indigo-600">{totalPoin}</span>
                                             </div>
                                          </div>

                                          {/* MIDDLE: PROFILE */}
                                          <div className="p-5 flex items-center gap-4 bg-white">
                                            <div className="w-14 h-14 bg-gradient-to-br from-slate-800 to-slate-700 text-white font-black text-xl rounded-full flex items-center justify-center shadow-md shrink-0 border-[3px] border-white ring-2 ring-slate-100 group-hover:scale-105 transition-transform">
                                               {staff.avatar}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                               <h3 className="font-black text-sm md:text-base text-slate-900 truncate tracking-tight">{staff.name}</h3>
                                               <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest truncate mt-0.5">{staff.position}</p>
                                            </div>
                                          </div>

                                          {/* BOTTOM: TASK STATS */}
                                          <div className="grid grid-cols-3 bg-slate-50 border-t border-slate-100 divide-x divide-slate-100 mt-auto">
                                             <div className="py-3 flex flex-col items-center justify-center">
                                               <span className="text-sm font-black text-slate-600">{uPendingCount}</span>
                                               <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Pending</span>
                                             </div>
                                             <div className="py-3 flex flex-col items-center justify-center bg-blue-50/30">
                                               <span className="text-sm font-black text-blue-600">{uProgressCount}</span>
                                               <span className="text-[8px] font-bold text-blue-400 uppercase tracking-widest mt-0.5">Progress</span>
                                             </div>
                                             <div className="py-3 flex flex-col items-center justify-center">
                                               <span className="text-sm font-black text-emerald-600">{uDoneCount}</span>
                                               <span className="text-[8px] font-bold text-emerald-500 uppercase tracking-widest mt-0.5">Selesai</span>
                                             </div>
                                          </div>
                                        </Card>
                                      )
                                  })}
                                </div>
                             </div>
                          ))}
                       </div>
                    </div>
                  ))}
                </div>
              );
          })()}

          {/* TAB: PENGATURAN & PENGGUNA (UNIFIED VIEW) */}
          {activeTab === 'admin_settings' && (currentUser.role === 'admin' || currentUser.tm_manage_system) && (
            <div className="flex flex-col h-[calc(100vh-140px)] md:h-[calc(100vh-120px)] animate-in fade-in duration-300 pb-20 md:pb-0 -mx-3 md:mx-0">
              
              {/* HEADER TAB NAVIGATION (PIL) */}
              <div className="flex overflow-x-auto custom-scrollbar gap-2 p-1.5 bg-slate-200/50 rounded-2xl w-full md:w-fit mb-4 md:mb-6 shadow-inner border border-slate-200/60 shrink-0 px-3 md:px-1.5 mx-3 md:mx-0">
                 <button onClick={() => setSettingsActiveTab('pengguna')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'pengguna' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <Users size={16}/> Kelola Pengguna
                 </button>
                 <button onClick={() => setSettingsActiveTab('struktur')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'struktur' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <Building size={16}/> Struktur Organisasi
                 </button>
                 <button onClick={() => setSettingsActiveTab('keamanan')} className={`px-4 py-2.5 rounded-xl text-xs md:text-sm font-black transition-all duration-300 flex items-center gap-2 whitespace-nowrap ${settingsActiveTab === 'keamanan' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}>
                   <ShieldCheck size={16}/> Keamanan & Sistem
                 </button>
              </div>

              {/* TAB CONTENTS (RENDERED DYNAMICALLY) */}
              <div className="flex-1 overflow-hidden relative mx-3 md:mx-0">
                 
                 {/* 1. KONTEN KELOLA PENGGUNA */}
                 {settingsActiveTab === 'pengguna' && (
                    <div className="h-full flex flex-col animate-in slide-in-from-right-8 fade-in duration-500">
                      <Card className="border-0 shadow-sm overflow-hidden bg-white flex flex-col h-full rounded-[2rem]">
                         <div className="p-4 md:p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4 shrink-0 bg-slate-50/50">
                           <div className="flex items-center gap-3">
                             <h3 className="font-black text-base md:text-xl text-slate-800 flex items-center gap-2 shrink-0"><Users className="w-4 h-4 md:w-5 md:h-5 text-blue-500"/> Daftar Akun Karyawan</h3>
                             {selectedUsers.length > 0 && (
                               <button type="button" onClick={handleBulkDeleteUsers} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-bold border border-red-200 transition-colors animate-in zoom-in">
                                 <Trash2 className="w-3.5 h-3.5" /> Hapus {selectedUsers.length} Terpilih
                               </button>
                             )}
                           </div>
                           <div className="relative w-full md:w-64 shrink-0">
                             <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                             <input type="text" placeholder="Cari nama atau NIK..." value={userSearchQuery} onChange={(e) => setUserSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-xs md:text-sm font-bold focus:border-blue-500 outline-none bg-white shadow-sm transition-colors" />
                           </div>
                         </div>

                         <div className="flex-1 overflow-y-auto custom-scrollbar relative bg-slate-50/50 p-4 space-y-6">
                            <p className="text-[10px] text-slate-500 mb-2 font-medium flex items-center gap-2"><GripVertical size={14}/> <i>Tarik dan lepas (Drag & Drop) kartu karyawan ke kolom departemen lain untuk memutasi mereka secara instan.</i></p>
                            
                            {departments.map(dept => {
                               const deptUsers = users.filter(u => !u.isResign && getDepartment(u.division) === dept && (!userSearchQuery || (u.name || '').toLowerCase().includes(userSearchQuery.toLowerCase()) || (u.nik || '').toLowerCase().includes(userSearchQuery.toLowerCase())));
                               const isExpanded = expandedUserDepts[dept] === true; // Defaultnya tertutup (collapse)
                               const isAllSelected = deptUsers.length > 0 && deptUsers.every(u => selectedUsers.includes(u.id));
                               
                               return (
                                 <div 
                                    key={dept} 
                                    onDragOver={handleDragOver}
                                    onDrop={(e) => handleDropUser(e, dept)}
                                    className={`border border-slate-200 rounded-2xl bg-white shadow-sm overflow-hidden transition-all ${isExpanded ? 'pb-2' : ''}`}
                                 >
                                    <div 
                                       className="bg-slate-100/80 px-4 py-3 border-b border-slate-200 flex items-center justify-between cursor-pointer hover:bg-blue-50/50 transition-colors"
                                       onClick={() => setExpandedUserDepts(p => ({...p, [dept]: !isExpanded}))}
                                    >
                                       <div className="flex items-center gap-3">
                                         <button 
                                            onClick={(e) => { 
                                               e.stopPropagation(); 
                                               if (isAllSelected) { 
                                                  setSelectedUsers(selectedUsers.filter(id => !deptUsers.find(u => u.id === id))); 
                                               } else { 
                                                  const newSel = [...selectedUsers]; 
                                                  deptUsers.forEach(u => { if(!newSel.includes(u.id)) newSel.push(u.id); }); 
                                                  setSelectedUsers(newSel); 
                                               } 
                                            }} 
                                            className="mt-0.5"
                                         >
                                           <input type="checkbox" checked={isAllSelected} onChange={() => {}} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                                         </button>
                                         <h4 className="font-black text-slate-800 uppercase tracking-wider text-sm flex items-center gap-2">
                                           <Building className="w-4 h-4 text-blue-600"/> {dept}
                                         </h4>
                                       </div>
                                       <div className="flex items-center gap-3">
                                         <span className="bg-blue-100 text-blue-800 text-[10px] font-black px-2 py-0.5 rounded-md">{deptUsers.length} Orang</span>
                                         {isExpanded ? <ChevronDown size={16} className="text-slate-400"/> : <ChevronRight size={16} className="text-slate-400"/>}
                                       </div>
                                    </div>

                                    <div className={`transition-all duration-300 ${isExpanded ? 'p-4 block' : 'hidden'}`}>
                                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                          {deptUsers.length === 0 && <div className="col-span-full p-6 text-center text-xs font-bold text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">Area Drop Karyawan</div>}
                                          
                                          {deptUsers.map(u => (
                                             <div 
                                                key={u.id}
                                                draggable
                                                onDragStart={(e) => { e.dataTransfer.setData('userId', u.id); }}
                                                className={`bg-white p-4 rounded-2xl border shadow-sm cursor-grab active:cursor-grabbing transition-all flex flex-col gap-3 group ${selectedUsers.includes(u.id) ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-blue-300'}`}
                                             >
                                                <div className="flex items-start justify-between">
                                                   <div className="flex items-center gap-3">
                                                      <input type="checkbox" checked={selectedUsers.includes(u.id)} onChange={() => setSelectedUsers(prev => prev.includes(u.id) ? prev.filter(id => id !== u.id) : [...prev, u.id])} className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer" />
                                                      <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center font-black text-sm shadow-inner shrink-0">{u.avatar}</div>
                                                      <div>
                                                         <span className="font-black text-slate-800 text-sm block line-clamp-1">{u.name}</span>
                                                         <span className="text-[10px] font-bold text-slate-400">{u.nik || '-'}</span>
                                                      </div>
                                                   </div>
                                                   <div className="flex flex-col gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                                      <button onClick={() => {setEditingUser({...u, department: dept}); setIsEditUserModalOpen(true);}} className="p-1.5 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-100" title="Edit Pengguna"><Edit size={14}/></button>
                                                      {u.id !== currentUser.id && u.role !== 'admin' && (
                                                        <button onClick={() => handleDeleteUser(u.id)} className="p-1.5 text-red-600 bg-red-50 hover:bg-red-100 rounded-md border border-red-100" title="Cabut Akses"><Trash2 size={14}/></button>
                                                      )}
                                                   </div>
                                                </div>
                                                <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                                                   <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-1 rounded truncate max-w-[120px]" title={u.division}>{u.division || 'Belum ada divisi'}</span>
                                                   <Badge type={u.role === 'admin' ? 'admin' : u.role === 'direksi' ? 'high' : u.role === 'manager' ? 'low' : 'done'}>{u.role}</Badge>
                                                </div>
                                             </div>
                                          ))}
                                       </div>
                                    </div>
                                 </div>
                               )
                            })}
                         </div>
                      </Card>
                    </div>
                 )}

                 {/* 2. KONTEN STRUKTUR & IDENTITAS (GRID SPLIT) */}
                 {settingsActiveTab === 'struktur' && (
                    <div className="h-full overflow-y-auto custom-scrollbar animate-in slide-in-from-right-8 fade-in duration-500 pb-20 md:pb-6">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                         
                         {/* KOLOM KIRI (Brand & Role) */}
                         <div className="lg:col-span-5 space-y-6">
                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-blue-500"></span> Identitas Brand
                              </h4>
                              <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Nama Perusahaan (Tampil di Laporan)</label>
                              <input type="text" 
                                className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-black text-slate-800 text-sm focus:outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all bg-slate-50 focus:bg-white" 
                                value={configForm.brandName} 
                                onChange={(e) => setConfigForm({...configForm, brandName: e.target.value})} 
                              />
                            </Card>

                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span> Master Kode (Project & Tugas)
                              </h4>
                              <div className="space-y-4">
                                <div>
                                  <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Kode Project (Pisahkan dengan koma)</label>
                                  <textarea rows="2" className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 focus:outline-none focus:border-indigo-500 bg-slate-50 focus:bg-white transition-all" value={configForm.projectCodes || ''} onChange={(e) => setConfigForm({...configForm, projectCodes: e.target.value})} placeholder="Contoh: PRJ-001, PRJ-002, PROJECT-X"></textarea>
                                </div>
                                <div>
                                  <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Kode Tugas / Kategori Masalah</label>
                                  <textarea rows="2" className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 focus:outline-none focus:border-indigo-500 bg-slate-50 focus:bg-white transition-all" value={configForm.taskCodes || ''} onChange={(e) => setConfigForm({...configForm, taskCodes: e.target.value})} placeholder="Contoh: KOMPLAIN, INSIDEN, REGULER"></textarea>
                                </div>
                              </div>
                            </Card>
                         </div>

                         {/* KOLOM KANAN (Struktur Tree) */}
                         <Card className="lg:col-span-7 p-5 md:p-6 bg-white overflow-hidden shadow-sm h-full flex flex-col border-0">
                            <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                              <span className="w-2 h-2 rounded-full bg-blue-500"></span> Struktur Organisasi Berjenjang
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5 p-4 bg-slate-50/50 rounded-2xl border border-slate-200 shadow-inner">
                               <div>
                                 <label className="block text-[9px] font-bold text-blue-600 uppercase mb-1">1. Buat Departemen Baru</label>
                                 <div className="flex gap-2">
                                   <input type="text" value={newDeptName} onChange={e => setNewDeptName(e.target.value)} placeholder="Nama Departemen..." className="flex-1 px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-xs focus:border-blue-500 outline-none" />
                                   <button onClick={handleAddDepartment} className="bg-blue-600 hover:bg-blue-700 text-white px-3 rounded-xl font-bold transition shadow-sm"><PlusCircle size={16}/></button>
                                 </div>
                               </div>
                               <div>
                                 <label className="block text-[9px] font-bold text-emerald-600 uppercase mb-1">2. Tambah Divisi Ke Departemen</label>
                                 <div className="flex gap-2">
                                   <select value={selectedDeptForDiv} onChange={e => setSelectedDeptForDiv(e.target.value)} className="w-1/3 px-2 border-2 border-slate-200 rounded-xl font-bold text-[10px] focus:border-emerald-500 outline-none truncate bg-white">
                                     {departments.map(dept => <option key={dept} value={dept}>{dept}</option>)}
                                   </select>
                                   <input type="text" value={newDivName} onChange={e => setNewDivName(e.target.value)} placeholder="Nama Divisi..." className="flex-1 px-3 py-2 border-2 border-slate-200 rounded-xl font-bold text-xs focus:border-emerald-500 outline-none" />
                                   <button onClick={handleAddDivision} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 rounded-xl font-bold transition shadow-sm"><PlusCircle size={16}/></button>
                                 </div>
                               </div>
                            </div>
                            <p className="text-[10px] text-slate-500 mb-4 font-medium flex items-center gap-2"><GripVertical size={14}/> <i>Tips: Klik dan tahan divisi (Drag & Drop) untuk memindahkannya antar folder departemen.</i></p>

                            <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar pr-1">
                              {departments.map(dept => {
                                const deptDivisions = divisions.filter(d => d.department_name === dept);
                                return (
                                <div key={dept} onDragOver={handleDragOver} onDrop={(e) => handleDrop(e, dept)} className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm transition-all hover:border-blue-300">
                                   <button onClick={() => toggleDept(dept)} className="w-full flex items-center justify-between bg-slate-50 px-4 py-3 border-b border-slate-100 hover:bg-blue-50/50 transition-colors">
                                      <div className="flex items-center gap-2">
                                        <Building className="w-4 h-4 text-blue-600"/>
                                        <span className="font-black text-sm text-slate-800 uppercase tracking-tight">{dept}</span>
                                        <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-md text-[9px] font-black">{deptDivisions.length} Div</span>
                                      </div>
                                      {expandedDepts[dept] ? <ChevronDown size={16} className="text-slate-400"/> : <ChevronRight size={16} className="text-slate-400"/>}
                                   </button>
                                   <div className={`transition-all duration-300 ${expandedDepts[dept] ? 'p-3 md:p-4 block' : 'hidden'}`}>
                                     <div className="flex flex-wrap gap-2.5 min-h-[40px] bg-slate-50/30 p-2 border-2 border-dashed border-slate-200 rounded-xl">
                                       {deptDivisions.length === 0 && <span className="text-[10px] text-slate-400 font-bold m-auto">Area Drop Divisi Kosong</span>}
                                       {deptDivisions.map(div => (
                                         <div key={div.name} draggable onDragStart={(e) => handleDragStart(e, div.name, dept)} className={`group flex items-center gap-2 px-3 py-1.5 md:px-3 md:py-2 bg-white border shadow-sm rounded-lg cursor-grab active:cursor-grabbing transition-all hover:-translate-y-0.5 hover:shadow-md ${movingDivName === div.name ? 'border-amber-400 bg-amber-50 opacity-50' : 'border-slate-200 hover:border-blue-400'}`}>
                                           {movingDivName === div.name ? <Loader2 className="w-3 h-3 text-amber-500 animate-spin" /> : <GripVertical className="w-3 h-3 text-slate-300 group-hover:text-blue-500" />}
                                           <span className="font-bold text-xs text-slate-700">{div.name}</span>
                                           <button onClick={() => handleDeleteDivision(div.name)} className="text-slate-300 hover:text-red-500 ml-1 transition-colors p-1 bg-slate-50 hover:bg-red-50 rounded"><Trash2 className="w-3 h-3"/></button>
                                         </div>
                                       ))}
                                     </div>
                                   </div>
                                </div>
                              )})}
                            </div>
                         </Card>

                      </div>
                    </div>
                 )}

                 {/* 3. KONTEN KEAMANAN & OTOMASI */}
                 {settingsActiveTab === 'keamanan' && (
                    <div className="h-full overflow-y-auto custom-scrollbar animate-in slide-in-from-right-8 fade-in duration-500 pb-20 md:pb-6">
                       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                          
                          {/* KOLOM KIRI (Batasan & Otomasi) */}
                          <div className="space-y-6">
                            <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="text-xs font-black text-slate-700 uppercase tracking-widest flex items-center gap-2 mb-5 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-slate-500"></span> Pembatasan & Keamanan Akun
                              </h4>
                              <div className="space-y-5">
                                <div className="flex flex-col">
                                   <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Batas Ukuran Lampiran Server</label>
                                   <select value={configForm.maxUploadSize || '5'} onChange={(e) => setConfigForm({...configForm, maxUploadSize: e.target.value})} className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none cursor-pointer transition-all">
                                     <option value="2">2 MB (Hemat Penyimpanan - Cepat)</option>
                                     <option value="5">5 MB (Rekomendasi Standar)</option>
                                     <option value="10">10 MB (Kualitas Tinggi)</option>
                                     <option value="20">20 MB (Dokumen Ekstra Besar)</option>
                                   </select>
                                </div>
                                <div className="flex flex-col">
                                   <label className="block text-[10px] md:text-xs font-black text-slate-500 uppercase tracking-widest mb-2">Otomatis Keluar (Sesi Timeout)</label>
                                   <select value={configForm.sessionTimeout || '60'} onChange={(e) => setConfigForm({...configForm, sessionTimeout: e.target.value})} className="w-full px-4 py-3 border-2 border-slate-100 rounded-2xl font-bold text-sm text-slate-800 bg-slate-50 focus:bg-white focus:border-blue-500 outline-none cursor-pointer transition-all">
                                     <option value="30">30 Menit (Sangat Ketat)</option>
                                     <option value="60">1 Jam (Standar Keamanan Normal)</option>
                                     <option value="720">12 Jam (Cocok untuk 1 Shift Kerja)</option>
                                     <option value="0">Tidak Pernah Logout (Keep Alive)</option>
                                   </select>
                                </div>
                              </div>
                            </Card>

                            <Card className="p-2 bg-white overflow-hidden shadow-sm border-0">
                              <h4 className="px-4 pt-4 text-xs font-black text-amber-600 uppercase tracking-widest flex items-center gap-2 mb-2 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-amber-500"></span> Toggle Mode Sistem & Otomasi
                              </h4>
                              <div className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, strictMode: !configForm.strictMode})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-slate-800 text-xs md:text-sm">Mode Disiplin (Wajib Lampirkan Bukti)</h4>
                                  <p className="text-[9px] md:text-[10px] text-slate-500 mt-1 font-bold leading-relaxed">Karyawan tidak bisa klik selesai jika bukti foto kosong.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.strictMode ? 'bg-amber-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.strictMode ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                              <div className="h-px bg-slate-100 mx-5"></div>
                              <div className="flex items-center justify-between p-4 hover:bg-slate-50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, autoEmail: !configForm.autoEmail})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-slate-800 text-xs md:text-sm">Auto Push Notifikasi Harian</h4>
                                  <p className="text-[9px] md:text-[10px] text-slate-500 mt-1 font-bold leading-relaxed">Sistem Broadcast mengingatkan tugas via Notifikasi Pagi.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.autoEmail ? 'bg-amber-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.autoEmail ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                              <div className="h-px bg-slate-100 mx-5"></div>
                              <div className="flex items-center justify-between p-4 hover:bg-red-50/50 rounded-2xl cursor-pointer transition-colors" onClick={() => setConfigForm({...configForm, maintenanceMode: !configForm.maintenanceMode})}>
                                <div className="pr-4">
                                  <h4 className="font-black text-red-600 text-xs md:text-sm">Aktifkan Mode Maintenance (Perbaikan)</h4>
                                  <p className="text-[9px] md:text-[10px] text-red-500/80 mt-1 font-bold leading-relaxed">Memblokir akses karyawan sementara selama perbaikan Server.</p>
                                </div>
                                <div className={`w-12 h-6 ${configForm.maintenanceMode ? 'bg-red-500' : 'bg-slate-200'} rounded-full relative transition-colors duration-300 shrink-0 shadow-inner`}><div className={`w-4 h-4 bg-white rounded-full shadow-md absolute top-1 transition-transform duration-300 ${configForm.maintenanceMode ? 'translate-x-7' : 'translate-x-1'}`}></div></div>
                              </div>
                            </Card>
                          </div>

                          {/* KOLOM KANAN (Pemetaan Hak Akses Direktur) */}
                          <Card className="p-5 md:p-6 bg-white overflow-hidden shadow-sm h-full border-0">
                              <h4 className="text-xs font-black text-purple-600 uppercase tracking-widest flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
                                <span className="w-2 h-2 rounded-full bg-purple-500"></span> Pemetaan Hak Akses Level Direksi
                              </h4>
                              <div className="space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar pr-2">
                                 {users.filter(u => u.role === 'direksi').length === 0 ? (
                                    <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50"><p className="text-xs font-bold text-slate-400">Belum ada akun pengguna dengan Role "Direksi".</p></div>
                                 ) : (
                                    users.filter(u => u.role === 'direksi').map(direktur => (
                                       <div key={direktur.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50 hover:bg-white hover:border-purple-200 transition-colors shadow-sm">
                                          <div className="flex justify-between items-center mb-3 pb-3 border-b border-slate-200/60">
                                             <div>
                                                <span className="font-black text-slate-800 text-sm">{direktur.name}</span>
                                                <span className="text-[9px] ml-2 font-black text-purple-600 bg-purple-100 px-2 py-0.5 rounded uppercase tracking-widest">NIK: {direktur.nik}</span>
                                             </div>
                                             <button onClick={() => handleSaveDirekturAccess(direktur)} className="text-[10px] font-black bg-purple-600 text-white px-3 py-1.5 rounded-lg shadow-sm hover:bg-purple-700 transition-colors">
                                                Simpan Akses
                                             </button>
                                          </div>
                                          
                                          <label className="flex items-center gap-2 cursor-pointer mb-3 p-2 bg-purple-50/50 rounded-lg border border-purple-100 hover:bg-purple-100 transition-colors">
                                             <input type="checkbox" checked={direktur.crossDivision || false} onChange={(e) => { setUsers(users.map(u => u.id === direktur.id ? {...u, crossDivision: e.target.checked} : u)); }} className="w-4 h-4 text-purple-600 rounded border-purple-300 focus:ring-purple-500 cursor-pointer"/>
                                             <span className="text-xs font-black text-purple-800">Direktur Utama (Beri Akses Pantau Ke Semua Area)</span>
                                          </label>
                                          
                                          {!direktur.crossDivision && (
                                             <div className="pl-3 border-l-2 border-purple-200">
                                                <p className="text-[9px] font-bold text-slate-500 mb-2">Pilih Departemen yang dikepalai:</p>
                                                <div className="flex flex-wrap gap-2">
                                                  {departments.map(dept => (
                                                     <label key={dept} className="flex items-center gap-1.5 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-purple-300 shadow-sm transition-colors">
                                                        <input type="checkbox" checked={(direktur.accessible_divisions || []).includes(dept)} onChange={(e) => { const current = direktur.accessible_divisions || []; const updated = e.target.checked ? [...current, dept] : current.filter(d => d !== dept); setUsers(users.map(u => u.id === direktur.id ? {...u, accessible_divisions: updated} : u)); }} className="w-4 h-4 text-purple-600 rounded border-slate-300 cursor-pointer"/>
                                                        <span className="text-[10px] font-bold text-slate-700">{dept}</span>
                                                     </label>
                                                  ))}
                                                </div>
                                             </div>
                                          )}
                                       </div>
                                    ))
                                 )}
                              </div>
                          </Card>
                          {/* FULL WIDTH: PEMETAAN ATASAN LANGSUNG (STAFF PER DIVISI & LEVEL MANAGER) */}
                          <Card className="lg:col-span-2 p-5 md:p-6 bg-white overflow-hidden shadow-sm border-0">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-slate-100 pb-3">
                              <div>
                                <h4 className="text-xs font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Pemetaan Atasan Langsung (Tanda Tangan Laporan PDF)
                                </h4>
                                <p className="text-[10px] text-slate-500 font-medium mt-1">
                                  Atur atasan langsung untuk seluruh <b>Staff per Divisi</b> (atau per individu jika ada pengecualian) serta <b>Level Manager</b>.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={handleSaveManagerSupervisors}
                                disabled={isSavingSupervisors}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-black shadow-sm transition-colors shrink-0 flex items-center justify-center gap-1.5"
                              >
                                <CheckCircle2 size={14}/> {isSavingSupervisors ? 'Menyimpan...' : 'Simpan Pemetaan Atasan'}
                              </button>
                            </div>

                            {(() => {
                              const activeStaffList = users.filter(u => !u.isResign && u.role === 'staff');
                              const activeManagerList = users.filter(u => !u.isResign && u.role === 'manager');
                              const direksiOptions = users.filter(u => !u.isResign && u.role === 'direksi');
                              const managerOptions = users.filter(u => !u.isResign && u.role === 'manager');
                              const adminOptions = users.filter(u => !u.isResign && u.role === 'admin');
                              const q = supervisorSearch.trim().toLowerCase();

                              // Kelompokkan Staff berdasarkan Divisi
                              const staffByDivision = activeStaffList.reduce((acc, st) => {
                                const divName = st.division || 'Tanpa Divisi';
                                if (!acc[divName]) acc[divName] = [];
                                acc[divName].push(st);
                                return acc;
                              }, {});

                              const sortedDivNames = Object.keys(staffByDivision)
                                .sort((a, b) => a.localeCompare(b))
                                .filter(divName => {
                                  if (!q) return true;
                                  if (divName.toLowerCase().includes(q)) return true;
                                  return staffByDivision[divName].some(
                                    st => (st.name || '').toLowerCase().includes(q) || (st.nik || '').toLowerCase().includes(q)
                                  );
                                });

                              const filteredManagers = activeManagerList
                                .filter(m => !q || (m.name || '').toLowerCase().includes(q) || (m.division || '').toLowerCase().includes(q) || (m.nik || '').toLowerCase().includes(q))
                                .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

                              const getSupNameById = (idVal) => {
                                if (!idVal || idVal === '__BLANK__') return '';
                                return users.find(u => String(u.id) === String(idVal))?.name || '';
                              };

                              return (
                                <div className="space-y-4">
                                  {/* TAB SWITCHER + PENCARIAN */}
                                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                                    <div className="flex items-center gap-1.5 bg-slate-200/70 p-1 rounded-xl w-fit">
                                      <button
                                        type="button"
                                        onClick={() => setSupervisorViewTab('staff')}
                                        className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                                          supervisorViewTab === 'staff' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        <Users size={14}/> Staff per Divisi ({activeStaffList.length})
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setSupervisorViewTab('manager')}
                                        className={`px-3.5 py-2 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                                          supervisorViewTab === 'manager' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                                        }`}
                                      >
                                        <Briefcase size={14}/> Level Manager ({activeManagerList.length})
                                      </button>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 flex-1 md:justify-end">
                                      <div className="relative flex-1 md:max-w-xs">
                                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
                                        <input
                                          type="text"
                                          value={supervisorSearch}
                                          onChange={(e) => setSupervisorSearch(e.target.value)}
                                          placeholder="Cari nama karyawan / divisi..."
                                          className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-emerald-500"
                                        />
                                      </div>
                                      {supervisorViewTab === 'staff' && sortedDivNames.length > 0 && (
                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const next = {};
                                              sortedDivNames.forEach(d => { next[d] = true; });
                                              setExpandedSupDivs(next);
                                            }}
                                            className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600"
                                          >
                                            Buka Semua
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setExpandedSupDivs({})}
                                            className="px-2.5 py-2 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600"
                                          >
                                            Tutup Semua
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {/* KONTEN TAB 1: STAFF DIKELOMPOKKAN PER DIVISI */}
                                  {supervisorViewTab === 'staff' && (
                                    <div className="space-y-3 max-h-[55vh] overflow-y-auto custom-scrollbar pr-1">
                                      {sortedDivNames.length === 0 ? (
                                        <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
                                          <p className="text-xs font-bold text-slate-400">Tidak ada data Staff / Divisi yang cocok.</p>
                                        </div>
                                      ) : (
                                        sortedDivNames.map(divName => {
                                          const divStaffAll = staffByDivision[divName].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
                                          const divStaffVisible = q && !divName.toLowerCase().includes(q)
                                            ? divStaffAll.filter(st => (st.name || '').toLowerCase().includes(q) || (st.nik || '').toLowerCase().includes(q))
                                            : divStaffAll;

                                          const divKey = `div__${divName}`;
                                          const divSupVal = managerSupervisors[divKey] || '';
                                          const divSupName = getSupNameById(divSupVal);
                                          const customCount = divStaffAll.filter(st => !!managerSupervisors[String(st.id)]).length;
                                          const isOpen = q ? true : !!expandedSupDivs[divName];

                                          return (
                                            <div key={divName} className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                                              {/* HEADER DIVISI + ATUR ATASAN DEFAULT PER DIVISI */}
                                              <div
                                                onClick={() => setExpandedSupDivs(p => ({ ...p, [divName]: !p[divName] }))}
                                                className="px-4 py-3.5 bg-slate-50 hover:bg-emerald-50/40 cursor-pointer flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors"
                                              >
                                                <div className="flex items-center gap-3 min-w-0">
                                                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                                                    <Building size={17}/>
                                                  </div>
                                                  <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                      <h5 className="font-black text-slate-800 text-xs md:text-sm truncate">{divName}</h5>
                                                      <span className="bg-slate-200 text-slate-700 text-[9px] font-black px-2 py-0.5 rounded-md">
                                                        {divStaffAll.length} Staff
                                                      </span>
                                                      {customCount > 0 && (
                                                        <span className="bg-blue-100 text-blue-700 text-[9px] font-black px-2 py-0.5 rounded-md">
                                                          {customCount} Khusus
                                                        </span>
                                                      )}
                                                    </div>
                                                    <p className="text-[10px] font-bold text-slate-500 mt-0.5 truncate">
                                                      Dept: {getDepartment(divName)} •{' '}
                                                      {divSupVal === '__BLANK__' ? (
                                                        <span className="text-amber-700">Default Divisi: Tulis Tangan (Kosong)</span>
                                                      ) : divSupName ? (
                                                        <span className="text-emerald-700">Atasan Divisi: {divSupName}</span>
                                                      ) : (
                                                        <span className="text-slate-400">Default Divisi: Otomatis</span>
                                                      )}
                                                    </p>
                                                  </div>
                                                </div>

                                                {/* DROPDOWN ATASAN LANGSUNG PER DIVISI */}
                                                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                                                  <div className="flex-1 lg:w-72">
                                                    <label className="block text-[8px] font-black text-emerald-700 uppercase tracking-widest mb-1">
                                                      Atasan Default Seluruh Staff Divisi Ini:
                                                    </label>
                                                    <select
                                                      value={divSupVal}
                                                      onChange={(e) => {
                                                        const val = e.target.value;
                                                        setManagerSupervisors(prev => {
                                                          const next = { ...prev };
                                                          if (!val) delete next[divKey];
                                                          else next[divKey] = val;
                                                          return next;
                                                        });
                                                      }}
                                                      className="w-full px-3 py-1.5 bg-white border border-emerald-300 rounded-xl text-[11px] font-bold text-slate-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
                                                    >
                                                      <option value="">-- Otomatis (Pemberi Tugas / Manager Divisi) --</option>
                                                      <option value="__BLANK__">-- Kosongkan (Ditulis Tangan di Print PDF) --</option>
                                                      {managerOptions.length > 0 && (
                                                        <optgroup label="Level Manager">
                                                          {managerOptions.map(m => (
                                                            <option key={m.id} value={m.id}>{m.name} ({m.position || 'Manager'} - {m.division || '-'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                      {direksiOptions.length > 0 && (
                                                        <optgroup label="Level Direksi">
                                                          {direksiOptions.map(d => (
                                                            <option key={d.id} value={d.id}>{d.name} ({d.position || 'Direksi'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                      {adminOptions.length > 0 && (
                                                        <optgroup label="Level Admin">
                                                          {adminOptions.map(a => (
                                                            <option key={a.id} value={a.id}>{a.name} ({a.position || 'Admin'})</option>
                                                          ))}
                                                        </optgroup>
                                                      )}
                                                    </select>
                                                  </div>
                                                  <button
                                                    type="button"
                                                    onClick={() => setExpandedSupDivs(p => ({ ...p, [divName]: !p[divName] }))}
                                                    className="mt-4 p-2 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900"
                                                    title={isOpen ? 'Tutup Daftar Staff' : 'Buka Daftar Staff'}
                                                  >
                                                    {isOpen ? <ChevronDown size={15}/> : <ChevronRight size={15}/>}
                                                  </button>
                                                </div>
                                              </div>

                                              {/* DAFTAR STAFF DI DALAM DIVISI (OVERRIDE PER INDIVIDU) */}
                                              {isOpen && (
                                                <div className="p-4 border-t border-slate-200 bg-white">
                                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                    {divStaffVisible.map(st => {
                                                      const personalVal = managerSupervisors[String(st.id)] || '';
                                                      const personalName = getSupNameById(personalVal);
                                                      const inheritLabel = divSupVal === '__BLANK__'
                                                        ? 'Tulis Tangan'
                                                        : divSupName
                                                        ? divSupName
                                                        : 'Otomatis';

                                                      return (
                                                        <div key={st.id} className="p-3.5 border border-slate-200 rounded-xl bg-slate-50/70 hover:bg-white hover:border-emerald-200 transition-colors flex flex-col gap-2">
                                                          <div className="flex items-center justify-between gap-2">
                                                            <div className="min-w-0">
                                                              <p className="font-black text-slate-800 text-xs truncate">{st.name}</p>
                                                              <p className="text-[9.5px] font-bold text-slate-500 uppercase truncate">
                                                                {st.position || 'Staff'} • NIK: {st.nik || '-'}
                                                              </p>
                                                            </div>
                                                            <span className={`text-[8.5px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${
                                                              personalVal === '__BLANK__'
                                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                                : personalName
                                                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                                                : 'bg-slate-100 text-slate-600 border-slate-200'
                                                            }`}>
                                                              {personalVal === '__BLANK__' ? 'Tulis Tangan' : personalName ? 'Khusus' : 'Ikut Divisi'}
                                                            </span>
                                                          </div>

                                                          <select
                                                            value={personalVal}
                                                            onChange={(e) => {
                                                              const val = e.target.value;
                                                              setManagerSupervisors(prev => {
                                                                const next = { ...prev };
                                                                if (!val) delete next[String(st.id)];
                                                                else next[String(st.id)] = val;
                                                                return next;
                                                              });
                                                            }}
                                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                                                          >
                                                            <option value="">-- Ikuti Pengaturan Divisi ({inheritLabel}) --</option>
                                                            <option value="__BLANK__">-- Kosongkan (Ditulis Tangan di Print PDF) --</option>
                                                            {managerOptions.filter(m => String(m.id) !== String(st.id)).length > 0 && (
                                                              <optgroup label="Level Manager">
                                                                {managerOptions.filter(m => String(m.id) !== String(st.id)).map(m => (
                                                                  <option key={m.id} value={m.id}>{m.name} ({m.position || 'Manager'} - {m.division || '-'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                            {direksiOptions.length > 0 && (
                                                              <optgroup label="Level Direksi">
                                                                {direksiOptions.map(d => (
                                                                  <option key={d.id} value={d.id}>{d.name} ({d.position || 'Direksi'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                            {adminOptions.length > 0 && (
                                                              <optgroup label="Level Admin">
                                                                {adminOptions.map(a => (
                                                                  <option key={a.id} value={a.id}>{a.name} ({a.position || 'Admin'})</option>
                                                                ))}
                                                              </optgroup>
                                                            )}
                                                          </select>
                                                        </div>
                                                      );
                                                    })}
                                                  </div>
                                                </div>
                                              )}
                                            </div>
                                          );
                                        })
                                      )}
                                    </div>
                                  )}

                                  {/* KONTEN TAB 2: LEVEL MANAGER */}
                                  {supervisorViewTab === 'manager' && (
                                    filteredManagers.length === 0 ? (
                                      <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50">
                                        <p className="text-xs font-bold text-slate-400">Belum ada akun pengguna dengan Role "Manager" yang cocok.</p>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 max-h-[50vh] overflow-y-auto custom-scrollbar pr-1">
                                        {filteredManagers.map(mgr => {
                                          const selectedSupId = managerSupervisors[String(mgr.id)] || '';
                                          const mgrDireksiOpts = direksiOptions.filter(u => String(u.id) !== String(mgr.id));
                                          const otherHigherOpts = users.filter(u => !u.isResign && (u.role === 'admin' || u.role === 'manager') && String(u.id) !== String(mgr.id));

                                          return (
                                            <div key={mgr.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50 hover:bg-white hover:border-emerald-200 transition-colors shadow-sm flex flex-col gap-2.5">
                                              <div className="flex items-center justify-between gap-2">
                                                <div className="min-w-0">
                                                  <p className="font-black text-slate-800 text-xs md:text-sm truncate">{mgr.name}</p>
                                                  <p className="text-[10px] font-bold text-slate-500 uppercase truncate">
                                                    {mgr.position || 'Manager'} • Divisi {mgr.division || '-'}
                                                  </p>
                                                </div>
                                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${
                                                  selectedSupId
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                  {selectedSupId ? 'Teratur' : 'Tulis Tangan'}
                                                </span>
                                              </div>

                                              <div>
                                                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                  Atasan Langsung (Mengetahui / Menyetujui):
                                                </label>
                                                <select
                                                  value={selectedSupId}
                                                  onChange={(e) => {
                                                    const val = e.target.value;
                                                    setManagerSupervisors(prev => {
                                                      const next = { ...prev };
                                                      if (!val) delete next[String(mgr.id)];
                                                      else next[String(mgr.id)] = val;
                                                      return next;
                                                    });
                                                  }}
                                                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 cursor-pointer"
                                                >
                                                  <option value="">-- Kosongkan (Ditulis Tangan di Hasil Print) --</option>
                                                  {mgrDireksiOpts.length > 0 && (
                                                    <optgroup label="Level Direksi">
                                                      {mgrDireksiOpts.map(d => (
                                                        <option key={d.id} value={d.id}>
                                                          {d.name} ({d.position || 'Direksi'})
                                                        </option>
                                                      ))}
                                                    </optgroup>
                                                  )}
                                                  {otherHigherOpts.length > 0 && (
                                                    <optgroup label="Pimpinan / Manager Lainnya">
                                                      {otherHigherOpts.map(o => (
                                                        <option key={o.id} value={o.id}>
                                                          {o.name} ({o.position || o.role.toUpperCase()})
                                                        </option>
                                                      ))}
                                                    </optgroup>
                                                  )}
                                                </select>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )
                                  )}
                                </div>
                              );
                            })()}
                          </Card>
                       </div>
                    </div>
                 )}

              </div>
              
              {/* TOMBOL SIMPAN GLOBAL MENGAMBANG (Muncul jika BUKAN tab pengguna) */}
              <div className={`fixed bottom-6 right-6 z-40 transition-all duration-300 print:hidden ${settingsActiveTab !== 'pengguna' ? 'translate-y-0 opacity-100' : 'translate-y-20 opacity-0 pointer-events-none'}`}>
                <button type="button" onClick={handleSaveConfig} className="py-3.5 px-6 bg-blue-600 text-white rounded-2xl font-black shadow-[0_8px_20px_rgba(37,99,235,0.3)] hover:bg-blue-700 hover:-translate-y-1 active:translate-y-0 transition-all text-sm flex items-center justify-center gap-2">
                   <CheckCircle2 className="w-5 h-5"/> Simpan Pengaturan
                </button>
              </div>

            </div>
          )}

          {/* === MODAL 1: DETAIL TUGAS & APPROVAL (SPLIT VIEW DYNAMIC) === */}
                    {selectedTask && activeTab !== 'chat' && (
                      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex justify-center items-end md:items-center md:p-8 print:hidden">
                        {/* Ukuran Modal Berubah Dinamis: max-w-3xl (Single) menjadi max-w-6xl (Split) */}
                        <div className={`w-full h-[85vh] md:h-[90vh] bg-white rounded-t-[2rem] md:rounded-3xl shadow-2xl flex flex-col md:flex-row overflow-hidden animate-in slide-in-from-bottom-full md:slide-in-from-bottom-10 duration-300 transition-all ease-in-out ${isChatOpen ? 'md:max-w-6xl' : 'md:max-w-3xl'}`}>
                          
                          {/* --- PANEL KIRI: DETAIL TUGAS --- */}
                          <div className={`w-full flex-col bg-white h-full md:h-full ${isChatOpen ? 'hidden md:flex md:w-1/2 border-r border-slate-200' : 'flex md:w-full'}`}>
                            <div className="px-5 py-4 md:px-8 md:py-5 border-b border-slate-100 flex justify-between items-center bg-white shadow-sm z-10 shrink-0">
                              <div className="flex items-center gap-3">
                                <h3 className="font-black text-base md:text-xl text-slate-800 tracking-tight flex items-center gap-2">
                                  <FileText className="w-5 h-5 text-blue-600"/> Detail Tugas
                                </h3>
                                {(currentUser?.role === 'admin' || currentUser?.tm_delete_tasks || String(selectedTask.assignedBy) === String(currentUser.id)) && (
                                  <button type="button" onClick={() => handleDeleteTask(selectedTask.id, selectedTask.title)} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg border border-red-200 text-[10px] font-black shadow-sm transition-colors">
                                    <Trash2 className="w-3.5 h-3.5" /> <span className="hidden md:inline">Hapus Tugas</span>
                                  </button>
                                )}
                                <button type="button" onClick={handleDownloadSingleTaskPDF} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg border border-blue-200 text-[10px] font-black shadow-sm transition-colors ml-2">
                                  <Download className="w-3.5 h-3.5" /> <span className="hidden md:inline">Unduh Laporan (PDF)</span>
                                </button>
                              </div>
                              
                              <div className="flex items-center gap-2">
                                 {/* Tombol Toggle Chat Split */}
                                 <button type="button" onClick={() => setIsChatOpen(!isChatOpen)} className={`flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-[10px] md:text-xs shadow-sm transition-colors border ${isChatOpen ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'}`}>
                                   <MessageSquare className="w-4 h-4"/> 
                                   <span className="hidden md:inline">{isChatOpen ? 'Tutup Diskusi' : 'Buka Diskusi / Chat'}</span>
                                   <span className="md:hidden">Chat</span>
                                 </button>
                                 <button type="button" onClick={handleCloseTaskDetail} className="p-2 bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-500 rounded-xl shadow-sm transition-colors"><X className="w-5 h-5" /></button>
                              </div>
                            </div>
          
                            <div className="p-5 md:p-8 overflow-y-auto flex-1 space-y-6 custom-scrollbar bg-slate-50/30 pb-10">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 mb-4">
                                  {selectedTask.status === 'laporan-cleaning' ? (
                                    <span className="px-3 py-1 bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-black tracking-widest rounded-md uppercase flex items-center gap-1.5 shadow-sm">🧹 Laporan Cleaning / OB</span>
                                  ) : (
                                    <>
                                        {selectedTask.dueDate < getNowStr() && selectedTask.status !== 'done' && (
                                          <Badge type="overdue">OVERDUE (TERLAMBAT)</Badge>
                                        )}
                                        <Badge type={selectedTask.status}>{String(selectedTask.status).replace('-', ' ').toUpperCase()}</Badge>
                                        <Badge type={selectedTask.priority}>PRIORITAS {selectedTask.priority.toUpperCase()}</Badge>
                                    </>
                                  )}
                                </div>
                                
                                <h2 className="text-xl md:text-3xl font-black text-slate-900 leading-tight">{selectedTask.title}</h2>
                                
                                  {selectedTask.status === 'laporan-cleaning' ? (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-6 p-4 bg-emerald-50 rounded-2xl border border-emerald-200 shadow-sm">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Dikirim / Diselesaikan Pada</span>
                                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                                          <CheckCircle2 className="w-3.5 h-3.5"/> 
                                          {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : (selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-')}
                                        </span>
                                      </div>
                                      <div className="flex flex-col border-t md:border-t-0 md:border-l border-emerald-200 pt-3 md:pt-0 md:pl-4">
                                        <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mb-1">Dilaporkan Oleh</span>
                                        <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                                          <Users className="w-3.5 h-3.5"/> 
                                          {getUserName(selectedTask.assignedBy)}
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 my-6 p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
                                      <div className="flex flex-col">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Diberikan Pada</span>
                                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                          <Calendar className="w-3.5 h-3.5 text-blue-500"/> 
                                          {selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-'}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col border-l border-slate-100 pl-3 md:pl-4">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Batas Waktu (Deadline)</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.dueDate < getNowStr() && selectedTask.status !== 'done' ? 'text-red-600' : 'text-slate-700'}`}>
                                          <Clock className="w-3.5 h-3.5"/> {formatDateTime(selectedTask.dueDate)}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col pt-3 md:pt-0 md:border-l border-slate-100 md:pl-4 col-span-2 md:col-span-1">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Tgl Selesai</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.status === 'done' ? 'text-emerald-600' : 'text-slate-400'}`}>
                                          <CheckCircle2 className="w-3.5 h-3.5"/> {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : '-'}
                                        </span>
                                      </div>
                                      
                                      <div className="flex flex-col pt-3 md:pt-0 border-l border-slate-100 pl-3 md:pl-4 col-span-2 md:col-span-1">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Di-Approve</span>
                                        <span className={`text-xs font-bold flex items-center gap-1.5 ${selectedTask.approved_by ? 'text-blue-600' : 'text-slate-400'}`}>
                                          <ShieldCheck className="w-3.5 h-3.5"/> {selectedTask.approved_by ? getUserName(selectedTask.approved_by) : '-'}
                                        </span>
                                      </div>
                                    </div>
                                  )}
          
                                {/* --- TOMBOL & FORM PERPANJANG WAKTU --- */}
                                {selectedTask.status !== 'done' && selectedTask.status !== 'laporan-cleaning' && (
                                  <div className="mb-6">
                                    {!isExtending ? (
                                      <button onClick={() => setIsExtending(true)} className="text-[10px] font-bold text-orange-600 bg-orange-50 border border-orange-200 hover:bg-orange-100 px-3 py-2 rounded-xl flex items-center gap-1.5 transition-colors shadow-sm w-fit">
                                        <Clock className="w-4 h-4"/> Ajukan Perpanjangan Waktu (Extend Deadline)
                                      </button>
                                    ) : (
                                      <form onSubmit={handleExtendDeadline} className="bg-orange-50 border border-orange-200 p-4 rounded-2xl shadow-sm animate-in zoom-in-95 duration-200">
                                        <h4 className="font-black text-orange-800 text-xs mb-3 flex items-center gap-1.5"><Clock className="w-4 h-4"/> Form Pengajuan Perpanjangan Deadline</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                                          <div>
                                            <label className="block text-[9px] font-black text-orange-700 uppercase tracking-widest mb-1.5">Pilih Tenggat Waktu Baru</label>
                                            <input required type="datetime-local" value={extendForm.date} onChange={e => setExtendForm({...extendForm, date: e.target.value})} className="w-full px-3 py-2 border border-orange-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500 bg-white" />
                                          </div>
                                          <div>
                                            <label className="block text-[9px] font-black text-orange-700 uppercase tracking-widest mb-1.5">Alasan Keterlambatan</label>
                                            <input required type="text" placeholder="Kenapa butuh tambahan waktu?" value={extendForm.reason} onChange={e => setExtendForm({...extendForm, reason: e.target.value})} className="w-full px-3 py-2 border border-orange-200 rounded-xl text-xs font-bold focus:outline-none focus:border-orange-500 bg-white" />
                                          </div>
                                        </div>
                                        <div className="flex justify-end gap-2 pt-2 border-t border-orange-200/50 mt-2">
                                          <button type="button" onClick={() => setIsExtending(false)} className="px-4 py-2 bg-white text-orange-600 border border-orange-200 rounded-xl text-[10px] font-bold hover:bg-orange-100 transition-colors">Batal</button>
                                          <button type="submit" className="px-4 py-2 bg-orange-600 text-white rounded-xl text-[10px] font-black hover:bg-orange-700 shadow-sm transition-colors">Simpan & Ajukan</button>
                                        </div>
                                      </form>
                                    )}
                                  </div>
                                )}

                                <div className="text-slate-700 bg-white p-4 md:p-6 rounded-2xl border border-slate-200 font-medium text-xs md:text-sm leading-relaxed shadow-sm relative group">
                                  <div className="flex justify-between items-center mb-3 border-b border-slate-100 pb-2">
                                    <span className="block text-[10px] font-black text-blue-500 uppercase tracking-widest">Detail Pekerjaan:</span>
                                    {!isEditingDesc && (
                                      <button onClick={() => { setIsEditingDesc(true); setEditDescText(selectedTask.description || ''); }} className="text-[9px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-100 px-2.5 py-1.5 rounded-lg transition-colors flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100">
                                        <Edit size={12}/> Edit Keterangan
                                      </button>
                                    )}
                                  </div>
                                  
                                  {isEditingDesc ? (
                                    <div className="animate-in fade-in zoom-in-95 duration-200">
                                       {renderDescToolbar(editDescText, setEditDescText, 'edit-task-desc-textarea')}
                                       <textarea
                                         id="edit-task-desc-textarea"
                                         rows="5"
                                         placeholder="Ketik 1. + Spasi lalu Enter untuk numbering otomatis..."
                                         className="w-full border-2 border-blue-200 rounded-xl p-3 focus:outline-none focus:border-blue-500 text-sm mb-3 bg-slate-50 focus:bg-white transition-colors"
                                         value={editDescText}
                                         onChange={e => setEditDescText(e.target.value)}
                                         onKeyDown={e => handleSmartDescKeyDown(e, editDescText, setEditDescText)}
                                       />
                                       <div className="flex gap-2 justify-end">
                                         <button type="button" onClick={() => setIsEditingDesc(false)} className="text-[10px] font-bold text-slate-500 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors">Batal</button>
                                         <button type="button" onClick={handleSaveDescription} className="text-[10px] font-black text-white px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors">Simpan Perubahan</button>
                                       </div>
                                    </div>
                                  ) : (
                                    <div>{renderFormattedDescription(selectedTask.description, 'Tidak ada deskripsi tambahan.', false)}</div>
                                  )}
                                </div>
                              </div>
          
                              {(getAssigneesArray(selectedTask.assignedTo).includes(currentUser?.id) || String(selectedTask.assignedBy) === String(currentUser?.id) || ['admin', 'direksi', 'manager'].includes(currentUser?.role)) && (
                                  <div className="mt-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Update Status Pekerjaan</label>
                                    <select 
                                      value={selectedTask.status} 
                                      onChange={(e) => handleStatusUpdate(selectedTask.id, e.target.value)}
                                      disabled={currentUser?.role === 'staff' && selectedTask.status === 'waiting-approval'}
                                      className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold cursor-pointer disabled:bg-slate-100 disabled:cursor-not-allowed bg-slate-50 focus:bg-white transition-colors"
                                    >
                                      <option value="pending">Pending (Belum Dikerjakan)</option>
                                      <option value="in-progress">In Progress (Sedang Diproses)</option>
                                      <option value="done">Done (Selesai)</option>
                                    </select>
                                    {currentUser?.role === 'staff' && selectedTask.status === 'waiting-approval' && (
                                      <p className="text-[9px] md:text-[10px] text-orange-500 mt-2 font-bold uppercase tracking-wider">
                                        * Status terkunci: Menunggu persetujuan (Approval) Atasan.
                                      </p>
                                    )}
                                  </div>
                                )}
          
                              {((String(selectedTask.assignedBy) === String(currentUser.id) || currentUser.role === 'admin' || currentUser.tm_access_all_tasks) && selectedTask.status === 'waiting-approval') && (
                                <div className="bg-orange-50 border-2 border-orange-200 p-4 rounded-2xl animate-pulse shadow-sm">
                                  <p className="text-xs font-black text-orange-700 uppercase mb-3 text-center">Butuh Konfirmasi Penyelesaian</p>
                                  <div className="grid grid-cols-2 gap-3">
                                    <button onClick={() => handleApproveTask(selectedTask.id, true)} className="bg-emerald-600 text-white py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-emerald-700 shadow-md">
                                      <Check className="w-4 h-4"/> Approve Selesai
                                    </button>
                                    <button onClick={() => handleApproveTask(selectedTask.id, false)} className="bg-white text-red-600 border border-red-200 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:bg-red-50 shadow-sm">
                                      <X className="w-4 h-4"/> Tolak & Revisi
                                    </button>
                                  </div>
                                </div>
                              )}
          
                              <div className="bg-white p-4 md:p-6 rounded-2xl border border-slate-200 shadow-sm">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-4 gap-3">
                                  <div>
                                    <h4 className="font-black text-slate-800 flex items-center gap-2 text-sm md:text-base"><Paperclip className="w-4 h-4 text-blue-500"/> Lampiran Bukti</h4>
                                    <p className="text-[9px] md:text-[10px] font-bold text-slate-400 mt-1 uppercase">PDF / JPG / PNG Max {configForm.maxUploadSize}MB</p>
                                  </div>
                                  
                                  <div className="flex gap-2">
                                    <input type="file" id="upload-bukti" multiple={true} onChange={handleFileUpload} disabled={isUploading} className="hidden" />
                                    <label htmlFor={isUploading ? "" : "upload-bukti"} className={`text-[10px] md:text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm ${isUploading ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed' : 'bg-blue-50 text-blue-700 cursor-pointer hover:bg-blue-100 border border-blue-200'}`}>
                                      {isUploading ? (<><Loader2 className="w-3.5 h-3.5 animate-spin text-blue-500" /> Proses...</>) : (<><Paperclip className="w-3.5 h-3.5"/> Galeri/Multi</>)}
                                    </label>
          
                                    <button
                                      type="button"
                                      onClick={() => openTimemarkCamera('detail')}
                                      disabled={isUploading}
                                      className={`text-[10px] md:text-xs font-bold px-3 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm ${isUploading ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed' : 'bg-slate-800 text-white cursor-pointer hover:bg-black border border-slate-900'}`}
                                    >
                                      <Camera className="w-3.5 h-3.5"/> Kamera
                                    </button>
                                  </div>
                                </div>
          
                                <div className="space-y-2">
                                  {(selectedTask.attachments || []).map(file => {
                                    const isImage = file.type?.startsWith('image/') || file.url?.match(/\.(jpeg|jpg|gif|png)$/i);
                                    
                                    return (
                                    <div key={file.id} className="flex items-center justify-between p-3 border border-slate-100 rounded-xl bg-slate-50/50 hover:bg-slate-100 transition-colors">
                                       <div className="flex items-center gap-3 overflow-hidden cursor-pointer" onClick={() => window.open(file.url, '_blank')}>
                                          {isImage ? (
                                             <img src={file.url} alt="preview" className="w-10 h-10 md:w-12 md:h-12 object-cover rounded-lg border border-slate-200 shadow-sm shrink-0" />
                                          ) : (
                                             <div className="p-2 bg-white rounded-lg border border-slate-200 shadow-sm shrink-0"><ImageIcon className="w-4 h-4 text-slate-400"/></div>
                                          )}
                                          
                                          <div className="min-w-0">
                                            <span className="text-xs font-bold text-slate-700 truncate block hover:text-blue-600">{file.name}</span>
                                            <span className="text-[8px] font-bold text-slate-400 uppercase truncate">Oleh: {getUserName(file.uploaderId)}</span>
                                          </div>
                                       </div>
                                       <div className="flex gap-2 shrink-0">
                                         <button onClick={() => window.open(file.url, '_blank')} className="text-blue-600 p-1.5 hover:bg-blue-100 rounded-lg bg-white border border-slate-200 shadow-sm"><Download className="w-4 h-4"/></button>
                                         {(String(file.uploaderId) === String(currentUser.id) || currentUser.role === 'admin') && (
                                           <button onClick={() => handleDeleteAttachment(file.id, file.name)} className="text-red-600 p-1.5 hover:bg-red-100 rounded-lg bg-white border border-slate-200 shadow-sm"><Trash2 className="w-4 h-4"/></button>
                                         )}
                                       </div>
                                    </div>
                                  )})}
                                  {(!selectedTask.attachments || selectedTask.attachments.length === 0) && (
                                    <p className="text-center text-[10px] text-slate-400 font-bold uppercase py-4 border-2 border-dashed border-slate-100 rounded-xl">Belum Ada Lampiran</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
          
                          {/* --- PANEL KANAN: KOLOM DISKUSI (MUNCUL JIKA isChatOpen TRUE) --- */}
                          {isChatOpen && (
                          <div className="w-full md:w-1/2 flex flex-col bg-slate-50 h-full md:h-full relative border-t md:border-t-0 animate-in slide-in-from-right-10 duration-300">
                            <div className="px-5 py-4 md:px-6 md:py-5 border-b border-slate-200 flex justify-between items-center bg-white shadow-sm z-10 shrink-0">
                              <div className="flex items-center gap-3">
                                 <h3 className="font-black text-sm md:text-lg text-slate-800 flex items-center gap-2"><MessageSquare className="w-4 h-4 md:w-5 md:h-5 text-indigo-500" /> Kolom Diskusi Pesan</h3>
                              </div>
                              {/* Di HP bisa ditutup via icon ini */}
                              <button type="button" onClick={() => setIsChatOpen(false)} className="p-1.5 md:hidden bg-slate-100 text-slate-600 hover:text-red-500 hover:bg-red-50 rounded-full border border-slate-200 transition-colors shadow-sm"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                            </div>
          
                            <div className="flex-1 p-4 md:p-6 overflow-y-auto space-y-4 custom-scrollbar bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-fixed opacity-95">
                              {(!Array.isArray(selectedTask?.comments) || selectedTask.comments.length === 0) && (
                                 <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
                                    <MessageSquare className="w-12 h-12 text-slate-300 mb-3"/>
                                    <p className="text-xs font-bold text-slate-500">Belum ada diskusi. Mulai percakapan sekarang!</p>
                                 </div>
                              )}
                              {(Array.isArray(selectedTask?.comments) ? selectedTask.comments : []).map((chat, idx) => {
                                const isMe = String(chat?.userId) === String(currentUser?.id);
                                const isEditingThis = editingMsgId === chat.id;

                                // Jika ini adalah log otomatis dari sistem (seperti perpanjangan waktu)
                                if (chat.isSystem) {
                                  return (
                                     <div key={chat.id || idx} className="flex justify-center my-4 w-full">
                                        <div className="bg-orange-50 border border-orange-200/60 text-orange-900 text-[10px] md:text-[11px] font-medium p-3 rounded-2xl shadow-sm max-w-[90%] md:max-w-[75%] relative overflow-hidden">
                                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-orange-400"></div>
                                          <div className="flex flex-col gap-1 ml-1">
                                            <span className="font-black flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-orange-500"/> LOG SISTEM • {chat.timestamp}</span>
                                            <span className="whitespace-pre-wrap mt-0.5 leading-relaxed">{chat.text}</span>
                                            <span className="text-[8px] font-black text-orange-400/80 uppercase tracking-widest mt-1">Dieksekusi oleh: {getUserName(chat.userId)}</span>
                                          </div>
                                        </div>
                                     </div>
                                  );
                                }
          
                                return (
                                  <div key={chat.id || idx} className={`flex flex-col group ${isMe ? 'items-end' : 'items-start'}`}>
                                    
                                    {/* Buble Chat Text / Input Edit */}
                                    {isEditingThis ? (
                                       <div className="w-[85%] bg-white border-2 border-indigo-200 rounded-2xl p-3 shadow-lg animate-in zoom-in-95">
                                         <textarea 
                                            value={editMsgText} 
                                            onChange={(e) => setEditMsgText(e.target.value)}
                                            className="w-full text-xs md:text-sm focus:outline-none resize-none bg-transparent mb-2"
                                            rows="2"
                                            autoFocus
                                         />
                                         <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
                                            <button onClick={() => setEditingMsgId(null)} className="text-[10px] font-bold text-slate-500 px-3 py-1.5 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors">Batal</button>
                                            <button onClick={() => handleSaveEditMessage(chat.id)} className="text-[10px] font-black text-white px-3 py-1.5 bg-indigo-600 rounded-lg hover:bg-indigo-700 shadow-sm transition-colors">Simpan Pesan</button>
                                         </div>
                                       </div>
                                    ) : (
                                       <div className={`p-3 md:p-4 rounded-[1.2rem] shadow-sm max-w-[85%] relative ${isMe ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'}`}>
                                         <p className="text-[11px] md:text-sm font-medium leading-relaxed whitespace-pre-wrap">{chat?.text || ''}</p>
                                         
                                         {/* Tombol Edit/Hapus Pesan (Muncul Saat Hover jika milik sendiri) */}
                                         {isMe && (
                                            <div className="absolute top-0 -left-16 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
                                              <button onClick={() => { setEditingMsgId(chat.id); setEditMsgText(chat.text); }} className="p-1 text-slate-400 hover:text-blue-600 rounded transition-colors"><Edit size={12}/></button>
                                              <button onClick={() => handleDeleteMessage(chat.id)} className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"><Trash2 size={12}/></button>
                                            </div>
                                         )}
                                       </div>
                                    )}
          
                                    <span className="text-[8px] md:text-[9px] font-black tracking-widest text-slate-400 mt-1.5 px-1 uppercase">
                                       {isMe ? 'Anda' : getUserName(chat?.userId)} • {chat?.timestamp || ''} {chat?.isEdited && <span className="text-indigo-400 italic">(Diedit)</span>}
                                    </span>
                                  </div>
                                );
                              })}
                              <div ref={chatEndRef} />
                            </div>
          
                            {/* FLOATING INPUT FORM (Lebih Elegan & Tidak Menempel Bawah) */}
                            <div className="p-4 md:p-6 bg-gradient-to-t from-slate-100 to-transparent shrink-0">
                              <form onSubmit={handleAddComment} className="flex items-end gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-[0_8px_30px_rgba(0,0,0,0.06)] focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-500/10 transition-all">
                                <textarea 
                                  value={newComment} 
                                  onChange={(e) => setNewComment(e.target.value)} 
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                       e.preventDefault();
                                       if (newComment.trim()) handleAddComment(e);
                                    }
                                  }}
                                  placeholder="Ketik balasan Anda di sini... (Shift+Enter untuk baris baru)" 
                                  className="flex-1 px-3 py-2 border-none focus:ring-0 resize-none max-h-32 text-xs md:text-sm bg-transparent font-medium text-slate-700 outline-none" 
                                  rows="1"
                                />
                                <button type="submit" disabled={!newComment.trim()} className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed transform active:scale-95 shadow-md shrink-0 transition-all mb-0.5 mr-0.5">
                                   <Send className="w-4 h-4 md:w-5 md:h-5 ml-0.5" />
                                </button>
                              </form>
                            </div>
                          </div>
                          )}
          
                        </div>
                      </div>
                    )}

          {/* === MODAL 2: TUGAS BARU === */}
          {isModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[90vh] md:h-auto md:max-w-xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-full md:zoom-in duration-300 border-0 shadow-[0_-20px_50px_rgba(0,0,0,0.15)] md:shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white"> 
                <div className={`px-5 py-4 md:px-8 md:py-6 border-b flex justify-between items-center text-white shrink-0 transition-colors duration-500 ${taskFormType === 'cleaning' ? 'bg-emerald-600 border-emerald-500' : taskFormType === 'ticketing' ? 'bg-purple-600 border-purple-500' : taskAssignMode === 'delegate' ? 'bg-indigo-600 border-indigo-500' : 'bg-blue-600 border-blue-500'}`}>
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">
                       {taskFormType === 'cleaning' ? 'Laporan Kebersihan (OB)' : 
                        taskFormType === 'ticketing' ? 'Buat Tiket Bantuan IT' : 
                        taskAssignMode === 'delegate' ? 'Delegasi Tugas Baru' : 'Catat Tugas Pribadi'}
                     </h3>
                     <p className="text-white/70 text-[9px] md:text-[10px] font-medium mt-0.5">Isi rincian detail pekerjaan di bawah ini.</p>
                  </div>
                  <button type="button" onClick={() => setIsModalOpen(false)} className="bg-white/20 p-2 rounded-full hover:bg-white/30 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                
                <form id="createTaskForm" onSubmit={handleCreateTask} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">
                      
                      {/* === FORM TUGAS REGULER === */}
                      {taskFormType === 'regular' && (
                        <>
                          <div className={`grid ${newTask.projectCode ? 'grid-cols-2' : 'grid-cols-1'} gap-3 md:gap-5 mb-4 transition-all duration-300`}>
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kode Project (Opsional)</label>
                              <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold cursor-pointer bg-slate-50 focus:bg-white transition-colors" value={newTask.projectCode || ''} onChange={e => setNewTask({...newTask, projectCode: e.target.value, taskCode: ''})}>
                                <option value="">-- Tanpa Kode --</option>
                                {(sysConfig.projectCodes || '').split(',').map(c => c.trim()).filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                            
                            {newTask.projectCode && (
                              <div className="animate-in fade-in zoom-in-95 duration-300">
                                <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kode Tugas / Insiden</label>
                                <select required className="w-full px-3 py-2.5 border-2 border-indigo-200 rounded-xl focus:border-indigo-500 text-xs md:text-sm outline-none font-bold cursor-pointer bg-indigo-50 focus:bg-white transition-colors text-indigo-900" value={newTask.taskCode || ''} onChange={e => setNewTask({...newTask, taskCode: e.target.value})}>
                                  <option value="">-- Pilih Kode Tugas --</option>
                                  {(sysConfig.taskCodes || '').split(',').map(c => c.trim()).filter(Boolean).map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                              </div>
                            )}
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Judul Pekerjaan</label>
                            <input required type="text" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div className="grid grid-cols-2 gap-3 md:gap-5">
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Prioritas</label>
                              <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})}><option value="low">Rendah</option><option value="medium">Sedang</option><option value="high">Tinggi</option></select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Batas Waktu / Deadline</label>
                              <input required type="datetime-local" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newTask.dueDate} onChange={e => setNewTask({...newTask, dueDate: e.target.value})}/>
                            </div>
                          </div>
                          {(currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) && taskAssignMode === 'delegate' && (
                            <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100">
                              <div className="flex justify-between items-end mb-2">
                                <label className="block text-[10px] font-black text-indigo-800 uppercase tracking-widest">Pilih Penerima Delegasi Tugas</label>
                              </div>
                              <div className="relative mb-3">
                                <Search className="w-4 h-4 text-indigo-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                <input type="text" placeholder="Cari nama karyawan..." value={recipientSearchQuery} onChange={(e) => setRecipientSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2 border-2 border-white rounded-xl text-xs font-bold outline-none focus:border-indigo-400 bg-white shadow-sm transition-colors" />
                              </div>
                              <div className="max-h-32 md:max-h-40 overflow-y-auto border-2 border-white rounded-xl p-2 space-y-1 bg-white shadow-inner custom-scrollbar">
                                {users.filter(u => {
                                   if (u.isResign) return false; // Karyawan Resign hilang dari pilihan delegasi
                                   if (String(u.id) === String(currentUser?.id)) return false; // Sembunyikan diri sendiri saat mode delegasi ke orang lain
                                   let hasAccess = false;
                                   if (currentUser?.role === 'direksi' || currentUser?.role === 'admin' || currentUser?.tm_access_all_tasks) hasAccess = (u.role === 'manager' || u.role === 'staff');
                                   else if (currentUser?.role === 'manager' || currentUser?.tm_monitor_division) hasAccess = (u.role === 'staff' || u.role === 'manager'); 
                                   else hasAccess = (u.role === 'staff');
                                   if (!hasAccess) return false;
                                   
                                   // ATURAN PEMBATASAN WILAYAH DIVISI UNTUK STAFF
                                   if (currentUser?.role === 'staff' && !currentUser?.tm_access_all_tasks) {
                                      if (u.division !== currentUser.division) return false;
                                   } else if (currentUser?.role !== 'admin' && !currentUser?.tm_access_all_tasks) {
                                      const getDepartment = (divName) => {
                                         const div = divisions.find(d => d.name === divName);
                                         return div ? div.department_name : divName;
                                      };
                                      const myDept = getDepartment(currentUser?.division);
                                      const uDept = getDepartment(u.division);
                                      const allowedCustom = currentUser?.accessible_divisions || [];
                                      if (uDept !== myDept && u.division !== currentUser?.division && !allowedCustom.includes(uDept) && !allowedCustom.includes(u.division)) return false;
                                   }

                                   if (recipientSearchQuery) return u.name.toLowerCase().includes(recipientSearchQuery.toLowerCase());
                                   return true;
                                }).map(user => (
                                  <label key={user.id} className="flex items-center gap-2 p-2 hover:bg-white border border-transparent hover:border-slate-200 rounded-lg cursor-pointer bg-white shadow-sm">
                                    <input type="checkbox" checked={newTask.assignedTo.includes(user.id)} onChange={(e) => setNewTask(p => ({ ...p, assignedTo: e.target.checked ? [...p.assignedTo, user.id] : p.assignedTo.filter(id => id !== user.id) }))} className="w-4 h-4 text-blue-600 rounded border-slate-300" />
                                    <span className="text-xs font-bold text-slate-700">{user.name} <span className="text-[10px] text-gray-400 font-bold ml-1">({user.division})</span></span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          )}
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Detail Pekerjaan</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-regular')}
                            <textarea
                              id="new-task-desc-regular"
                              required
                              rows="4"
                              placeholder="Ketik 1. + Spasi lalu Enter untuk numbering otomatis..."
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none resize-y font-medium min-h-[110px]"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === FORM REQUEST TIKET IT === */}
                      {taskFormType === 'ticketing' && (
                        <>
                          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-2">
                             <p className="text-xs font-bold text-purple-800">Sistem akan mengirimkan laporan kendala ini secara langsung ke tim IT Pusat.</p>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kategori / Judul Kendala</label>
                            <input required type="text" placeholder="Contoh: Printer Error, Lupa Password, Jaringan Lambat..." className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Tingkat Urgensi (Prioritas)</label>
                            <select className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none font-bold" value={newTask.priority} onChange={e => setNewTask({...newTask, priority: e.target.value})}>
                              <option value="low">Biasa (Tidak Mengganggu Kerja Utama)</option>
                              <option value="medium">Sedang (Butuh Bantuan Segera)</option>
                              <option value="high">Darurat (Sistem Mati / Operasional Terhenti)</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Detail Masalah</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-ticketing')}
                            <textarea
                              id="new-task-desc-ticketing"
                              required
                              rows="4"
                              placeholder="Jelaskan detail masalah (ketik 1. + Spasi untuk numbering otomatis)..."
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-purple-500 text-xs md:text-sm outline-none resize-y font-medium"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === FORM KHUSUS CLEANING === */}
                      {taskFormType === 'cleaning' && (
                        <>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Area / Judul Pembersihan</label>
                            <input required type="text" className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-emerald-500 text-xs md:text-sm outline-none font-bold" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})}/>
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Keterangan Tambahan (Opsional)</label>
                            {renderDescToolbar(newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })), 'new-task-desc-cleaning')}
                            <textarea
                              id="new-task-desc-cleaning"
                              rows="3"
                              placeholder="Contoh: 1. Lantai lobi sudah dipel (tekan Enter otomatis jadi 2.)"
                              className="w-full px-3 py-2.5 border-2 border-slate-200 rounded-xl focus:border-emerald-500 text-xs md:text-sm outline-none resize-y font-medium"
                              value={newTask.description}
                              onChange={e => setNewTask({ ...newTask, description: e.target.value })}
                              onKeyDown={e => handleSmartDescKeyDown(e, newTask.description, (val) => setNewTask(prev => ({ ...prev, description: val })))}
                            ></textarea>
                          </div>
                        </>
                      )}

                      {/* === AREA UPLOAD LAMPIRAN UNTUK SEMUA TUGAS === */}
                      <div className="p-4 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50 mt-4">
                        <div className="flex items-center justify-between mb-3">
                          <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">
                            {taskFormType === 'cleaning' ? 'Upload Foto Laporan OB *' : 'Lampiran Dokumen / Foto (Opsional)'}
                          </label>
                          <div className="flex gap-2">
                            <input type="file" id="upload-foto-cleaning" multiple={true} onChange={handleUploadCleaningPhoto} disabled={isUploadingPhoto} className="hidden" />
                            <label htmlFor={isUploadingPhoto ? "" : "upload-foto-cleaning"} className={`text-[10px] font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm ${isUploadingPhoto ? 'bg-slate-200 text-slate-500' : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200'}`}>
                              {isUploadingPhoto ? <><Loader2 className="w-3 h-3 animate-spin"/> Uploading...</> : <><Paperclip className="w-4 h-4"/> Galeri/Multi</>}
                            </label>

                            <button
                              type="button"
                              onClick={() => openTimemarkCamera('new_task')}
                              disabled={isUploadingPhoto}
                              className={`text-[10px] font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors shadow-sm ${isUploadingPhoto ? 'bg-slate-200 text-slate-500' : 'bg-slate-900 text-white hover:bg-black'}`}
                            >
                              <Camera className="w-4 h-4"/> Kamera
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 mt-3">
                          {cleaningPhotos.map(photo => {
                            const isPdf = photo.name.endsWith('.pdf') || photo.type === 'application/pdf';
                            return (
                              <div key={photo.id} className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 shadow-sm gap-3">
                                <div className="flex items-center gap-3 overflow-hidden">
                                  {isPdf ? (
                                    <div className="w-10 h-10 flex items-center justify-center bg-red-50 text-red-500 rounded-md border border-red-100 shrink-0"><FileText className="w-5 h-5"/></div>
                                  ) : (
                                    <img src={photo.url} alt="preview" className="w-10 h-10 object-cover rounded-md border border-slate-200 shrink-0" />
                                  )}
                                  <span className="text-xs font-bold text-slate-600 truncate">{photo.name}</span>
                                </div>
                                <button type="button" onClick={() => setCleaningPhotos(cleaningPhotos.filter(p => p.id !== photo.id))} className="text-red-500 hover:bg-red-50 p-1.5 rounded-md shrink-0"><X className="w-4 h-4"/></button>
                              </div>
                            )
                          })}
                          {cleaningPhotos.length === 0 && <p className="text-[10px] text-slate-400 font-bold text-center py-4">{taskFormType === 'cleaning' ? 'Belum ada foto. Wajib lampirkan minimal 1 foto.' : 'Belum ada lampiran yang dipilih.'}</p>}
                        </div>
                      </div>
                  </div>
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 pb-10 shrink-0">
                      <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                      <button type="submit" disabled={isSubmitting} className={`px-4 py-2.5 md:px-5 md:py-2.5 text-white rounded-xl font-bold text-xs md:text-sm shadow-md ${taskFormType === 'cleaning' ? 'bg-emerald-600 hover:bg-emerald-700' : taskFormType === 'ticketing' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-blue-600 hover:bg-blue-700'}`}>
                        {taskFormType === 'cleaning' ? 'Kirim Laporan OB' : taskFormType === 'ticketing' ? 'Kirim Tiket IT' : 'Simpan Pekerjaan'}
                      </button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 3: TAMBAH PENGGUNA === */}
          {isUserModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[95vh] md:h-auto md:max-h-[90vh] md:max-w-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-full md:zoom-in duration-300 border-0 shadow-[0_-20px_50px_rgba(0,0,0,0.15)] md:shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white">
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-slate-800 flex justify-between items-center bg-slate-900 text-white shrink-0">
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">Tambah Pengguna</h3>
                     <p className="text-slate-400 text-[12px] md:text-[13px] font-medium mt-0.5">Buat akun untuk karyawan baru.</p>
                  </div>
                  <button type="button" onClick={() => setIsUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                <form onSubmit={handleCreateUser} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">  
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">NIK (Username Login)</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.nik} onChange={e => setNewUser({...newUser, nik: e.target.value})}/>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nama Lengkap</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})}/>
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:gap-5">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Role Akses</label>
                        <select className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.role} onChange={e => {
                            const role = e.target.value;
                            let perms = {};
                            if(role === 'admin') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: true, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: true, crossDivision: true, tm_view_executive_summary: true };
                            else if(role === 'direksi') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: false, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: false, crossDivision: true, tm_view_executive_summary: true };
                            else if(role === 'manager') perms = { tm_assign_tasks: true, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: true, tm_print_reports: false, tm_manage_system: false, crossDivision: false, tm_view_executive_summary: false };
                            else perms = { tm_assign_tasks: false, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: false, tm_print_reports: false, tm_manage_system: false, crossDivision: false, tm_view_executive_summary: false };
                            setNewUser({...newUser, role, ...perms});
                        }}><option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option></select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Departemen</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-white" value={newUser.department || ''} onChange={e => setNewUser({...newUser, department: e.target.value, division: ''})}>
                           <option value="">-- Pilih Departemen --</option>
                           {departments.map(dept => <option key={`new-dept-${dept}`} value={dept}>{dept}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Divisi Spesifik</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-blue-50 border-blue-200 text-blue-900" value={newUser.division} onChange={e => {
                            const division = e.target.value;
                            let extra = {};
                            if(division.toLowerCase().includes('it')) extra.tm_helpdesk_viewer = true;
                            if(division.toLowerCase().includes('cleaning') || division.toLowerCase().includes('ob')) extra.cleaningAccess = true;
                            setNewUser({...newUser, division, ...extra});
                        }}>
                           <option value="">-- Pilih Divisi --</option>
                           {divisions.filter(d => !d.name.startsWith('[DEPT_ONLY]') && d.department_name === newUser.department).map((div, index) => <option key={`new-div-${index}`} value={div.name}>{div.name}</option>)}
                        </select>
                      </div>
                    </div>
                    
                    {/* CUSTOM OVERRIDE DEPARTEMEN UNTUK ADD USER */}
                    {['manager', 'direksi', 'admin'].includes(newUser.role) && !newUser.tm_access_all_tasks && (
                      <div className="bg-indigo-50/50 p-4 border-2 border-indigo-100 rounded-2xl mt-4">
                         <h4 className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1">Akses Lintas Departemen (Opsional)</h4>
                         <p className="text-[9px] font-medium text-indigo-500 mb-3">Pilih departemen tambahan yang boleh dipantau oleh akun ini.</p>
                         
                         <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-xl border border-indigo-100 max-h-40 overflow-y-auto custom-scrollbar">
                           {departments.map(dept => (
                              <label key={dept} className="flex items-center gap-2 cursor-pointer hover:bg-indigo-50 p-1.5 rounded-lg transition-colors border border-transparent hover:border-indigo-200">
                                 <input 
                                   type="checkbox" 
                                   checked={(newUser.accessible_divisions || []).includes(dept)}
                                   onChange={(e) => {
                                      const currentAcc = newUser.accessible_divisions || [];
                                      const newAcc = e.target.checked ? [...currentAcc, dept] : currentAcc.filter(d => d !== dept);
                                      setNewUser({...newUser, accessible_divisions: newAcc});
                                   }}
                                   className="w-4 h-4 text-indigo-600 rounded border-indigo-300 cursor-pointer"
                                 />
                                 <span className="text-[10px] font-bold text-slate-700 truncate">{dept}</span>
                              </label>
                           ))}
                         </div>
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Posisi Jabatan</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={newUser.position || ''} onChange={e => setNewUser({...newUser, position: e.target.value})}/>
                    </div>

                    <div className="border-t border-slate-100 pt-5 mt-4">
                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3">Kustomisasi Hak Akses Task Manager</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_assign_tasks || false} onChange={e => setNewUser({...newUser, tm_assign_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Beri & Delegasi Tugas</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat memberikan instruksi/tugas ke pengguna lain.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_access_all_tasks || false} onChange={e => setNewUser({...newUser, tm_access_all_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Semua Pekerjaan</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat melihat tugas seluruh divisi tanpa batas wilayah.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_delete_tasks || false} onChange={e => setNewUser({...newUser, tm_delete_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Hapus Tugas (Bypass)</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat menghapus data tugas dari database secara permanen.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_helpdesk_viewer || false} onChange={e => setNewUser({...newUser, tm_helpdesk_viewer: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Admin Helpdesk IT</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu & menerima notifikasi laporan kendala IT.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_monitor_division || false} onChange={e => setNewUser({...newUser, tm_monitor_division: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Pantau Tim Divisi</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat menu pantauan KPI anggota tim.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_print_reports || false} onChange={e => setNewUser({...newUser, tm_print_reports: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Cetak Laporan Global</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat mengakses menu laporan KPI dan mengunduh rekap PDF.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={newUser.tm_view_executive_summary || false} onChange={e => setNewUser({...newUser, tm_view_executive_summary: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Executive Summary</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat dan mengunduh ringkasan performa di Dashboard.</span>
                                </div>
                            </label>
                        </div>
                    </div>

                    <label className="flex items-center gap-3 p-4 mt-2 border-2 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl cursor-pointer transition-colors mb-2">
                      <input type="checkbox" checked={newUser.cleaningAccess || false} onChange={(e) => setNewUser({...newUser, cleaningAccess: e.target.checked})} className="w-5 h-5 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 mt-0.5 cursor-pointer"/>
                      <div>
                        <span className="text-xs md:text-sm font-black text-emerald-900 block">Beri Akses Fitur Laporan OB/Cleaning</span>
                        <span className="text-[10px] md:text-[11px] font-medium text-emerald-600 block mt-0.5">Pengguna dapat mengirim laporan kebersihan cepat tanpa batas waktu/deadline.</span>
                      </div>
                    </label>
                  </div>
                  
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 shrink-0">
                    <button type="button" onClick={() => setIsUserModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                    <button type="submit" className="px-4 py-2.5 md:px-5 md:py-2.5 bg-slate-900 hover:bg-black text-white rounded-xl font-bold text-xs md:text-sm shadow-md">Simpan Pengguna</button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 4: EDIT PENGGUNA === */}
          {isEditUserModalOpen && editingUser && (
            <div className="fixed inset-0 bg-slate-900/70 z-[80] flex justify-end md:justify-center items-end md:items-center md:p-4 print:hidden">
              <Card className="w-full h-[95vh] md:h-auto md:max-h-[90vh] md:max-w-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-10 md:zoom-in duration-300 border-0 shadow-2xl rounded-t-[2rem] rounded-b-none md:rounded-2xl mt-auto md:mt-0 relative bg-white">
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-blue-600 flex justify-between items-center bg-blue-600 text-white shrink-0">
                  <div>
                     <h3 className="font-black text-base md:text-xl tracking-tight">Edit Data Pengguna</h3>
                     <p className="text-blue-200 text-[9px] md:text-[10px] font-medium mt-0.5">Ubah informasi divisi atau jabatan.</p>
                  </div>
                  <button type="button" onClick={() => setIsEditUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                <form onSubmit={handleUpdateUser} className="flex flex-col flex-1 min-h-0">
                  <div className="overflow-y-auto custom-scrollbar flex-1 bg-white p-5 md:p-8 space-y-4 md:space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Nama Lengkap</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.name} onChange={e => setEditingUser({...editingUser, name: e.target.value})}/>
                    </div>
                    <div className="grid grid-cols-2 gap-3 md:gap-5">
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Role Akses</label>
                        <select className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.role} onChange={e => {
                            const role = e.target.value;
                            let perms = {};
                            if(role === 'admin') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: true, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: true, crossDivision: true };
                            else if(role === 'direksi') perms = { tm_assign_tasks: true, tm_access_all_tasks: true, tm_delete_tasks: false, tm_helpdesk_viewer: true, tm_monitor_division: true, tm_print_reports: true, tm_manage_system: false, crossDivision: true };
                            else if(role === 'manager') perms = { tm_assign_tasks: true, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: true, tm_print_reports: false, tm_manage_system: false, crossDivision: false };
                            else perms = { tm_assign_tasks: false, tm_access_all_tasks: false, tm_delete_tasks: false, tm_helpdesk_viewer: false, tm_monitor_division: false, tm_print_reports: false, tm_manage_system: false, crossDivision: false };
                            setEditingUser({...editingUser, role, ...perms});
                        }}><option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option></select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Departemen</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-white" value={editingUser.department || getDepartment(editingUser.division)} onChange={e => setEditingUser({...editingUser, department: e.target.value, division: ''})}>
                           <option value="">-- Pilih Departemen --</option>
                           {departments.map(dept => <option key={`dept-${dept}`} value={dept}>{dept}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Divisi Spesifik</label>
                        <select required className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold bg-blue-50 border-blue-200 text-blue-900" value={editingUser.division} onChange={e => {
                            const division = e.target.value;
                            let extra = {};
                            if(division.toLowerCase().includes('it')) extra.tm_helpdesk_viewer = true;
                            if(division.toLowerCase().includes('cleaning') || division.toLowerCase().includes('ob')) extra.cleaningAccess = true;
                            setEditingUser({...editingUser, division, ...extra});
                        }}>
                           <option value="">-- Pilih Divisi --</option>
                           {divisions.filter(d => !d.name.startsWith('[DEPT_ONLY]') && d.department_name === (editingUser.department || getDepartment(editingUser.division))).map((div, index) => <option key={`edit-div-${index}`} value={div.name}>{div.name}</option>)}
                        </select>
                      </div>
                    </div>

                    {/* CUSTOM OVERRIDE DEPARTEMEN */}
                    {['manager', 'direksi', 'admin'].includes(editingUser.role) && !editingUser.tm_access_all_tasks && (
                      <div className="bg-indigo-50/50 p-4 border-2 border-indigo-100 rounded-2xl mt-4">
                         <h4 className="text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1">Akses Silang (Custom Override)</h4>
                         <p className="text-[9px] font-medium text-indigo-500 mb-3">Orang ini otomatis memantau divisinya. Centang departemen lain jika Anda ingin memberinya akses ekstra lintas departemen.</p>
                         
                         <div className="grid grid-cols-2 gap-2 bg-white p-3 rounded-xl border border-indigo-100 max-h-40 overflow-y-auto custom-scrollbar">
                           {departments.map(dept => (
                              <label key={dept} className="flex items-center gap-2 cursor-pointer hover:bg-indigo-50 p-1.5 rounded-lg transition-colors border border-transparent hover:border-indigo-200">
                                 <input 
                                   type="checkbox" 
                                   checked={(editingUser.accessible_divisions || []).includes(dept)}
                                   onChange={(e) => {
                                      const currentAcc = editingUser.accessible_divisions || [];
                                      const newAcc = e.target.checked ? [...currentAcc, dept] : currentAcc.filter(d => d !== dept);
                                      setEditingUser({...editingUser, accessible_divisions: newAcc});
                                   }}
                                   className="w-4 h-4 text-indigo-600 rounded border-indigo-300 cursor-pointer"
                                 />
                                 <span className="text-[10px] font-bold text-slate-700 truncate">{dept}</span>
                              </label>
                           ))}
                         </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Posisi Jabatan</label>
                      <input required type="text" className="w-full px-3 py-2.5 md:px-4 md:py-3 border-2 border-slate-200 rounded-xl focus:border-blue-500 text-xs md:text-sm outline-none font-bold" value={editingUser.position} onChange={e => setEditingUser({...editingUser, position: e.target.value})}/>
                    </div>

                    <div className="border-t border-slate-100 pt-5 mt-4">
                        <h4 className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-3">Kustomisasi Hak Akses Task Manager</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_assign_tasks || false} onChange={e => setEditingUser({...editingUser, tm_assign_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Beri & Delegasi Tugas</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat memberikan instruksi/tugas ke pengguna lain.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_access_all_tasks || false} onChange={e => setEditingUser({...editingUser, tm_access_all_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Semua Pekerjaan</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat melihat tugas seluruh divisi tanpa batas wilayah.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_delete_tasks || false} onChange={e => setEditingUser({...editingUser, tm_delete_tasks: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Hapus Tugas (Bypass)</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat menghapus data tugas dari database secara permanen.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_helpdesk_viewer || false} onChange={e => setEditingUser({...editingUser, tm_helpdesk_viewer: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Admin Helpdesk IT</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu & menerima notifikasi laporan kendala IT.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_monitor_division || false} onChange={e => setEditingUser({...editingUser, tm_monitor_division: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Pantau Tim Divisi</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Mengizinkan melihat menu pantauan KPI anggota tim.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_print_reports || false} onChange={e => setEditingUser({...editingUser, tm_print_reports: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Cetak Laporan Global</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Dapat mengakses menu laporan KPI dan mengunduh rekap PDF.</span>
                                </div>
                            </label>
                            <label className="flex items-start gap-2 cursor-pointer bg-slate-50 p-3 rounded-xl border border-slate-200 hover:bg-white hover:border-blue-300 transition-colors shadow-sm">
                                <input type="checkbox" checked={editingUser.tm_manage_system || false} onChange={e => setEditingUser({...editingUser, tm_manage_system: e.target.checked})} className="w-4 h-4 text-blue-600 rounded mt-0.5"/>
                                <div>
                                    <span className="text-[11px] font-black text-slate-800 block mb-0.5">Akses Super Admin</span>
                                    <span className="text-[9px] font-medium text-slate-500 leading-tight block">Membuka menu Kelola Pengguna dan Konfigurasi Sistem.</span>
                                </div>
                            </label>
                        </div>
                    </div>

                    <label className="flex items-start gap-3 p-4 mt-2 border-2 border-emerald-100 bg-emerald-50/50 hover:bg-emerald-50 rounded-xl cursor-pointer transition-colors mb-2">
                      <input 
                        type="checkbox" 
                        checked={editingUser.cleaningAccess || false} 
                        onChange={(e) => setEditingUser({...editingUser, cleaningAccess: e.target.checked})} 
                        className="w-5 h-5 text-emerald-600 rounded border-emerald-300 focus:ring-emerald-500 mt-0.5 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs md:text-sm font-black text-emerald-900 block">Beri Akses Fitur Laporan OB/Cleaning</span>
                        <span className="text-[10px] md:text-[11px] font-medium text-emerald-600 block mt-0.5">Pengguna dapat mengirim laporan kebersihan cepat tanpa batas waktu/deadline.</span>
                      </div>
                    </label>

                  </div>
                  <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-100 bg-slate-50 shrink-0">
                    <button type="button" onClick={() => setIsEditUserModalOpen(false)} className="px-4 py-2.5 md:px-5 md:py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                    <button type="submit" className="px-4 py-2.5 md:px-5 md:py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs md:text-sm shadow-md">Simpan Perubahan</button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* === MODAL 5: INPUT PENGGUNA MASSAL (TABEL) === */}
          {isMassUserModalOpen && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex justify-center items-center p-4 print:hidden">
              <Card className="w-full h-[90vh] md:max-w-6xl flex flex-col overflow-hidden animate-in zoom-in duration-300 border-0 shadow-2xl rounded-2xl relative bg-slate-50"> 
                
                <div className="px-5 py-4 md:px-8 md:py-6 border-b border-emerald-500 flex justify-between items-center bg-emerald-600 text-white shrink-0">
                  <div>
                    <h3 className="font-black text-base md:text-xl tracking-tight">Input Pengguna Massal</h3>
                    <p className="text-emerald-100 text-[10px] md:text-xs font-medium mt-0.5">Ketik data langsung di tabel bawah ini. Kosongkan baris yang tidak dipakai.</p>
                  </div>
                  <button type="button" onClick={() => setIsMassUserModalOpen(false)} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition-colors"><X className="w-4 h-4 md:w-5 md:h-5" /></button>
                </div>
                
                <div className="overflow-auto custom-scrollbar flex-1 p-4 md:p-6 bg-white">
                  <table className="w-full text-left border-collapse min-w-[800px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-500 text-[10px] md:text-xs uppercase tracking-widest font-black border-y border-slate-200">
                        <th className="p-3 w-10 text-center">No</th>
                        <th className="p-3 w-32">NIK *</th>
                        <th className="p-3">Nama Lengkap *</th>
                        <th className="p-3 w-32">Password</th>
                        <th className="p-3 w-32">Role</th>
                        <th className="p-3 w-40">Divisi</th>
                        <th className="p-3 w-48">Jabatan</th>
                        <th className="p-3 w-12 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {massUsersData.map((row, index) => (
                        <tr key={index} className="border-b border-slate-100 hover:bg-slate-50 focus-within:bg-blue-50/30">
                          <td className="p-2 text-center font-bold text-slate-400 text-xs">{index + 1}</td>
                          <td className="p-2"><input type="text" placeholder="NIK..." value={row.nik} onChange={(e) => handleMassChange(index, 'nik', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2"><input type="text" placeholder="Nama Lengkap..." value={row.name} onChange={(e) => handleMassChange(index, 'name', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2"><input type="text" placeholder="123456" value={row.password} onChange={(e) => handleMassChange(index, 'password', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" title="Kosongkan jika ingin password default: 123456" /></td>
                          <td className="p-2">
                            <select value={row.role} onChange={(e) => handleMassChange(index, 'role', e.target.value)} className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none bg-white">
                              <option value="staff">Staff</option><option value="manager">Manager</option><option value="direksi">Direksi</option><option value="admin">Admin</option>
                            </select>
                          </td>
                          <td className="p-2">
                            <select value={row.division} onChange={(e) => handleMassChange(index, 'division', e.target.value)} className="w-full px-2 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none bg-white">
                              <option value="">-- Pilih --</option>
                              {divisions.filter(d => d.name).map((div, i) => <option key={`mass-${index}-${i}`} value={div.name}>{div.name}</option>)}
                            </select>
                          </td>
                          <td className="p-2"><input type="text" placeholder="Posisi..." value={row.position} onChange={(e) => handleMassChange(index, 'position', e.target.value)} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold focus:border-blue-500 outline-none" /></td>
                          <td className="p-2 text-center">
                            <button type="button" onClick={() => removeMassRow(index)} className="p-1.5 text-red-500 hover:bg-red-100 rounded-lg transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  <button type="button" onClick={addMassRow} className="mt-4 flex items-center gap-2 text-blue-600 font-bold text-xs md:text-sm px-4 py-2 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors border border-blue-200 border-dashed w-full justify-center">
                    <Plus className="w-4 h-4" /> Tambah Baris Kosong Baru
                  </button>
                </div>

                <div className="p-4 md:p-6 flex justify-end gap-2 md:gap-3 border-t border-slate-200 bg-slate-100 shrink-0">
                  <button type="button" onClick={() => setIsMassUserModalOpen(false)} className="px-4 py-2.5 text-slate-500 hover:bg-slate-200 rounded-xl font-bold text-xs md:text-sm">Batal</button>
                  <button type="button" onClick={handleSaveMassTable} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs md:text-sm shadow-md flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Simpan Semua Data
                  </button>
                </div>
              </Card>
            </div>
          )}

          {/* BOTTOM NAVIGATION MOBILE */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 shadow-[0_-10px_30px_rgba(0,0,0,0.06)] z-[60] print:hidden">
            <div className="flex justify-between items-center h-[72px] pb-safe px-4">
              
              <button type="button" onClick={() => navigateTo('dashboard')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                <LayoutDashboard className={`w-6 h-6 ${activeTab === 'dashboard' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'dashboard' ? 'text-blue-600' : 'text-slate-400'}`}>Beranda</span>
              </button>
              
              <button type="button" onClick={() => navigateTo('tasks')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                <CheckSquare className={`w-6 h-6 ${activeTab === 'tasks' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'tasks' ? 'text-blue-600' : 'text-slate-400'}`}>Tugas</span>
              </button>
              
              <div className="relative -top-5 flex justify-center w-16 shrink-0 z-50">
                 <button type="button" 
                   onClick={(e) => { 
                     e.preventDefault();
                     if (activeTab === 'admin_users') {
                        setIsUserModalOpen(true); 
                     } else {
                        const mode = (currentUser?.role !== 'staff' || currentUser?.tm_assign_tasks) ? 'delegate' : 'personal';
                        handleOpenTaskModal('regular', mode); 
                     }
                   }} 
                   className="bg-blue-600 text-white w-14 h-14 rounded-full flex items-center justify-center shadow-[0_8px_20px_rgba(79,70,229,0.35)] border-4 border-slate-50 transform transition-transform hover:scale-105 active:scale-95">
                   {activeTab === 'admin_users' ? <UserPlus className="w-6 h-6" /> : <Plus className="w-7 h-7" strokeWidth={3} />}
                 </button>
              </div>

              {(currentUser.role === 'staff' && !currentUser.tm_print_reports) ? (
                <button type="button" onClick={() => navigateTo('laporan')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                  <FileText className={`w-6 h-6 ${activeTab === 'laporan' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                  <span className={`text-[10px] font-black tracking-wide ${activeTab === 'laporan' ? 'text-blue-600' : 'text-slate-400'}`}>Laporan</span>
                </button>
              ) : (
                <button type="button" onClick={() => navigateTo('division')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 transition-colors">
                  <Users className={`w-6 h-6 ${activeTab === 'division' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                  <span className={`text-[10px] font-black tracking-wide ${activeTab === 'division' ? 'text-blue-600' : 'text-slate-400'}`}>Tim</span>
                </button>
              )}
              
              <button type="button" onClick={() => navigateTo('chat')} className="flex flex-col items-center justify-center w-14 h-full gap-1.5 relative transition-colors">
                <div className="relative">
                   <MessageSquare className={`w-6 h-6 ${activeTab === 'chat' ? 'text-blue-600 fill-blue-50' : 'text-slate-400'}`} />
                   {unreadNotifsCount > 0 && <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full border-2 border-white animate-pulse"></span>}
                </div>
                <span className={`text-[10px] font-black tracking-wide ${activeTab === 'chat' ? 'text-blue-600' : 'text-slate-400'}`}>Pesan</span>
              </button>
            </div>
          </div>

          <div className="md:hidden mt-auto pt-8 pb-8 flex flex-col items-center text-center print:hidden cursor-default opacity-80">
            <div className="h-px w-10 bg-slate-200 mb-3"></div>
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-tight">
              © {new Date().getFullYear()} {sysConfig.brandName}
            </p>
            <p className="text-[8px] font-bold text-slate-400 mt-1 uppercase tracking-widest">
              Crafted by <span className="font-black text-slate-500">Vanda Tech</span>
            </p>
          </div>
        </div>

        {/* --- TEMPLATE CETAK PDF SATUAN --- */}
        {selectedTask && isGeneratingSinglePDF && (() => {
          const assigneesIds = getAssigneesArray(selectedTask.assignedTo);
          const firstAssignee = users.find(u => String(u.id) === String(assigneesIds[0]));
          const picDivision = firstAssignee?.division || '-';
          const creatorUser = users.find(u => String(u.id) === String(selectedTask.assignedBy));
          const nowLocalStr = getNowStr();
          const isOverdue = selectedTask.dueDate && selectedTask.dueDate < nowLocalStr && selectedTask.status !== 'done' && selectedTask.status !== 'laporan-cleaning';
          const isDoneLate = selectedTask.status === 'done' && selectedTask.dueDate && selectedTask.completed_at && selectedTask.completed_at > selectedTask.dueDate;

          const imageAttachments = (selectedTask.attachments || []).filter(isImageFile);

          return (
            <div className="absolute top-0 left-0 w-full min-h-screen bg-white z-[999] py-4">
              <div
                id="single-task-pdf-content"
                className="w-[718px] max-w-[718px] mx-auto pt-1 px-1 pb-8 bg-white text-slate-900 overflow-visible"
              >
                {/* KOP SURAT KORPORAT RESMI */}
                <div className="border-b-[3px] border-slate-900 pb-3.5 mb-1 flex justify-between items-center gap-4 pdf-no-break">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 flex items-center justify-center shrink-0">
                      <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                    </div>
                    <div>
                      <h1 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{sysConfig.brandName}</h1>
                      <p className="text-[10px] font-semibold text-slate-600 mt-1.5 leading-snug">
                        Komp. Ruko BSD Sektor VII, Jl. Pahlawan Seribu No.63 - 64 Blok RN,<br />
                        Lengkong Wetan, Kec. Serpong, Kota Tangerang Selatan, Banten 15310
                      </p>
                      <p className="text-[10px] font-bold text-slate-700 mt-0.5">Telp: 0800 1778889</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest px-2.5 py-1 rounded pb-1.5">
                      DOKUMEN PELAPORAN PEKERJAAN
                    </span>
                    <p className="text-[9px] font-bold text-slate-500 mt-1">Ref ID: #TASK-{selectedTask.id}</p>
                    <p className="text-[8px] font-semibold text-slate-400">
                      Dicetak: {new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                </div>
                <div className="border-b border-amber-500 mb-5"></div>

                {/* JUDUL FORM LAPORAN */}
                <div className="text-center mb-5 pdf-no-break">
                  <h2 className="text-base font-black text-slate-900 uppercase tracking-[0.15em]">
                    {selectedTask.status === 'laporan-cleaning'
                      ? 'FORMULIR LAPORAN KEBERSIHAN (OB)'
                      : 'FORMULIR LAPORAN DETAIL PEKERJAAN'}
                  </h2>
                  <div className="w-56 h-[1.5px] bg-slate-800 mx-auto my-1"></div>
                  <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                    Status Saat Ini:{' '}
                    <span className={
                      selectedTask.status === 'done' || selectedTask.status === 'laporan-cleaning'
                        ? 'text-emerald-700 font-black'
                        : isOverdue
                        ? 'text-red-600 font-black'
                        : 'text-blue-700 font-black'
                    }>
                      {selectedTask.status === 'done'
                        ? `SELESAI ${isDoneLate ? '(TERLAMBAT)' : '(TEPAT WAKTU)'}`
                        : selectedTask.status === 'laporan-cleaning'
                        ? 'SELESAI (LAPORAN OB)'
                        : isOverdue
                        ? `${selectedTask.status.toUpperCase()} - OVERDUE`
                        : selectedTask.status.replace('-', ' ').toUpperCase()}
                    </span>
                  </p>
                </div>

                {/* BAGIAN I: TABEL INFORMASI PEKERJAAN */}
                <div className="mb-5 pdf-no-break">
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    I. Informasi & Identitas Pekerjaan
                  </h3>
                  <div className="w-full border border-slate-400">
                    <div className="flex w-full border-b border-slate-300 text-[10px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Judul Pekerjaan
                      </div>
                      <div className="w-[76%] px-3 py-2 font-black text-slate-900 break-words leading-snug">
                        {selectedTask.title}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Diberikan Oleh
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-slate-800 border-r border-slate-300 uppercase break-words">
                        {getUserName(selectedTask.assignedBy)} {creatorUser?.division ? `(${creatorUser.division})` : ''}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Prioritas Tugas
                      </div>
                      <div className={`w-[24%] px-3 py-2 font-black uppercase ${
                        selectedTask.priority === 'high' ? 'text-red-600' : selectedTask.priority === 'medium' ? 'text-blue-700' : 'text-slate-700'
                      }`}>
                        {selectedTask.priority.toUpperCase()}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Pelaksana (PIC)
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-blue-700 border-r border-slate-300 uppercase break-words">
                        {getAssigneesNames(selectedTask.assignedTo)}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Divisi Terkait
                      </div>
                      <div className="w-[24%] px-3 py-2 font-bold text-slate-800 uppercase break-words">
                        {picDivision}
                      </div>
                    </div>

                    <div className="flex w-full border-b border-slate-300 text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Waktu Diberikan
                      </div>
                      <div className="w-[32%] px-3 py-2 font-bold text-slate-800 border-r border-slate-300">
                        {selectedTask.created_at ? formatDateTime(selectedTask.created_at) : '-'}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Batas Waktu
                      </div>
                      <div className={`w-[24%] px-3 py-2 font-black ${isOverdue ? 'text-red-600' : 'text-slate-800'}`}>
                        {selectedTask.dueDate ? formatDateTime(selectedTask.dueDate) : '-'}
                      </div>
                    </div>

                    <div className="flex w-full text-[9.5px] pdf-no-break">
                      <div className="w-[24%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Waktu Selesai
                      </div>
                      <div className="w-[32%] px-3 py-2 font-black text-emerald-700 border-r border-slate-300">
                        {selectedTask.completed_at ? formatDateTime(selectedTask.completed_at) : 'Belum Selesai'}
                      </div>
                      <div className="w-[20%] bg-slate-100 px-3 py-2 font-black text-slate-700 border-r border-slate-300 uppercase shrink-0">
                        Di-Approve Oleh
                      </div>
                      <div className="w-[24%] px-3 py-2 font-bold text-slate-800 uppercase break-words">
                        {selectedTask.approved_by ? getUserName(selectedTask.approved_by) : '-'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* BAGIAN II: DETAIL DESKRIPSI / CATATAN PEKERJAAN */}
                <div className="mb-5 pdf-no-break">
                  <h3 className="text-[10px] font-black text-slate-800 uppercase tracking-wider mb-2">
                    II. Rincian & Catatan Pekerjaan
                  </h3>
                  <div className="w-full border border-slate-400 bg-slate-50/60 p-3.5 min-h-[80px] text-[10px] font-semibold text-slate-800">
                    {renderFormattedDescription(
                      selectedTask.description,
                      'Tidak ada catatan atau deskripsi tambahan pada pekerjaan ini.',
                      true
                    )}
                  </div>
                </div>

                {/* BAGIAN III: DOKUMENTASI FOTO LAMPIRAN (KOMPAK 3 KOLOM, RASIO ASLI & CAPTION RAPI) */}
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-1.5 pdf-no-break">
                    <h3 className="text-[9.5px] font-black text-slate-800 uppercase tracking-wider">
                      III. Dokumentasi & Lampiran Bukti Foto
                    </h3>
                    <span className="text-[8.5px] font-bold text-slate-500">
                      Total Lampiran Foto: {imageAttachments.length} Foto
                    </span>
                  </div>

                  {imageAttachments.length === 0 ? (
                    <div className="w-full border border-slate-300 bg-slate-50/40 py-4 text-center text-[9px] font-bold text-slate-400 pdf-no-break">
                      Tidak ada lampiran foto dokumentasi pada pekerjaan ini.
                    </div>
                  ) : (
                    <div>
                      {(() => {
                        const photoRows = [];
                        for (let i = 0; i < imageAttachments.length; i += 3) {
                          photoRows.push(imageAttachments.slice(i, i + 3));
                        }
                        return photoRows.map((rowImgs, rowIdx) => (
                          <div key={rowIdx} className="flex gap-2.5 mb-2.5 pdf-no-break pdf-smart-block">
                            {rowImgs.map((img, colIdx) => {
                              const globalIdx = rowIdx * 3 + colIdx;
                              const imgSrc = pdfTaskImages[img.id || img.url] || img.url;
                              return (
                                <div
                                  key={img.id || globalIdx}
                                  className="w-[231px] shrink-0 border border-slate-400 bg-white p-1.5 flex flex-col justify-between"
                                >
                                  <div className="w-full h-[145px] bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 p-0.5">
                                    <img
                                      src={imgSrc}
                                      alt={`Foto Bukti ${globalIdx + 1}`}
                                      style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', display: 'block' }}
                                      crossOrigin="anonymous"
                                    />
                                  </div>
                                  <div className="pt-1.5 pb-1.5 px-1 mt-1 border-t border-slate-200 flex items-start justify-between gap-2 text-[8px] leading-[1.4]">
                                    <span className="font-black text-slate-800 shrink-0">
                                      Foto Bukti #{globalIdx + 1}
                                    </span>
                                    <span className="font-bold text-slate-600 uppercase text-right break-words">
                                      {getUserName(img.uploaderId)}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ));
                      })()}
                    </div>
                  )}
                </div>

                {/* BAGIAN IV: BLOK PENGESAHAN / TANDA TANGAN (TUNGGAL & OTOMATIS SESUAI HIERARKI) */}
                {(() => {
                  const picUserObj = firstAssignee || creatorUser || null;
                  const picDisplayName = picUserObj?.name || getAssigneesNames(selectedTask.assignedTo).split(',')[0];
                  const picDisplayRole = picUserObj?.position || 'Pelaksana Pekerjaan (PIC)';
                  const approverInfo = resolveTaskApprover(selectedTask, picUserObj);

                  return (
                    <div className="flex justify-between items-end pt-5 pb-4 px-8 border-t border-slate-300 pdf-no-break pdf-smart-block">
                      <div className="text-center w-56">
                        <p className="text-[9.5px] font-bold text-slate-700 leading-snug">
                          Mengetahui / Menyetujui,<br />
                          <span className="font-black text-slate-900">{approverInfo.label}</span>
                        </p>
                        <div className="h-14"></div>
                        <p className={`border-t border-slate-800 pt-1.5 pb-1 uppercase text-[9.5px] leading-normal ${
                          approverInfo.isBlank ? 'font-semibold text-slate-400 tracking-widest' : 'font-black text-slate-900'
                        }`}>
                          {approverInfo.isBlank ? '( ......................................... )' : approverInfo.name}
                        </p>
                      </div>

                      <div className="text-center w-56">
                        <p className="text-[9.5px] font-bold text-slate-700 leading-snug">
                          Tangerang Selatan, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}<br />
                          <span className="font-black text-slate-900">{picDisplayRole}</span>
                        </p>
                        <div className="h-14"></div>
                        <p className="font-black text-slate-900 border-t border-slate-800 pt-1.5 pb-1 uppercase text-[9.5px] leading-normal">
                          {picDisplayName}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })()}

        {/* === MODAL KAMERA LIVE TIMEMARK === */}
        {isCameraModalOpen && (
          <div className="fixed inset-0 bg-black z-[250] flex flex-col justify-between print:hidden">
            {/* TOP BAR KAMERA */}
            <div className="px-4 py-3 bg-gradient-to-b from-black/85 to-transparent flex items-center justify-between z-20 text-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 bg-white rounded-lg p-1 flex items-center justify-center shrink-0">
                  <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <div>
                  <p className="text-xs font-black tracking-wider uppercase text-amber-400 leading-none">Timemark Camera</p>
                  <p className="text-[10px] text-slate-300 font-semibold mt-0.5">{sysConfig.brandName}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchTimemarkLocation}
                  disabled={cameraLocation.loading}
                  className="px-2.5 py-1.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-[10px] font-bold flex items-center gap-1.5 backdrop-blur-sm transition"
                  title="Perbarui Lokasi GPS"
                >
                  <MapPin className={`w-3.5 h-3.5 text-amber-400 ${cameraLocation.loading ? 'animate-pulse' : ''}`} />
                  <span className="hidden sm:inline">{cameraLocation.loading ? 'Mencari GPS...' : 'Refresh GPS'}</span>
                </button>
                <button
                  type="button"
                  onClick={closeTimemarkCamera}
                  disabled={isCapturingPhoto}
                  className="p-2 bg-white/15 hover:bg-red-600 text-white rounded-full transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* AREA VIEWFINDER LIVE + OVERLAY TIMEMARK */}
            <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
              {cameraError ? (
                <div className="max-w-sm mx-4 p-6 bg-slate-900 border border-slate-700 rounded-2xl text-center text-white space-y-3">
                  <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
                  <p className="text-xs font-bold leading-relaxed">{cameraError}</p>
                  <button
                    type="button"
                    onClick={() => startTimemarkStream(cameraFacingMode)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl text-xs font-black"
                  >
                    Coba Buka Kamera Lagi
                  </button>
                </div>
              ) : (
                <>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />

                  {/* PREVIEW OVERLAY TIMEMARK (SAMA PERSIS DENGAN HASIL BURN-IN FOTO) */}
                  <div className="absolute bottom-4 left-4 right-4 md:max-w-lg bg-slate-900/75 backdrop-blur-sm border border-white/20 border-l-4 border-l-amber-500 rounded-xl p-3 flex items-center gap-3 text-white shadow-xl pointer-events-none">
                    <div className="w-12 h-12 bg-white rounded-lg p-1.5 flex items-center justify-center shrink-0">
                      <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest truncate">
                        {sysConfig.brandName}
                      </p>
                      <p className="text-lg md:text-xl font-black tracking-tight tabular-nums leading-none mt-0.5">
                        {liveClock.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(/\./g, ':')} WIB
                      </p>
                      <p className="text-[11px] font-bold text-slate-100 mt-1">
                        {liveClock.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })}
                      </p>
                      <p className="text-[10px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                        {cameraLocation.address}
                      </p>
                      <p className="text-[9px] text-slate-400 font-semibold mt-0.5 truncate">
                        PIC: {currentUser?.name || '-'}{cameraLocation.coordsText ? ` • GPS: ${cameraLocation.coordsText}` : ''}
                      </p>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* BOTTOM BAR: TOMBOL SHUTTER & PUTAR KAMERA */}
            <div className="px-6 py-5 bg-slate-950/95 border-t border-white/10 flex items-center justify-around z-20 pb-safe">
              <button
                type="button"
                onClick={() => setCameraFacingMode(prev => prev === 'environment' ? 'user' : 'environment')}
                disabled={isCapturingPhoto || !!cameraError}
                className="flex flex-col items-center gap-1 text-white/80 hover:text-white disabled:opacity-40 transition"
              >
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider">Putar</span>
              </button>

              <button
                type="button"
                onClick={handleCaptureTimemarkPhoto}
                disabled={isCapturingPhoto || !!cameraError}
                className="w-18 h-18 p-1.5 rounded-full border-4 border-white flex items-center justify-center active:scale-95 disabled:opacity-50 transition-transform"
                title="Ambil Foto Timemark"
              >
                <div className="w-14 h-14 rounded-full bg-white hover:bg-amber-400 flex items-center justify-center transition-colors">
                  {isCapturingPhoto ? (
                    <Loader2 className="w-7 h-7 text-slate-900 animate-spin" />
                  ) : (
                    <Camera className="w-7 h-7 text-slate-900" />
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={closeTimemarkCamera}
                disabled={isCapturingPhoto}
                className="flex flex-col items-center gap-1 text-white/80 hover:text-red-400 disabled:opacity-40 transition"
              >
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center">
                  <X className="w-5 h-5" />
                </div>
                <span className="text-[9px] font-bold uppercase tracking-wider">Batal</span>
              </button>
            </div>
          </div>
        )}

        {/* === MODAL BACKUP & RESET DATABASE === */}
        {isBackupModalOpen && (
          <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[90] flex justify-center items-center p-4 print:hidden">
            <Card className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in duration-300">
              <div className="bg-slate-900 text-white p-5 border-b border-slate-800 flex justify-between items-center">
                <h3 className="font-black text-lg flex items-center gap-2"><Archive className="w-5 h-5"/> Proses Backup & Reset</h3>
                {!isProcessingBackup && <button onClick={() => setIsBackupModalOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5"/></button>}
              </div>
              
              <div className="p-6 space-y-6">
                {/* STEP 1: DOWNLOAD PDF */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 1 ? 'border-blue-500 bg-blue-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-slate-800 mb-2">Langkah 1: Amankan File PDF</h4>
                  <p className="text-xs text-slate-600 mb-4 font-medium">Ditemukan <strong>{backupPdfs.length}</strong> file PDF terlampir. File ini akan dibungkus dalam format .zip.</p>
                  <button onClick={handleDownloadPDFs} disabled={isProcessingBackup || backupStep !== 1} className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-blue-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 1 ? 'Mendownload...' : `Download ${backupPdfs.length} PDF (.zip)`}
                  </button>
                </div>

                {/* STEP 2: DOWNLOAD EXCEL */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 2 ? 'border-emerald-500 bg-emerald-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-slate-800 mb-2">Langkah 2: Backup Data Utama (Excel)</h4>
                  <p className="text-xs text-slate-600 mb-4 font-medium">Download seluruh riwayat tugas beserta lampiran foto fisik ke dalam format Excel (.xlsx).</p>
                  <button onClick={handleDownloadExcel} disabled={isProcessingBackup || backupStep !== 2} className="w-full bg-emerald-600 text-white py-2.5 rounded-lg font-bold text-sm hover:bg-emerald-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 2 ? 'Menyusun Excel...' : 'Download Data ke Excel'}
                  </button>
                </div>

                {/* STEP 3: KOSONGKAN DATABASE */}
                <div className={`p-4 rounded-xl border-2 transition-all ${backupStep === 3 ? 'border-red-500 bg-red-50' : 'border-slate-100 opacity-50 grayscale pointer-events-none'}`}>
                  <h4 className="font-black text-red-700 mb-2 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4"/> Langkah 3: Bersihkan Database</h4>
                  <p className="text-xs text-red-600/80 mb-3 font-bold">Pastikan file Excel dan PDF sudah sukses ter-download dan bisa dibuka di laptop kamu!</p>
                  
                  <div className="bg-white p-3 rounded-lg border border-red-200 mb-3">
                    <label className="block text-xs font-black text-slate-700 mb-1.5">Hapus Semua Data Sampai Tanggal:</label>
                    <input 
                        type="date" 
                        value={deleteDateLimit} 
                        onChange={e => setDeleteDateLimit(e.target.value)} 
                        disabled={backupStep !== 3} 
                        className="w-full px-3 py-2 border-2 border-slate-200 rounded-lg focus:border-red-500 outline-none text-sm font-bold" 
                    />
                    <p className="text-[10px] text-slate-500 mt-1 font-medium">Hanya tugas yang dibuat pada dan sebelum tanggal ini yang akan dihapus.</p>
                  </div>

                  <p className="text-xs text-slate-700 mb-2 font-medium">Ketik kata <strong>kosongkan</strong> di bawah ini untuk konfirmasi.</p>
                  <input type="text" placeholder="Ketik kosongkan..." value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)} disabled={backupStep !== 3} className="w-full px-3 py-2 border-2 border-slate-300 rounded-lg focus:border-red-500 outline-none text-sm font-bold mb-3" />
                  
                  <button onClick={handleEmptyDatabase} disabled={isProcessingBackup || backupStep !== 3 || deleteConfirmText !== 'kosongkan' || !deleteDateLimit} className="w-full bg-red-600 text-white py-2.5 rounded-lg font-black text-sm hover:bg-red-700 disabled:opacity-50">
                    {isProcessingBackup && backupStep === 3 ? 'Menghapus...' : 'Hapus Data Terpilih'}
                  </button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </main>

      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
        .pb-safe { padding-bottom: env(safe-area-inset-bottom); }
        .mb-safe { margin-bottom: env(safe-area-inset-bottom); }
        .pdf-no-break { page-break-inside: avoid !important; break-inside: avoid !important; }
        .pdf-force-break { page-break-before: always !important; break-before: page !important; }

        @media print {
          @page { size: A4 portrait; margin: 1cm; }
          body { background: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print\\:hidden { display: none !important; }
          .print-page { overflow: visible !important; height: auto !important; page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          .print\\:shadow-none { box-shadow: none !important; }
          .print\\:border-none { border: none !important; }
          .print\\:rounded-none { border-radius: 0 !important; }
          .print\\:border-black { border-color: #000 !important; }
          .print\\:text-black { color: #000 !important; }
          .print\\:bg-black { background-color: #000 !important; color: white !important; }
          .print\\:bg-gray-100 { background-color: #f3f4f6 !important; }
        }
      `}} />
    </div>
  );
>>>>>>> b3efe4aa649f4f6112eb98d4b7cd5e4c8f905b89
}