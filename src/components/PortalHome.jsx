<<<<<<< HEAD
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  ClipboardList, Users, LogOut, Settings, X, Search, LayoutDashboard, ImagePlus, 
  Trash2, Calendar, UserCircle, RefreshCw, KeyRound, ShieldAlert, Bell, BellOff, // <-- Tambahkan BellOff
  Paperclip, PlusCircle, CreditCard, FileText, Car, Store, Mail, MessageSquare, CheckSquare
} from 'lucide-react';
import { supabase } from '../supabase'; 
import * as XLSX from 'xlsx';
import {
  sendNotifications,
  checkTaskDeadlineAndOverdue,
  broadcastNotifSync,
} from '../utils/notificationHelper';

const PortalHome = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState('profile');
  const [allUsers, setAllUsers] = useState([]);
  const [search, setSearch] = useState('');
  // State Panel Kelola Akses 1 Halaman (Desktop/Laptop)
  const [selectedAccessUserId, setSelectedAccessUserId] = useState(null);
  const [accessDivFilter, setAccessDivFilter] = useState('');
  const [savingAccessUserId, setSavingAccessUserId] = useState(null);

  // Tambahkan di area deklarasi state (di bawah state pengguna/pencarian)
  const [notifications, setNotifications] = useState([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Menghitung jumlah notifikasi yang belum dibaca
  const unreadNotifsCount = notifications.filter(n => !n.read_status).length;
  
  // State untuk Banner
  const [banners, setBanners] = useState([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [currentDate, setCurrentDate] = useState('');

  // State untuk Fungsi Ubah Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // --- STATE UNTUK INFORMASI/PENGUMUMAN ---
  const [announcements, setAnnouncements] = useState([]);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [infoForm, setInfoForm] = useState({ title: '', content: '', file: null });
  const [isSubmittingInfo, setIsSubmittingInfo] = useState(false);

  const [urgentPopupData, setUrgentPopupData] = useState(null);
  const [urgentCountdown, setUrgentCountdown] = useState(5);

  useEffect(() => {
    let timer;
    if (urgentPopupData && urgentCountdown > 0) {
      timer = setInterval(() => {
        setUrgentCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [urgentPopupData, urgentCountdown]);

  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  // ==========================================
  // FITUR: PREFERENSI NOTIFIKASI PER MENU
  // ==========================================
  const [menuNotifPrefs, setMenuNotifPrefs] = useState({
    task: true,
    mail: true,
    payslip: true,
    finance: true,
    hrd: true
  });

  // Load preferensi notifikasi per menu (OneSignal dinonaktifkan sementara)
  useEffect(() => {
    if (!user?.id) return;
    try {
      const savedPrefs = localStorage.getItem(`syntegra_notif_prefs_${user.id}`);
      if (savedPrefs) {
        setMenuNotifPrefs(prev => ({ ...prev, ...JSON.parse(savedPrefs) }));
      }
    } catch (e) {}
  }, [user?.id]);

  // Fungsi toggle per menu
  const handleToggleMenuNotif = async (e, menuKey, menuName) => {
    e.stopPropagation(); // Mencegah klik tombol memicu navigasi ke menu

    // Jika user menyalakan notif tapi izin browser belum ada
    if (!menuNotifPrefs[menuKey] && Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        await handleAllowNotification(); // Fungsi bawaan Anda untuk generate token
      } else {
        alert("Izin notifikasi browser belum diberikan. Silakan izinkan di pengaturan browser Anda.");
        return;
      }
    }

    // Update state dan LocalStorage
    const newPrefs = { ...menuNotifPrefs, [menuKey]: !menuNotifPrefs[menuKey] };
    setMenuNotifPrefs(newPrefs);
    localStorage.setItem(`syntegra_notif_prefs_${user.id}`, JSON.stringify(newPrefs));
  };

  // ==========================================
  //     FITUR: SLIP GAJI PRIBADI KARYAWAN
  // ==========================================
  const [myPayslips, setMyPayslips] = useState([]);
  const [showMyPayslipsModal, setShowMyPayslipsModal] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  // State untuk KPI Periode Berjalan
  const [myKpi, setMyKpi] = useState({
    periode: new Date().toISOString().slice(0, 7),
    kpiTask: 0,
    kpiAbsen: 0,
    totalKpi: 0,
    hasTask: false,
    hasAbsen: false
  });

  // ==========================================
  //     FITUR BARU: HITUNG KENDARAAN PASAR
  // ==========================================
  const [isMarketModalOpen, setIsMarketModalOpen] = useState(false);
  const [motorIn, setMotorIn] = useState(0);
  const [motorOut, setMotorOut] = useState(0);
  const [motorInNoTicket, setMotorInNoTicket] = useState(0);
  const [motorOutNoTicket, setMotorOutNoTicket] = useState(0);
  const [mobilIn, setMobilIn] = useState(0);
  const [mobilOut, setMobilOut] = useState(0);
  const [mobilInNoTicket, setMobilInNoTicket] = useState(0);
  const [mobilOutNoTicket, setMobilOutNoTicket] = useState(0);
  const [selectedMarket, setSelectedMarket] = useState('');
  const [marketNote, setMarketNote] = useState('');
  const [marketList, setMarketList] = useState([]);
  const [newMarketName, setNewMarketName] = useState('');

  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka || 0);

  // Fungsi mengambil data pengumuman
  const fetchAnnouncements = async () => {
    const { data } = await supabase
      .from('portal_announcements')
      .select('*')
      .order('created_at', { ascending: false });
    
    setAnnouncements(data || []);

    // Cek jika ada pengumuman penting yang belum disetujui di sesi browser ini
    if (data && data.length > 0) {
      const latestUrgent = data.find(item => item.is_urgent);
      if (latestUrgent && !sessionStorage.getItem(`read_urgent_${latestUrgent.id}`)) {
        setUrgentPopupData(latestUrgent);
        setUrgentCountdown(5); // Set mundur 5 detik
      }
    }
  };

  // Fungsi Fetch Daftar Pasar dari Database
  const fetchMarkets = async () => {
    try {
      const { data, error } = await supabase.from('portal_markets').select('id, name').order('name', { ascending: true });
      if (data && !error) {
        setMarketList(data);
      }
    } catch (err) {
      console.log("Belum ada tabel portal_markets atau terjadi error:", err);
    }
  };

  // Pengecekan status notifikasi setiap kali login / refresh
  useEffect(() => {
    if ("Notification" in window) {
      // Jika belum diizinkan ATAU malah diblokir, paksa munculkan modal
      if (Notification.permission === "default" || Notification.permission === "denied") {
        setShowNotifPrompt(true); 
      } else {
        setShowNotifPrompt(false);
      }
    } else {
      alert("Peringatan Sistem: Browser HP ini tidak mendukung Notifikasi. Pastikan Anda menggunakan Google Chrome / Safari terbaru.");
    }
  }, []);

  // Fungsi saat tombol Izinkan diklik (menggunakan izin notifikasi bawaan browser)
  const handleAllowNotification = async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setShowNotifPrompt(false);
      } else if (permission === "denied") {
        setShowNotifPrompt(true);
      }
    } catch (error) {
      console.error("Gagal meminta izin:", error);
    }
  };
  
  // Opsional: Hapus token saat logout agar tidak menerima notif jika sudah "tidak login"
  const handleLogout = async () => {
    if (user?.id) {
      await supabase.from('initial_users').update({ fcm_token: null }).eq('id', user.id);
    }
    localStorage.removeItem('syntegra_user_session');
    localStorage.removeItem('isAuthenticated');
    window.location.href = '/login';
  };

  // Fungsi Tambah Informasi
  const handleAddInfo = async (e) => {
    e.preventDefault();
    setIsSubmittingInfo(true);
    try {
      let attachmentUrl = null;
      if (infoForm.file) {
        const fileExt = infoForm.file.name.split('.').pop();
        const fileName = `attach_${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('portal_attachments')
          .upload(fileName, infoForm.file);
        
        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('portal_attachments').getPublicUrl(fileName);
        attachmentUrl = data.publicUrl;
      }

      const { error } = await supabase.from('portal_announcements').insert([{
        title: infoForm.title,
        content: infoForm.content,
        attachment_url: attachmentUrl,
        author_id: user.id,
        is_urgent: infoForm.is_urgent
      }]);

      if (error) throw error;

      alert('Informasi berhasil dipublikasikan!');
      setIsInfoModalOpen(false);
      setInfoForm({ title: '', content: '', file: null, is_urgent: false });
      fetchAnnouncements(); 
    } catch (err) {
      alert('Gagal menambahkan informasi: ' + err.message);
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  // Fungsi Hapus Informasi
  const deleteInfo = async (id) => {
    if (!window.confirm('Hapus informasi ini dari portal?')) return;
    const { error } = await supabase.from('portal_announcements').delete().eq('id', id);
    if (!error) fetchAnnouncements();
  };

  const refreshUserData = async () => {
    const session = JSON.parse(localStorage.getItem('syntegra_user_session'));
    if (!session?.id) return;

    const { data, error } = await supabase
      .from('initial_users')
      .select('*')
      .eq('id', session.id)
      .single();

    if (!error && data) {
      setUser(data);
      localStorage.setItem('syntegra_user_session', JSON.stringify(data));
      
      const { data: payslipData, error: payslipError } = await supabase
        .from('finance_payroll')
        .select('*')
        .eq('user_id', data.id)
        .eq('status', 'PAID')
        .order('period_month', { ascending: false });
      
      if (payslipError) {
        console.error("Gagal menarik data slip:", payslipError);
      }
      
      if (payslipData && payslipData.length > 0) {
        const gabunganSlipGaji = payslipData.map(slip => ({
          ...slip,
          initial_users: {
            name: data.name,
            nik: data.nik,
            division: data.division,
            position: data.position
          }
        }));
        setMyPayslips(gabunganSlipGaji);
      } else {
        setMyPayslips([]);
      }
      // --- HITUNG KPI PERIODE BERJALAN (TASK + ABSENSI) ---
      const currentPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM bulan berjalan
      const [tasksRes, attRes, cfgRes] = await Promise.all([
        supabase.from('initial_tasks').select('*'),
        supabase.from('hrd_attendance_records').select('*').eq('nik_karyawan', data.nik),
        supabase.from('hrd_settings').select('*').eq('setting_type', 'KPI_CONFIG').maybeSingle()
      ]);

      const kpiCfg = cfgRes?.data?.setting_data || { baseScore: 100, potongMangkir: 20, potongIzin: 5, potongTelatPerMenit: 0.5 };

      // 1. Hitung KPI Absensi Periode Berjalan
      let kpiAbsen = 0;
      let hasAbsensiData = false;
      if (attRes.data && attRes.data.length > 0) {
        const filteredAtt = attRes.data.filter(r => r.tanggal && r.tanggal.startsWith(currentPeriod));
        if (filteredAtt.length > 0) {
          hasAbsensiData = true;
          let totalIzin = 0, totalTelat = 0, totalMangkir = 0;
          filteredAtt.forEach(r => {
            const k = String(r.keterangan || '').toLowerCase();
            if (k.includes('izin')) totalIzin++;
            else if (k.includes('cuti') || k.includes('libur') || k.includes('off')) { /* Aman */ }
            else if (r.jam_masuk !== '-' || k.includes('hadir')) {
              totalTelat += (Number(r.telat_menit) || 0);
            } else {
              totalMangkir++;
            }
          });
          kpiAbsen = Number(kpiCfg.baseScore) - (totalMangkir * Number(kpiCfg.potongMangkir)) - (totalIzin * Number(kpiCfg.potongIzin)) - (totalTelat * Number(kpiCfg.potongTelatPerMenit));
          if (kpiAbsen < 0) kpiAbsen = 0;
        }
      }

      // 2. Hitung KPI Task Periode Berjalan
      let skorKinerja = 0;
      let taskTotal = 0;
      if (tasksRes.data && tasksRes.data.length > 0) {
        const pad = (n) => String(n).padStart(2, '0');
        const d = new Date();
        const nowLocalStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

        const userTasks = tasksRes.data.filter(task => {
          let assignees = [];
          try { assignees = typeof task.assignedTo === 'string' ? JSON.parse(task.assignedTo) : task.assignedTo; } catch(e) { assignees = [task.assignedTo]; }
          if (!Array.isArray(assignees)) assignees = [assignees];
          if (!assignees.map(String).includes(String(data.id))) return false;
          if (!task.dueDate || !task.dueDate.startsWith(currentPeriod)) return false;
          return true;
        });

        taskTotal = userTasks.length;
        let uOnTime = 0, uLate = 0, uOverdue = 0;
        userTasks.forEach(task => {
          const hasDue = !!task.dueDate;
          if (task.status === 'done') {
            if (hasDue && task.completed_at && task.completed_at > task.dueDate) uLate++; else uOnTime++;
          } else if (task.status === 'laporan-cleaning') {
            uOnTime++;
          } else {
            if (hasDue && task.dueDate < nowLocalStr) uOverdue++;
          }
        });
        skorKinerja = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
        if (taskTotal === 0) skorKinerja = 0;
      }

      // 3. Hitung Total KPI Gabungan
      let totalKpi = 0;
      if (hasAbsensiData && taskTotal > 0) totalKpi = (kpiAbsen + skorKinerja) / 2;
      else if (hasAbsensiData) totalKpi = kpiAbsen;
      else if (taskTotal > 0) totalKpi = skorKinerja;

      setMyKpi({
        periode: currentPeriod,
        kpiTask: Number(skorKinerja.toFixed(2)),
        kpiAbsen: Number(kpiAbsen.toFixed(2)),
        totalKpi: Number(totalKpi.toFixed(2)),
        hasTask: taskTotal > 0,
        hasAbsen: hasAbsensiData
      });
    }
  };

  // Update 1 hak akses (Optimistic Update: instan tanpa lag/kedip)
  const updatePermission = async (userId, field, value) => {
    setSavingAccessUserId(userId);
    setAllUsers(prev => prev.map(u => String(u.id) === String(userId) ? { ...u, [field]: value } : u));

    const { error } = await supabase
      .from('initial_users')
      .update({ [field]: value })
      .eq('id', userId);

    setSavingAccessUserId(null);
    if (error) {
      alert('Gagal mengubah hak akses: ' + error.message);
      fetchUsers();
      return;
    }

    if (String(user?.id) === String(userId)) {
      setUser(prev => {
        const updated = { ...prev, [field]: value };
        localStorage.setItem('syntegra_user_session', JSON.stringify(updated));
        return updated;
      });
    }
  };

  // Update banyak hak akses sekaligus (untuk tombol "Pilih Semua / Matikan Semua" per Modul)
  const updateBulkPermissions = async (userId, fieldsObj) => {
    setSavingAccessUserId(userId);
    setAllUsers(prev => prev.map(u => String(u.id) === String(userId) ? { ...u, ...fieldsObj } : u));

    const { error } = await supabase
      .from('initial_users')
      .update(fieldsObj)
      .eq('id', userId);

    setSavingAccessUserId(null);
    if (error) {
      alert('Gagal mengubah hak akses massal: ' + error.message);
      fetchUsers();
      return;
    }

    if (String(user?.id) === String(userId)) {
      setUser(prev => {
        const updated = { ...prev, ...fieldsObj };
        localStorage.setItem('syntegra_user_session', JSON.stringify(updated));
        return updated;
      });
    }
  };

  // Definisi Lengkap Semua Modul & Sub-Menu (Menggunakan Kolom Database yang Sudah Ada)
  const ACCESS_MODULES = [
    {
      id: 'portal_umum',
      title: '1. Menu Umum, Komunikasi & Portal',
      accent: 'slate',
      items: [
        { key: 'can_access_task', label: 'Akses Menu Task Management', defaultTrue: true },
        { key: 'can_access_mail', label: 'Akses Pesan Internal (Mail)', defaultTrue: true },
        { key: 'can_access_payslip', label: 'Akses Slip Gaji Saya', defaultTrue: true },
        { key: 'can_manage_portal_info', label: 'Kelola Pengumuman & Banner' },
        { key: 'can_manage_hrd_users', label: 'Kelola Akses Pengguna Portal' },
      ]
    },
    {
      id: 'task_mgmt',
      title: '2. Sub-Menu Task Management',
      accent: 'blue',
      items: [
        { key: 'tm_assign_tasks', label: 'Beri & Delegasi Tugas' },
        { key: 'tm_access_all_tasks', label: 'Akses Semua Pekerjaan (Global)' },
        { key: 'tm_delete_tasks', label: 'Hapus Tugas (Bypass)' },
        { key: 'tm_helpdesk_viewer', label: 'Sub-Menu Helpdesk IT' },
        { key: 'tm_monitor_division', label: 'Sub-Menu Pantau Tim Divisi' },
        { key: 'tm_print_reports', label: 'Sub-Menu Laporan, Cetak & History KPI' },
        { key: 'tm_view_executive_summary', label: 'Executive Summary Dashboard' },
        { key: 'tm_manage_system', label: 'Sub-Menu Konfigurasi Sistem TM' },
        { key: 'cleaningAccess', label: 'Fitur Laporan OB / Cleaning' },
      ]
    },
    {
      id: 'hrd',
      title: '3. Modul HRD, Recruitment & HRIS',
      accent: 'amber',
      items: [
        { key: 'has_portal_access', label: 'Akses Utama Menu HRD' },
        { key: 'can_access_recruitment', label: 'Sub-Menu Recruitment (Pelamar & Bank Data)' },
        { key: 'can_access_hris', label: 'Sub-Menu HRIS Karyawan' },
        { key: 'can_access_hrd_payslip', label: 'Sub-Menu Sistem Payslip (HRD)' },
        { key: 'can_access_hrd_attendance', label: 'Sub-Menu Rekap Absensi & KPI' },
        { key: 'can_access_hrd_site_settings', label: 'Sub-Menu Pengaturan Site & Posisi' },
        { key: 'can_create_hrd', label: 'Hak Tambah Data HRD' },
        { key: 'can_edit_hrd', label: 'Hak Edit & Mutasi Data HRD' },
        { key: 'can_delete_hrd', label: 'Hak Hapus Data HRD / Payslip' },
      ]
    },
    {
      id: 'finance',
      title: '4. Modul Finance & Sub-Menu',
      accent: 'emerald',
      items: [
        { key: 'can_access_finance', label: 'Akses Utama Modul Finance' },
        { key: 'can_access_finance_dashboard', label: 'Sub-Menu Dashboard Finance' },
        { key: 'can_access_cashflow', label: 'Sub-Menu Arus Kas (Cashflow)' },
        { key: 'can_manage_cashflow', label: 'Input / Kelola Arus Kas' },
        { key: 'can_manage_payroll', label: 'Sub-Menu Payroll Karyawan' },
        { key: 'can_access_invoice', label: 'Sub-Menu Tagihan (Invoice)' },
        { key: 'can_manage_finance', label: 'Sub-Menu Cost Control & Kelola Invoice' },
        { key: 'can_access_finance_report', label: 'Sub-Menu Laporan Komparasi' },
        { key: 'can_approve_finance', label: 'Sub-Menu Pusat Approval Finance' },
        { key: 'can_access_finance_settings', label: 'Sub-Menu Pengaturan Keuangan' },
      ]
    },
    {
      id: 'parkir',
      title: '5. Modul Parkir & Sub-Menu',
      accent: 'purple',
      items: [
        { key: 'pkr_access_menu', label: 'Akses Utama Modul Parkir' },
        { key: 'pkr_submit_report', label: 'Sub-Menu Lapor Income Baru' },
        { key: 'pkr_view_log_harian', label: 'Sub-Menu Ringkasan & Log Laporan' },
        { key: 'pkr_view_global', label: 'Data Global (Semua Pasar)' },
        { key: 'pkr_view_chart_daily', label: 'Grafik Trend Harian' },
        { key: 'pkr_view_chart_shift', label: 'Grafik Sebaran Shift' },
        { key: 'pkr_view_chart_market', label: 'Grafik Total Semua Pasar' },
        { key: 'pkr_view_chart_monthly', label: 'Grafik 12 Bulan' },
        { key: 'pkr_view_qty', label: 'Tampilkan Data Quantity (Unit)' },
        { key: 'pkr_access_setting', label: 'Sub-Menu Setting Markup' },
        { key: 'pkr_view_markup', label: 'Tampilkan Data Termarkup' },
      ]
    }
  ];

  useEffect(() => {
    refreshUserData();
    fetchAnnouncements();
    fetchMarkets();

    const session = JSON.parse(localStorage.getItem('syntegra_user_session'));

    if (session?.role === 'admin' || session?.can_manage_hrd_users === true) fetchUsers();

    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    setCurrentDate(new Date().toLocaleDateString('id-ID', dateOptions));
    fetchBanners(); 
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev === banners.length - 1 ? 0 : prev + 1));
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]); 

  const fetchUsers = async () => {
    const { data } = await supabase.from('initial_users').select('*').order('name', { ascending: true });
    setAllUsers(data || []);
  };

  const toggleAccess = async (targetUser) => {
    if (user?.role !== 'admin' && user?.can_manage_hrd_users !== true) {
      alert('Anda tidak memiliki hak mengelola akses');
      return;
    }
    try {
      const newStatus = !targetUser.has_portal_access;
      const { error } = await supabase.from('initial_users').update({ has_portal_access: newStatus }).eq('id', targetUser.id);
      if (error) throw error;
      await fetchUsers();
      alert(`${targetUser.name} ${newStatus ? 'berhasil diberikan akses HRD' : 'berhasil dicabut akses HRD'}`);
    } catch (err) {
      alert('Gagal mengubah akses: ' + err.message);
    }
  };

  const canAccessRecruitment = () => {
    if (!user) return false;
    return user.has_portal_access === true;
  };

  const fetchBanners = async () => {
    const { data } = await supabase.storage.from('portal_banners').list();
    if (data) {
      const validFiles = data.filter(file => file.name !== '.emptyFolderPlaceholder' && file.id);
      const urls = validFiles.map(file => ({
        name: file.name,
        url: supabase.storage.from('portal_banners').getPublicUrl(file.name).data.publicUrl
      }));
      setBanners(urls);
    }
  };

  const handleBannerUpload = async (e) => {
    const fileInput = e.target;
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) return;
    
    try {
      const file = fileInput.files[0];
      if (file.size > 2 * 1024 * 1024) {
        alert('Gagal: Ukuran gambar terlalu besar! Maksimal 2MB.');
        fileInput.value = ''; 
        return;
      }

      setIsUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `banner_${Date.now()}.${fileExt}`;

      const { error } = await supabase.storage.from('portal_banners').upload(fileName, file);
      if (error) {
        alert('Gagal upload banner: ' + error.message);
      } else {
        await fetchBanners(); 
        alert('Banner baru berhasil diterapkan!');
      }
    } catch (err) {
      alert('Terjadi kesalahan sistem saat memproses gambar.');
    } finally {
      setIsUploading(false);
      if (fileInput) fileInput.value = ''; 
    }
  };

  const deleteBanner = async (fileName) => {
    if (!window.confirm('Hapus banner ini?')) return;
    const { error } = await supabase.storage.from('portal_banners').remove([fileName]);
    if (!error) {
      fetchBanners();
      setCurrentSlide(0);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (currentPassword !== user.password) {
      setPasswordError('Password saat ini tidak sesuai!');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Password baru minimal harus 6 karakter!');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok!');
      return;
    }

    try {
      setIsUpdatingPassword(true);
      const { error } = await supabase.from('initial_users').update({ password: newPassword }).eq('id', user.id);
      if (error) throw error;

      setPasswordSuccess('Password Akun Anda berhasil diperbarui!');
      
      const updatedSession = { ...user, password: newPassword };
      localStorage.setItem('syntegra_user_session', JSON.stringify(updatedSession));
      setUser(updatedSession);
      
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError('Gagal menyimpan ke server: ' + err.message);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // --- LOGIC SIMPAN DAN CETAK EXCEL HITUNG PASAR ---
  const handleSaveMarketCount = async () => {
    if (!selectedMarket) return alert('Silakan pilih atau ketik nama pasar terlebih dahulu!');
    if (motorIn === 0 && motorOut === 0 && motorInNoTicket === 0 && motorOutNoTicket === 0 && mobilIn === 0 && mobilOut === 0 && mobilInNoTicket === 0 && mobilOutNoTicket === 0) return alert('Perhitungan masih 0, tidak ada yang perlu disimpan.');

    try {
      // 1. Export Excel menggunakan library xlsx
      const header = ["Nama Pasar", "Motor IN", "Motor OUT", "Motor IN (Non Karcis)", "Motor OUT (Non Karcis)", "Mobil IN", "Mobil OUT", "Mobil IN (Non Karcis)", "Mobil OUT (Non Karcis)", "Nama PIC", "Keterangan Tambahan", "Tanggal Perhitungan"];
      const dateStr = new Date().toLocaleString('id-ID');
      const dataRow = [selectedMarket, motorIn, motorOut, motorInNoTicket, motorOutNoTicket, mobilIn, mobilOut, mobilInNoTicket, mobilOutNoTicket, user.name, marketNote, dateStr];
      
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([header, dataRow]);
      
      // Mengatur lebar kolom agar rapi saat dibuka di Excel
      ws['!cols'] = [{wch: 25}, {wch: 12}, {wch: 12}, {wch: 22}, {wch: 22}, {wch: 12}, {wch: 12}, {wch: 22}, {wch: 22}, {wch: 25}, {wch: 40}, {wch: 25}];
      
      XLSX.utils.book_append_sheet(wb, ws, "Laporan Parkir");
      
      // Bersihkan nama file dari karakter aneh
      const safeMarketName = selectedMarket.replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `Laporan_Parkir_${safeMarketName}_${Date.now()}.xlsx`;
      
      XLSX.writeFile(wb, fileName);

      // 2. (Opsional) Simpan ke Database Supabase
      const { error } = await supabase.from('market_parking_logs').insert([{
          market_name: selectedMarket,
          motor_in: motorIn,
          motor_out: motorOut,
          motor_in_no_ticket: motorInNoTicket,
          motor_out_no_ticket: motorOutNoTicket,
          mobil_in: mobilIn,
          mobil_out: mobilOut,
          mobil_in_no_ticket: mobilInNoTicket,
          mobil_out_no_ticket: mobilOutNoTicket,
          pic_name: user.name,
          notes: marketNote
      }]);

      if (error) {
         console.warn('Data berhasil di-export ke Excel, namun gagal dicadangkan ke Cloud DB:', error.message);
         alert('Excel berhasil di-download! (Note: Gagal backup ke database)');
      } else {
         alert('Laporan berhasil disimpan dan di-download dalam format Excel!');
      }

      // 3. Reset Perhitungan Menjadi Nol Kembali
      setMotorIn(0);
      setMotorOut(0);
      setMotorInNoTicket(0);
      setMotorOutNoTicket(0);
      setMobilIn(0);
      setMobilOut(0);
      setMobilInNoTicket(0);
      setMobilOutNoTicket(0);
      setMarketNote('');
      // Membiarkan selectedMarket tetap ada agar PIC bisa langsung hitung sesi selanjutnya jika mau.
      
    } catch (err) {
      alert('Terjadi kesalahan sistem saat proses export: ' + err.message);
    }
  };

  const handleAddMarket = async (e) => {
    e.preventDefault();
    if(!newMarketName) return;
    try {
      const { error } = await supabase.from('portal_markets').insert([{ name: newMarketName }]);
      if (error) throw error;
      setNewMarketName('');
      fetchMarkets();
      alert('Nama pasar baru berhasil ditambahkan ke dalam opsi!');
    } catch (error) {
      alert('Gagal menambah pasar: ' + error.message);
    }
  };

  const deleteMarket = async (id) => {
    if(!window.confirm('Yakin ingin menghapus pasar ini dari opsi?')) return;
    const { error } = await supabase.from('portal_markets').delete().eq('id', id);
    if (!error) fetchMarkets();
  };

  // Helper: Cek apakah tipe notifikasi diizinkan oleh toggle preferensi user
  const isNotifTypeAllowed = (notifType) => {
    if (notifType === 'mail') return menuNotifPrefs.mail !== false;
    if (notifType === 'applicant' || notifType === 'hrd') return menuNotifPrefs.hrd !== false;
    if (notifType === 'payslip') return menuNotifPrefs.payslip !== false;
    if (notifType === 'finance') return menuNotifPrefs.finance !== false;
    return menuNotifPrefs.task !== false;
  };

  // Helper: Bunyikan suara + tampilkan Pop-up Browser/HP
  const triggerLocalAlert = (title, body, notifType = 'task') => {
    if (!isNotifTypeAllowed(notifType)) return;
    const notifSound = new Audio('/Notif_suara.mp3');
    notifSound.play().catch(() => {});

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, {
        body,
        icon: '/Logo_apps.png',
        badge: '/Logo_apps.png',
        vibrate: [200, 100, 200]
      });
    }
  };

  // Fungsi mengambil notifikasi dari Supabase (dengan error logging & tipe ID aman)
  const fetchNotifications = async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('userId', Number(user.id))
      .order('id', { ascending: false })
      .limit(60);

    if (error) {
      console.error('[PortalHome] Gagal mengambil notifikasi:', error.message);
      return;
    }
    setNotifications(data || []);
  };

  // Effect Realtime + Mirror Sync + Polling 10 detik + Engine Deadline/Overdue
  useEffect(() => {
    if (!user?.id) return;

    fetchNotifications();
    checkTaskDeadlineAndOverdue(user.id, menuNotifPrefs.task !== false).then((inserted) => {
      if (inserted) fetchNotifications();
    });

    const notifChannel = supabase
      .channel(`portal-realtime-notifs-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
        if (String(payload.new.userId) === String(user.id)) {
          fetchNotifications();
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
          triggerLocalAlert(titleMap[payload.new.type] || 'Notifikasi Sistem', payload.new.message, payload.new.type);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, (payload) => {
        if (!payload.new?.userId || String(payload.new.userId) === String(user.id)) {
          fetchNotifications();
        }
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notifications' }, () => {
        fetchNotifications();
      })
      .subscribe();

    // Sinkronisasi instan antar halaman/tab (Mirror dengan TaskManagement)
    let syncChannel = null;
    if (typeof BroadcastChannel !== 'undefined') {
      syncChannel = new BroadcastChannel('syntegra_notif_sync');
      syncChannel.onmessage = () => fetchNotifications();
    }

    // Listener Realtime Pelamar Baru (khusus akun Admin / HRD / Recruitment)
    const canSeeApplicants = user.role === 'admin' || user.can_access_recruitment === true || user.has_portal_access === true;
    let applicantChannel = null;

    if (canSeeApplicants) {
      applicantChannel = supabase
        .channel(`portal-realtime-applicants-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'candidates' }, async (payload) => {
          const cand = payload.new;
          if (!cand || (cand.status && cand.status !== 'PENDING')) return;

          const dedupKey = `cand_seen_${user.id}_${cand.id}`;
          if (localStorage.getItem(dedupKey)) return;

          const msg = `👤 Pelamar Baru: ${cand.nama_lengkap || 'Kandidat Baru'} (${cand.posisi_jabatan || cand.bidang_jasa || 'Umum'})`;

          const { data: exist } = await supabase
            .from('notifications')
            .select('id')
            .eq('userId', Number(user.id))
            .eq('type', 'applicant')
            .ilike('message', `%${cand.nama_lengkap || ''}%`)
            .limit(1);

          if (!exist || exist.length === 0) {
            const res = await sendNotifications([{
              userId: user.id,
              type: 'applicant',
              message: msg,
              taskId: null,
            }]);
            if (res.success) localStorage.setItem(dedupKey, '1');
          } else {
            localStorage.setItem(dedupKey, '1');
          }
          fetchNotifications();
        })
        .subscribe();
    }

    // Fallback polling 10 detik agar tetap realtime walau websocket sempat putus
    const fastPollInterval = setInterval(() => {
      fetchNotifications();
    }, 10000);

    // Cek ulang deadline & overdue setiap 60 detik
    const reminderInterval = setInterval(() => {
      checkTaskDeadlineAndOverdue(user.id, menuNotifPrefs.task !== false).then((inserted) => {
        if (inserted) fetchNotifications();
      });
    }, 60000);

    return () => {
      supabase.removeChannel(notifChannel);
      if (applicantChannel) supabase.removeChannel(applicantChannel);
      if (syncChannel) syncChannel.close();
      clearInterval(fastPollInterval);
      clearInterval(reminderInterval);
    };
  }, [user?.id, menuNotifPrefs]);

  // Hitung badge unread per menu utama untuk ditampilkan di kartu Portal Home
  const unreadTaskCount = notifications.filter(n => !n.read_status && ['task', 'chat', 'deadline', 'system'].includes(n.type)).length;
  const unreadMailCount = notifications.filter(n => !n.read_status && n.type === 'mail').length;
  const unreadHrdCount = notifications.filter(n => !n.read_status && ['applicant', 'hrd'].includes(n.type)).length;

  const handleReadNotification = async (notif) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_status: true })
        .eq('id', notif.id);

      if (error) console.error('[PortalHome] Gagal update read_status:', error.message);

      setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, read_status: true } : n));
      broadcastNotifSync();
      setIsNotifOpen(false);

      // Routing tepat sesuai tipe notifikasi
      if (notif.type === 'mail') {
        navigate('/communication');
      } else if (notif.type === 'applicant' || notif.type === 'hrd') {
        navigate('/recruitment-admin');
      } else if (notif.type === 'payslip') {
        setShowMyPayslipsModal(true);
      } else if (notif.type === 'finance') {
        navigate('/finance');
      } else if (notif.taskId) {
        const chatQuery = notif.type === 'chat' ? '&openChat=1' : '';
        navigate(`/TaskManagement?taskId=${notif.taskId}${chatQuery}`);
      } else {
        navigate('/TaskManagement');
      }
    } catch (err) {
      console.error('Gagal update notifikasi:', err);
    }
  };

  const handleReadAllNotifs = async () => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read_status: true })
        .eq('userId', Number(user.id))
        .eq('read_status', false);

      if (error) console.error('[PortalHome] Gagal menandai semua dibaca:', error.message);

      setNotifications(prev => prev.map(n => ({ ...n, read_status: true })));
      broadcastNotifSync();
    } catch (err) {
      console.error('Gagal membersihkan notifikasi:', err);
    }
  };

  if (!user) return null;

  const canManageInfo = user.role === 'admin' || user.can_manage_portal_info === true;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-24 md:pb-10">
      
      {/* HEADER NAVBAR */}
      <nav className="bg-white shadow-sm border-b border-slate-200 sticky top-0 z-30">
        <div className="w-full mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-400 p-2 rounded-lg shadow-md">
              <img src="/Logo_apps.png" alt="Logo" className="w-6 h-6 object-contain" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 hidden md:block">
              SYNTEGRA ERP SYSTEM <span className="text-yellow-600/60">( S . E . S )</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-2 md:gap-3">
  
          {/* LONCENG NOTIFIKASI */}
          <div className="relative">
            <button onClick={() => setIsNotifOpen(!isNotifOpen)} className="p-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-full transition-all text-slate-700 shadow-sm relative" title="Notifikasi">
              <Bell size={18} />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full animate-pulse">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* DROPDOWN NOTIFIKASI */}
            {isNotifOpen && (
              <>
                {/* Overlay transparan untuk menutup dropdown jika klik di luar */}
                <div className="fixed inset-0 z-[90]" onClick={() => setIsNotifOpen(false)}></div>
                
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[100] overflow-hidden animate-fade-in">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h4 className="font-black text-slate-800 text-sm">Pusat Notifikasi</h4>
                    {unreadNotifsCount > 0 && (
                      <button onClick={handleReadAllNotifs} className="text-[10px] font-black text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg uppercase transition-colors">
                        Tandai Semua Dibaca
                      </button>
                    )}
                  </div>
                  
                  <div className="max-h-[60vh] md:max-h-80 overflow-y-auto custom-scrollbar bg-white">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Bell className="w-6 h-6 text-slate-300"/>
                        </div>
                        <p className="text-xs font-bold">Belum ada notifikasi.</p>
                      </div>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif.id} onClick={() => handleReadNotification(notif)} className={`p-4 border-b border-slate-50 cursor-pointer flex gap-3 hover:bg-slate-50 transition-colors ${!notif.read_status ? 'bg-blue-50/10' : ''}`}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 border-white shadow-sm ${
                            notif.type === 'mail' ? 'bg-indigo-100 text-indigo-600'
                            : notif.type === 'chat' ? 'bg-blue-100 text-blue-600'
                            : notif.type === 'deadline' ? 'bg-red-100 text-red-600'
                            : (notif.type === 'applicant' || notif.type === 'hrd') ? 'bg-amber-100 text-amber-700'
                            : notif.type === 'payslip' ? 'bg-sky-100 text-sky-600'
                            : notif.type === 'finance' ? 'bg-teal-100 text-teal-600'
                            : 'bg-emerald-100 text-emerald-600'
                          }`}>
                            {notif.type === 'mail' ? <Mail size={16} />
                              : notif.type === 'chat' ? <MessageSquare size={16} />
                              : notif.type === 'deadline' ? <ShieldAlert size={16} />
                              : (notif.type === 'applicant' || notif.type === 'hrd') ? <Users size={16} />
                              : notif.type === 'payslip' ? <FileText size={16} />
                              : notif.type === 'finance' ? <CreditCard size={16} />
                              : <CheckSquare size={16} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs leading-snug line-clamp-2 ${!notif.read_status ? 'font-black text-slate-800' : 'font-medium text-slate-600'}`}>{notif.message}</p>
                            <p className="text-[9px] text-slate-400 mt-1 font-bold">{notif.time}</p>
                          </div>
                          {!notif.read_status && <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 shrink-0"></div>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <button onClick={() => { setIsSettingsModalOpen(true); setActiveSettingsTab('profile'); }} className="hidden md:block p-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-full transition-all text-slate-700 shadow-sm" title="Pengaturan Akun & Akses">
            <Settings size={18} />
          </button>
          <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 bg-slate-950 text-white rounded-full font-bold text-xs md:text-sm shadow-md hover:bg-slate-800 transition-all">
            <LogOut size={14} /> <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
        </div>
      </nav>

      <main className="w-full mx-auto px-4 md:px-8 pt-6 md:pt-10">
        
        {/* BARIS ATAS: KARTU DATA KARYAWAN */}
        <div className="bg-slate-950 rounded-3xl p-6 md:p-8 mb-8 shadow-xl shadow-slate-900/10 text-white relative overflow-hidden">
           <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/20 blur-3xl rounded-full -translate-y-1/2 translate-x-1/3"></div>
           
           <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div>
                <div className="flex items-center gap-2 text-amber-500 font-bold text-xs uppercase tracking-widest mb-2">
                  <Calendar size={14} /> {currentDate}
                </div>
                <h2 className="text-2xl md:text-4xl font-black mb-1">Selamat Datang, <span className="text-yellow-400">{user.name}</span></h2>
                <p className="text-slate-400 text-xs md:text-sm">Portal Hub ERP SYNTEGRA System</p>
              </div>

              <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl w-full md:w-auto min-w-[300px]">
                <div className="flex items-center justify-between gap-3 mb-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-3">
                      <div className="bg-yellow-500 p-1.5 rounded-full text-slate-950"><UserCircle size={18}/></div>
                      <div>
                        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Nomor Induk Karyawan</p>
                        <p className="font-black text-xs md:text-sm text-slate-100">{user.nik || '-'}</p>
                      </div>
                    </div>
                    <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                      Periode {myKpi.periode}
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-3 pb-3 border-b border-white/10">
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Divisi</p>
                      <p className="font-bold text-yellow-400 truncate">{user.division || user.role}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Jabatan</p>
                      <p className="font-bold text-white truncate">{user.position || user.role}</p>
                    </div>
                </div>

                {/* HIGHLIGHT TOTAL KPI & RINCIAN KECIL */}
                <div className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[9px] text-amber-400 uppercase font-black tracking-widest">Total Perolehan KPI</p>
                      <p className={`text-2xl md:text-3xl font-black leading-none mt-1 ${myKpi.totalKpi >= 90 ? 'text-emerald-400' : myKpi.totalKpi >= 70 ? 'text-amber-400' : 'text-rose-400'}`}>
                        {myKpi.totalKpi}
                      </p>
                    </div>
                    <div className="text-right space-y-1 border-l border-white/10 pl-4">
                      <p className="text-[10px] text-slate-300 font-bold">
                        KPI Task: <span className="text-indigo-400 font-black">{myKpi.hasTask ? myKpi.kpiTask : '0 (N/A)'}</span>
                      </p>
                      <p className="text-[10px] text-slate-300 font-bold">
                        KPI Absen: <span className="text-teal-400 font-black">{myKpi.hasAbsen ? myKpi.kpiAbsen : '0 (N/A)'}</span>
                      </p>
                    </div>
                </div>
            </div>
           </div>
        </div>

        {/* PENGUMUMAN */}
        {(announcements.length > 0 || canManageInfo) && (
          <div className="mb-8">
            <div className="flex justify-between items-center mb-3 px-2">
               <h3 className="font-black text-slate-800 text-sm md:text-lg flex items-center gap-2">
                 <Bell size={18} className="text-amber-500" /> Pengumuman
               </h3>
               {canManageInfo && (
                 <button onClick={() => setIsInfoModalOpen(true)} className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all">
                   <PlusCircle size={14} /> Tambah Info
                 </button>
               )}
            </div>

            {announcements.length > 0 ? (
              <div className="space-y-3">
                {announcements.map((info) => (
                  <div key={info.id} className={`bg-white border-y border-r p-4 md:p-5 rounded-r-2xl shadow-sm relative group transition-all hover:shadow-md border-l-4 ${info.is_urgent ? 'border-l-red-500 bg-red-50/10' : 'border-l-amber-500'}`}>
                    
                    {/* Blip Merah Animasi Jika Penting */}
                    {info.is_urgent && (
                       <span className="absolute top-4 right-12 flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                       </span>
                    )}

                    {(user.role === 'admin' || (user.can_manage_portal_info && info.author_id === user.id)) && (
                      <button onClick={() => deleteInfo(info.id)} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 transition-colors" title="Hapus Informasi">
                        <Trash2 size={16} />
                      </button>
                    )}
                    
                    <div className="pr-12">
                      <h4 className="font-bold text-slate-900 text-sm md:text-base mb-1">
                        {info.is_urgent && <span className="text-red-600 mr-2 uppercase tracking-widest text-[10px] bg-red-100 px-2 py-0.5 rounded">Penting</span>}
                        {info.title}
                      </h4>
                      <p className="text-slate-600 text-xs md:text-sm whitespace-pre-wrap leading-relaxed">{info.content}</p>
                    </div>

                    {info.attachment_url && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <a href={info.attachment_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] md:text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 py-1.5 px-3 rounded-lg transition-colors">
                          <Paperclip size={12} /> Buka Lampiran
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-6 border border-dashed border-slate-200 rounded-2xl bg-white/50 text-slate-400 text-xs font-medium">
                Belum ada pengumuman tertulis.
              </div>
            )}
          </div>
        )}

        {/* BANNER SLIDESHOW */}
        {(banners.length > 0 || canManageInfo) && (
          <div className="mb-10 relative">
            <div className="flex justify-between items-center mb-3 px-2">
               <h3 className="font-black text-slate-800 text-sm md:text-lg">Banner Informasi Event</h3>
               {canManageInfo && (
                 <label className="flex items-center gap-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shadow-sm transition-all">
                    {isUploading ? <RefreshCw size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                    {isUploading ? 'Proses...' : 'Upload Banner'}
                    <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" disabled={isUploading} />
                 </label>
               )}
            </div>
            {banners.length > 0 ? (
              <div className="relative w-full h-auto bg-slate-100/50 rounded-3xl overflow-hidden shadow-md border border-slate-200 group flex items-center justify-center">
                <img src={banners[currentSlide].url} alt="Banner Internal" className="w-full h-auto object-contain transition-all duration-500 ease-in-out"/>
                {canManageInfo && (
                   <button onClick={() => deleteBanner(banners[currentSlide].name)} className="absolute top-4 right-4 bg-red-600/90 hover:bg-red-700 text-white p-2 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-all z-10" title="Hapus Banner Ini">
                     <Trash2 size={16} />
                   </button>
                )}
                {banners.length > 1 && (
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-10 bg-gradient-to-t from-black/20 to-transparent pt-4 pb-2">
                    {banners.map((_, idx) => (
                      <div key={idx} onClick={() => setCurrentSlide(idx)} className={`h-1.5 rounded-full cursor-pointer transition-all duration-300 ${idx === currentSlide ? 'bg-amber-400 w-6' : 'bg-white/60 w-1.5 hover:bg-white'}`}/>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full h-[140px] border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-slate-400 bg-white p-4 text-center">
                 <p className="font-bold text-xs">Belum ada papan pengumuman digital yang diunggah.</p>
              </div>
            )}
          </div>
        )}

        <h3 className="font-black text-slate-800 text-sm md:text-lg mb-4 px-2">Menu Layanan</h3>
        
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-6`}>
          
          {/* MENU TASK MANAGEMENT */}
          {(user?.can_access_task !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => navigate('/TaskManagement')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-slate-950 text-amber-400 rounded-2xl flex items-center justify-center shadow-sm">
                <ClipboardList size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'task', 'Task Management')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.task ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                title={menuNotifPrefs.task ? "Matikan Notifikasi Task" : "Nyalakan Notifikasi Task"}
              >
                {menuNotifPrefs.task ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.task ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
              Task Management
              {unreadTaskCount > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                  {unreadTaskCount} Baru
                </span>
              )}
            </h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola dan pantau seluruh laporan target kinerja divisi operasional harian.</p>
            <span className="font-bold text-xs text-amber-600 group-hover:underline mt-auto">Buka Dashboard &rarr;</span>
          </div>
          )}

          {/* MENU COMMUNICATION / INTERNAL MAIL */}
          {(user?.can_access_mail !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => navigate('/communication')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-indigo-500 hover:shadow-xl hover:shadow-indigo-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-indigo-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                <Mail size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'mail', 'Pesan Internal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.mail ? 'bg-indigo-50 text-indigo-600 border-indigo-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
              >
                {menuNotifPrefs.mail ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.mail ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
              Pesan Internal (Mail)
              {unreadMailCount > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                  {unreadMailCount} Pesan
                </span>
              )}
            </h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kirim instruksi, koordinasi dengan divisi lain, dan tautkan langsung laporan tugas Anda ke dalam pesan.</p>
            <span className="font-bold text-xs text-indigo-600 group-hover:underline mt-auto">Buka Kotak Masuk &rarr;</span>
          </div>
          )}

          {/* MENU SLIP GAJI */}
          {(user?.can_access_payslip !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => setShowMyPayslipsModal(true)} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-blue-500 hover:shadow-xl hover:shadow-blue-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-blue-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                <FileText size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'payslip', 'Slip Gaji')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.payslip ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
              >
                {menuNotifPrefs.payslip ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.payslip ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1">Slip Gaji Saya</h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Lihat dan unduh riwayat slip gaji bulanan Anda yang telah diterbitkan perusahaan.</p>
            <span className="font-bold text-xs text-blue-600 group-hover:underline mt-auto">Buka Slip Gaji &rarr;</span>
          </div>
          )}

          {/* MENU FINANCE */}
          {(user.can_access_finance || user.role === 'admin' || user.role === 'direksi') && (
            <div onClick={() => navigate('/finance')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                  <CreditCard size={24} strokeWidth={2.5} />
                </div>
                <button 
                  onClick={(e) => handleToggleMenuNotif(e, 'finance', 'Finance')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.finance ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                >
                  {menuNotifPrefs.finance ? <Bell size={12} /> : <BellOff size={12} />}
                  <span className="hidden md:inline">{menuNotifPrefs.finance ? 'Notif Aktif' : 'Notif Mati'}</span>
                </button>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1">Modul Finance</h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola arus kas, penggajian (payroll), tagihan klien, dan validasi reimbursement.</p>
              <span className="font-bold text-xs text-emerald-600 group-hover:underline mt-auto">Buka Keuangan &rarr;</span>
            </div>
          )}

          {/* MENU HRD */}
          {canAccessRecruitment() && (
            <div onClick={() => navigate('/recruitment-admin')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-yellow-500 text-slate-950 rounded-2xl flex items-center justify-center shadow-sm">
                  <Users size={24} strokeWidth={2.5} />
                </div>
                <button 
                  onClick={(e) => handleToggleMenuNotif(e, 'hrd', 'HRD')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.hrd ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                >
                  {menuNotifPrefs.hrd ? <Bell size={12} /> : <BellOff size={12} />}
                  <span className="hidden md:inline">{menuNotifPrefs.hrd ? 'Notif Aktif' : 'Notif Mati'}</span>
                </button>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
                Menu HRD
                {unreadHrdCount > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                    {unreadHrdCount} Baru
                  </span>
                )}
              </h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Database screening pelamar, kuesioner fisik, uji kompetensi, dan plotting penempatan.</p>
              <span className="font-bold text-xs text-amber-600 group-hover:underline mt-auto">Masuk Modul HRD &rarr;</span>
            </div>
          )}

          {/* MENU PARKIR */}
          {(user.pkr_access_menu || user.role === 'admin' || user.role === 'direksi') && (
            <div onClick={() => navigate('/parking')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-purple-500 hover:shadow-xl hover:shadow-purple-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-purple-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                  <Car size={24} strokeWidth={2.5} />
                </div>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1">Modul Parkir</h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola laporan harian, pantau grafik income per shift dan bulanan secara realtime.</p>
              <span className="font-bold text-xs text-purple-600 group-hover:underline mt-auto">Buka Dashboard Parkir &rarr;</span>
            </div>
          )}

        </div>
      </main>

      {/* MODAL SETTINGS & AKSES */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className={`bg-white border border-slate-200 w-full rounded-[2rem] md:rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden transition-all duration-300 ${
            activeSettingsTab === 'access'
              ? 'max-w-2xl md:max-w-[96vw] max-h-[88vh] md:h-[92vh] md:max-h-[92vh]'
              : 'max-w-2xl max-h-[85vh]'
          }`}>
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-lg font-black text-slate-900 tracking-tight">PENGATURAN KONTROL PORTAL</h3>
                <p className="text-xs text-slate-500">Kelola akun pribadi Anda dan hak keamanan sistem</p>
              </div>
              <button onClick={() => setIsSettingsModalOpen(false)} className="p-2 text-slate-400 hover:bg-slate-200 rounded-full transition-colors"><X size={20}/></button>
            </div>

            <div className="flex border-b border-slate-100 px-6 bg-slate-50/50 overflow-x-auto custom-scrollbar">
              <button onClick={() => setActiveSettingsTab('profile')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'profile' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                Keamanan Akun
              </button>
              {(user?.role === 'admin' || user?.can_manage_hrd_users === true) && (
                <button onClick={() => setActiveSettingsTab('access')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'access' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                  Kelola Akses
                </button>
              )}
              {/* {user?.role === 'admin' && (
                <button onClick={() => setActiveSettingsTab('markets')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'markets' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                  Daftar Pasar
                </button>
              )} */}
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 pb-8 bg-white custom-scrollbar">
              {activeSettingsTab === 'profile' && (
                <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-md mx-auto py-2">
                  <div className="text-center mb-6"><p className="text-xs text-slate-500 font-medium">Demi keamanan, ganti kata sandi Anda secara berkala secara rahasia.</p></div>
                  {passwordError && <div className="p-3 bg-red-50 text-red-600 rounded-xl border border-red-200 font-bold text-xs text-center">{passwordError}</div>}
                  {passwordSuccess && <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-200 font-bold text-xs text-center">{passwordSuccess}</div>}
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kata Sandi Saat Ini</label>
                    <input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Masukkan password sekarang" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <div className="border-t border-slate-100 pt-3">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kata Sandi Baru</label>
                    <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Minimal 6 karakter" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ulangi Kata Sandi Baru</label>
                    <input required type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Ketik ulang password baru" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <button type="submit" disabled={isUpdatingPassword} className="w-full mt-4 bg-slate-950 text-white font-bold py-3 rounded-xl shadow-md hover:bg-slate-800 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2">
                     <KeyRound size={14}/> {isUpdatingPassword ? 'Menyimpan...' : 'Perbarui Kata Sandi Saya'}
                  </button>
                </form>
              )}

              {/* TAB ADMIN: DAFTAR PASAR */}
              {activeSettingsTab === 'markets' && user?.role === 'admin' && (
                <div className="space-y-4 max-w-md mx-auto py-2">
                   <div className="text-center mb-6">
                     <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-3"><Store size={24}/></div>
                     <h4 className="font-black text-slate-900 text-sm">Input Dropdown Pasar</h4>
                     <p className="text-xs text-slate-500 mt-1">Tambahkan opsi daftar nama pasar yang bisa dipilih oleh PIC saat melakukan perhitungan parkir.</p>
                   </div>
                   
                   <form onSubmit={handleAddMarket} className="flex gap-2 relative">
                      <input required type="text" value={newMarketName} onChange={e => setNewMarketName(e.target.value)} placeholder="Ketik Nama Pasar Baru..." className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 focus:outline-none focus:border-purple-500 text-sm shadow-sm"/>
                      <button type="submit" className="bg-purple-600 text-white px-5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-purple-700 transition shadow-md whitespace-nowrap">Tambah</button>
                   </form>

                   <div className="mt-6">
                      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-100 pb-2">Daftar Pasar Aktif</h5>
                      <div className="space-y-2">
                        {marketList.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Belum ada pasar yang ditambahkan.</p>}
                        {marketList.map((m) => (
                            <div key={m.id || m.name} className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors">
                                <span className="font-bold text-sm text-slate-800">{m.name}</span>
                                <button onClick={() => deleteMarket(m.id)} className="text-slate-300 hover:text-red-500 transition-colors p-1" title="Hapus"><Trash2 size={16}/></button>
                            </div>
                        ))}
                      </div>
                   </div>
                </div>
              )}

              {activeSettingsTab === 'access' && (user?.role === 'admin' || user?.can_manage_hrd_users === true) && (() => {
                const divisionOptions = [...new Set(allUsers.map(u => u.division).filter(Boolean))].sort();
                const filteredAccessUsers = allUsers.filter(u => {
                  const q = search.trim().toLowerCase();
                  const matchText = !q ||
                    (u.name || '').toLowerCase().includes(q) ||
                    (u.nik || '').toLowerCase().includes(q) ||
                    (u.division || '').toLowerCase().includes(q);
                  const matchDiv = !accessDivFilter || u.division === accessDivFilter;
                  return matchText && matchDiv;
                });

                const activeUser =
                  filteredAccessUsers.find(u => String(u.id) === String(selectedAccessUserId)) ||
                  allUsers.find(u => String(u.id) === String(selectedAccessUserId)) ||
                  filteredAccessUsers[0] ||
                  null;

                const isPermChecked = (targetU, item) =>
                  item.defaultTrue ? targetU[item.key] !== false : Boolean(targetU[item.key]);

                const accentStyles = {
                  slate: { border: 'border-slate-200', header: 'bg-slate-900 text-white', badge: 'bg-white/15 text-white', check: 'accent-slate-900' },
                  blue: { border: 'border-blue-200', header: 'bg-blue-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-blue-600' },
                  amber: { border: 'border-amber-200', header: 'bg-amber-500 text-slate-950', badge: 'bg-slate-950/15 text-slate-950', check: 'accent-amber-600' },
                  emerald: { border: 'border-emerald-200', header: 'bg-emerald-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-emerald-600' },
                  purple: { border: 'border-purple-200', header: 'bg-purple-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-purple-600' }
                };

                return (
                  <div className="h-full">
                    {/* ========================================================= */}
                    {/* 1. TAMPILAN KHUSUS LAPTOP / DESKTOP (1 HALAMAN PENUH)     */}
                    {/* ========================================================= */}
                    <div className="hidden md:grid md:grid-cols-12 gap-5 h-full min-h-[68vh]">
                      {/* PANEL KIRI: DAFTAR KARYAWAN */}
                      <div className="col-span-3 border border-slate-200 rounded-2xl bg-slate-50/70 flex flex-col overflow-hidden">
                        <div className="p-3.5 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14}/>
                            <input
                              type="text"
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                              placeholder="Cari nama / NIK..."
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-3 focus:outline-none focus:border-amber-500 text-xs font-bold"
                            />
                          </div>
                          <select
                            value={accessDivFilter}
                            onChange={(e) => setAccessDivFilter(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:border-amber-500 cursor-pointer"
                          >
                            <option value="">Semua Divisi ({allUsers.length} Akun)</option>
                            {divisionOptions.map(div => <option key={div} value={div}>{div}</option>)}
                          </select>
                        </div>

                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1.5">
                          {filteredAccessUsers.length === 0 ? (
                            <p className="text-center py-8 text-xs font-bold text-slate-400">Karyawan tidak ditemukan.</p>
                          ) : (
                            filteredAccessUsers.map(u => {
                              const isSelected = activeUser && String(activeUser.id) === String(u.id);
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => setSelectedAccessUserId(u.id)}
                                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                                    isSelected
                                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                                      : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400 hover:bg-amber-50/30'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="font-black text-xs truncate">{u.name}</p>
                                    <p className={`text-[9px] font-bold uppercase tracking-wider truncate mt-0.5 ${isSelected ? 'text-amber-300' : 'text-slate-400'}`}>
                                      {u.role} • {u.division || 'Umum'}
                                    </p>
                                    <p className={`text-[9px] font-semibold truncate ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                                      NIK: {u.nik || '-'}
                                    </p>
                                  </div>
                                  {isSelected && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* PANEL KANAN: MATRIKS SEMUA MENU & SUB-MENU DALAM 1 HALAMAN */}
                      <div className="col-span-9 flex flex-col overflow-hidden">
                        {!activeUser ? (
                          <div className="flex-1 flex items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-sm font-bold">
                            Pilih karyawan di sebelah kiri untuk mengatur hak aksesnya.
                          </div>
                        ) : (
                          <>
                            {/* HEADER KARYAWAN TERPILIH */}
                            <div className="bg-slate-950 text-white px-5 py-3.5 rounded-2xl mb-4 flex items-center justify-between gap-4 shrink-0">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2.5">
                                  <h4 className="font-black text-base truncate">{activeUser.name}</h4>
                                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-md">
                                    {activeUser.role}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                                  NIK: {activeUser.nik || '-'} • Divisi: {activeUser.division || 'Umum'} • Jabatan: {activeUser.position || '-'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {savingAccessUserId === activeUser.id ? (
                                  <span className="text-[10px] font-black text-amber-300 bg-white/10 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                                    <RefreshCw size={12} className="animate-spin"/> Menyimpan...
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1.5 rounded-xl">
                                    Otomatis Tersimpan
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* GRID 1 HALAMAN: SEMUA 5 MODUL & SUB-MENU */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
                                {ACCESS_MODULES.map(mod => {
                                  const st = accentStyles[mod.accent];
                                  const checkedCount = mod.items.filter(it => isPermChecked(activeUser, it)).length;
                                  const allChecked = checkedCount === mod.items.length;

                                  return (
                                    <div key={mod.id} className={`border ${st.border} rounded-2xl overflow-hidden bg-white shadow-xs flex flex-col`}>
                                      <div className={`${st.header} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                                        <div className="min-w-0">
                                          <p className="font-black text-[11px] uppercase tracking-wider truncate">{mod.title}</p>
                                          <span className="text-[9px] opacity-85 font-bold">{checkedCount}/{mod.items.length} Aktif</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const payload = {};
                                            mod.items.forEach(it => { payload[it.key] = !allChecked; });
                                            updateBulkPermissions(activeUser.id, payload);
                                          }}
                                          className={`${st.badge} px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider hover:opacity-80 transition shrink-0 cursor-pointer`}
                                        >
                                          {allChecked ? 'Matikan Semua' : 'Pilih Semua'}
                                        </button>
                                      </div>

                                      <div className="p-2.5 space-y-1.5 flex-1 bg-slate-50/40">
                                        {mod.items.map(item => {
                                          const checked = isPermChecked(activeUser, item);
                                          return (
                                            <label
                                              key={item.key}
                                              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border cursor-pointer transition-all ${
                                                checked
                                                  ? 'bg-white border-slate-300 shadow-2xs'
                                                  : 'bg-slate-50/60 border-transparent hover:bg-white hover:border-slate-200'
                                              }`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => updatePermission(activeUser.id, item.key, e.target.checked)}
                                                className={`w-3.5 h-3.5 rounded shrink-0 cursor-pointer ${st.check}`}
                                              />
                                              <span className={`text-[11px] leading-tight ${checked ? 'font-bold text-slate-900' : 'font-medium text-slate-500'}`}>
                                                {item.label}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* ========================================================= */}
                    {/* 2. TAMPILAN KHUSUS HP / MOBILE (TETAP SAMA SEPERTI AWAL)  */}
                    {/* ========================================================= */}
                    <div className="md:hidden space-y-4">
                      <div className="relative mb-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                        <input
                          type="text"
                          value={search}
                          placeholder="Ketik nama karyawan untuk mencari..."
                          onChange={(e) => setSearch(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-amber-500 text-xs"
                        />
                      </div>
                      <div className="space-y-3">
                        {filteredAccessUsers.map(u => (
                          <div key={u.id} className="flex flex-col p-4 bg-slate-50 rounded-2xl border border-slate-200 gap-3">
                            <div>
                              <p className="font-black text-xs text-slate-900">{u.name}</p>
                              <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider">{u.role} • {u.division || 'Umum'} • NIK: {u.nik || '-'}</p>
                            </div>
                            <div className="space-y-3">
                              {ACCESS_MODULES.map(mod => (
                                <div key={mod.id} className="pt-2 border-t border-slate-200 first:border-t-0 first:pt-0">
                                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">{mod.title}</p>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {mod.items.map(item => (
                                      <label key={item.key} className="flex items-center gap-2 cursor-pointer bg-white px-2 py-1.5 rounded-lg border border-slate-200">
                                        <input
                                          type="checkbox"
                                          checked={isPermChecked(u, item)}
                                          onChange={(e) => updatePermission(u.id, item.key, e.target.checked)}
                                          className="w-3.5 h-3.5 rounded shrink-0"
                                        />
                                        <span className="text-[10px] font-bold text-slate-700 leading-tight">{item.label}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        {filteredAccessUsers.length === 0 && (
                          <div className="text-center py-6 text-slate-400 text-xs">Karyawan tidak ditemukan.</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL HITUNG PARKIR PASAR */}
      {isMarketModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-2xl max-h-[95vh] md:max-h-[90vh] rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-purple-600 text-white shrink-0">
              <h3 className="font-black text-sm tracking-tight uppercase flex items-center gap-2">
                 <Car size={18} /> Kalkulator Parkir Pasar
              </h3>
              <button onClick={() => setIsMarketModalOpen(false)} className="text-purple-200 hover:text-white transition-colors"><X size={20}/></button>
            </div>
            
            <div className="p-4 md:p-6 space-y-5 md:space-y-6 overflow-y-auto custom-scrollbar flex-1">
              
              {/* Dropdown Pilihan Pasar */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Pilih Lokasi Pasar</label>
                <select 
                  value={selectedMarket} 
                  onChange={e => setSelectedMarket(e.target.value)} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm font-bold focus:outline-none focus:border-purple-500 appearance-none shadow-sm"
                >
                  <option value="" disabled>-- Pilih Area Pasar --</option>
                  {marketList.map((m) => (
                    <option key={m.id || m.name} value={m.name}>{m.name}</option>
                  ))}
                </select>
                {user.role === 'admin' && (
                  <p className="text-[9px] text-slate-400 mt-1.5">*Admin: Anda dapat menambah daftar pasar di menu Settings &gt; Daftar Pasar.</p>
                )}
              </div>

                            {/* Tombol Besar Counter */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                
                {/* Blok Motor */}
                <div className="bg-white border-2 border-slate-100 rounded-3xl p-4 md:p-5 shadow-sm">
                  <h4 className="font-black text-slate-800 mb-4 uppercase tracking-widest text-sm border-b border-slate-100 pb-3 text-center">🏍️ MOTOR</h4>
                  <div className="flex flex-col gap-3">
                     <div className="flex flex-col md:flex-row md:items-center bg-emerald-50/50 p-3 md:p-2.5 rounded-2xl border border-emerald-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-emerald-700 uppercase tracking-widest leading-tight block">IN (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorIn(Math.max(0, motorIn - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorIn}</span>
                          <button onClick={() => setMotorIn(motorIn + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-rose-50/50 p-3 md:p-2.5 rounded-2xl border border-rose-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-rose-700 uppercase tracking-widest leading-tight block">OUT (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorOut(Math.max(0, motorOut - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorOut}</span>
                          <button onClick={() => setMotorOut(motorOut + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="h-px bg-slate-100 my-1 md:my-0"></div>
                     <div className="flex flex-col md:flex-row md:items-center bg-amber-50/50 p-3 md:p-2.5 rounded-2xl border border-amber-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-amber-700 uppercase tracking-widest leading-tight block">IN (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorInNoTicket(Math.max(0, motorInNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorInNoTicket}</span>
                          <button onClick={() => setMotorInNoTicket(motorInNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-orange-50/50 p-3 md:p-2.5 rounded-2xl border border-orange-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-orange-700 uppercase tracking-widest leading-tight block">OUT (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorOutNoTicket(Math.max(0, motorOutNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorOutNoTicket}</span>
                          <button onClick={() => setMotorOutNoTicket(motorOutNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                  </div>
                </div>
                
                {/* Blok Mobil */}
                <div className="bg-white border-2 border-slate-100 rounded-3xl p-4 md:p-5 shadow-sm">
                  <h4 className="font-black text-slate-800 mb-4 uppercase tracking-widest text-sm border-b border-slate-100 pb-3 text-center">🚗 MOBIL</h4>
                  <div className="flex flex-col gap-3">
                     <div className="flex flex-col md:flex-row md:items-center bg-emerald-50/50 p-3 md:p-2.5 rounded-2xl border border-emerald-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-emerald-700 uppercase tracking-widest leading-tight block">IN (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilIn(Math.max(0, mobilIn - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilIn}</span>
                          <button onClick={() => setMobilIn(mobilIn + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-rose-50/50 p-3 md:p-2.5 rounded-2xl border border-rose-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-rose-700 uppercase tracking-widest leading-tight block">OUT (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilOut(Math.max(0, mobilOut - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilOut}</span>
                          <button onClick={() => setMobilOut(mobilOut + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="h-px bg-slate-100 my-1 md:my-0"></div>
                     <div className="flex flex-col md:flex-row md:items-center bg-amber-50/50 p-3 md:p-2.5 rounded-2xl border border-amber-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-amber-700 uppercase tracking-widest leading-tight block">IN (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilInNoTicket(Math.max(0, mobilInNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilInNoTicket}</span>
                          <button onClick={() => setMobilInNoTicket(mobilInNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-orange-50/50 p-3 md:p-2.5 rounded-2xl border border-orange-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-orange-700 uppercase tracking-widest leading-tight block">OUT (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilOutNoTicket(Math.max(0, mobilOutNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilOutNoTicket}</span>
                          <button onClick={() => setMobilOutNoTicket(mobilOutNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                  </div>
                </div>

              </div>

              {/* Area Keterangan & Save */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Keterangan Tambahan PIC</label>
                  <textarea 
                    rows="2" 
                    value={marketNote} 
                    onChange={e => setMarketNote(e.target.value)} 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-purple-500" 
                    placeholder="Tuliskan catatan kondisi lapangan (cuaca, kendala, dll)..." 
                  />
                </div>
                
                <button 
                  onClick={handleSaveMarketCount} 
                  className="w-full bg-purple-600 text-white font-black py-4 rounded-xl hover:bg-purple-700 transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30"
                >
                  <FileText size={18} /> Simpan Data & Export Excel
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH INFORMASI (KHUSUS ADMIN) */}
      {isInfoModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-black text-slate-900 text-sm tracking-tight uppercase">Buat Pengumuman Baru</h3>
              <button onClick={() => setIsInfoModalOpen(false)} className="text-slate-400 hover:text-slate-800"><X size={20}/></button>
            </div>
            <form onSubmit={handleAddInfo} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Judul Informasi</label>
                <input required type="text" value={infoForm.title} onChange={e => setInfoForm({...infoForm, title: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm focus:outline-none focus:border-amber-500" placeholder="Contoh: Jadwal Maintenance Server" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Isi Pesan</label>
                <textarea required rows="4" value={infoForm.content} onChange={e => setInfoForm({...infoForm, content: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm focus:outline-none focus:border-amber-500" placeholder="Tuliskan detail informasi..." />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Lampiran File / Gambar (Opsional)</label>
                <input type="file" onChange={e => setInfoForm({...infoForm, file: e.target.files[0]})} className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100 cursor-pointer" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer bg-red-50 hover:bg-red-100 px-4 py-3 rounded-xl border border-red-200 transition-colors mt-2">
                <input type="checkbox" checked={infoForm.is_urgent} onChange={e => setInfoForm({...infoForm, is_urgent: e.target.checked})} className="w-4 h-4 text-red-600 focus:ring-red-500 rounded border-red-300 cursor-pointer"/>
                <span className="text-xs font-black text-red-700 uppercase tracking-widest">Tandai Pengumuman Penting (Pop-up Wajib Baca)</span>
              </label>
              <div className="pt-2">
                <button type="submit" disabled={isSubmittingInfo} className="w-full bg-slate-950 text-white font-bold py-3 rounded-xl hover:bg-slate-800 transition-all text-xs uppercase tracking-wider">
                  {isSubmittingInfo ? 'Memproses...' : 'Publikasikan Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL PENGUMUMAN PENTING (URGENT) --- */}
      {urgentPopupData && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md">
          <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl p-6 text-center animate-fade-in-up border-2 border-red-500 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-2 bg-red-500 animate-pulse"></div>
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
              <ShieldAlert size={32} />
            </div>
            <h2 className="font-black text-slate-900 text-xl mb-1 uppercase tracking-tight">PENGUMUMAN PENTING</h2>
            <h3 className="font-bold text-red-600 text-sm mb-4">{urgentPopupData.title}</h3>
            
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left max-h-48 overflow-y-auto custom-scrollbar mb-6">
               <p className="text-slate-700 text-xs md:text-sm whitespace-pre-wrap leading-relaxed">{urgentPopupData.content}</p>
            </div>

            <button 
              disabled={urgentCountdown > 0}
              onClick={() => {
                 // Simpan status di session storage agar tidak pop-up berulang kali
                 sessionStorage.setItem(`read_urgent_${urgentPopupData.id}`, 'true');
                 setUrgentPopupData(null);
              }} 
              className={`w-full font-black py-4 rounded-xl transition-all flex items-center justify-center gap-2 ${urgentCountdown > 0 ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white shadow-[0_8px_20px_rgba(220,38,38,0.3)] transform hover:-translate-y-1'}`}
            >
              {urgentCountdown > 0 ? `Mohon baca instruksi... (${urgentCountdown}s)` : 'Saya Sudah Membaca & Mengerti'}
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL PUSH NOTIFICATION --- */}
      {showNotifPrompt && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md">
          <div className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl p-6 text-center animate-fade-in-up border border-slate-200">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce shadow-inner">
              <Bell size={32} />
            </div>
            <h3 className="font-black text-slate-900 text-xl mb-2">Akses Notifikasi Wajib</h3>
            <p className="text-sm text-slate-500 mb-6 font-medium">Sistem mewajibkan Anda mengaktifkan notifikasi agar tidak tertinggal instruksi tugas dan update operasional dari perusahaan.</p>
            
            {Notification.permission === "denied" ? (
               <div className="p-4 bg-red-50 text-red-600 rounded-xl text-xs font-bold mb-4 border border-red-200 text-left">
                 <span className="block font-black uppercase tracking-widest mb-1 text-center">Akses Terblokir 🔒</span>
                 Anda telah memblokir notifikasi sebelumnya. Silakan klik ikon <b>Gembok/Pengaturan</b> di samping kiri URL browser Anda (di bagian atas layar), lalu ubah izin Notifikasi menjadi <b>"Allow / Izinkan"</b>.
               </div>
            ) : (
               <div className="space-y-3">
                 <button onClick={handleAllowNotification} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-xl shadow-[0_8px_20px_rgba(37,99,235,0.3)] transition-all flex items-center justify-center gap-2 transform hover:-translate-y-1">
                   <Bell size={18}/> Aktifkan Sekarang
                 </button>
                 <p className="text-[10px] font-bold text-slate-400 mt-3">* Anda tidak dapat menutup layar ini sebelum izin diberikan.</p>
               </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL DAFTAR SLIP GAJI SAYA */}
      {/* ========================================== */}
      {showMyPayslipsModal && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-blue-600 text-white shrink-0">
              <div>
                <h3 className="font-black text-lg tracking-tight">Riwayat Slip Gaji</h3>
                <p className="text-[10px] text-blue-100 mt-0.5">Hanya menampilkan slip yang sudah disetujui (PAID).</p>
              </div>
              <button onClick={() => setShowMyPayslipsModal(false)} className="text-white hover:bg-white/20 p-2 rounded-full transition"><X size={20}/></button>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar bg-slate-50">
              {myPayslips.length === 0 ? (
                <div className="text-center py-10">
                  <FileText size={48} className="mx-auto text-slate-300 mb-3"/>
                  <p className="text-slate-500 font-bold text-sm">Belum ada slip gaji yang diterbitkan.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myPayslips.map(slip => (
                    <div key={slip.id} onClick={() => setSelectedPayslip(slip)} className="bg-white border border-slate-200 p-4 rounded-2xl flex justify-between items-center shadow-sm hover:border-blue-500 hover:shadow-md cursor-pointer transition-all">
                       <div>
                         <h4 className="font-black text-slate-800 text-sm">Periode {slip.period_month}</h4>
                         <p className="text-[10px] text-slate-500 font-bold mt-1">THP: <span className="text-emerald-600">{formatRupiah(slip.net_salary)}</span></p>
                       </div>
                       <button className="bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest">Buka</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL POP-UP DETAIL / CETAK SLIP GAJI */}
      {/* ========================================== */}
      {selectedPayslip && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[300] flex justify-center items-center p-4">
          
          <div className="bg-white w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-2xl shadow-2xl flex flex-col relative">
            
            {/* Header Aksi (TIDAK AKAN TAMPIL DI PDF) */}
            <div className="sticky top-0 bg-slate-50 border-b border-slate-200 p-4 flex justify-between items-center z-10">
               <h3 className="font-black text-slate-800 flex items-center gap-2">
                 <FileText size={18} className="text-blue-600"/> Pratinjau Slip Gaji
               </h3>
               <div className="flex gap-2">
                  <button 
                     onClick={async () => {
                        // 1. Ambil elemen kertas slip gaji
                        const element = document.getElementById('official-payslip-print');
                        // 2. Load library html2pdf secara dinamis
                        const html2pdf = (await import('html2pdf.js')).default;
                        
                        // 3. Konfigurasi PDF
                        const opt = {
                          margin:       10,
                          filename:     `Slip_Gaji_${selectedPayslip.initial_users?.name}_${selectedPayslip.period_month}.pdf`,
                          image:        { type: 'jpeg', quality: 0.98 },
                          html2canvas:  { scale: 2, useCORS: true }, // scale: 2 agar kualitas gambar tidak pecah
                          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
                        };
                        
                        // 4. Eksekusi Download
                        html2pdf().from(element).set(opt).save();
                     }} 
                     className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold text-sm flex items-center gap-2 shadow-md transition-all"
                  >
                    <FileText size={16}/> Download PDF
                  </button>
                  <button onClick={() => setSelectedPayslip(null)} className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-5 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all">
                    <X size={16}/> Tutup
                  </button>
               </div>
            </div>

            {/* KERTAS SLIP GAJI (FORMAT RESMI PERUSAHAAN) */}
            {(() => {
              const rawDetails = Array.isArray(selectedPayslip.custom_details) ? selectedPayslip.custom_details : [];
              const savedMeta = rawDetails.find(c => c && c.type === 'meta') || {};

              const formatNum = (val) => {
                const n = Number(val) || 0;
                return n === 0 ? '-' : n.toLocaleString('id-ID');
              };

              const formatMonthTitle = (ym) => {
                if (!ym || !/^\d{4}-\d{2}$/.test(String(ym).trim())) return ym || '-';
                const [y, m] = String(ym).trim().split('-');
                const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                return `${bulan[Number(m) - 1] || m} ${y}`;
              };

              const baseVal = Number(selectedPayslip?.base_salary) || 0;
              const netVal = Number(selectedPayslip?.net_salary) || 0;

              const uploadedEarnings = rawDetails
                .filter(c => c && c.type === 'earning' && Number(c.amount) > 0)
                .map(e => ({ name: e.name, amount: Number(e.amount) }));

              const earnings = [];
              if (baseVal > 0 || uploadedEarnings.length === 0) {
                earnings.push({ name: 'Basic Salary', amount: baseVal });
              }
              earnings.push(...uploadedEarnings);

              const deductions = rawDetails
                .filter(c => c && c.type === 'deduction' && Number(c.amount) > 0)
                .map(d => ({ name: d.name, amount: Number(d.amount) }));

              const benefits = rawDetails
                .filter(c => c && c.type === 'benefit' && Number(c.amount) > 0)
                .map(b => ({ name: b.name, amount: Number(b.amount) }));

              const totalEarning = earnings.reduce((sum, e) => sum + e.amount, 0);
              const totalDeduction = deductions.reduce((sum, d) => sum + d.amount, 0);
              const totalBenefit = benefits.reduce((sum, b) => sum + b.amount, 0);
              const actualNet = netVal || Math.max(0, totalEarning - totalDeduction);
              const maxRows = Math.max(earnings.length, deductions.length, 1);

              return (
                <div
                  id="official-payslip-print"
                  style={{
                    width: '720px',
                    margin: '0 auto',
                    padding: '16px',
                    backgroundColor: '#ffffff',
                    color: '#000000',
                    fontFamily: 'Arial, Helvetica, sans-serif',
                    boxSizing: 'border-box'
                  }}
                >
                  <div style={{ border: '2px solid #000000', backgroundColor: '#ffffff' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#ebf1de' }}>
                      <tbody>
                        <tr>
                          <td style={{ width: '110px', padding: '12px 16px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                            <img src="/Logo_apps.png" alt="Logo" style={{ width: '54px', height: '54px', objectFit: 'contain', display: 'block' }} />
                          </td>
                          <td style={{ textAlign: 'center', padding: '12px 10px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                            <div style={{ fontSize: '18px', fontWeight: '700', letterSpacing: '0.5px', lineHeight: '1.25' }}>PAY SLIP</div>
                            <div style={{ fontSize: '13.5px', fontWeight: '400', marginTop: '3px', lineHeight: '1.25' }}>PT Satria Wira Sriwijaya</div>
                            <div style={{ fontSize: '12.5px', fontWeight: '700', marginTop: '3px', lineHeight: '1.25' }}>{formatMonthTitle(selectedPayslip.period_month)}</div>
                          </td>
                          <td style={{ width: '110px', borderBottom: '2px solid #000000' }}></td>
                        </tr>
                      </tbody>
                    </table>

                    <div style={{ padding: '14px 18px 18px 18px' }}>
                      <table style={{ borderCollapse: 'collapse', fontSize: '11.5px', lineHeight: '1.45', marginBottom: '12px' }}>
                        <tbody>
                          <tr><td style={{ width: '150px', padding: '1.5px 0' }}>Employee ID</td><td style={{ width: '14px', textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{selectedPayslip.initial_users?.nik || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Employee Name</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{selectedPayslip.initial_users?.name || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Position</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.position || selectedPayslip.initial_users?.position || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>PTKP Status</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.ptkp_status || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Join Date</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.join_date || '-'}</td></tr>
                        </tbody>
                      </table>

                      <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000000', fontSize: '11.5px', tableLayout: 'fixed' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#b8cce4' }}>
                            <th style={{ width: '32%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '1.5px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Earning</th>
                            <th style={{ width: '18%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '2px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Amount</th>
                            <th style={{ width: '32%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '1.5px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Deductions</th>
                            <th style={{ width: '18%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: maxRows }).map((_, idx) => {
                            const ear = earnings[idx];
                            const ded = deductions[idx];
                            return (
                              <tr key={idx}>
                                <td style={{ padding: '4px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle', lineHeight: '1.35' }}>{ear ? ear.name : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', lineHeight: '1.35', fontVariantNumeric: 'tabular-nums' }}>{ear ? formatNum(ear.amount) : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle', lineHeight: '1.35' }}>{ded ? ded.name : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', textAlign: 'right', verticalAlign: 'middle', lineHeight: '1.35', fontVariantNumeric: 'tabular-nums' }}>{ded ? formatNum(ded.amount) : '\u00A0'}</td>
                              </tr>
                            );
                          })}
                          <tr>
                            <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                            <td style={{ height: '14px', borderRight: '2px solid #000000' }}></td>
                            <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                            <td style={{ height: '14px' }}></td>
                          </tr>
                          <tr style={{ fontWeight: '700' }}>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Earning</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalEarning.toLocaleString('id-ID')}</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Deductions</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalDeduction.toLocaleString('id-ID')}</td>
                          </tr>
                          <tr>
                            <td colSpan="4" style={{ padding: 0, height: '4px', fontSize: '1px', lineHeight: '1px', backgroundColor: '#ffffff', borderTop: '1.5px solid #000000', borderBottom: '1.5px solid #000000' }}>&nbsp;</td>
                          </tr>
                          <tr style={{ fontWeight: '700' }}>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '2px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Take Home Pay</td>
                            <td style={{ padding: '6px 8px 8px 8px', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{actualNet.toLocaleString('id-ID')}</td>
                          </tr>
                        </tbody>
                      </table>

                      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '18px' }}>
                        <tbody>
                          <tr>
                            <td style={{ width: '54%', verticalAlign: 'top', paddingRight: '16px' }}>
                              {benefits.length > 0 && (
                                <>
                                  <div style={{ fontSize: '11.5px', fontWeight: '700', marginBottom: '6px', display: 'inline-block', borderBottom: '1px solid #000000', paddingBottom: '2px' }}>Benefit*</div>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', lineHeight: '1.45' }}>
                                    <tbody>
                                      {benefits.map((b, idx) => (
                                        <tr key={idx}>
                                          <td style={{ padding: '2px 8px 2px 0', verticalAlign: 'middle' }}>{b.name}</td>
                                          <td style={{ padding: '2px 0', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{formatNum(b.amount)}</td>
                                        </tr>
                                      ))}
                                      <tr>
                                        <td style={{ padding: '5px 8px 2px 0', borderTop: '1px solid #000000', fontWeight: '700', verticalAlign: 'middle' }}>Total Benefit</td>
                                        <td style={{ padding: '5px 0 2px 0', borderTop: '1px solid #000000', fontWeight: '700', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalBenefit.toLocaleString('id-ID')}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </>
                              )}
                            </td>
                            <td style={{ width: '46%', verticalAlign: 'top', textAlign: 'right', fontSize: '10.5px', lineHeight: '1.5' }}>
                              <div style={{ fontSize: '11.5px', fontWeight: '700', fontStyle: 'italic', marginBottom: '6px', display: 'inline-block', borderBottom: '1px solid #000000', paddingBottom: '2px' }}>The amount transferred to,</div>
                              <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_name || '-'}</div>
                              <div style={{ fontStyle: 'italic', fontVariantNumeric: 'tabular-nums' }}>{savedMeta.bank_account || '-'}</div>
                              <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_holder || selectedPayslip.initial_users?.name || '-'}</div>
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div style={{ marginTop: '20px', fontSize: '9px', fontStyle: 'italic', color: '#dc2626', lineHeight: '1.55' }}>
                        {benefits.length > 0 && (
                          <div>*These are the benefits you'll get from the company, but not included in your Take Home Pay (THP)</div>
                        )}
                        <div>This Pay Slip is computer generated printout and no signature required</div>
                        <div>Please note that the contents of this statement should be treated with absolute confidential</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVBAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-200 z-50 px-4 py-2 flex justify-around items-center shadow-[0_-4px_24px_-10px_rgba(0,0,0,0.15)]">
        <button onClick={() => navigate('/')} className="flex flex-col items-center gap-0.5 text-amber-500 flex-1 py-1"><LayoutDashboard size={22} /><span className="text-[9px] font-black uppercase tracking-wider">Home</span></button>
        {(user?.can_access_task !== false || user?.role === 'admin') && (<button onClick={() => navigate('/TaskManagement')} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><ClipboardList size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">Tasks</span></button>)}
        {canAccessRecruitment() && (<button onClick={() => navigate('/recruitment-admin')} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><Users size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">HRD</span></button>)}
        <button onClick={() => { setIsSettingsModalOpen(true); setActiveSettingsTab('profile'); }} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><Settings size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">Setting</span></button>
      </div>

    </div>
  );
};

=======
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import OneSignal from 'react-onesignal';
import { 
  ClipboardList, Users, LogOut, Settings, X, Search, LayoutDashboard, ImagePlus, 
  Trash2, Calendar, UserCircle, RefreshCw, KeyRound, ShieldAlert, Bell, BellOff, // <-- Tambahkan BellOff
  Paperclip, PlusCircle, CreditCard, FileText, Car, Store, Mail, MessageSquare, CheckSquare
} from 'lucide-react';
import { supabase } from '../supabase'; 
import * as XLSX from 'xlsx';

const PortalHome = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [activeSettingsTab, setActiveSettingsTab] = useState('profile');
  const [allUsers, setAllUsers] = useState([]);
  const [search, setSearch] = useState('');
  // State Panel Kelola Akses 1 Halaman (Desktop/Laptop)
  const [selectedAccessUserId, setSelectedAccessUserId] = useState(null);
  const [accessDivFilter, setAccessDivFilter] = useState('');
  const [savingAccessUserId, setSavingAccessUserId] = useState(null);

  // Tambahkan di area deklarasi state (di bawah state pengguna/pencarian)
  const [notifications, setNotifications] = useState([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Menghitung jumlah notifikasi yang belum dibaca
  const unreadNotifsCount = notifications.filter(n => !n.read_status).length;
  
  // State untuk Banner
  const [banners, setBanners] = useState([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [currentDate, setCurrentDate] = useState('');

  // State untuk Fungsi Ubah Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // --- STATE UNTUK INFORMASI/PENGUMUMAN ---
  const [announcements, setAnnouncements] = useState([]);
  const [isInfoModalOpen, setIsInfoModalOpen] = useState(false);
  const [infoForm, setInfoForm] = useState({ title: '', content: '', file: null });
  const [isSubmittingInfo, setIsSubmittingInfo] = useState(false);

  const [urgentPopupData, setUrgentPopupData] = useState(null);
  const [urgentCountdown, setUrgentCountdown] = useState(5);

  useEffect(() => {
    let timer;
    if (urgentPopupData && urgentCountdown > 0) {
      timer = setInterval(() => {
        setUrgentCountdown(prev => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [urgentPopupData, urgentCountdown]);

  const [showNotifPrompt, setShowNotifPrompt] = useState(false);

  // ==========================================
  // FITUR: PREFERENSI NOTIFIKASI PER MENU
  // ==========================================
  const [menuNotifPrefs, setMenuNotifPrefs] = useState({
    task: true,
    mail: true,
    payslip: true,
    finance: true,
    hrd: true
  });

  // Load preferensi notifikasi per menu & init OneSignal (Anti Error 400)
  useEffect(() => {
    if (!user?.id) return;

    try {
      const savedPrefs = localStorage.getItem(`syntegra_notif_prefs_${user.id}`);
      if (savedPrefs) {
        setMenuNotifPrefs(prev => ({ ...prev, ...JSON.parse(savedPrefs) }));
      }
    } catch (e) {}

    const initOneSignal = async () => {
      try {
        if (!window.__oneSignalInitialized) {
          await OneSignal.init({
            appId: "69d9f780-2a9f-4490-8aef-a7e8fa96fe2f",
            allowLocalhostAsSecureOrigin: true,
          });
          window.__oneSignalInitialized = true;
        }
        await OneSignal.login(`syntegra_user_${user.id}`);
      } catch (error) {
        console.warn("OneSignal dilewati:", error);
      }
    };
    initOneSignal();
  }, [user?.id]);

  // Fungsi toggle per menu
  const handleToggleMenuNotif = async (e, menuKey, menuName) => {
    e.stopPropagation(); // Mencegah klik tombol memicu navigasi ke menu

    // Jika user menyalakan notif tapi izin browser belum ada
    if (!menuNotifPrefs[menuKey] && Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        await handleAllowNotification(); // Fungsi bawaan Anda untuk generate token
      } else {
        alert("Izin notifikasi browser belum diberikan. Silakan izinkan di pengaturan browser Anda.");
        return;
      }
    }

    // Update state dan LocalStorage
    const newPrefs = { ...menuNotifPrefs, [menuKey]: !menuNotifPrefs[menuKey] };
    setMenuNotifPrefs(newPrefs);
    localStorage.setItem(`syntegra_notif_prefs_${user.id}`, JSON.stringify(newPrefs));
  };

  // ==========================================
  //     FITUR: SLIP GAJI PRIBADI KARYAWAN
  // ==========================================
  const [myPayslips, setMyPayslips] = useState([]);
  const [showMyPayslipsModal, setShowMyPayslipsModal] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  // State untuk KPI Periode Berjalan
  const [myKpi, setMyKpi] = useState({
    periode: new Date().toISOString().slice(0, 7),
    kpiTask: 0,
    kpiAbsen: 0,
    totalKpi: 0,
    hasTask: false,
    hasAbsen: false
  });

  // ==========================================
  //     FITUR BARU: HITUNG KENDARAAN PASAR
  // ==========================================
  const [isMarketModalOpen, setIsMarketModalOpen] = useState(false);
  const [motorIn, setMotorIn] = useState(0);
  const [motorOut, setMotorOut] = useState(0);
  const [motorInNoTicket, setMotorInNoTicket] = useState(0);
  const [motorOutNoTicket, setMotorOutNoTicket] = useState(0);
  const [mobilIn, setMobilIn] = useState(0);
  const [mobilOut, setMobilOut] = useState(0);
  const [mobilInNoTicket, setMobilInNoTicket] = useState(0);
  const [mobilOutNoTicket, setMobilOutNoTicket] = useState(0);
  const [selectedMarket, setSelectedMarket] = useState('');
  const [marketNote, setMarketNote] = useState('');
  const [marketList, setMarketList] = useState([]);
  const [newMarketName, setNewMarketName] = useState('');

  const formatRupiah = (angka) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka || 0);

  // Fungsi mengambil data pengumuman
  const fetchAnnouncements = async () => {
    const { data } = await supabase
      .from('portal_announcements')
      .select('*')
      .order('created_at', { ascending: false });
    
    setAnnouncements(data || []);

    // Cek jika ada pengumuman penting yang belum disetujui di sesi browser ini
    if (data && data.length > 0) {
      const latestUrgent = data.find(item => item.is_urgent);
      if (latestUrgent && !sessionStorage.getItem(`read_urgent_${latestUrgent.id}`)) {
        setUrgentPopupData(latestUrgent);
        setUrgentCountdown(5); // Set mundur 5 detik
      }
    }
  };

  // Fungsi Fetch Daftar Pasar dari Database
  const fetchMarkets = async () => {
    try {
      const { data, error } = await supabase.from('portal_markets').select('id, name').order('name', { ascending: true });
      if (data && !error) {
        setMarketList(data);
      }
    } catch (err) {
      console.log("Belum ada tabel portal_markets atau terjadi error:", err);
    }
  };

  // Pengecekan status notifikasi setiap kali login / refresh
  useEffect(() => {
    if ("Notification" in window) {
      // Jika belum diizinkan ATAU malah diblokir, paksa munculkan modal
      if (Notification.permission === "default" || Notification.permission === "denied") {
        setShowNotifPrompt(true); 
      } else {
        setShowNotifPrompt(false);
      }
    } else {
      alert("Peringatan Sistem: Browser HP ini tidak mendukung Notifikasi. Pastikan Anda menggunakan Google Chrome / Safari terbaru.");
    }
  }, []);

  // Fungsi saat tombol Izinkan diklik
  const handleAllowNotification = async () => {
    try {
      // Meminta izin lewat OneSignal
      await OneSignal.Notifications.requestPermission();
      
      // Cek apakah karyawan mengeklik "Allow" atau "Block" di browser
      if (Notification.permission === "granted") {
        setShowNotifPrompt(false);
        // FORCE REFRESH: Otomatis memuat ulang halaman agar update terbaru Vercel masuk
        window.location.reload(); 
      } else if (Notification.permission === "denied") {
        // Jika ditolak, modal tetap menahan layar (tidak bisa ditutup)
        setShowNotifPrompt(true);
      }
    } catch (error) {
      console.error("Gagal meminta izin:", error);
    }
  };
  
  // Opsional: Hapus token saat logout agar tidak menerima notif jika sudah "tidak login"
  const handleLogout = async () => {
    if (user?.id) {
      await supabase.from('initial_users').update({ fcm_token: null }).eq('id', user.id);
    }
    localStorage.removeItem('syntegra_user_session');
    localStorage.removeItem('isAuthenticated');
    window.location.href = '/login';
  };

  // Fungsi Tambah Informasi
  const handleAddInfo = async (e) => {
    e.preventDefault();
    setIsSubmittingInfo(true);
    try {
      let attachmentUrl = null;
      if (infoForm.file) {
        const fileExt = infoForm.file.name.split('.').pop();
        const fileName = `attach_${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('portal_attachments')
          .upload(fileName, infoForm.file);
        
        if (uploadError) throw uploadError;

        const { data } = supabase.storage.from('portal_attachments').getPublicUrl(fileName);
        attachmentUrl = data.publicUrl;
      }

      const { error } = await supabase.from('portal_announcements').insert([{
        title: infoForm.title,
        content: infoForm.content,
        attachment_url: attachmentUrl,
        author_id: user.id,
        is_urgent: infoForm.is_urgent
      }]);

      if (error) throw error;

      alert('Informasi berhasil dipublikasikan!');
      setIsInfoModalOpen(false);
      setInfoForm({ title: '', content: '', file: null, is_urgent: false });
      fetchAnnouncements(); 
    } catch (err) {
      alert('Gagal menambahkan informasi: ' + err.message);
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  // Fungsi Hapus Informasi
  const deleteInfo = async (id) => {
    if (!window.confirm('Hapus informasi ini dari portal?')) return;
    const { error } = await supabase.from('portal_announcements').delete().eq('id', id);
    if (!error) fetchAnnouncements();
  };

  const refreshUserData = async () => {
    const session = JSON.parse(localStorage.getItem('syntegra_user_session'));
    if (!session?.id) return;

    const { data, error } = await supabase
      .from('initial_users')
      .select('*')
      .eq('id', session.id)
      .single();

    if (!error && data) {
      setUser(data);
      localStorage.setItem('syntegra_user_session', JSON.stringify(data));
      
      const { data: payslipData, error: payslipError } = await supabase
        .from('finance_payroll')
        .select('*')
        .eq('user_id', data.id)
        .eq('status', 'PAID')
        .order('period_month', { ascending: false });
      
      if (payslipError) {
        console.error("Gagal menarik data slip:", payslipError);
      }
      
      if (payslipData && payslipData.length > 0) {
        const gabunganSlipGaji = payslipData.map(slip => ({
          ...slip,
          initial_users: {
            name: data.name,
            nik: data.nik,
            division: data.division,
            position: data.position
          }
        }));
        setMyPayslips(gabunganSlipGaji);
      } else {
        setMyPayslips([]);
      }
      // --- HITUNG KPI PERIODE BERJALAN (TASK + ABSENSI) ---
      const currentPeriod = new Date().toISOString().slice(0, 7); // YYYY-MM bulan berjalan
      const [tasksRes, attRes, cfgRes] = await Promise.all([
        supabase.from('initial_tasks').select('*'),
        supabase.from('hrd_attendance_records').select('*').eq('nik_karyawan', data.nik),
        supabase.from('hrd_settings').select('*').eq('setting_type', 'KPI_CONFIG').maybeSingle()
      ]);

      const kpiCfg = cfgRes?.data?.setting_data || { baseScore: 100, potongMangkir: 20, potongIzin: 5, potongTelatPerMenit: 0.5 };

      // 1. Hitung KPI Absensi Periode Berjalan
      let kpiAbsen = 0;
      let hasAbsensiData = false;
      if (attRes.data && attRes.data.length > 0) {
        const filteredAtt = attRes.data.filter(r => r.tanggal && r.tanggal.startsWith(currentPeriod));
        if (filteredAtt.length > 0) {
          hasAbsensiData = true;
          let totalIzin = 0, totalTelat = 0, totalMangkir = 0;
          filteredAtt.forEach(r => {
            const k = String(r.keterangan || '').toLowerCase();
            if (k.includes('izin')) totalIzin++;
            else if (k.includes('cuti') || k.includes('libur') || k.includes('off')) { /* Aman */ }
            else if (r.jam_masuk !== '-' || k.includes('hadir')) {
              totalTelat += (Number(r.telat_menit) || 0);
            } else {
              totalMangkir++;
            }
          });
          kpiAbsen = Number(kpiCfg.baseScore) - (totalMangkir * Number(kpiCfg.potongMangkir)) - (totalIzin * Number(kpiCfg.potongIzin)) - (totalTelat * Number(kpiCfg.potongTelatPerMenit));
          if (kpiAbsen < 0) kpiAbsen = 0;
        }
      }

      // 2. Hitung KPI Task Periode Berjalan
      let skorKinerja = 0;
      let taskTotal = 0;
      if (tasksRes.data && tasksRes.data.length > 0) {
        const pad = (n) => String(n).padStart(2, '0');
        const d = new Date();
        const nowLocalStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

        const userTasks = tasksRes.data.filter(task => {
          let assignees = [];
          try { assignees = typeof task.assignedTo === 'string' ? JSON.parse(task.assignedTo) : task.assignedTo; } catch(e) { assignees = [task.assignedTo]; }
          if (!Array.isArray(assignees)) assignees = [assignees];
          if (!assignees.map(String).includes(String(data.id))) return false;
          if (!task.dueDate || !task.dueDate.startsWith(currentPeriod)) return false;
          return true;
        });

        taskTotal = userTasks.length;
        let uOnTime = 0, uLate = 0, uOverdue = 0;
        userTasks.forEach(task => {
          const hasDue = !!task.dueDate;
          if (task.status === 'done') {
            if (hasDue && task.completed_at && task.completed_at > task.dueDate) uLate++; else uOnTime++;
          } else if (task.status === 'laporan-cleaning') {
            uOnTime++;
          } else {
            if (hasDue && task.dueDate < nowLocalStr) uOverdue++;
          }
        });
        skorKinerja = (uOnTime * 10) + (uLate * 5) - (uOverdue * 5);
        if (taskTotal === 0) skorKinerja = 0;
      }

      // 3. Hitung Total KPI Gabungan
      let totalKpi = 0;
      if (hasAbsensiData && taskTotal > 0) totalKpi = (kpiAbsen + skorKinerja) / 2;
      else if (hasAbsensiData) totalKpi = kpiAbsen;
      else if (taskTotal > 0) totalKpi = skorKinerja;

      setMyKpi({
        periode: currentPeriod,
        kpiTask: Number(skorKinerja.toFixed(2)),
        kpiAbsen: Number(kpiAbsen.toFixed(2)),
        totalKpi: Number(totalKpi.toFixed(2)),
        hasTask: taskTotal > 0,
        hasAbsen: hasAbsensiData
      });
    }
  };

  // Update 1 hak akses (Optimistic Update: instan tanpa lag/kedip)
  const updatePermission = async (userId, field, value) => {
    setSavingAccessUserId(userId);
    setAllUsers(prev => prev.map(u => String(u.id) === String(userId) ? { ...u, [field]: value } : u));

    const { error } = await supabase
      .from('initial_users')
      .update({ [field]: value })
      .eq('id', userId);

    setSavingAccessUserId(null);
    if (error) {
      alert('Gagal mengubah hak akses: ' + error.message);
      fetchUsers();
      return;
    }

    if (String(user?.id) === String(userId)) {
      setUser(prev => {
        const updated = { ...prev, [field]: value };
        localStorage.setItem('syntegra_user_session', JSON.stringify(updated));
        return updated;
      });
    }
  };

  // Update banyak hak akses sekaligus (untuk tombol "Pilih Semua / Matikan Semua" per Modul)
  const updateBulkPermissions = async (userId, fieldsObj) => {
    setSavingAccessUserId(userId);
    setAllUsers(prev => prev.map(u => String(u.id) === String(userId) ? { ...u, ...fieldsObj } : u));

    const { error } = await supabase
      .from('initial_users')
      .update(fieldsObj)
      .eq('id', userId);

    setSavingAccessUserId(null);
    if (error) {
      alert('Gagal mengubah hak akses massal: ' + error.message);
      fetchUsers();
      return;
    }

    if (String(user?.id) === String(userId)) {
      setUser(prev => {
        const updated = { ...prev, ...fieldsObj };
        localStorage.setItem('syntegra_user_session', JSON.stringify(updated));
        return updated;
      });
    }
  };

  // Definisi Lengkap Semua Modul & Sub-Menu (Menggunakan Kolom Database yang Sudah Ada)
  const ACCESS_MODULES = [
    {
      id: 'portal_umum',
      title: '1. Menu Umum, Komunikasi & Portal',
      accent: 'slate',
      items: [
        { key: 'can_access_task', label: 'Akses Menu Task Management', defaultTrue: true },
        { key: 'can_access_mail', label: 'Akses Pesan Internal (Mail)', defaultTrue: true },
        { key: 'can_access_payslip', label: 'Akses Slip Gaji Saya', defaultTrue: true },
        { key: 'can_manage_portal_info', label: 'Kelola Pengumuman & Banner' },
        { key: 'can_manage_hrd_users', label: 'Kelola Akses Pengguna Portal' },
      ]
    },
    {
      id: 'task_mgmt',
      title: '2. Sub-Menu Task Management',
      accent: 'blue',
      items: [
        { key: 'tm_assign_tasks', label: 'Beri & Delegasi Tugas' },
        { key: 'tm_access_all_tasks', label: 'Akses Semua Pekerjaan (Global)' },
        { key: 'tm_delete_tasks', label: 'Hapus Tugas (Bypass)' },
        { key: 'tm_helpdesk_viewer', label: 'Sub-Menu Helpdesk IT' },
        { key: 'tm_monitor_division', label: 'Sub-Menu Pantau Tim Divisi' },
        { key: 'tm_print_reports', label: 'Sub-Menu Laporan, Cetak & History KPI' },
        { key: 'tm_view_executive_summary', label: 'Executive Summary Dashboard' },
        { key: 'tm_manage_system', label: 'Sub-Menu Konfigurasi Sistem TM' },
        { key: 'cleaningAccess', label: 'Fitur Laporan OB / Cleaning' },
      ]
    },
    {
      id: 'hrd',
      title: '3. Modul HRD, Recruitment & HRIS',
      accent: 'amber',
      items: [
        { key: 'has_portal_access', label: 'Akses Utama Menu HRD' },
        { key: 'can_access_recruitment', label: 'Sub-Menu Recruitment (Pelamar & Bank Data)' },
        { key: 'can_access_hris', label: 'Sub-Menu HRIS Karyawan' },
        { key: 'can_access_hrd_payslip', label: 'Sub-Menu Sistem Payslip (HRD)' },
        { key: 'can_access_hrd_attendance', label: 'Sub-Menu Rekap Absensi & KPI' },
        { key: 'can_access_hrd_site_settings', label: 'Sub-Menu Pengaturan Site & Posisi' },
        { key: 'can_create_hrd', label: 'Hak Tambah Data HRD' },
        { key: 'can_edit_hrd', label: 'Hak Edit & Mutasi Data HRD' },
        { key: 'can_delete_hrd', label: 'Hak Hapus Data HRD / Payslip' },
      ]
    },
    {
      id: 'finance',
      title: '4. Modul Finance & Sub-Menu',
      accent: 'emerald',
      items: [
        { key: 'can_access_finance', label: 'Akses Utama Modul Finance' },
        { key: 'can_access_finance_dashboard', label: 'Sub-Menu Dashboard Finance' },
        { key: 'can_access_cashflow', label: 'Sub-Menu Arus Kas (Cashflow)' },
        { key: 'can_manage_cashflow', label: 'Input / Kelola Arus Kas' },
        { key: 'can_manage_payroll', label: 'Sub-Menu Payroll Karyawan' },
        { key: 'can_access_invoice', label: 'Sub-Menu Tagihan (Invoice)' },
        { key: 'can_manage_finance', label: 'Sub-Menu Cost Control & Kelola Invoice' },
        { key: 'can_access_finance_report', label: 'Sub-Menu Laporan Komparasi' },
        { key: 'can_approve_finance', label: 'Sub-Menu Pusat Approval Finance' },
        { key: 'can_access_finance_settings', label: 'Sub-Menu Pengaturan Keuangan' },
      ]
    },
    {
      id: 'parkir',
      title: '5. Modul Parkir & Sub-Menu',
      accent: 'purple',
      items: [
        { key: 'pkr_access_menu', label: 'Akses Utama Modul Parkir' },
        { key: 'pkr_submit_report', label: 'Sub-Menu Lapor Income Baru' },
        { key: 'pkr_view_log_harian', label: 'Sub-Menu Ringkasan & Log Laporan' },
        { key: 'pkr_view_global', label: 'Data Global (Semua Pasar)' },
        { key: 'pkr_view_chart_daily', label: 'Grafik Trend Harian' },
        { key: 'pkr_view_chart_shift', label: 'Grafik Sebaran Shift' },
        { key: 'pkr_view_chart_market', label: 'Grafik Total Semua Pasar' },
        { key: 'pkr_view_chart_monthly', label: 'Grafik 12 Bulan' },
        { key: 'pkr_view_qty', label: 'Tampilkan Data Quantity (Unit)' },
        { key: 'pkr_access_setting', label: 'Sub-Menu Setting Markup' },
        { key: 'pkr_view_markup', label: 'Tampilkan Data Termarkup' },
      ]
    }
  ];

  useEffect(() => {
    refreshUserData();
    fetchAnnouncements();
    fetchMarkets();

    const session = JSON.parse(localStorage.getItem('syntegra_user_session'));

    if (session?.role === 'admin' || session?.can_manage_hrd_users === true) fetchUsers();

    const dateOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    setCurrentDate(new Date().toLocaleDateString('id-ID', dateOptions));
    fetchBanners(); 
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev === banners.length - 1 ? 0 : prev + 1));
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]); 

  const fetchUsers = async () => {
    const { data } = await supabase.from('initial_users').select('*').order('name', { ascending: true });
    setAllUsers(data || []);
  };

  const toggleAccess = async (targetUser) => {
    if (user?.role !== 'admin' && user?.can_manage_hrd_users !== true) {
      alert('Anda tidak memiliki hak mengelola akses');
      return;
    }
    try {
      const newStatus = !targetUser.has_portal_access;
      const { error } = await supabase.from('initial_users').update({ has_portal_access: newStatus }).eq('id', targetUser.id);
      if (error) throw error;
      await fetchUsers();
      alert(`${targetUser.name} ${newStatus ? 'berhasil diberikan akses HRD' : 'berhasil dicabut akses HRD'}`);
    } catch (err) {
      alert('Gagal mengubah akses: ' + err.message);
    }
  };

  const canAccessRecruitment = () => {
    if (!user) return false;
    return user.has_portal_access === true;
  };

  const fetchBanners = async () => {
    const { data } = await supabase.storage.from('portal_banners').list();
    if (data) {
      const validFiles = data.filter(file => file.name !== '.emptyFolderPlaceholder' && file.id);
      const urls = validFiles.map(file => ({
        name: file.name,
        url: supabase.storage.from('portal_banners').getPublicUrl(file.name).data.publicUrl
      }));
      setBanners(urls);
    }
  };

  const handleBannerUpload = async (e) => {
    const fileInput = e.target;
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) return;
    
    try {
      const file = fileInput.files[0];
      if (file.size > 2 * 1024 * 1024) {
        alert('Gagal: Ukuran gambar terlalu besar! Maksimal 2MB.');
        fileInput.value = ''; 
        return;
      }

      setIsUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `banner_${Date.now()}.${fileExt}`;

      const { error } = await supabase.storage.from('portal_banners').upload(fileName, file);
      if (error) {
        alert('Gagal upload banner: ' + error.message);
      } else {
        await fetchBanners(); 
        alert('Banner baru berhasil diterapkan!');
      }
    } catch (err) {
      alert('Terjadi kesalahan sistem saat memproses gambar.');
    } finally {
      setIsUploading(false);
      if (fileInput) fileInput.value = ''; 
    }
  };

  const deleteBanner = async (fileName) => {
    if (!window.confirm('Hapus banner ini?')) return;
    const { error } = await supabase.storage.from('portal_banners').remove([fileName]);
    if (!error) {
      fetchBanners();
      setCurrentSlide(0);
    }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (currentPassword !== user.password) {
      setPasswordError('Password saat ini tidak sesuai!');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('Password baru minimal harus 6 karakter!');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Konfirmasi password baru tidak cocok!');
      return;
    }

    try {
      setIsUpdatingPassword(true);
      const { error } = await supabase.from('initial_users').update({ password: newPassword }).eq('id', user.id);
      if (error) throw error;

      setPasswordSuccess('Password Akun Anda berhasil diperbarui!');
      
      const updatedSession = { ...user, password: newPassword };
      localStorage.setItem('syntegra_user_session', JSON.stringify(updatedSession));
      setUser(updatedSession);
      
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError('Gagal menyimpan ke server: ' + err.message);
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  // --- LOGIC SIMPAN DAN CETAK EXCEL HITUNG PASAR ---
  const handleSaveMarketCount = async () => {
    if (!selectedMarket) return alert('Silakan pilih atau ketik nama pasar terlebih dahulu!');
    if (motorIn === 0 && motorOut === 0 && motorInNoTicket === 0 && motorOutNoTicket === 0 && mobilIn === 0 && mobilOut === 0 && mobilInNoTicket === 0 && mobilOutNoTicket === 0) return alert('Perhitungan masih 0, tidak ada yang perlu disimpan.');

    try {
      // 1. Export Excel menggunakan library xlsx
      const header = ["Nama Pasar", "Motor IN", "Motor OUT", "Motor IN (Non Karcis)", "Motor OUT (Non Karcis)", "Mobil IN", "Mobil OUT", "Mobil IN (Non Karcis)", "Mobil OUT (Non Karcis)", "Nama PIC", "Keterangan Tambahan", "Tanggal Perhitungan"];
      const dateStr = new Date().toLocaleString('id-ID');
      const dataRow = [selectedMarket, motorIn, motorOut, motorInNoTicket, motorOutNoTicket, mobilIn, mobilOut, mobilInNoTicket, mobilOutNoTicket, user.name, marketNote, dateStr];
      
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet([header, dataRow]);
      
      // Mengatur lebar kolom agar rapi saat dibuka di Excel
      ws['!cols'] = [{wch: 25}, {wch: 12}, {wch: 12}, {wch: 22}, {wch: 22}, {wch: 12}, {wch: 12}, {wch: 22}, {wch: 22}, {wch: 25}, {wch: 40}, {wch: 25}];
      
      XLSX.utils.book_append_sheet(wb, ws, "Laporan Parkir");
      
      // Bersihkan nama file dari karakter aneh
      const safeMarketName = selectedMarket.replace(/[^a-zA-Z0-9]/g, '_');
      const fileName = `Laporan_Parkir_${safeMarketName}_${Date.now()}.xlsx`;
      
      XLSX.writeFile(wb, fileName);

      // 2. (Opsional) Simpan ke Database Supabase
      const { error } = await supabase.from('market_parking_logs').insert([{
          market_name: selectedMarket,
          motor_in: motorIn,
          motor_out: motorOut,
          motor_in_no_ticket: motorInNoTicket,
          motor_out_no_ticket: motorOutNoTicket,
          mobil_in: mobilIn,
          mobil_out: mobilOut,
          mobil_in_no_ticket: mobilInNoTicket,
          mobil_out_no_ticket: mobilOutNoTicket,
          pic_name: user.name,
          notes: marketNote
      }]);

      if (error) {
         console.warn('Data berhasil di-export ke Excel, namun gagal dicadangkan ke Cloud DB:', error.message);
         alert('Excel berhasil di-download! (Note: Gagal backup ke database)');
      } else {
         alert('Laporan berhasil disimpan dan di-download dalam format Excel!');
      }

      // 3. Reset Perhitungan Menjadi Nol Kembali
      setMotorIn(0);
      setMotorOut(0);
      setMotorInNoTicket(0);
      setMotorOutNoTicket(0);
      setMobilIn(0);
      setMobilOut(0);
      setMobilInNoTicket(0);
      setMobilOutNoTicket(0);
      setMarketNote('');
      // Membiarkan selectedMarket tetap ada agar PIC bisa langsung hitung sesi selanjutnya jika mau.
      
    } catch (err) {
      alert('Terjadi kesalahan sistem saat proses export: ' + err.message);
    }
  };

  const handleAddMarket = async (e) => {
    e.preventDefault();
    if(!newMarketName) return;
    try {
      const { error } = await supabase.from('portal_markets').insert([{ name: newMarketName }]);
      if (error) throw error;
      setNewMarketName('');
      fetchMarkets();
      alert('Nama pasar baru berhasil ditambahkan ke dalam opsi!');
    } catch (error) {
      alert('Gagal menambah pasar: ' + error.message);
    }
  };

  const deleteMarket = async (id) => {
    if(!window.confirm('Yakin ingin menghapus pasar ini dari opsi?')) return;
    const { error } = await supabase.from('portal_markets').delete().eq('id', id);
    if (!error) fetchMarkets();
  };

  // Helper: Cek apakah tipe notifikasi diizinkan oleh toggle preferensi user
  const isNotifTypeAllowed = (notifType) => {
    if (notifType === 'mail') return menuNotifPrefs.mail !== false;
    if (notifType === 'applicant' || notifType === 'hrd') return menuNotifPrefs.hrd !== false;
    if (notifType === 'payslip') return menuNotifPrefs.payslip !== false;
    if (notifType === 'finance') return menuNotifPrefs.finance !== false;
    return menuNotifPrefs.task !== false;
  };

  // Helper: Bunyikan suara + tampilkan Pop-up Browser/HP
  const triggerLocalAlert = (title, body, notifType = 'task') => {
    if (!isNotifTypeAllowed(notifType)) return;
    const notifSound = new Audio('/Notif_suara.mp3');
    notifSound.play().catch(() => {});

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, {
        body,
        icon: '/Logo_apps.png',
        badge: '/Logo_apps.png',
        vibrate: [200, 100, 200]
      });
    }
  };

  // Fungsi mengambil notifikasi dari Supabase
  const fetchNotifications = async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('userId', user.id)
      .order('id', { ascending: false })
      .limit(60);

    if (data && !error) {
      setNotifications(data);
    }
  };

  // ENGINE PENGINGAT DEADLINE TUGAS:
  // 1) Selama 3 hari sebelum deadline (H-3 s/d H-0), muncul 3x sehari: 09:00, 13:00, 15:00
  // 2) Mendekati jam deadline (minimal 2 jam sebelum deadline), muncul notifikasi URGENT
  const checkTaskDeadlineReminders = async () => {
    if (!user?.id || menuNotifPrefs.task === false) return;
    try {
      const { data: allTasks } = await supabase
        .from('initial_tasks')
        .select('id, title, assignedTo, status, dueDate')
        .neq('status', 'done')
        .neq('status', 'laporan-cleaning');

      if (!allTasks || allTasks.length === 0) return;

      const now = new Date();
      const nowMs = now.getTime();
      const pad = (n) => String(n).padStart(2, '0');
      const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const currentHour = now.getHours();
      const timeLabel = `${pad(currentHour)}:${pad(now.getMinutes())}`;

      // Tentukan slot jadwal harian yang sudah terlewati hari ini (09:00, 13:00, 15:00)
      let activeSlot = null;
      if (currentHour >= 15) activeSlot = '15';
      else if (currentHour >= 13) activeSlot = '13';
      else if (currentHour >= 9) activeSlot = '09';

      const storageKey = `syntegra_deadline_rem_${user.id}`;
      let sentLog = {};
      try { sentLog = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch { sentLog = {}; }

      // Bersihkan log lama selain hari ini / H-2 jam aktif
      const newNotifsToInsert = [];

      allTasks.forEach(task => {
        if (!task.dueDate) return;
        let assignees = [];
        try {
          assignees = typeof task.assignedTo === 'string' ? JSON.parse(task.assignedTo) : task.assignedTo;
        } catch {
          assignees = [task.assignedTo];
        }
        if (!Array.isArray(assignees)) assignees = [assignees];
        if (!assignees.map(String).includes(String(user.id))) return;

        const dueObj = new Date(task.dueDate);
        if (isNaN(dueObj.getTime())) return;

        const diffMs = dueObj.getTime() - nowMs;
        if (diffMs <= 0) return; // Sudah lewat deadline

        const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const startDue = new Date(dueObj.getFullYear(), dueObj.getMonth(), dueObj.getDate()).getTime();
        const diffDays = Math.round((startDue - startToday) / (1000 * 60 * 60 * 24));

        // ATURAN 1: 2 Jam Sebelum Jam Deadline (Prioritas Urgent)
        if (diffMs <= 2 * 60 * 60 * 1000) {
          const urgentKey = `2h_${task.id}_${task.dueDate}`;
          if (!sentLog[urgentKey]) {
            const minsLeft = Math.max(1, Math.round(diffMs / 60000));
            const timeText = minsLeft >= 60 ? `${Math.floor(minsLeft / 60)} jam ${minsLeft % 60} menit` : `${minsLeft} menit`;
            newNotifsToInsert.push({
              userId: user.id,
              type: 'deadline',
              message: `🚨 URGENT DEADLINE (${timeText} lagi): Tugas "${task.title}" segera berakhir!`,
              read_status: false,
              time: timeLabel,
              taskId: task.id
            });
            sentLog[urgentKey] = true;
          }
        }

        // ATURAN 2: Selama 3 Hari Sebelum Deadline (H-3 s/d H-0), 3x Sehari (09:00, 13:00, 15:00)
        if (activeSlot && diffDays >= 0 && diffDays <= 3) {
          const slotKey = `d_${todayKey}_${activeSlot}_${task.id}`;
          if (!sentLog[slotKey]) {
            const dayText = diffDays === 0 ? 'HARI INI' : `${diffDays} hari lagi`;
            newNotifsToInsert.push({
              userId: user.id,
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

      if (newNotifsToInsert.length > 0) {
        localStorage.setItem(storageKey, JSON.stringify(sentLog));
        await supabase.from('notifications').insert(newNotifsToInsert);
        fetchNotifications();
      }
    } catch (err) {
      console.warn("Cek deadline dilewati:", err);
    }
  };

  // Effect Realtime: Notifikasi Umum + Pelamar Baru + Polling + Pengingat Deadline
  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications();
    checkTaskDeadlineReminders();

    const notifChannel = supabase
      .channel(`portal-realtime-notifs-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, (payload) => {
        if (String(payload.new.userId) === String(user.id)) {
          fetchNotifications();
          const titleMap = {
            mail: 'Pesan Internal Baru',
            chat: 'Chat Tugas Baru',
            task: 'Tugas Baru Masuk',
            deadline: 'Pengingat Deadline Tugas',
            applicant: 'Pelamar Baru Masuk',
            hrd: 'Info HRD / Rekrutmen',
            payslip: 'Slip Gaji Tersedia'
          };
          triggerLocalAlert(titleMap[payload.new.type] || 'Notifikasi Sistem', payload.new.message, payload.new.type);
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, () => fetchNotifications())
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'notifications' }, () => fetchNotifications())
      .subscribe();

    // Listener Realtime Pelamar Baru (khusus akun Admin / HRD / Recruitment)
    const canSeeApplicants = user.role === 'admin' || user.can_access_recruitment === true || user.has_portal_access === true;
    let applicantChannel = null;

    if (canSeeApplicants) {
      applicantChannel = supabase
        .channel(`portal-realtime-applicants-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'candidates' }, async (payload) => {
          const cand = payload.new;
          if (!cand || (cand.status && cand.status !== 'PENDING')) return;

          const dedupKey = `cand_seen_${user.id}_${cand.id}`;
          if (localStorage.getItem(dedupKey)) return;
          localStorage.setItem(dedupKey, '1');

          const msg = `👤 Pelamar Baru: ${cand.nama_lengkap || 'Kandidat Baru'} (${cand.posisi_jabatan || cand.bidang_jasa || 'Umum'})`;
          const timeNow = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

          // Cek dulu agar tidak duplikat jika SQL Trigger sudah memasukkan notifikasi
          const { data: exist } = await supabase
            .from('notifications')
            .select('id')
            .eq('userId', user.id)
            .eq('type', 'applicant')
            .ilike('message', `%${cand.nama_lengkap || ''}%`)
            .limit(1);

          if (!exist || exist.length === 0) {
            await supabase.from('notifications').insert([{
              userId: user.id,
              type: 'applicant',
              message: msg,
              read_status: false,
              time: timeNow
            }]);
          }
          fetchNotifications();
        })
        .subscribe();
    }

    // Cek ulang notifikasi & jadwal deadline setiap 1 menit (60 detik)
    const reminderInterval = setInterval(() => {
      fetchNotifications();
      checkTaskDeadlineReminders();
    }, 60000);

    return () => {
      supabase.removeChannel(notifChannel);
      if (applicantChannel) supabase.removeChannel(applicantChannel);
      clearInterval(reminderInterval);
    };
  }, [user?.id, menuNotifPrefs]);

  // Hitung badge unread per menu utama untuk ditampilkan di kartu Portal Home
  const unreadTaskCount = notifications.filter(n => !n.read_status && ['task', 'chat', 'deadline', 'system'].includes(n.type)).length;
  const unreadMailCount = notifications.filter(n => !n.read_status && n.type === 'mail').length;
  const unreadHrdCount = notifications.filter(n => !n.read_status && ['applicant', 'hrd'].includes(n.type)).length;

  const handleReadNotification = async (notif) => {
    try {
      await supabase.from('notifications').update({ read_status: true }).eq('id', notif.id);
      setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, read_status: true } : n));
      setIsNotifOpen(false);

      // Routing tepat sesuai tipe notifikasi
      if (notif.type === 'mail') {
        navigate('/communication');
      } else if (notif.type === 'applicant' || notif.type === 'hrd') {
        navigate('/recruitment-admin');
      } else if (notif.type === 'payslip') {
        setShowMyPayslipsModal(true);
      } else if (notif.type === 'finance') {
        navigate('/finance');
      } else if (notif.taskId) {
        navigate(`/TaskManagement?taskId=${notif.taskId}`);
      } else {
        navigate('/TaskManagement');
      }
    } catch (err) {
      console.error("Gagal update notifikasi:", err);
    }
  };

  const handleReadAllNotifs = async () => {
    try {
      await supabase.from('notifications').update({ read_status: true }).eq('userId', user.id);
      setNotifications(prev => prev.map(n => ({ ...n, read_status: true })));
    } catch (err) {
      console.error("Gagal membersihkan notifikasi:", err);
    }
  };

  if (!user) return null;

  const canManageInfo = user.role === 'admin' || user.can_manage_portal_info === true;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-24 md:pb-10">
      
      {/* HEADER NAVBAR */}
      <nav className="bg-white shadow-sm border-b border-slate-200 sticky top-0 z-30">
        <div className="w-full mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-400 p-2 rounded-lg shadow-md">
              <img src="/Logo_apps.png" alt="Logo" className="w-6 h-6 object-contain" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-slate-900 hidden md:block">
              SYNTEGRA ERP SYSTEM <span className="text-yellow-600/60">( S . E . S )</span>
            </h1>
          </div>
          
          <div className="flex items-center gap-2 md:gap-3">
  
          {/* LONCENG NOTIFIKASI */}
          <div className="relative">
            <button onClick={() => setIsNotifOpen(!isNotifOpen)} className="p-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-full transition-all text-slate-700 shadow-sm relative" title="Notifikasi">
              <Bell size={18} />
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-4 h-4 flex items-center justify-center rounded-full animate-pulse">
                  {unreadNotifsCount}
                </span>
              )}
            </button>

            {/* DROPDOWN NOTIFIKASI */}
            {isNotifOpen && (
              <>
                {/* Overlay transparan untuk menutup dropdown jika klik di luar */}
                <div className="fixed inset-0 z-[90]" onClick={() => setIsNotifOpen(false)}></div>
                
                <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-2xl z-[100] overflow-hidden animate-fade-in">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                    <h4 className="font-black text-slate-800 text-sm">Pusat Notifikasi</h4>
                    {unreadNotifsCount > 0 && (
                      <button onClick={handleReadAllNotifs} className="text-[10px] font-black text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg uppercase transition-colors">
                        Tandai Semua Dibaca
                      </button>
                    )}
                  </div>
                  
                  <div className="max-h-[60vh] md:max-h-80 overflow-y-auto custom-scrollbar bg-white">
                    {notifications.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <Bell className="w-6 h-6 text-slate-300"/>
                        </div>
                        <p className="text-xs font-bold">Belum ada notifikasi.</p>
                      </div>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif.id} onClick={() => handleReadNotification(notif)} className={`p-4 border-b border-slate-50 cursor-pointer flex gap-3 hover:bg-slate-50 transition-colors ${!notif.read_status ? 'bg-blue-50/10' : ''}`}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 border-white shadow-sm ${
                            notif.type === 'mail' ? 'bg-indigo-100 text-indigo-600'
                            : notif.type === 'chat' ? 'bg-blue-100 text-blue-600'
                            : notif.type === 'deadline' ? 'bg-red-100 text-red-600'
                            : (notif.type === 'applicant' || notif.type === 'hrd') ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-100 text-emerald-600'
                          }`}>
                            {notif.type === 'mail' ? <Mail size={16} />
                              : notif.type === 'chat' ? <MessageSquare size={16} />
                              : notif.type === 'deadline' ? <ShieldAlert size={16} />
                              : (notif.type === 'applicant' || notif.type === 'hrd') ? <Users size={16} />
                              : <CheckSquare size={16} />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs leading-snug line-clamp-2 ${!notif.read_status ? 'font-black text-slate-800' : 'font-medium text-slate-600'}`}>{notif.message}</p>
                            <p className="text-[9px] text-slate-400 mt-1 font-bold">{notif.time}</p>
                          </div>
                          {!notif.read_status && <div className="w-2 h-2 bg-blue-500 rounded-full mt-1.5 shrink-0"></div>}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <button onClick={() => { setIsSettingsModalOpen(true); setActiveSettingsTab('profile'); }} className="hidden md:block p-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-full transition-all text-slate-700 shadow-sm" title="Pengaturan Akun & Akses">
            <Settings size={18} />
          </button>
          <button onClick={handleLogout} className="flex items-center gap-2 px-4 py-2 bg-slate-950 text-white rounded-full font-bold text-xs md:text-sm shadow-md hover:bg-slate-800 transition-all">
            <LogOut size={14} /> <span className="hidden md:inline">Keluar</span>
          </button>
        </div>
        </div>
      </nav>

      <main className="w-full mx-auto px-4 md:px-8 pt-6 md:pt-10">
        
        {/* BARIS ATAS: KARTU DATA KARYAWAN */}
        <div className="bg-slate-950 rounded-3xl p-6 md:p-8 mb-8 shadow-xl shadow-slate-900/10 text-white relative overflow-hidden">
           <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/20 blur-3xl rounded-full -translate-y-1/2 translate-x-1/3"></div>
           
           <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
              <div>
                <div className="flex items-center gap-2 text-amber-500 font-bold text-xs uppercase tracking-widest mb-2">
                  <Calendar size={14} /> {currentDate}
                </div>
                <h2 className="text-2xl md:text-4xl font-black mb-1">Selamat Datang, <span className="text-yellow-400">{user.name}</span></h2>
                <p className="text-slate-400 text-xs md:text-sm">Portal Hub ERP SYNTEGRA System</p>
              </div>

              <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl w-full md:w-auto min-w-[300px]">
                <div className="flex items-center justify-between gap-3 mb-2 border-b border-white/10 pb-2">
                    <div className="flex items-center gap-3">
                      <div className="bg-yellow-500 p-1.5 rounded-full text-slate-950"><UserCircle size={18}/></div>
                      <div>
                        <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Nomor Induk Karyawan</p>
                        <p className="font-black text-xs md:text-sm text-slate-100">{user.nik || '-'}</p>
                      </div>
                    </div>
                    <span className="text-[9px] bg-amber-500/20 text-amber-300 border border-amber-400/30 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">
                      Periode {myKpi.periode}
                    </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs mb-3 pb-3 border-b border-white/10">
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Divisi</p>
                      <p className="font-bold text-yellow-400 truncate">{user.division || user.role}</p>
                    </div>
                    <div>
                      <p className="text-[9px] text-slate-400 uppercase font-bold">Jabatan</p>
                      <p className="font-bold text-white truncate">{user.position || user.role}</p>
                    </div>
                </div>

                {/* HIGHLIGHT TOTAL KPI & RINCIAN KECIL */}
                <div className="bg-slate-900/80 border border-white/10 rounded-xl p-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-[9px] text-amber-400 uppercase font-black tracking-widest">Total Perolehan KPI</p>
                      <p className={`text-2xl md:text-3xl font-black leading-none mt-1 ${myKpi.totalKpi >= 90 ? 'text-emerald-400' : myKpi.totalKpi >= 70 ? 'text-amber-400' : 'text-rose-400'}`}>
                        {myKpi.totalKpi}
                      </p>
                    </div>
                    <div className="text-right space-y-1 border-l border-white/10 pl-4">
                      <p className="text-[10px] text-slate-300 font-bold">
                        KPI Task: <span className="text-indigo-400 font-black">{myKpi.hasTask ? myKpi.kpiTask : '0 (N/A)'}</span>
                      </p>
                      <p className="text-[10px] text-slate-300 font-bold">
                        KPI Absen: <span className="text-teal-400 font-black">{myKpi.hasAbsen ? myKpi.kpiAbsen : '0 (N/A)'}</span>
                      </p>
                    </div>
                </div>
            </div>
           </div>
        </div>

        {/* PENGUMUMAN */}
        {(announcements.length > 0 || canManageInfo) && (
          <div className="mb-8">
            <div className="flex justify-between items-center mb-3 px-2">
               <h3 className="font-black text-slate-800 text-sm md:text-lg flex items-center gap-2">
                 <Bell size={18} className="text-amber-500" /> Pengumuman
               </h3>
               {canManageInfo && (
                 <button onClick={() => setIsInfoModalOpen(true)} className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm transition-all">
                   <PlusCircle size={14} /> Tambah Info
                 </button>
               )}
            </div>

            {announcements.length > 0 ? (
              <div className="space-y-3">
                {announcements.map((info) => (
                  <div key={info.id} className={`bg-white border-y border-r p-4 md:p-5 rounded-r-2xl shadow-sm relative group transition-all hover:shadow-md border-l-4 ${info.is_urgent ? 'border-l-red-500 bg-red-50/10' : 'border-l-amber-500'}`}>
                    
                    {/* Blip Merah Animasi Jika Penting */}
                    {info.is_urgent && (
                       <span className="absolute top-4 right-12 flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                       </span>
                    )}

                    {(user.role === 'admin' || (user.can_manage_portal_info && info.author_id === user.id)) && (
                      <button onClick={() => deleteInfo(info.id)} className="absolute top-4 right-4 text-slate-300 hover:text-red-500 transition-colors" title="Hapus Informasi">
                        <Trash2 size={16} />
                      </button>
                    )}
                    
                    <div className="pr-12">
                      <h4 className="font-bold text-slate-900 text-sm md:text-base mb-1">
                        {info.is_urgent && <span className="text-red-600 mr-2 uppercase tracking-widest text-[10px] bg-red-100 px-2 py-0.5 rounded">Penting</span>}
                        {info.title}
                      </h4>
                      <p className="text-slate-600 text-xs md:text-sm whitespace-pre-wrap leading-relaxed">{info.content}</p>
                    </div>

                    {info.attachment_url && (
                      <div className="mt-3 pt-3 border-t border-slate-100">
                        <a href={info.attachment_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] md:text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 py-1.5 px-3 rounded-lg transition-colors">
                          <Paperclip size={12} /> Buka Lampiran
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center p-6 border border-dashed border-slate-200 rounded-2xl bg-white/50 text-slate-400 text-xs font-medium">
                Belum ada pengumuman tertulis.
              </div>
            )}
          </div>
        )}

        {/* BANNER SLIDESHOW */}
        {(banners.length > 0 || canManageInfo) && (
          <div className="mb-10 relative">
            <div className="flex justify-between items-center mb-3 px-2">
               <h3 className="font-black text-slate-800 text-sm md:text-lg">Banner Informasi Event</h3>
               {canManageInfo && (
                 <label className="flex items-center gap-2 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shadow-sm transition-all">
                    {isUploading ? <RefreshCw size={14} className="animate-spin" /> : <ImagePlus size={14} />}
                    {isUploading ? 'Proses...' : 'Upload Banner'}
                    <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" disabled={isUploading} />
                 </label>
               )}
            </div>
            {banners.length > 0 ? (
              <div className="relative w-full h-auto bg-slate-100/50 rounded-3xl overflow-hidden shadow-md border border-slate-200 group flex items-center justify-center">
                <img src={banners[currentSlide].url} alt="Banner Internal" className="w-full h-auto object-contain transition-all duration-500 ease-in-out"/>
                {canManageInfo && (
                   <button onClick={() => deleteBanner(banners[currentSlide].name)} className="absolute top-4 right-4 bg-red-600/90 hover:bg-red-700 text-white p-2 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-all z-10" title="Hapus Banner Ini">
                     <Trash2 size={16} />
                   </button>
                )}
                {banners.length > 1 && (
                  <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5 z-10 bg-gradient-to-t from-black/20 to-transparent pt-4 pb-2">
                    {banners.map((_, idx) => (
                      <div key={idx} onClick={() => setCurrentSlide(idx)} className={`h-1.5 rounded-full cursor-pointer transition-all duration-300 ${idx === currentSlide ? 'bg-amber-400 w-6' : 'bg-white/60 w-1.5 hover:bg-white'}`}/>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="w-full h-[140px] border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-slate-400 bg-white p-4 text-center">
                 <p className="font-bold text-xs">Belum ada papan pengumuman digital yang diunggah.</p>
              </div>
            )}
          </div>
        )}

        <h3 className="font-black text-slate-800 text-sm md:text-lg mb-4 px-2">Menu Layanan</h3>
        
        <div className={`grid grid-cols-1 md:grid-cols-2 gap-6`}>
          
          {/* MENU TASK MANAGEMENT */}
          {(user?.can_access_task !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => navigate('/TaskManagement')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-slate-950 text-amber-400 rounded-2xl flex items-center justify-center shadow-sm">
                <ClipboardList size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'task', 'Task Management')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.task ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                title={menuNotifPrefs.task ? "Matikan Notifikasi Task" : "Nyalakan Notifikasi Task"}
              >
                {menuNotifPrefs.task ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.task ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
              Task Management
              {unreadTaskCount > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                  {unreadTaskCount} Baru
                </span>
              )}
            </h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola dan pantau seluruh laporan target kinerja divisi operasional harian.</p>
            <span className="font-bold text-xs text-amber-600 group-hover:underline mt-auto">Buka Dashboard &rarr;</span>
          </div>
          )}

          {/* MENU COMMUNICATION / INTERNAL MAIL */}
          {(user?.can_access_mail !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => navigate('/communication')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-indigo-500 hover:shadow-xl hover:shadow-indigo-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-indigo-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                <Mail size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'mail', 'Pesan Internal')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.mail ? 'bg-indigo-50 text-indigo-600 border-indigo-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
              >
                {menuNotifPrefs.mail ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.mail ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
              Pesan Internal (Mail)
              {unreadMailCount > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                  {unreadMailCount} Pesan
                </span>
              )}
            </h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kirim instruksi, koordinasi dengan divisi lain, dan tautkan langsung laporan tugas Anda ke dalam pesan.</p>
            <span className="font-bold text-xs text-indigo-600 group-hover:underline mt-auto">Buka Kotak Masuk &rarr;</span>
          </div>
          )}

          {/* MENU SLIP GAJI */}
          {(user?.can_access_payslip !== false || user?.role === 'admin' || user?.role === 'direksi') && (
          <div onClick={() => setShowMyPayslipsModal(true)} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-blue-500 hover:shadow-xl hover:shadow-blue-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="w-12 h-12 bg-blue-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                <FileText size={24} strokeWidth={2.5} />
              </div>
              <button 
                onClick={(e) => handleToggleMenuNotif(e, 'payslip', 'Slip Gaji')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.payslip ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
              >
                {menuNotifPrefs.payslip ? <Bell size={12} /> : <BellOff size={12} />}
                <span className="hidden md:inline">{menuNotifPrefs.payslip ? 'Notif Aktif' : 'Notif Mati'}</span>
              </button>
            </div>
            <h3 className="text-lg font-black text-slate-900 mb-1">Slip Gaji Saya</h3>
            <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Lihat dan unduh riwayat slip gaji bulanan Anda yang telah diterbitkan perusahaan.</p>
            <span className="font-bold text-xs text-blue-600 group-hover:underline mt-auto">Buka Slip Gaji &rarr;</span>
          </div>
          )}

          {/* MENU FINANCE */}
          {(user.can_access_finance || user.role === 'admin' || user.role === 'direksi') && (
            <div onClick={() => navigate('/finance')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-emerald-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                  <CreditCard size={24} strokeWidth={2.5} />
                </div>
                <button 
                  onClick={(e) => handleToggleMenuNotif(e, 'finance', 'Finance')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.finance ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                >
                  {menuNotifPrefs.finance ? <Bell size={12} /> : <BellOff size={12} />}
                  <span className="hidden md:inline">{menuNotifPrefs.finance ? 'Notif Aktif' : 'Notif Mati'}</span>
                </button>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1">Modul Finance</h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola arus kas, penggajian (payroll), tagihan klien, dan validasi reimbursement.</p>
              <span className="font-bold text-xs text-emerald-600 group-hover:underline mt-auto">Buka Keuangan &rarr;</span>
            </div>
          )}

          {/* MENU HRD */}
          {canAccessRecruitment() && (
            <div onClick={() => navigate('/recruitment-admin')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-amber-500 hover:shadow-xl hover:shadow-amber-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-yellow-500 text-slate-950 rounded-2xl flex items-center justify-center shadow-sm">
                  <Users size={24} strokeWidth={2.5} />
                </div>
                <button 
                  onClick={(e) => handleToggleMenuNotif(e, 'hrd', 'HRD')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all z-10 border ${menuNotifPrefs.hrd ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-200 hover:bg-slate-100'}`}
                >
                  {menuNotifPrefs.hrd ? <Bell size={12} /> : <BellOff size={12} />}
                  <span className="hidden md:inline">{menuNotifPrefs.hrd ? 'Notif Aktif' : 'Notif Mati'}</span>
                </button>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1 flex items-center gap-2">
                Menu HRD
                {unreadHrdCount > 0 && (
                  <span className="bg-red-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full animate-pulse shadow-sm">
                    {unreadHrdCount} Baru
                  </span>
                )}
              </h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Database screening pelamar, kuesioner fisik, uji kompetensi, dan plotting penempatan.</p>
              <span className="font-bold text-xs text-amber-600 group-hover:underline mt-auto">Masuk Modul HRD &rarr;</span>
            </div>
          )}

          {/* MENU PARKIR */}
          {(user.pkr_access_menu || user.role === 'admin' || user.role === 'direksi') && (
            <div onClick={() => navigate('/parking')} className="group bg-white border border-slate-200 p-6 md:p-8 rounded-[2rem] hover:border-purple-500 hover:shadow-xl hover:shadow-purple-500/5 transition-all cursor-pointer relative overflow-hidden flex flex-col">
              <div className="flex justify-between items-start mb-6">
                <div className="w-12 h-12 bg-purple-500 text-white rounded-2xl flex items-center justify-center shadow-sm">
                  <Car size={24} strokeWidth={2.5} />
                </div>
              </div>
              <h3 className="text-lg font-black text-slate-900 mb-1">Modul Parkir</h3>
              <p className="text-slate-500 text-xs md:text-sm leading-relaxed mb-6 flex-1">Kelola laporan harian, pantau grafik income per shift dan bulanan secara realtime.</p>
              <span className="font-bold text-xs text-purple-600 group-hover:underline mt-auto">Buka Dashboard Parkir &rarr;</span>
            </div>
          )}

        </div>
      </main>

      {/* MODAL SETTINGS & AKSES */}
      {isSettingsModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className={`bg-white border border-slate-200 w-full rounded-[2rem] md:rounded-[2.5rem] flex flex-col shadow-2xl overflow-hidden transition-all duration-300 ${
            activeSettingsTab === 'access'
              ? 'max-w-2xl md:max-w-[96vw] max-h-[88vh] md:h-[92vh] md:max-h-[92vh]'
              : 'max-w-2xl max-h-[85vh]'
          }`}>
            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-lg font-black text-slate-900 tracking-tight">PENGATURAN KONTROL PORTAL</h3>
                <p className="text-xs text-slate-500">Kelola akun pribadi Anda dan hak keamanan sistem</p>
              </div>
              <button onClick={() => setIsSettingsModalOpen(false)} className="p-2 text-slate-400 hover:bg-slate-200 rounded-full transition-colors"><X size={20}/></button>
            </div>

            <div className="flex border-b border-slate-100 px-6 bg-slate-50/50 overflow-x-auto custom-scrollbar">
              <button onClick={() => setActiveSettingsTab('profile')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'profile' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                Keamanan Akun
              </button>
              {(user?.role === 'admin' || user?.can_manage_hrd_users === true) && (
                <button onClick={() => setActiveSettingsTab('access')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'access' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                  Kelola Akses
                </button>
              )}
              {/* {user?.role === 'admin' && (
                <button onClick={() => setActiveSettingsTab('markets')} className={`py-3 px-4 whitespace-nowrap text-xs font-black tracking-wider uppercase border-b-2 transition-all ${activeSettingsTab === 'markets' ? 'border-slate-950 text-slate-950' : 'border-transparent text-slate-400'}`}>
                  Daftar Pasar
                </button>
              )} */}
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 pb-8 bg-white custom-scrollbar">
              {activeSettingsTab === 'profile' && (
                <form onSubmit={handleUpdatePassword} className="space-y-4 max-w-md mx-auto py-2">
                  <div className="text-center mb-6"><p className="text-xs text-slate-500 font-medium">Demi keamanan, ganti kata sandi Anda secara berkala secara rahasia.</p></div>
                  {passwordError && <div className="p-3 bg-red-50 text-red-600 rounded-xl border border-red-200 font-bold text-xs text-center">{passwordError}</div>}
                  {passwordSuccess && <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-200 font-bold text-xs text-center">{passwordSuccess}</div>}
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kata Sandi Saat Ini</label>
                    <input required type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Masukkan password sekarang" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <div className="border-t border-slate-100 pt-3">
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Kata Sandi Baru</label>
                    <input required type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="Minimal 6 karakter" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Ulangi Kata Sandi Baru</label>
                    <input required type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="Ketik ulang password baru" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-4 focus:outline-none focus:border-amber-500 text-sm font-bold"/>
                  </div>
                  <button type="submit" disabled={isUpdatingPassword} className="w-full mt-4 bg-slate-950 text-white font-bold py-3 rounded-xl shadow-md hover:bg-slate-800 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-2">
                     <KeyRound size={14}/> {isUpdatingPassword ? 'Menyimpan...' : 'Perbarui Kata Sandi Saya'}
                  </button>
                </form>
              )}

              {/* TAB ADMIN: DAFTAR PASAR */}
              {activeSettingsTab === 'markets' && user?.role === 'admin' && (
                <div className="space-y-4 max-w-md mx-auto py-2">
                   <div className="text-center mb-6">
                     <div className="w-12 h-12 bg-purple-100 text-purple-600 rounded-full flex items-center justify-center mx-auto mb-3"><Store size={24}/></div>
                     <h4 className="font-black text-slate-900 text-sm">Input Dropdown Pasar</h4>
                     <p className="text-xs text-slate-500 mt-1">Tambahkan opsi daftar nama pasar yang bisa dipilih oleh PIC saat melakukan perhitungan parkir.</p>
                   </div>
                   
                   <form onSubmit={handleAddMarket} className="flex gap-2 relative">
                      <input required type="text" value={newMarketName} onChange={e => setNewMarketName(e.target.value)} placeholder="Ketik Nama Pasar Baru..." className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 focus:outline-none focus:border-purple-500 text-sm shadow-sm"/>
                      <button type="submit" className="bg-purple-600 text-white px-5 rounded-xl font-bold text-xs uppercase tracking-wider hover:bg-purple-700 transition shadow-md whitespace-nowrap">Tambah</button>
                   </form>

                   <div className="mt-6">
                      <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-100 pb-2">Daftar Pasar Aktif</h5>
                      <div className="space-y-2">
                        {marketList.length === 0 && <p className="text-xs text-slate-400 text-center py-4">Belum ada pasar yang ditambahkan.</p>}
                        {marketList.map((m) => (
                            <div key={m.id || m.name} className="flex justify-between items-center p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-colors">
                                <span className="font-bold text-sm text-slate-800">{m.name}</span>
                                <button onClick={() => deleteMarket(m.id)} className="text-slate-300 hover:text-red-500 transition-colors p-1" title="Hapus"><Trash2 size={16}/></button>
                            </div>
                        ))}
                      </div>
                   </div>
                </div>
              )}

              {activeSettingsTab === 'access' && (user?.role === 'admin' || user?.can_manage_hrd_users === true) && (() => {
                const divisionOptions = [...new Set(allUsers.map(u => u.division).filter(Boolean))].sort();
                const filteredAccessUsers = allUsers.filter(u => {
                  const q = search.trim().toLowerCase();
                  const matchText = !q ||
                    (u.name || '').toLowerCase().includes(q) ||
                    (u.nik || '').toLowerCase().includes(q) ||
                    (u.division || '').toLowerCase().includes(q);
                  const matchDiv = !accessDivFilter || u.division === accessDivFilter;
                  return matchText && matchDiv;
                });

                const activeUser =
                  filteredAccessUsers.find(u => String(u.id) === String(selectedAccessUserId)) ||
                  allUsers.find(u => String(u.id) === String(selectedAccessUserId)) ||
                  filteredAccessUsers[0] ||
                  null;

                const isPermChecked = (targetU, item) =>
                  item.defaultTrue ? targetU[item.key] !== false : Boolean(targetU[item.key]);

                const accentStyles = {
                  slate: { border: 'border-slate-200', header: 'bg-slate-900 text-white', badge: 'bg-white/15 text-white', check: 'accent-slate-900' },
                  blue: { border: 'border-blue-200', header: 'bg-blue-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-blue-600' },
                  amber: { border: 'border-amber-200', header: 'bg-amber-500 text-slate-950', badge: 'bg-slate-950/15 text-slate-950', check: 'accent-amber-600' },
                  emerald: { border: 'border-emerald-200', header: 'bg-emerald-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-emerald-600' },
                  purple: { border: 'border-purple-200', header: 'bg-purple-600 text-white', badge: 'bg-white/20 text-white', check: 'accent-purple-600' }
                };

                return (
                  <div className="h-full">
                    {/* ========================================================= */}
                    {/* 1. TAMPILAN KHUSUS LAPTOP / DESKTOP (1 HALAMAN PENUH)     */}
                    {/* ========================================================= */}
                    <div className="hidden md:grid md:grid-cols-12 gap-5 h-full min-h-[68vh]">
                      {/* PANEL KIRI: DAFTAR KARYAWAN */}
                      <div className="col-span-3 border border-slate-200 rounded-2xl bg-slate-50/70 flex flex-col overflow-hidden">
                        <div className="p-3.5 bg-white border-b border-slate-200 space-y-2.5 shrink-0">
                          <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14}/>
                            <input
                              type="text"
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                              placeholder="Cari nama / NIK..."
                              className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-9 pr-3 focus:outline-none focus:border-amber-500 text-xs font-bold"
                            />
                          </div>
                          <select
                            value={accessDivFilter}
                            onChange={(e) => setAccessDivFilter(e.target.value)}
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:border-amber-500 cursor-pointer"
                          >
                            <option value="">Semua Divisi ({allUsers.length} Akun)</option>
                            {divisionOptions.map(div => <option key={div} value={div}>{div}</option>)}
                          </select>
                        </div>

                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1.5">
                          {filteredAccessUsers.length === 0 ? (
                            <p className="text-center py-8 text-xs font-bold text-slate-400">Karyawan tidak ditemukan.</p>
                          ) : (
                            filteredAccessUsers.map(u => {
                              const isSelected = activeUser && String(activeUser.id) === String(u.id);
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => setSelectedAccessUserId(u.id)}
                                  className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                                    isSelected
                                      ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                                      : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400 hover:bg-amber-50/30'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="font-black text-xs truncate">{u.name}</p>
                                    <p className={`text-[9px] font-bold uppercase tracking-wider truncate mt-0.5 ${isSelected ? 'text-amber-300' : 'text-slate-400'}`}>
                                      {u.role} • {u.division || 'Umum'}
                                    </p>
                                    <p className={`text-[9px] font-semibold truncate ${isSelected ? 'text-slate-300' : 'text-slate-400'}`}>
                                      NIK: {u.nik || '-'}
                                    </p>
                                  </div>
                                  {isSelected && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>}
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>

                      {/* PANEL KANAN: MATRIKS SEMUA MENU & SUB-MENU DALAM 1 HALAMAN */}
                      <div className="col-span-9 flex flex-col overflow-hidden">
                        {!activeUser ? (
                          <div className="flex-1 flex items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 text-sm font-bold">
                            Pilih karyawan di sebelah kiri untuk mengatur hak aksesnya.
                          </div>
                        ) : (
                          <>
                            {/* HEADER KARYAWAN TERPILIH */}
                            <div className="bg-slate-950 text-white px-5 py-3.5 rounded-2xl mb-4 flex items-center justify-between gap-4 shrink-0">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2.5">
                                  <h4 className="font-black text-base truncate">{activeUser.name}</h4>
                                  <span className="bg-amber-400 text-slate-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-md">
                                    {activeUser.role}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-400 font-semibold mt-0.5">
                                  NIK: {activeUser.nik || '-'} • Divisi: {activeUser.division || 'Umum'} • Jabatan: {activeUser.position || '-'}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {savingAccessUserId === activeUser.id ? (
                                  <span className="text-[10px] font-black text-amber-300 bg-white/10 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                                    <RefreshCw size={12} className="animate-spin"/> Menyimpan...
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-black text-emerald-400 bg-emerald-500/15 border border-emerald-400/30 px-3 py-1.5 rounded-xl">
                                    Otomatis Tersimpan
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* GRID 1 HALAMAN: SEMUA 5 MODUL & SUB-MENU */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar pr-1">
                              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3.5 pb-4">
                                {ACCESS_MODULES.map(mod => {
                                  const st = accentStyles[mod.accent];
                                  const checkedCount = mod.items.filter(it => isPermChecked(activeUser, it)).length;
                                  const allChecked = checkedCount === mod.items.length;

                                  return (
                                    <div key={mod.id} className={`border ${st.border} rounded-2xl overflow-hidden bg-white shadow-xs flex flex-col`}>
                                      <div className={`${st.header} px-3.5 py-2.5 flex items-center justify-between gap-2`}>
                                        <div className="min-w-0">
                                          <p className="font-black text-[11px] uppercase tracking-wider truncate">{mod.title}</p>
                                          <span className="text-[9px] opacity-85 font-bold">{checkedCount}/{mod.items.length} Aktif</span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const payload = {};
                                            mod.items.forEach(it => { payload[it.key] = !allChecked; });
                                            updateBulkPermissions(activeUser.id, payload);
                                          }}
                                          className={`${st.badge} px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider hover:opacity-80 transition shrink-0 cursor-pointer`}
                                        >
                                          {allChecked ? 'Matikan Semua' : 'Pilih Semua'}
                                        </button>
                                      </div>

                                      <div className="p-2.5 space-y-1.5 flex-1 bg-slate-50/40">
                                        {mod.items.map(item => {
                                          const checked = isPermChecked(activeUser, item);
                                          return (
                                            <label
                                              key={item.key}
                                              className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border cursor-pointer transition-all ${
                                                checked
                                                  ? 'bg-white border-slate-300 shadow-2xs'
                                                  : 'bg-slate-50/60 border-transparent hover:bg-white hover:border-slate-200'
                                              }`}
                                            >
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => updatePermission(activeUser.id, item.key, e.target.checked)}
                                                className={`w-3.5 h-3.5 rounded shrink-0 cursor-pointer ${st.check}`}
                                              />
                                              <span className={`text-[11px] leading-tight ${checked ? 'font-bold text-slate-900' : 'font-medium text-slate-500'}`}>
                                                {item.label}
                                              </span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    {/* ========================================================= */}
                    {/* 2. TAMPILAN KHUSUS HP / MOBILE (TETAP SAMA SEPERTI AWAL)  */}
                    {/* ========================================================= */}
                    <div className="md:hidden space-y-4">
                      <div className="relative mb-4">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16}/>
                        <input
                          type="text"
                          value={search}
                          placeholder="Ketik nama karyawan untuk mencari..."
                          onChange={(e) => setSearch(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 focus:outline-none focus:border-amber-500 text-xs"
                        />
                      </div>
                      <div className="space-y-3">
                        {filteredAccessUsers.map(u => (
                          <div key={u.id} className="flex flex-col p-4 bg-slate-50 rounded-2xl border border-slate-200 gap-3">
                            <div>
                              <p className="font-black text-xs text-slate-900">{u.name}</p>
                              <p className="text-[9px] font-black text-slate-500 uppercase tracking-wider">{u.role} • {u.division || 'Umum'} • NIK: {u.nik || '-'}</p>
                            </div>
                            <div className="space-y-3">
                              {ACCESS_MODULES.map(mod => (
                                <div key={mod.id} className="pt-2 border-t border-slate-200 first:border-t-0 first:pt-0">
                                  <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1.5">{mod.title}</p>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    {mod.items.map(item => (
                                      <label key={item.key} className="flex items-center gap-2 cursor-pointer bg-white px-2 py-1.5 rounded-lg border border-slate-200">
                                        <input
                                          type="checkbox"
                                          checked={isPermChecked(u, item)}
                                          onChange={(e) => updatePermission(u.id, item.key, e.target.checked)}
                                          className="w-3.5 h-3.5 rounded shrink-0"
                                        />
                                        <span className="text-[10px] font-bold text-slate-700 leading-tight">{item.label}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        {filteredAccessUsers.length === 0 && (
                          <div className="text-center py-6 text-slate-400 text-xs">Karyawan tidak ditemukan.</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL HITUNG PARKIR PASAR */}
      {isMarketModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-2xl max-h-[95vh] md:max-h-[90vh] rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-purple-600 text-white shrink-0">
              <h3 className="font-black text-sm tracking-tight uppercase flex items-center gap-2">
                 <Car size={18} /> Kalkulator Parkir Pasar
              </h3>
              <button onClick={() => setIsMarketModalOpen(false)} className="text-purple-200 hover:text-white transition-colors"><X size={20}/></button>
            </div>
            
            <div className="p-4 md:p-6 space-y-5 md:space-y-6 overflow-y-auto custom-scrollbar flex-1">
              
              {/* Dropdown Pilihan Pasar */}
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Pilih Lokasi Pasar</label>
                <select 
                  value={selectedMarket} 
                  onChange={e => setSelectedMarket(e.target.value)} 
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm font-bold focus:outline-none focus:border-purple-500 appearance-none shadow-sm"
                >
                  <option value="" disabled>-- Pilih Area Pasar --</option>
                  {marketList.map((m) => (
                    <option key={m.id || m.name} value={m.name}>{m.name}</option>
                  ))}
                </select>
                {user.role === 'admin' && (
                  <p className="text-[9px] text-slate-400 mt-1.5">*Admin: Anda dapat menambah daftar pasar di menu Settings &gt; Daftar Pasar.</p>
                )}
              </div>

                            {/* Tombol Besar Counter */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
                
                {/* Blok Motor */}
                <div className="bg-white border-2 border-slate-100 rounded-3xl p-4 md:p-5 shadow-sm">
                  <h4 className="font-black text-slate-800 mb-4 uppercase tracking-widest text-sm border-b border-slate-100 pb-3 text-center">🏍️ MOTOR</h4>
                  <div className="flex flex-col gap-3">
                     <div className="flex flex-col md:flex-row md:items-center bg-emerald-50/50 p-3 md:p-2.5 rounded-2xl border border-emerald-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-emerald-700 uppercase tracking-widest leading-tight block">IN (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorIn(Math.max(0, motorIn - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorIn}</span>
                          <button onClick={() => setMotorIn(motorIn + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-rose-50/50 p-3 md:p-2.5 rounded-2xl border border-rose-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-rose-700 uppercase tracking-widest leading-tight block">OUT (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorOut(Math.max(0, motorOut - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorOut}</span>
                          <button onClick={() => setMotorOut(motorOut + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="h-px bg-slate-100 my-1 md:my-0"></div>
                     <div className="flex flex-col md:flex-row md:items-center bg-amber-50/50 p-3 md:p-2.5 rounded-2xl border border-amber-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-amber-700 uppercase tracking-widest leading-tight block">IN (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorInNoTicket(Math.max(0, motorInNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorInNoTicket}</span>
                          <button onClick={() => setMotorInNoTicket(motorInNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-orange-50/50 p-3 md:p-2.5 rounded-2xl border border-orange-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-orange-700 uppercase tracking-widest leading-tight block">OUT (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMotorOutNoTicket(Math.max(0, motorOutNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{motorOutNoTicket}</span>
                          <button onClick={() => setMotorOutNoTicket(motorOutNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                  </div>
                </div>
                
                {/* Blok Mobil */}
                <div className="bg-white border-2 border-slate-100 rounded-3xl p-4 md:p-5 shadow-sm">
                  <h4 className="font-black text-slate-800 mb-4 uppercase tracking-widest text-sm border-b border-slate-100 pb-3 text-center">🚗 MOBIL</h4>
                  <div className="flex flex-col gap-3">
                     <div className="flex flex-col md:flex-row md:items-center bg-emerald-50/50 p-3 md:p-2.5 rounded-2xl border border-emerald-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-emerald-700 uppercase tracking-widest leading-tight block">IN (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilIn(Math.max(0, mobilIn - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilIn}</span>
                          <button onClick={() => setMobilIn(mobilIn + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-rose-50/50 p-3 md:p-2.5 rounded-2xl border border-rose-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-rose-700 uppercase tracking-widest leading-tight block">OUT (Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilOut(Math.max(0, mobilOut - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilOut}</span>
                          <button onClick={() => setMobilOut(mobilOut + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="h-px bg-slate-100 my-1 md:my-0"></div>
                     <div className="flex flex-col md:flex-row md:items-center bg-amber-50/50 p-3 md:p-2.5 rounded-2xl border border-amber-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-amber-700 uppercase tracking-widest leading-tight block">IN (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilInNoTicket(Math.max(0, mobilInNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilInNoTicket}</span>
                          <button onClick={() => setMobilInNoTicket(mobilInNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                     <div className="flex flex-col md:flex-row md:items-center bg-orange-50/50 p-3 md:p-2.5 rounded-2xl border border-orange-100 gap-2 md:gap-0">
                        <div className="w-full md:w-28 shrink-0 text-center md:text-left">
                           <span className="text-[11px] md:text-[10px] font-black text-orange-700 uppercase tracking-widest leading-tight block">OUT (Non Karcis)</span>
                        </div>
                        <div className="flex items-center flex-1 gap-2 md:gap-2 w-full">
                          <button onClick={() => setMobilOutNoTicket(Math.max(0, mobilOutNoTicket - 1))} className="flex-1 h-14 md:h-10 bg-white border-2 border-red-100 text-red-500 rounded-xl text-3xl md:text-xl font-black active:bg-red-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">-</button>
                          <span className="w-16 md:w-14 text-3xl md:text-2xl font-black text-slate-900 text-center tabular-nums">{mobilOutNoTicket}</span>
                          <button onClick={() => setMobilOutNoTicket(mobilOutNoTicket + 1)} className="flex-1 h-14 md:h-10 bg-white border-2 border-emerald-100 text-emerald-500 rounded-xl text-3xl md:text-xl font-black active:bg-emerald-100 active:scale-95 transition-all shadow-sm select-none touch-manipulation">+</button>
                        </div>
                     </div>
                  </div>
                </div>

              </div>

              {/* Area Keterangan & Save */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Keterangan Tambahan PIC</label>
                  <textarea 
                    rows="2" 
                    value={marketNote} 
                    onChange={e => setMarketNote(e.target.value)} 
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-purple-500" 
                    placeholder="Tuliskan catatan kondisi lapangan (cuaca, kendala, dll)..." 
                  />
                </div>
                
                <button 
                  onClick={handleSaveMarketCount} 
                  className="w-full bg-purple-600 text-white font-black py-4 rounded-xl hover:bg-purple-700 transition-all text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30"
                >
                  <FileText size={18} /> Simpan Data & Export Excel
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH INFORMASI (KHUSUS ADMIN) */}
      {isInfoModalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-black text-slate-900 text-sm tracking-tight uppercase">Buat Pengumuman Baru</h3>
              <button onClick={() => setIsInfoModalOpen(false)} className="text-slate-400 hover:text-slate-800"><X size={20}/></button>
            </div>
            <form onSubmit={handleAddInfo} className="p-6 space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Judul Informasi</label>
                <input required type="text" value={infoForm.title} onChange={e => setInfoForm({...infoForm, title: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm focus:outline-none focus:border-amber-500" placeholder="Contoh: Jadwal Maintenance Server" />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Isi Pesan</label>
                <textarea required rows="4" value={infoForm.content} onChange={e => setInfoForm({...infoForm, content: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-sm focus:outline-none focus:border-amber-500" placeholder="Tuliskan detail informasi..." />
              </div>
              <div>
                <label className="block text-[10px] font-black text-slate-500 uppercase mb-1.5">Lampiran File / Gambar (Opsional)</label>
                <input type="file" onChange={e => setInfoForm({...infoForm, file: e.target.files[0]})} className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-amber-50 file:text-amber-700 hover:file:bg-amber-100 cursor-pointer" />
              </div>
              <label className="flex items-center gap-2 cursor-pointer bg-red-50 hover:bg-red-100 px-4 py-3 rounded-xl border border-red-200 transition-colors mt-2">
                <input type="checkbox" checked={infoForm.is_urgent} onChange={e => setInfoForm({...infoForm, is_urgent: e.target.checked})} className="w-4 h-4 text-red-600 focus:ring-red-500 rounded border-red-300 cursor-pointer"/>
                <span className="text-xs font-black text-red-700 uppercase tracking-widest">Tandai Pengumuman Penting (Pop-up Wajib Baca)</span>
              </label>
              <div className="pt-2">
                <button type="submit" disabled={isSubmittingInfo} className="w-full bg-slate-950 text-white font-bold py-3 rounded-xl hover:bg-slate-800 transition-all text-xs uppercase tracking-wider">
                  {isSubmittingInfo ? 'Memproses...' : 'Publikasikan Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL PENGUMUMAN PENTING (URGENT) --- */}
      {urgentPopupData && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md">
          <div className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl p-6 text-center animate-fade-in-up border-2 border-red-500 relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-2 bg-red-500 animate-pulse"></div>
            <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner">
              <ShieldAlert size={32} />
            </div>
            <h2 className="font-black text-slate-900 text-xl mb-1 uppercase tracking-tight">PENGUMUMAN PENTING</h2>
            <h3 className="font-bold text-red-600 text-sm mb-4">{urgentPopupData.title}</h3>
            
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-left max-h-48 overflow-y-auto custom-scrollbar mb-6">
               <p className="text-slate-700 text-xs md:text-sm whitespace-pre-wrap leading-relaxed">{urgentPopupData.content}</p>
            </div>

            <button 
              disabled={urgentCountdown > 0}
              onClick={() => {
                 // Simpan status di session storage agar tidak pop-up berulang kali
                 sessionStorage.setItem(`read_urgent_${urgentPopupData.id}`, 'true');
                 setUrgentPopupData(null);
              }} 
              className={`w-full font-black py-4 rounded-xl transition-all flex items-center justify-center gap-2 ${urgentCountdown > 0 ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-red-600 hover:bg-red-700 text-white shadow-[0_8px_20px_rgba(220,38,38,0.3)] transform hover:-translate-y-1'}`}
            >
              {urgentCountdown > 0 ? `Mohon baca instruksi... (${urgentCountdown}s)` : 'Saya Sudah Membaca & Mengerti'}
            </button>
          </div>
        </div>
      )}

      {/* --- MODAL PUSH NOTIFICATION --- */}
      {showNotifPrompt && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/90 backdrop-blur-md">
          <div className="bg-white w-full max-w-sm rounded-[2rem] shadow-2xl p-6 text-center animate-fade-in-up border border-slate-200">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce shadow-inner">
              <Bell size={32} />
            </div>
            <h3 className="font-black text-slate-900 text-xl mb-2">Akses Notifikasi Wajib</h3>
            <p className="text-sm text-slate-500 mb-6 font-medium">Sistem mewajibkan Anda mengaktifkan notifikasi agar tidak tertinggal instruksi tugas dan update operasional dari perusahaan.</p>
            
            {Notification.permission === "denied" ? (
               <div className="p-4 bg-red-50 text-red-600 rounded-xl text-xs font-bold mb-4 border border-red-200 text-left">
                 <span className="block font-black uppercase tracking-widest mb-1 text-center">Akses Terblokir 🔒</span>
                 Anda telah memblokir notifikasi sebelumnya. Silakan klik ikon <b>Gembok/Pengaturan</b> di samping kiri URL browser Anda (di bagian atas layar), lalu ubah izin Notifikasi menjadi <b>"Allow / Izinkan"</b>.
               </div>
            ) : (
               <div className="space-y-3">
                 <button onClick={handleAllowNotification} className="w-full bg-blue-600 hover:bg-blue-700 text-white font-black py-4 rounded-xl shadow-[0_8px_20px_rgba(37,99,235,0.3)] transition-all flex items-center justify-center gap-2 transform hover:-translate-y-1">
                   <Bell size={18}/> Aktifkan Sekarang
                 </button>
                 <p className="text-[10px] font-bold text-slate-400 mt-3">* Anda tidak dapat menutup layar ini sebelum izin diberikan.</p>
               </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL DAFTAR SLIP GAJI SAYA */}
      {/* ========================================== */}
      {showMyPayslipsModal && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-blue-600 text-white shrink-0">
              <div>
                <h3 className="font-black text-lg tracking-tight">Riwayat Slip Gaji</h3>
                <p className="text-[10px] text-blue-100 mt-0.5">Hanya menampilkan slip yang sudah disetujui (PAID).</p>
              </div>
              <button onClick={() => setShowMyPayslipsModal(false)} className="text-white hover:bg-white/20 p-2 rounded-full transition"><X size={20}/></button>
            </div>
            
            <div className="p-4 flex-1 overflow-y-auto custom-scrollbar bg-slate-50">
              {myPayslips.length === 0 ? (
                <div className="text-center py-10">
                  <FileText size={48} className="mx-auto text-slate-300 mb-3"/>
                  <p className="text-slate-500 font-bold text-sm">Belum ada slip gaji yang diterbitkan.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {myPayslips.map(slip => (
                    <div key={slip.id} onClick={() => setSelectedPayslip(slip)} className="bg-white border border-slate-200 p-4 rounded-2xl flex justify-between items-center shadow-sm hover:border-blue-500 hover:shadow-md cursor-pointer transition-all">
                       <div>
                         <h4 className="font-black text-slate-800 text-sm">Periode {slip.period_month}</h4>
                         <p className="text-[10px] text-slate-500 font-bold mt-1">THP: <span className="text-emerald-600">{formatRupiah(slip.net_salary)}</span></p>
                       </div>
                       <button className="bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest">Buka</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* MODAL POP-UP DETAIL / CETAK SLIP GAJI */}
      {/* ========================================== */}
      {selectedPayslip && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[300] flex justify-center items-center p-4">
          
          <div className="bg-white w-full max-w-4xl max-h-[95vh] overflow-y-auto rounded-2xl shadow-2xl flex flex-col relative">
            
            {/* Header Aksi (TIDAK AKAN TAMPIL DI PDF) */}
            <div className="sticky top-0 bg-slate-50 border-b border-slate-200 p-4 flex justify-between items-center z-10">
               <h3 className="font-black text-slate-800 flex items-center gap-2">
                 <FileText size={18} className="text-blue-600"/> Pratinjau Slip Gaji
               </h3>
               <div className="flex gap-2">
                  <button 
                     onClick={async () => {
                        // 1. Ambil elemen kertas slip gaji
                        const element = document.getElementById('official-payslip-print');
                        // 2. Load library html2pdf secara dinamis
                        const html2pdf = (await import('html2pdf.js')).default;
                        
                        // 3. Konfigurasi PDF
                        const opt = {
                          margin:       10,
                          filename:     `Slip_Gaji_${selectedPayslip.initial_users?.name}_${selectedPayslip.period_month}.pdf`,
                          image:        { type: 'jpeg', quality: 0.98 },
                          html2canvas:  { scale: 2, useCORS: true }, // scale: 2 agar kualitas gambar tidak pecah
                          jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
                        };
                        
                        // 4. Eksekusi Download
                        html2pdf().from(element).set(opt).save();
                     }} 
                     className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2 rounded-lg font-bold text-sm flex items-center gap-2 shadow-md transition-all"
                  >
                    <FileText size={16}/> Download PDF
                  </button>
                  <button onClick={() => setSelectedPayslip(null)} className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 px-5 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all">
                    <X size={16}/> Tutup
                  </button>
               </div>
            </div>

            {/* KERTAS SLIP GAJI (FORMAT RESMI PERUSAHAAN) */}
            {(() => {
              const rawDetails = Array.isArray(selectedPayslip.custom_details) ? selectedPayslip.custom_details : [];
              const savedMeta = rawDetails.find(c => c && c.type === 'meta') || {};

              const formatNum = (val) => {
                const n = Number(val) || 0;
                return n === 0 ? '-' : n.toLocaleString('id-ID');
              };

              const formatMonthTitle = (ym) => {
                if (!ym || !/^\d{4}-\d{2}$/.test(String(ym).trim())) return ym || '-';
                const [y, m] = String(ym).trim().split('-');
                const bulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
                return `${bulan[Number(m) - 1] || m} ${y}`;
              };

              const baseVal = Number(selectedPayslip?.base_salary) || 0;
              const netVal = Number(selectedPayslip?.net_salary) || 0;

              const uploadedEarnings = rawDetails
                .filter(c => c && c.type === 'earning' && Number(c.amount) > 0)
                .map(e => ({ name: e.name, amount: Number(e.amount) }));

              const earnings = [];
              if (baseVal > 0 || uploadedEarnings.length === 0) {
                earnings.push({ name: 'Basic Salary', amount: baseVal });
              }
              earnings.push(...uploadedEarnings);

              const deductions = rawDetails
                .filter(c => c && c.type === 'deduction' && Number(c.amount) > 0)
                .map(d => ({ name: d.name, amount: Number(d.amount) }));

              const benefits = rawDetails
                .filter(c => c && c.type === 'benefit' && Number(c.amount) > 0)
                .map(b => ({ name: b.name, amount: Number(b.amount) }));

              const totalEarning = earnings.reduce((sum, e) => sum + e.amount, 0);
              const totalDeduction = deductions.reduce((sum, d) => sum + d.amount, 0);
              const totalBenefit = benefits.reduce((sum, b) => sum + b.amount, 0);
              const actualNet = netVal || Math.max(0, totalEarning - totalDeduction);
              const maxRows = Math.max(earnings.length, deductions.length, 1);

              return (
                <div
                  id="official-payslip-print"
                  style={{
                    width: '720px',
                    margin: '0 auto',
                    padding: '16px',
                    backgroundColor: '#ffffff',
                    color: '#000000',
                    fontFamily: 'Arial, Helvetica, sans-serif',
                    boxSizing: 'border-box'
                  }}
                >
                  <div style={{ border: '2px solid #000000', backgroundColor: '#ffffff' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#ebf1de' }}>
                      <tbody>
                        <tr>
                          <td style={{ width: '110px', padding: '12px 16px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                            <img src="/Logo_apps.png" alt="Logo" style={{ width: '54px', height: '54px', objectFit: 'contain', display: 'block' }} />
                          </td>
                          <td style={{ textAlign: 'center', padding: '12px 10px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                            <div style={{ fontSize: '18px', fontWeight: '700', letterSpacing: '0.5px', lineHeight: '1.25' }}>PAY SLIP</div>
                            <div style={{ fontSize: '13.5px', fontWeight: '400', marginTop: '3px', lineHeight: '1.25' }}>PT Satria Wira Sriwijaya</div>
                            <div style={{ fontSize: '12.5px', fontWeight: '700', marginTop: '3px', lineHeight: '1.25' }}>{formatMonthTitle(selectedPayslip.period_month)}</div>
                          </td>
                          <td style={{ width: '110px', borderBottom: '2px solid #000000' }}></td>
                        </tr>
                      </tbody>
                    </table>

                    <div style={{ padding: '14px 18px 18px 18px' }}>
                      <table style={{ borderCollapse: 'collapse', fontSize: '11.5px', lineHeight: '1.45', marginBottom: '12px' }}>
                        <tbody>
                          <tr><td style={{ width: '150px', padding: '1.5px 0' }}>Employee ID</td><td style={{ width: '14px', textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{selectedPayslip.initial_users?.nik || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Employee Name</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{selectedPayslip.initial_users?.name || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Position</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.position || selectedPayslip.initial_users?.position || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>PTKP Status</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.ptkp_status || '-'}</td></tr>
                          <tr><td style={{ padding: '1.5px 0' }}>Join Date</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{savedMeta.join_date || '-'}</td></tr>
                        </tbody>
                      </table>

                      <table style={{ width: '100%', borderCollapse: 'collapse', border: '2px solid #000000', fontSize: '11.5px', tableLayout: 'fixed' }}>
                        <thead>
                          <tr style={{ backgroundColor: '#b8cce4' }}>
                            <th style={{ width: '32%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '1.5px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Earning</th>
                            <th style={{ width: '18%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '2px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Amount</th>
                            <th style={{ width: '32%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderRight: '1.5px solid #000000', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Deductions</th>
                            <th style={{ width: '18%', padding: '6px 8px 8px 8px', textAlign: 'center', fontWeight: '700', borderBottom: '2px solid #000000', verticalAlign: 'middle' }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from({ length: maxRows }).map((_, idx) => {
                            const ear = earnings[idx];
                            const ded = deductions[idx];
                            return (
                              <tr key={idx}>
                                <td style={{ padding: '4px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle', lineHeight: '1.35' }}>{ear ? ear.name : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', lineHeight: '1.35', fontVariantNumeric: 'tabular-nums' }}>{ear ? formatNum(ear.amount) : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle', lineHeight: '1.35' }}>{ded ? ded.name : '\u00A0'}</td>
                                <td style={{ padding: '4px 8px', textAlign: 'right', verticalAlign: 'middle', lineHeight: '1.35', fontVariantNumeric: 'tabular-nums' }}>{ded ? formatNum(ded.amount) : '\u00A0'}</td>
                              </tr>
                            );
                          })}
                          <tr>
                            <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                            <td style={{ height: '14px', borderRight: '2px solid #000000' }}></td>
                            <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                            <td style={{ height: '14px' }}></td>
                          </tr>
                          <tr style={{ fontWeight: '700' }}>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Earning</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalEarning.toLocaleString('id-ID')}</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Deductions</td>
                            <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalDeduction.toLocaleString('id-ID')}</td>
                          </tr>
                          <tr>
                            <td colSpan="4" style={{ padding: 0, height: '4px', fontSize: '1px', lineHeight: '1px', backgroundColor: '#ffffff', borderTop: '1.5px solid #000000', borderBottom: '1.5px solid #000000' }}>&nbsp;</td>
                          </tr>
                          <tr style={{ fontWeight: '700' }}>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '2px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                            <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Take Home Pay</td>
                            <td style={{ padding: '6px 8px 8px 8px', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{actualNet.toLocaleString('id-ID')}</td>
                          </tr>
                        </tbody>
                      </table>

                      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: '18px' }}>
                        <tbody>
                          <tr>
                            <td style={{ width: '54%', verticalAlign: 'top', paddingRight: '16px' }}>
                              {benefits.length > 0 && (
                                <>
                                  <div style={{ fontSize: '11.5px', fontWeight: '700', marginBottom: '6px', display: 'inline-block', borderBottom: '1px solid #000000', paddingBottom: '2px' }}>Benefit*</div>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10.5px', lineHeight: '1.45' }}>
                                    <tbody>
                                      {benefits.map((b, idx) => (
                                        <tr key={idx}>
                                          <td style={{ padding: '2px 8px 2px 0', verticalAlign: 'middle' }}>{b.name}</td>
                                          <td style={{ padding: '2px 0', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{formatNum(b.amount)}</td>
                                        </tr>
                                      ))}
                                      <tr>
                                        <td style={{ padding: '5px 8px 2px 0', borderTop: '1px solid #000000', fontWeight: '700', verticalAlign: 'middle' }}>Total Benefit</td>
                                        <td style={{ padding: '5px 0 2px 0', borderTop: '1px solid #000000', fontWeight: '700', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalBenefit.toLocaleString('id-ID')}</td>
                                      </tr>
                                    </tbody>
                                  </table>
                                </>
                              )}
                            </td>
                            <td style={{ width: '46%', verticalAlign: 'top', textAlign: 'right', fontSize: '10.5px', lineHeight: '1.5' }}>
                              <div style={{ fontSize: '11.5px', fontWeight: '700', fontStyle: 'italic', marginBottom: '6px', display: 'inline-block', borderBottom: '1px solid #000000', paddingBottom: '2px' }}>The amount transferred to,</div>
                              <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_name || '-'}</div>
                              <div style={{ fontStyle: 'italic', fontVariantNumeric: 'tabular-nums' }}>{savedMeta.bank_account || '-'}</div>
                              <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_holder || selectedPayslip.initial_users?.name || '-'}</div>
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div style={{ marginTop: '20px', fontSize: '9px', fontStyle: 'italic', color: '#dc2626', lineHeight: '1.55' }}>
                        {benefits.length > 0 && (
                          <div>*These are the benefits you'll get from the company, but not included in your Take Home Pay (THP)</div>
                        )}
                        <div>This Pay Slip is computer generated printout and no signature required</div>
                        <div>Please note that the contents of this statement should be treated with absolute confidential</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM NAVBAR */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-200 z-50 px-4 py-2 flex justify-around items-center shadow-[0_-4px_24px_-10px_rgba(0,0,0,0.15)]">
        <button onClick={() => navigate('/')} className="flex flex-col items-center gap-0.5 text-amber-500 flex-1 py-1"><LayoutDashboard size={22} /><span className="text-[9px] font-black uppercase tracking-wider">Home</span></button>
        {(user?.can_access_task !== false || user?.role === 'admin') && (<button onClick={() => navigate('/TaskManagement')} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><ClipboardList size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">Tasks</span></button>)}
        {canAccessRecruitment() && (<button onClick={() => navigate('/recruitment-admin')} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><Users size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">HRD</span></button>)}
        <button onClick={() => { setIsSettingsModalOpen(true); setActiveSettingsTab('profile'); }} className="flex flex-col items-center gap-0.5 text-slate-400 hover:text-slate-900 transition-colors flex-1 py-1"><Settings size={22} /><span className="text-[9px] font-bold uppercase tracking-wider">Setting</span></button>
      </div>

    </div>
  );
};

>>>>>>> b3efe4aa649f4f6112eb98d4b7cd5e4c8f905b89
export default PortalHome;