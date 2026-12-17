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

      {/* KERTAS SLIP GAJI RESMI */}
      <div className="max-w-[760px] mx-auto bg-white rounded-2xl shadow-xl overflow-x-auto">
        <div id="public-official-payslip" className="min-w-[680px] p-6 bg-white text-black mx-auto" style={{ fontFamily: 'Calibri, Arial, Helvetica, sans-serif' }}>
          <div className="border-[2px] border-black bg-white">
            <div className="bg-[#ebf1de] border-b-[2px] border-black px-5 py-3 relative flex items-center justify-center min-h-[82px]">
              <div className="absolute left-5 top-1/2 -translate-y-1/2 flex flex-col items-center">
                <img src="/Logo_apps.png" alt="Logo" className="w-12 h-12 object-contain" />
                <span className="text-[7px] font-black tracking-widest text-black uppercase mt-0.5 leading-none">SYNTEGRA</span>
              </div>
              <div className="text-center leading-tight">
                <h1 className="text-[19px] font-bold tracking-wide text-black uppercase">PAY SLIP</h1>
                <p className="text-[14px] font-normal text-black mt-0.5">PT Satria Wira Sriwijaya</p>
                <p className="text-[13px] font-bold text-black mt-0.5">{formatMonthTitle(slipData.period_month)}</p>
              </div>
            </div>

            <div className="px-4 py-3">
              <table className="text-[12px] leading-[1.35] mb-3">
                <tbody>
                  <tr><td className="w-[165px] py-[1px]">Employee ID</td><td className="px-1.5">:</td><td>{empNik}</td></tr>
                  <tr><td className="py-[1px]">Employee Name</td><td className="px-1.5">:</td><td>{empName}</td></tr>
                  <tr><td className="py-[1px]">Position</td><td className="px-1.5">:</td><td>{empPosition}</td></tr>
                  <tr><td className="py-[1px]">PTKP Status</td><td className="px-1.5">:</td><td>{empPtkp}</td></tr>
                  <tr><td className="py-[1px]">Join Date</td><td className="px-1.5">:</td><td>{empJoinDate}</td></tr>
                </tbody>
              </table>

              <table className="w-full border-collapse border-[2px] border-black text-[12px]">
                <thead>
                  <tr className="bg-[#b8cce4] border-b-[2px] border-black">
                    <th className="border-r-[1.5px] border-black py-1 px-2 text-center font-bold w-[32%]">Earning</th>
                    <th className="border-r-[2px] border-black py-1 px-2 text-center font-bold w-[18%]">Amount</th>
                    <th className="border-r-[1.5px] border-black py-1 px-2 text-center font-bold w-[32%]">Deductions</th>
                    <th className="py-1 px-2 text-center font-bold w-[18%]">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: maxRows }).map((_, idx) => {
                    const ear = earnings[idx];
                    const ded = deductions[idx];
                    return (
                      <tr key={idx} className="leading-[1.35]">
                        <td className="border-r-[1.5px] border-black px-2 py-[1.5px]">{ear ? ear.name : ''}</td>
                        <td className="border-r-[2px] border-black px-2 py-[1.5px] text-right tabular-nums">{ear ? formatNum(ear.amount) : ''}</td>
                        <td className="border-r-[1.5px] border-black px-2 py-[1.5px]">{ded ? ded.name : ''}</td>
                        <td className="px-2 py-[1.5px] text-right tabular-nums">{ded ? formatNum(ded.amount) : ''}</td>
                      </tr>
                    );
                  })}
                  <tr>
                    <td className="border-r-[1.5px] border-black h-4"></td>
                    <td className="border-r-[2px] border-black h-4"></td>
                    <td className="border-r-[1.5px] border-black h-4"></td>
                    <td className="h-4"></td>
                  </tr>
                  <tr className="border-t-[2px] border-black font-bold">
                    <td className="border-r-[1.5px] border-black px-2 py-1">Total Earning</td>
                    <td className="border-r-[2px] border-black px-2 py-1 text-right tabular-nums">{totalEarning.toLocaleString('id-ID')}</td>
                    <td className="border-r-[1.5px] border-black px-2 py-1">Total Deductions</td>
                    <td className="px-2 py-1 text-right tabular-nums">{totalDeduction.toLocaleString('id-ID')}</td>
                  </tr>
                  <tr>
                    <td colSpan="4" className="p-0 h-[3px] bg-white border-t-[1.5px] border-b-[1.5px] border-black"></td>
                  </tr>
                  <tr className="font-bold">
                    <td className="border-r-[1.5px] border-black px-2 py-1"></td>
                    <td className="border-r-[2px] border-black px-2 py-1"></td>
                    <td className="border-r-[1.5px] border-black px-2 py-1">Take Home Pay</td>
                    <td className="px-2 py-1 text-right tabular-nums">{actualNet.toLocaleString('id-ID')}</td>
                  </tr>
                </tbody>
              </table>

              <div className="flex justify-between items-start gap-6 mt-5">
                <div className="w-[50%]">
                  {benefits.length > 0 && (
                    <>
                      <p className="text-[12px] font-bold underline mb-1">Benefit*</p>
                      <table className="w-full text-[11px] leading-[1.4] border-collapse">
                        <tbody>
                          {benefits.map((b, idx) => (
                            <tr key={idx}>
                              <td className="py-[1px] pr-2">{b.name}</td>
                              <td className="py-[1px] text-right tabular-nums">{formatNum(b.amount)}</td>
                            </tr>
                          ))}
                          <tr className="border-t border-black font-bold">
                            <td className="pt-1 pr-2">Total Benefit</td>
                            <td className="pt-1 text-right tabular-nums">{totalBenefit.toLocaleString('id-ID')}</td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  )}
                </div>

                <div className="w-[42%] text-right text-[11px] leading-[1.45]">
                  <p className="font-bold italic underline text-[12px] mb-1">The amount transferred to,</p>
                  <p className="italic">{savedMeta.bank_name || '-'}</p>
                  <p className="italic tabular-nums">{savedMeta.bank_account || '-'}</p>
                  <p className="italic">{savedMeta.bank_holder || empName}</p>
                </div>
              </div>

              <div className="mt-5 pb-1 text-[9.5px] italic text-red-600 leading-[1.45]">
                {benefits.length > 0 && (
                  <p>*These are the benefits you'll get from the company, but not included in your Take Home Pay (THP)</p>
                )}
                <p>This Pay Slip is computer generated printout and no signature required</p>
                <p>Please note that the contents of this statement should be treated with absolute confidential</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}