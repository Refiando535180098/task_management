<<<<<<< HEAD
import React, { useState, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import { supabase } from '../supabase';
import { Lock, Eye, EyeOff, Download, LogOut, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';

export default function PublicPayslip() {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [slipData, setSlipData] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const safeParseJSON = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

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

  const fetchSlipByCode = async (rawCode) => {
    const cleanPwd = String(rawCode || '').trim();
    if (!cleanPwd) {
      setErrorMsg('Silakan masukkan password slip gaji Anda.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      // Coba ambil beserta relasi user; jika RLS initial_users memblokir akses publik, fallback langsung ke finance_payroll
      let { data, error } = await supabase
        .from('finance_payroll')
        .select('*, initial_users!finance_payroll_user_id_fkey(name, nik, division, position)')
        .eq('access_password', cleanPwd)
        .maybeSingle();

      if (error) {
        const fallback = await supabase
          .from('finance_payroll')
          .select('*')
          .eq('access_password', cleanPwd)
          .maybeSingle();
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;
      if (!data) {
        setErrorMsg('Link tidak valid atau password slip gaji salah. Silakan hubungi HRD.');
        return;
      }

      setSlipData(data);
    } catch (err) {
      setErrorMsg('Gagal terhubung ke server: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Jika karyawan membuka dari Link WA / Salin Link (?code=...), langsung buka slip gajinya tanpa ketik ulang password
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code');
    if (codeFromUrl) {
      setPasswordInput(codeFromUrl);
      fetchSlipByCode(codeFromUrl);
    }
  }, []);

  const handleCheckPassword = async (e) => {
    e.preventDefault();
    await fetchSlipByCode(passwordInput);
  };

  const handleDownloadPDF = async () => {
    if (!slipData) return;
    setIsDownloading(true);
    try {
      const element = document.getElementById('public-official-payslip');
      if (!element) return;
      const customList = safeParseJSON(slipData.custom_details);
      const savedMeta = customList.find(c => c && c.type === 'meta') || {};
      const empName = (slipData.initial_users?.name || savedMeta.employee_name || 'Karyawan').replace(/[^a-zA-Z0-9]/g, '_');

      const opt = {
        margin: 10,
        filename: `PaySlip_${empName}_${slipData.period_month || 'Periode'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      alert('Gagal mengunduh PDF: ' + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  // TAMPILAN 0: LOADING OTOMATIS SAAT MEMBUKA DARI LINK LANGSUNG
  if (!slipData && loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 font-sans text-white">
        <div className="w-14 h-14 bg-amber-400 rounded-2xl p-2.5 mb-4 shadow-lg flex items-center justify-center">
          <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
        </div>
        <RefreshCw size={24} className="animate-spin text-amber-400 mb-3" />
        <p className="text-sm font-black tracking-wide">Membuka Slip Gaji Anda...</p>
        <p className="text-xs text-slate-400 mt-1">Mohon tunggu sebentar</p>
      </div>
    );
  }

  // TAMPILAN 1: GERBANG PASSWORD SLIP GAJI
  if (!slipData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-amber-500/10 blur-3xl rounded-full pointer-events-none"></div>
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/10 blur-3xl rounded-full pointer-events-none"></div>

        <div className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl overflow-hidden border border-slate-200 relative z-10">
          <div className="bg-slate-900 px-8 py-7 text-center border-b-4 border-amber-500">
            <div className="w-16 h-16 bg-amber-400 rounded-2xl p-2.5 mx-auto mb-4 shadow-lg flex items-center justify-center">
              <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">PT Satria Wira Sriwijaya</span>
            <h1 className="text-xl font-black text-white mt-1 tracking-tight">Portal Slip Gaji Karyawan</h1>
            <p className="text-xs text-slate-400 mt-1.5">Masukkan password pribadi yang diberikan oleh HRD untuk membuka & mengunduh slip gaji Anda.</p>
          </div>

          <form onSubmit={handleCheckPassword} className="p-8 space-y-5">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5"/>
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Password Akses Slip Gaji</label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password dari HRD..."
                  className="w-full pl-11 pr-11 py-3.5 bg-slate-50 focus:bg-white border-2 border-slate-200 focus:border-slate-900 rounded-xl text-sm font-mono font-bold text-slate-900 outline-none transition-all"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !passwordInput.trim()}
              className="w-full bg-slate-900 hover:bg-black disabled:bg-slate-300 text-amber-400 font-black py-4 rounded-xl text-sm shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {loading ? <><RefreshCw size={16} className="animate-spin"/> <span>Memverifikasi...</span></> : <><ShieldCheck size={18}/> <span>Buka Slip Gaji Saya</span></>}
            </button>

            <p className="text-[10px] text-center text-slate-400 font-semibold pt-2">
              Dokumen bersifat rahasia. Jangan bagikan password slip gaji Anda kepada pihak lain.
            </p>
          </form>
        </div>
      </div>
    );
  }

  // TAMPILAN 2: SLIP GAJI RESMI & DOWNLOAD PDF
  const rawDetails = safeParseJSON(slipData.custom_details);
  const savedMeta = rawDetails.find(c => c && c.type === 'meta') || {};

  const empNik = slipData.initial_users?.nik || savedMeta.employee_nik || '-';
  const empName = slipData.initial_users?.name || savedMeta.employee_name || '-';
  const empPosition = savedMeta.position || slipData.initial_users?.position || '-';
  const empPtkp = savedMeta.ptkp_status || '-';
  const empJoinDate = savedMeta.join_date || '-';

  const baseVal = Number(slipData?.base_salary) || 0;
  const netVal = Number(slipData?.net_salary) || 0;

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
    <div className="min-h-screen bg-slate-100 py-6 px-3 md:px-6 font-sans">
      {/* BAR AKSI ATAS */}
      <div className="max-w-[760px] mx-auto mb-4 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-amber-400 uppercase tracking-wider">Slip Gaji Terverifikasi</p>
          <p className="text-[11px] text-slate-300 font-semibold">{empName} • {formatMonthTitle(slipData.period_month)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isDownloading}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 rounded-xl font-black text-xs flex items-center gap-2 shadow-md transition-all"
          >
            <Download size={15}/> <span>{isDownloading ? 'Menyusun PDF...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSlipData(null);
              setPasswordInput('');
              window.history.replaceState({}, '', '/payslip-portal');
            }}
            className="bg-white/10 hover:bg-white/20 text-white px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <LogOut size={14}/> <span>Tutup</span>
          </button>
        </div>
      </div>

      <div
          id="public-official-payslip"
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
            {/* HEADER */}
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#ebf1de' }}>
              <tbody>
                <tr>
                  <td style={{ width: '110px', padding: '12px 16px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                    <img src="/Logo_apps.png" alt="Logo" style={{ width: '54px', height: '54px', objectFit: 'contain', display: 'block' }} />
                  </td>
                  <td style={{ textAlign: 'center', padding: '12px 10px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                    <div style={{ fontSize: '18px', fontWeight: '700', letterSpacing: '0.5px', lineHeight: '1.25' }}>PAY SLIP</div>
                    <div style={{ fontSize: '13.5px', fontWeight: '400', marginTop: '3px', lineHeight: '1.25' }}>PT Satria Wira Sriwijaya</div>
                    <div style={{ fontSize: '12.5px', fontWeight: '700', marginTop: '3px', lineHeight: '1.25' }}>{formatMonthTitle(slipData.period_month)}</div>
                  </td>
                  <td style={{ width: '110px', borderBottom: '2px solid #000000' }}></td>
                </tr>
              </tbody>
            </table>

            {/* ISI SLIP */}
            <div style={{ padding: '14px 18px 18px 18px' }}>
              {/* IDENTITAS KARYAWAN */}
              <table style={{ borderCollapse: 'collapse', fontSize: '11.5px', lineHeight: '1.45', marginBottom: '12px' }}>
                <tbody>
                  <tr><td style={{ width: '150px', padding: '1.5px 0' }}>Employee ID</td><td style={{ width: '14px', textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empNik}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Employee Name</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empName}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Position</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empPosition}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>PTKP Status</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empPtkp}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Join Date</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empJoinDate}</td></tr>
                </tbody>
              </table>

              {/* TABEL EARNING & DEDUCTIONS */}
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
                  {/* Ruang kosong penyeimbang */}
                  <tr>
                    <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                    <td style={{ height: '14px', borderRight: '2px solid #000000' }}></td>
                    <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                    <td style={{ height: '14px' }}></td>
                  </tr>
                  {/* TOTAL EARNING & TOTAL DEDUCTIONS */}
                  <tr style={{ fontWeight: '700' }}>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Earning</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalEarning.toLocaleString('id-ID')}</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Deductions</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalDeduction.toLocaleString('id-ID')}</td>
                  </tr>
                  {/* GARIS GANDA PEMISAH */}
                  <tr>
                    <td colSpan="4" style={{ padding: 0, height: '4px', fontSize: '1px', lineHeight: '1px', backgroundColor: '#ffffff', borderTop: '1.5px solid #000000', borderBottom: '1.5px solid #000000' }}>&nbsp;</td>
                  </tr>
                  {/* TAKE HOME PAY */}
                  <tr style={{ fontWeight: '700' }}>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '2px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Take Home Pay</td>
                    <td style={{ padding: '6px 8px 8px 8px', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{actualNet.toLocaleString('id-ID')}</td>
                  </tr>
                </tbody>
              </table>

              {/* BAGIAN BAWAH: BENEFIT* & REKENING TRANSFER */}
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
                      <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_holder || empName}</div>
                    </td>
                  </tr>
                </tbody>
              </table>

                      {/* test */}

              {/* CATATAN KAKI */}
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
    </div>
  );
=======
import React, { useState, useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import { supabase } from '../supabase';
import { Lock, Eye, EyeOff, Download, LogOut, ShieldCheck, AlertCircle, RefreshCw } from 'lucide-react';

export default function PublicPayslip() {
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [slipData, setSlipData] = useState(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const safeParseJSON = (val) => {
    if (!val) return [];
    if (Array.isArray(val)) return val;
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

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

  const fetchSlipByCode = async (rawCode) => {
    const cleanPwd = String(rawCode || '').trim();
    if (!cleanPwd) {
      setErrorMsg('Silakan masukkan password slip gaji Anda.');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      // Coba ambil beserta relasi user; jika RLS initial_users memblokir akses publik, fallback langsung ke finance_payroll
      let { data, error } = await supabase
        .from('finance_payroll')
        .select('*, initial_users!finance_payroll_user_id_fkey(name, nik, division, position)')
        .eq('access_password', cleanPwd)
        .maybeSingle();

      if (error) {
        const fallback = await supabase
          .from('finance_payroll')
          .select('*')
          .eq('access_password', cleanPwd)
          .maybeSingle();
        data = fallback.data;
        error = fallback.error;
      }

      if (error) throw error;
      if (!data) {
        setErrorMsg('Link tidak valid atau password slip gaji salah. Silakan hubungi HRD.');
        return;
      }

      setSlipData(data);
    } catch (err) {
      setErrorMsg('Gagal terhubung ke server: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Jika karyawan membuka dari Link WA / Salin Link (?code=...), langsung buka slip gajinya tanpa ketik ulang password
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('code');
    if (codeFromUrl) {
      setPasswordInput(codeFromUrl);
      fetchSlipByCode(codeFromUrl);
    }
  }, []);

  const handleCheckPassword = async (e) => {
    e.preventDefault();
    await fetchSlipByCode(passwordInput);
  };

  const handleDownloadPDF = async () => {
    if (!slipData) return;
    setIsDownloading(true);
    try {
      const element = document.getElementById('public-official-payslip');
      if (!element) return;
      const customList = safeParseJSON(slipData.custom_details);
      const savedMeta = customList.find(c => c && c.type === 'meta') || {};
      const empName = (slipData.initial_users?.name || savedMeta.employee_name || 'Karyawan').replace(/[^a-zA-Z0-9]/g, '_');

      const opt = {
        margin: 10,
        filename: `PaySlip_${empName}_${slipData.period_month || 'Periode'}.pdf`,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };
      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      alert('Gagal mengunduh PDF: ' + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  // TAMPILAN 0: LOADING OTOMATIS SAAT MEMBUKA DARI LINK LANGSUNG
  if (!slipData && loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 font-sans text-white">
        <div className="w-14 h-14 bg-amber-400 rounded-2xl p-2.5 mb-4 shadow-lg flex items-center justify-center">
          <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
        </div>
        <RefreshCw size={24} className="animate-spin text-amber-400 mb-3" />
        <p className="text-sm font-black tracking-wide">Membuka Slip Gaji Anda...</p>
        <p className="text-xs text-slate-400 mt-1">Mohon tunggu sebentar</p>
      </div>
    );
  }

  // TAMPILAN 1: GERBANG PASSWORD SLIP GAJI
  if (!slipData) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-amber-500/10 blur-3xl rounded-full pointer-events-none"></div>
        <div className="absolute -bottom-24 -right-24 w-96 h-96 bg-blue-500/10 blur-3xl rounded-full pointer-events-none"></div>

        <div className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl overflow-hidden border border-slate-200 relative z-10">
          <div className="bg-slate-900 px-8 py-7 text-center border-b-4 border-amber-500">
            <div className="w-16 h-16 bg-amber-400 rounded-2xl p-2.5 mx-auto mb-4 shadow-lg flex items-center justify-center">
              <img src="/Logo_apps.png" alt="Logo" className="w-full h-full object-contain" />
            </div>
            <span className="text-[10px] font-black uppercase tracking-[0.25em] text-amber-400">PT Satria Wira Sriwijaya</span>
            <h1 className="text-xl font-black text-white mt-1 tracking-tight">Portal Slip Gaji Karyawan</h1>
            <p className="text-xs text-slate-400 mt-1.5">Masukkan password pribadi yang diberikan oleh HRD untuk membuka & mengunduh slip gaji Anda.</p>
          </div>

          <form onSubmit={handleCheckPassword} className="p-8 space-y-5">
            {errorMsg && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5"/>
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Password Akses Slip Gaji</label>
              <div className="relative">
                <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"/>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Masukkan password dari HRD..."
                  className="w-full pl-11 pr-11 py-3.5 bg-slate-50 focus:bg-white border-2 border-slate-200 focus:border-slate-900 rounded-xl text-sm font-mono font-bold text-slate-900 outline-none transition-all"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  {showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !passwordInput.trim()}
              className="w-full bg-slate-900 hover:bg-black disabled:bg-slate-300 text-amber-400 font-black py-4 rounded-xl text-sm shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {loading ? <><RefreshCw size={16} className="animate-spin"/> <span>Memverifikasi...</span></> : <><ShieldCheck size={18}/> <span>Buka Slip Gaji Saya</span></>}
            </button>

            <p className="text-[10px] text-center text-slate-400 font-semibold pt-2">
              Dokumen bersifat rahasia. Jangan bagikan password slip gaji Anda kepada pihak lain.
            </p>
          </form>
        </div>
      </div>
    );
  }

  // TAMPILAN 2: SLIP GAJI RESMI & DOWNLOAD PDF
  const rawDetails = safeParseJSON(slipData.custom_details);
  const savedMeta = rawDetails.find(c => c && c.type === 'meta') || {};

  const empNik = slipData.initial_users?.nik || savedMeta.employee_nik || '-';
  const empName = slipData.initial_users?.name || savedMeta.employee_name || '-';
  const empPosition = savedMeta.position || slipData.initial_users?.position || '-';
  const empPtkp = savedMeta.ptkp_status || '-';
  const empJoinDate = savedMeta.join_date || '-';

  const baseVal = Number(slipData?.base_salary) || 0;
  const netVal = Number(slipData?.net_salary) || 0;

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
    <div className="min-h-screen bg-slate-100 py-6 px-3 md:px-6 font-sans">
      {/* BAR AKSI ATAS */}
      <div className="max-w-[760px] mx-auto mb-4 bg-slate-900 text-white px-5 py-3.5 rounded-2xl shadow-lg flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-amber-400 uppercase tracking-wider">Slip Gaji Terverifikasi</p>
          <p className="text-[11px] text-slate-300 font-semibold">{empName} • {formatMonthTitle(slipData.period_month)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={isDownloading}
            className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 rounded-xl font-black text-xs flex items-center gap-2 shadow-md transition-all"
          >
            <Download size={15}/> <span>{isDownloading ? 'Menyusun PDF...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSlipData(null);
              setPasswordInput('');
              window.history.replaceState({}, '', '/payslip-portal');
            }}
            className="bg-white/10 hover:bg-white/20 text-white px-3.5 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all"
          >
            <LogOut size={14}/> <span>Tutup</span>
          </button>
        </div>
      </div>

      <div
          id="public-official-payslip"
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
            {/* HEADER */}
            <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: '#ebf1de' }}>
              <tbody>
                <tr>
                  <td style={{ width: '110px', padding: '12px 16px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                    <img src="/Logo_apps.png" alt="Logo" style={{ width: '54px', height: '54px', objectFit: 'contain', display: 'block' }} />
                  </td>
                  <td style={{ textAlign: 'center', padding: '12px 10px', verticalAlign: 'middle', borderBottom: '2px solid #000000' }}>
                    <div style={{ fontSize: '18px', fontWeight: '700', letterSpacing: '0.5px', lineHeight: '1.25' }}>PAY SLIP</div>
                    <div style={{ fontSize: '13.5px', fontWeight: '400', marginTop: '3px', lineHeight: '1.25' }}>PT Satria Wira Sriwijaya</div>
                    <div style={{ fontSize: '12.5px', fontWeight: '700', marginTop: '3px', lineHeight: '1.25' }}>{formatMonthTitle(slipData.period_month)}</div>
                  </td>
                  <td style={{ width: '110px', borderBottom: '2px solid #000000' }}></td>
                </tr>
              </tbody>
            </table>

            {/* ISI SLIP */}
            <div style={{ padding: '14px 18px 18px 18px' }}>
              {/* IDENTITAS KARYAWAN */}
              <table style={{ borderCollapse: 'collapse', fontSize: '11.5px', lineHeight: '1.45', marginBottom: '12px' }}>
                <tbody>
                  <tr><td style={{ width: '150px', padding: '1.5px 0' }}>Employee ID</td><td style={{ width: '14px', textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empNik}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Employee Name</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empName}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Position</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empPosition}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>PTKP Status</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empPtkp}</td></tr>
                  <tr><td style={{ padding: '1.5px 0' }}>Join Date</td><td style={{ textAlign: 'center' }}>:</td><td style={{ padding: '1.5px 0' }}>{empJoinDate}</td></tr>
                </tbody>
              </table>

              {/* TABEL EARNING & DEDUCTIONS */}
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
                  {/* Ruang kosong penyeimbang */}
                  <tr>
                    <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                    <td style={{ height: '14px', borderRight: '2px solid #000000' }}></td>
                    <td style={{ height: '14px', borderRight: '1.5px solid #000000' }}></td>
                    <td style={{ height: '14px' }}></td>
                  </tr>
                  {/* TOTAL EARNING & TOTAL DEDUCTIONS */}
                  <tr style={{ fontWeight: '700' }}>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Earning</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalEarning.toLocaleString('id-ID')}</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Total Deductions</td>
                    <td style={{ padding: '5px 8px 7px 8px', borderTop: '2px solid #000000', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{totalDeduction.toLocaleString('id-ID')}</td>
                  </tr>
                  {/* GARIS GANDA PEMISAH */}
                  <tr>
                    <td colSpan="4" style={{ padding: 0, height: '4px', fontSize: '1px', lineHeight: '1px', backgroundColor: '#ffffff', borderTop: '1.5px solid #000000', borderBottom: '1.5px solid #000000' }}>&nbsp;</td>
                  </tr>
                  {/* TAKE HOME PAY */}
                  <tr style={{ fontWeight: '700' }}>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '2px solid #000000', verticalAlign: 'middle' }}>&nbsp;</td>
                    <td style={{ padding: '6px 8px 8px 8px', borderRight: '1.5px solid #000000', verticalAlign: 'middle' }}>Take Home Pay</td>
                    <td style={{ padding: '6px 8px 8px 8px', textAlign: 'right', verticalAlign: 'middle', fontVariantNumeric: 'tabular-nums' }}>{actualNet.toLocaleString('id-ID')}</td>
                  </tr>
                </tbody>
              </table>

              {/* BAGIAN BAWAH: BENEFIT* & REKENING TRANSFER */}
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
                      <div style={{ fontStyle: 'italic' }}>{savedMeta.bank_holder || empName}</div>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* CATATAN KAKI */}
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
    </div>
  );
>>>>>>> b3efe4aa649f4f6112eb98d4b7cd5e4c8f905b89
}