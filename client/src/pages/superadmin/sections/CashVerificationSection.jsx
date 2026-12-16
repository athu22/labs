import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import eventApi from '../../../services/eventApi';
import { supabase } from '../../../services/supabase';
import { useAuth } from '../../../context/AuthContext';
import {
  Banknote,
  Search,
  CheckCircle2,
  Clock,
  User,
  Shield,
  Loader2,
  AlertCircle,
  Eye,
  RefreshCw,
  X,
  History,
  Check,
  MapPin,
  ArrowRight,
  ShieldCheck,
  ShieldAlert,
  MessageCircle,
  Download,
  Edit2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const CashVerificationSection = ({ refreshParent }) => {
  const { currentUser, userData } = useAuth();
  const isSuperAdmin = userData?.role === 'super-admin' || currentUser?.email === 'admin@aclap.org';
  const adminDistrict = userData?.district || '';

  const [registrations, setRegistrations] = useState([]);
  const [paidRegistrations, setPaidRegistrations] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReg, setSelectedReg] = useState(null);
  const [modalAction, setModalAction] = useState('district_approve'); // 'district_approve' | 'final_approve'
  const [amountReceived, setAmountReceived] = useState('');
  const [receiptNotes, setReceiptNotes] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [modalError, setModalError] = useState('');
  const [activeSubTab, setActiveSubTab] = useState('pending'); // 'pending' | 'cash_approved' | 'online_paid' | 'history'
  const [stageFilter, setStageFilter] = useState('all'); // 'all' | 'district_pending' | 'district_approved'
  const [selectedDistrictFilter, setSelectedDistrictFilter] = useState('all');
  const [collapsedDistricts, setCollapsedDistricts] = useState({});
  const [resendingId, setResendingId] = useState(null);
  const [resendStatus, setResendStatus] = useState({});
  const [editingPhoneId, setEditingPhoneId] = useState(null);
  const [editingPhoneValue, setEditingPhoneValue] = useState('');
  const [savingPhone, setSavingPhone] = useState(false);

  const handleSavePhone = async (reg) => {
    if (!reg?.id || savingPhone) return;
    const clean = editingPhoneValue.trim();
    if (!clean || clean.replace(/\D/g, '').length < 10) {
      alert('कृपया वैध 10 अंकी मोबाईल नंबर टाका.');
      return;
    }
    setSavingPhone(true);
    try {
      await eventApi.patch(`/cash/${reg.id}/phone`, { phone: clean });
      setPaidRegistrations((prev) =>
        prev.map((item) => (item.id === reg.id ? { ...item, phone: clean } : item))
      );
      setRegistrations((prev) =>
        prev.map((item) => (item.id === reg.id ? { ...item, phone: clean } : item))
      );
      setEditingPhoneId(null);
      setEditingPhoneValue('');
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to update mobile number.');
    } finally {
      setSavingPhone(false);
    }
  };

  const handleExportPaidPDF = (list, isCashTab, totalSum) => {
    if (!list || list.length === 0) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const titleLabel = isCashTab ? 'CASH APPROVED' : 'ONLINE PAID';
    const districtLabel = (adminDistrict || 'ALL DISTRICTS').toUpperCase();
    const todayStr = new Date().toLocaleDateString('en-GB');

    doc.setFontSize(14);
    doc.setFont(undefined, 'bold');
    doc.text(`ACLAP MAHARASHTRA - ${districtLabel} (${titleLabel} REPORT)`, 40, 40);

    doc.setFontSize(9);
    doc.setFont(undefined, 'normal');
    doc.setTextColor(100);
    doc.text(
      `Generated on: ${todayStr}   |   Total Records: ${list.length}   |   Total Amount: Rs. ${totalSum.toLocaleString('en-IN')}`,
      40,
      58
    );

    const headers = [['Sr.', 'Reg Code', 'Attendee Name', 'Mobile', 'District', 'Event', 'Amount (Rs.)', 'Mode', 'Status']];
    const body = list.map((r, idx) => [
      idx + 1,
      r.registration_code || '',
      r.full_name || '',
      r.phone || '',
      r.district || adminDistrict || '',
      r.events?.title || 'Event',
      `Rs. ${Number(r.total_amount || 0).toLocaleString('en-IN')}`,
      isCashTab ? 'Cash Approved' : 'Online (Razorpay)',
      'Confirmed',
    ]);

    autoTable(doc, {
      head: headers,
      body,
      startY: 72,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 5 },
      headStyles: { fillColor: isCashTab ? [5, 150, 105] : [79, 70, 229], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    const safeDistrict = (adminDistrict || 'District').replace(/\s+/g, '_');
    const safeMode = isCashTab ? 'Cash_Approved' : 'Online_Paid';
    doc.save(`ACLAP_${safeDistrict}_${safeMode}_${new Date().toISOString().slice(0, 10)}.pdf`);
  };

  const handleResendWhatsApp = async (reg) => {
    if (!reg?.id || resendingId) return;
    setResendingId(reg.id);
    setResendStatus((prev) => ({ ...prev, [reg.id]: null }));
    try {
      const res = await eventApi.post(`/cash/${reg.id}/resend-whatsapp`);
      setResendStatus((prev) => ({
        ...prev,
        [reg.id]: { ok: true, msg: res.data?.message || 'QR Sent!' },
      }));
    } catch (err) {
      setResendStatus((prev) => ({
        ...prev,
        [reg.id]: { ok: false, msg: err.response?.data?.error || 'Send failed' },
      }));
    } finally {
      setResendingId(null);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [pendingRes, logsRes, paidRes] = await Promise.allSettled([
        eventApi.get('/cash/pending'),
        eventApi.get('/cash/logs'),
        eventApi.get('/cash/paid'),
      ]);
      if (pendingRes.status === 'fulfilled') setRegistrations(pendingRes.value.data || []);
      if (logsRes.status === 'fulfilled') setLogs(logsRes.value.data || []);
      if (paidRes.status === 'fulfilled') {
        setPaidRegistrations(paidRes.value.data || []);
      }
    } catch (err) {
      console.error('[CashVerificationSection]', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openVerifyModal = (reg, actionType = null) => {
    setSelectedReg(reg);
    const defaultAction = actionType || 'final_approve';
    setModalAction(defaultAction);
    setAmountReceived(reg.total_amount?.toString() || '0');
    setReceiptNotes('');
    setModalError('');
  };

  const handleVerifyCash = async () => {
    if (!selectedReg) return;
    const receivedNum = Number(amountReceived);
    const expected = Number(selectedReg.total_amount || 0);

    if (Number.isNaN(receivedNum) || receivedNum < expected) {
      setModalError(`Amount received cannot be less than the registration fee (₹${expected}).`);
      return;
    }

    setVerifying(true);
    setModalError('');
    try {
      const res = await eventApi.post(`/cash/${selectedReg.id}/verify`, {
        amountReceived: receivedNum,
        receiptNotes,
        action: modalAction,
      });

      setSelectedReg(null);
      fetchData();
      if (refreshParent) refreshParent();

      alert(res.data?.message || 'रोख शुल्क मंजूर झाले आणि डिजिटल QR तिकीट सक्रिय करण्यात आले!');
    } catch (err) {
      console.error(err);
      setModalError(err.response?.data?.error || 'Cash verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const filteredRegistrations = registrations.filter((r) => {
    const s = searchTerm.toLowerCase();
    const matchesSearch =
      !searchTerm ||
      r.registration_code?.toLowerCase().includes(s) ||
      r.full_name?.toLowerCase().includes(s) ||
      r.phone?.toLowerCase().includes(s) ||
      r.email?.toLowerCase().includes(s) ||
      r.district?.toLowerCase().includes(s) ||
      r.events?.title?.toLowerCase().includes(s);

    if (!matchesSearch) return false;

    if (stageFilter === 'district_pending') {
      return !r.isDistrictApproved;
    }
    if (stageFilter === 'district_approved') {
      return r.isDistrictApproved;
    }
    return true;
  });

  const pendingDistrictCount = registrations.filter((r) => !r.isDistrictApproved).length;
  const approvedDistrictCount = registrations.filter((r) => r.isDistrictApproved).length;

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <Banknote className="text-amber-600" size={24} />
              {isSuperAdmin ? 'District-wise Cash Approvals' : `District Cash Desk (${adminDistrict || 'जिल्हा संकलन'})`}
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-900 text-amber-400">
              {isSuperAdmin ? 'Admin Approved • District Wise' : `District Admin: ${adminDistrict}`}
            </span>
          </div>
          <p className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-1">
            {isSuperAdmin
              ? 'जिल्हा अ‍ॅडमिनने मंजूर केलेल्या रोख (Cash) पेमेंटची जिल्हावार यादी'
              : 'जिल्हा प्रतिनिधी पडताळणी पूर्ण होताच डिजिटल QR तिकीट सक्रिय होऊन WhatsApp वर पाठवले जाईल'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isSuperAdmin && (
            <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl gap-1">
              <button
                onClick={() => setActiveSubTab('pending')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeSubTab === 'pending' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Pending ({registrations.length})
              </button>
              <button
                onClick={() => setActiveSubTab('cash_approved')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeSubTab === 'cash_approved' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Cash Approved ({paidRegistrations.filter((r) => (r.payment_method || '').toLowerCase() === 'cash').length})
              </button>
              <button
                onClick={() => setActiveSubTab('online_paid')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeSubTab === 'online_paid' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Online Paid ({paidRegistrations.filter((r) => (r.payment_method || '').toLowerCase() !== 'cash').length})
              </button>
              <button
                onClick={() => setActiveSubTab('history')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeSubTab === 'history' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Audit Log ({logs.length})
              </button>
            </div>
          )}

          <button
            onClick={fetchData}
            className="p-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-500 transition-all"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {isSuperAdmin ? (
        (() => {
          const term = searchTerm.trim().toLowerCase();
          const filteredLogs = logs.filter((log) => {
            const dist = (log.event_registrations?.district || 'Unassigned').trim();
            if (selectedDistrictFilter !== 'all' && dist.toLowerCase() !== selectedDistrictFilter.toLowerCase()) {
              return false;
            }
            if (!term) return true;
            const name = (log.event_registrations?.full_name || '').toLowerCase();
            const code = (log.event_registrations?.registration_code || '').toLowerCase();
            const evTitle = (log.events?.title || '').toLowerCase();
            const adminEmail = (log.verified_by_email || log.verified_by || '').toLowerCase();
            return (
              name.includes(term) ||
              code.includes(term) ||
              dist.toLowerCase().includes(term) ||
              evTitle.includes(term) ||
              adminEmail.includes(term)
            );
          });

          const groupedByDistrict = filteredLogs.reduce((acc, log) => {
            const dist = (log.event_registrations?.district || 'Unassigned').trim() || 'Unassigned';
            if (!acc[dist]) acc[dist] = [];
            acc[dist].push(log);
            return acc;
          }, {});

          const allDistrictNames = Array.from(
            new Set(logs.map((l) => (l.event_registrations?.district || 'Unassigned').trim() || 'Unassigned'))
          ).sort((a, b) => a.localeCompare(b));

          const sortedDistricts = Object.keys(groupedByDistrict).sort((a, b) => a.localeCompare(b));
          const totalApprovedAmount = filteredLogs.reduce((sum, l) => sum + Number(l.amount_received || 0), 0);

          return (
            <div className="space-y-5">
              {/* Search & District Filter Bar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative max-w-md w-full">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <input
                    type="text"
                    placeholder="Search by attendee, code, district, event, or admin..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs font-bold text-slate-800 focus:bg-white focus:border-primary-600 outline-none transition-all"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                    <MapPin size={14} className="text-primary-600 shrink-0" />
                    <select
                      value={selectedDistrictFilter}
                      onChange={(e) => setSelectedDistrictFilter(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer pr-1"
                    >
                      <option value="all">All Districts ({logs.length})</option>
                      {allDistrictNames.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-black">
                    {filteredLogs.length} Approved • ₹{totalApprovedAmount.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {loading ? (
                <div className="py-24 text-center">
                  <Loader2 className="animate-spin text-primary-600 mx-auto mb-2" size={24} />
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading district-wise cash approvals...</p>
                </div>
              ) : sortedDistricts.length === 0 ? (
                <div className="py-20 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <CheckCircle2 className="mx-auto text-slate-300" size={32} />
                  <h3 className="text-sm font-black text-slate-800">No District Cash Approvals Found</h3>
                  <p className="text-xs text-slate-500">जिल्हा अ‍ॅडमिनने मंजूर केलेल्या रोख नोंदी येथे जिल्हावार दिसतील.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {sortedDistricts.map((dist) => {
                    const distLogs = groupedByDistrict[dist];
                    const distTotal = distLogs.reduce((sum, l) => sum + Number(l.amount_received || 0), 0);
                    const isCollapsed = Boolean(collapsedDistricts[dist]);

                    return (
                      <div key={dist} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedDistricts((prev) => ({ ...prev, [dist]: !prev[dist] }))
                          }
                          className="w-full px-5 py-4 bg-slate-50/90 hover:bg-slate-100/80 border-b border-slate-200/80 flex items-center justify-between gap-4 text-left transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-primary-50 border border-primary-200 text-primary-700 flex items-center justify-center shrink-0">
                              <MapPin size={16} />
                            </div>
                            <div>
                              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                                {dist}
                              </h3>
                              <p className="text-[11px] font-bold text-slate-500">
                                {distLogs.length} {distLogs.length === 1 ? 'Cash Approval' : 'Cash Approvals'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">
                              ₹{distTotal.toLocaleString('en-IN')}
                            </span>
                            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                              {isCollapsed ? 'Show ▼' : 'Hide ▲'}
                            </span>
                          </div>
                        </button>

                        {!isCollapsed && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-white border-b border-slate-100">
                                <tr>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Attendee & Code</th>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Event</th>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Amount</th>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Approved By (Admin)</th>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Time</th>
                                  <th className="px-5 py-3 font-black uppercase tracking-wider text-slate-400 text-[10px]">Notes</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {distLogs.map((log) => (
                                  <tr key={log.id} className="hover:bg-slate-50/60">
                                    <td className="px-5 py-3.5 font-bold text-slate-800">
                                      {log.event_registrations?.full_name || 'Attendee'}
                                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                        {log.event_registrations?.registration_code || ''}
                                      </p>
                                    </td>
                                    <td className="px-5 py-3.5 font-medium text-slate-600">{log.events?.title || '—'}</td>
                                    <td className="px-5 py-3.5 font-black text-emerald-600">₹{log.amount_received}</td>
                                    <td className="px-5 py-3.5 text-slate-700 font-semibold">
                                      {log.verified_by_email || log.verified_by || 'District Admin'}
                                    </td>
                                    <td className="px-5 py-3.5 text-slate-500 text-[11px] font-mono">
                                      {new Date(log.verified_at).toLocaleString()}
                                    </td>
                                    <td className="px-5 py-3.5 text-slate-500 text-[11px] italic max-w-xs">
                                      {log.receipt_notes || '—'}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()
      ) : activeSubTab === 'pending' ? (
        <>
          {/* Controls Bar: Search & Stage Filtering */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative max-w-md w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Search by code, attendee name, district, or event..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs font-bold text-slate-800 focus:bg-white focus:border-primary-600 outline-none transition-all"
              />
            </div>

            {/* Super Admin Stage Filter Pills */}
            {isSuperAdmin && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setStageFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                    stageFilter === 'all'
                      ? 'bg-slate-900 text-white shadow'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Pending ({registrations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStageFilter('district_pending')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    stageFilter === 'district_pending'
                      ? 'bg-amber-500 text-white shadow'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200'
                  }`}
                >
                  <Clock size={12} /> Awaiting District ({pendingDistrictCount})
                </button>
                <button
                  type="button"
                  onClick={() => setStageFilter('district_approved')}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap ${
                    stageFilter === 'district_approved'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                  }`}
                >
                  <CheckCircle2 size={12} /> Ready for Super Admin ({approvedDistrictCount})
                </button>
              </div>
            )}
          </div>

          {/* Pending Cash Registrations Table */}
          {loading ? (
            <div className="py-24 text-center">
              <Loader2 className="animate-spin text-primary-600 mx-auto mb-2" size={24} />
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Loading pending cash queue...</p>
            </div>
          ) : filteredRegistrations.length > 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">
                        Reg Code
                      </th>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">
                        Attendee & District
                      </th>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">
                        Event
                      </th>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">
                        Fee Due
                      </th>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">
                        Approval Workflow
                      </th>
                      <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px] text-right">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRegistrations.map((reg) => (
                      <tr key={reg.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="px-5 py-4 font-mono font-black text-primary-600">
                          {reg.registration_code || reg.id.slice(0, 8)}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-black text-slate-900">{reg.full_name}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="inline-flex items-center gap-1 text-[10px] font-black text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                              <MapPin size={10} className="text-primary-600" /> {reg.district || reg.chapter_name || 'Maharashtra'}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">{reg.phone}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 font-semibold text-slate-700 max-w-xs truncate">
                          {reg.events?.title || reg.event_title || '—'}
                        </td>
                        <td className="px-5 py-4 font-black text-slate-900">
                          ₹{reg.total_amount || 0}
                        </td>
                        <td className="px-5 py-4">
                          {reg.isDistrictApproved ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 size={11} className="text-emerald-600" /> जिल्हा मंजूर (District Approved)
                              </span>
                              <p className="text-[9px] text-slate-400 font-medium">
                                Awaiting Super Admin Ticket Issue
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-50 text-amber-700 border border-amber-200">
                                <Clock size={11} className="text-amber-600" /> जिल्हा पडताळणी प्रलंबित
                              </span>
                              <p className="text-[9px] text-slate-400 font-medium">
                                At {reg.district || 'District'} Admin
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {/* If viewing as District Admin */}
                          {!isSuperAdmin ? (
                            <button
                              onClick={() => openVerifyModal(reg, 'final_approve')}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-[10px] uppercase tracking-wider transition-all shadow-md shadow-emerald-600/20 active:scale-95 inline-flex items-center gap-1.5"
                            >
                              <ShieldCheck size={13} strokeWidth={2.5} /> Approve Cash &amp; Send QR
                            </button>
                          ) : (
                            /* If viewing as Super Admin */
                            <div className="flex items-center justify-end gap-2">
                              {reg.isDistrictApproved ? (
                                <button
                                  onClick={() => openVerifyModal(reg, 'final_approve')}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-[10px] uppercase tracking-wider transition-all shadow-md shadow-emerald-600/20 active:scale-95 inline-flex items-center gap-1.5"
                                >
                                  <ShieldCheck size={13} strokeWidth={2.5} /> Final Approve & Issue Ticket
                                </button>
                              ) : (
                                <button
                                  onClick={() => openVerifyModal(reg, 'final_approve')}
                                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-amber-400 border border-slate-700 rounded-xl font-black text-[10px] uppercase tracking-wider transition-all shadow-sm active:scale-95 inline-flex items-center gap-1.5"
                                  title="Super Admin override to verify immediately"
                                >
                                  <Banknote size={12} /> Direct Super Admin Approve
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="py-24 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
              <CheckCircle2 size={32} className="mx-auto text-emerald-500 mb-2" />
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                No pending cash registrations found in this category
              </p>
            </div>
          )}
        </>
      ) : activeSubTab === 'cash_approved' || activeSubTab === 'online_paid' ? (
        (() => {
          const isCashTab = activeSubTab === 'cash_approved';
          const term = searchTerm.trim().toLowerCase();
          const list = paidRegistrations
            .filter((r) =>
              isCashTab
                ? (r.payment_method || '').toLowerCase() === 'cash'
                : (r.payment_method || '').toLowerCase() !== 'cash'
            )
            .filter((r) => {
              if (!term) return true;
              return (
                (r.full_name || '').toLowerCase().includes(term) ||
                (r.registration_code || '').toLowerCase().includes(term) ||
                (r.phone || '').toLowerCase().includes(term) ||
                (r.events?.title || '').toLowerCase().includes(term)
              );
            });
          const totalSum = list.reduce((s, r) => s + Number(r.total_amount || 0), 0);

          return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative max-w-md w-full">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                  <input
                    type="text"
                    placeholder="Search by code, name, mobile, or event..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs font-bold text-slate-800 focus:bg-white focus:border-primary-600 outline-none transition-all"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className={`px-3.5 py-2 rounded-xl border text-xs font-black ${
                    isCashTab
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  }`}>
                    {list.length} {isCashTab ? 'Cash Approved' : 'Online Paid'} • ₹{totalSum.toLocaleString('en-IN')}
                  </div>
                  <button
                    type="button"
                    disabled={list.length === 0}
                    onClick={() => handleExportPaidPDF(list, isCashTab, totalSum)}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                  >
                    <Download size={14} />
                    <span>Download PDF</span>
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Reg Code</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Attendee & District</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Event</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Amount</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Payment Mode</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Status</th>
                        <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px] text-right">WhatsApp QR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {list.length > 0 ? (
                        list.map((r) => (
                          <tr key={r.id} className="hover:bg-slate-50/60">
                            <td className="px-5 py-4 font-mono font-bold text-primary-600">{r.registration_code}</td>
                            <td className="px-5 py-4">
                              <p className="font-bold text-slate-900">{r.full_name}</p>
                              <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold border border-blue-200">
                                  {r.district || adminDistrict}
                                </span>
                                {editingPhoneId === r.id ? (
                                  <div className="flex items-center gap-1">
                                    <input
                                      type="tel"
                                      value={editingPhoneValue}
                                      onChange={(e) => setEditingPhoneValue(e.target.value)}
                                      className="w-28 bg-white border border-primary-400 rounded px-1.5 py-0.5 text-[11px] font-bold text-slate-900 outline-none"
                                      placeholder="10-digit mobile"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingPhone}
                                      onClick={() => handleSavePhone(r)}
                                      className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[9px] font-black uppercase"
                                    >
                                      {savingPhone ? '...' : 'Save'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingPhoneId(null)}
                                      className="px-1.5 py-0.5 bg-slate-200 text-slate-700 rounded text-[9px] font-black uppercase"
                                    >
                                      ✕
                                    </button>
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1">
                                    <span>{r.phone || 'No Mobile'}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPhoneId(r.id);
                                        setEditingPhoneValue(r.phone || '');
                                      }}
                                      className="p-0.5 text-slate-400 hover:text-primary-600 rounded"
                                      title="Edit Mobile Number"
                                    >
                                      <Edit2 size={11} />
                                    </button>
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-5 py-4 font-semibold text-slate-700">{r.events?.title || 'Event'}</td>
                            <td className="px-5 py-4 font-black text-emerald-600">₹{r.total_amount || 0}</td>
                            <td className="px-5 py-4">
                              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${
                                isCashTab
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                              }`}>
                                {isCashTab ? 'Cash Approved' : 'Online (Razorpay)'}
                              </span>
                            </td>
                            <td className="px-5 py-4">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase">
                                <CheckCircle2 size={11} /> Confirmed
                              </span>
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="flex flex-col items-end gap-1">
                                <button
                                  type="button"
                                  disabled={resendingId === r.id}
                                  onClick={() => handleResendWhatsApp(r)}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-95"
                                >
                                  {resendingId === r.id ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <MessageCircle size={12} />
                                  )}
                                  <span>{resendingId === r.id ? 'Sending...' : 'Resend QR'}</span>
                                </button>
                                {resendStatus[r.id] && (
                                  <span className={`text-[10px] font-bold ${resendStatus[r.id].ok ? 'text-emerald-600' : 'text-rose-600'}`}>
                                    {resendStatus[r.id].ok ? '✓ Sent on WhatsApp' : resendStatus[r.id].msg}
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={7} className="px-5 py-16 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                            No {isCashTab ? 'Cash Approved' : 'Online Paid'} registrations found for {adminDistrict || 'this district'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          );
        })()
      ) : (
        /* Audit Log Table */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Attendee & District</th>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Event</th>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Amount Received</th>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Verified By</th>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Verification Time</th>
                  <th className="px-5 py-3.5 font-black uppercase tracking-wider text-slate-500 text-[10px]">Audit Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.length > 0 ? (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-4 font-bold text-slate-800">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span>{log.event_registrations?.full_name || 'Attendee'}</span>
                          {log.event_registrations?.district && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-black uppercase">
                              {log.event_registrations.district}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {log.event_registrations?.registration_code || ''}
                        </p>
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-600">{log.events?.title || '—'}</td>
                      <td className="px-5 py-4 font-black text-emerald-600">₹{log.amount_received}</td>
                      <td className="px-5 py-4 text-slate-700 font-semibold">{log.verified_by_email || log.verified_by || 'Admin'}</td>
                      <td className="px-5 py-4 text-slate-500 text-[11px] font-mono">
                        {new Date(log.verified_at).toLocaleString()}
                      </td>
                      <td className="px-5 py-4 text-slate-500 text-[11px] italic max-w-xs">{log.receipt_notes || '—'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-5 py-16 text-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                      No cash verification audit logs found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Verify Cash Payment Modal */}
      <AnimatePresence>
        {selectedReg && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-8 max-w-lg w-full shadow-2xl border border-slate-200 space-y-6"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    modalAction === 'final_approve' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                  }`}>
                    {modalAction === 'final_approve' ? <ShieldCheck size={20} /> : <Banknote size={20} />}
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900 uppercase">
                      {modalAction === 'final_approve'
                        ? 'Super Admin Final Approval'
                        : `District Cash Verification (${selectedReg.district || 'District'})`}
                    </h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider font-mono">
                      {selectedReg.registration_code}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedReg(null)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X size={18} />
                </button>
              </div>

              {/* 2-Step Approval Pipeline Tracker */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
                {/* Step 1: District Admin */}
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                    selectedReg.isDistrictApproved
                      ? 'bg-emerald-600 text-white'
                      : 'bg-amber-500 text-white animate-pulse'
                  }`}>
                    {selectedReg.isDistrictApproved ? '✓' : '1'}
                  </span>
                  <div>
                    <p className="font-black text-slate-800 text-[10px] uppercase">
                      १. जिल्हा प्रतिनिधी ({selectedReg.district || 'District'})
                    </p>
                    <p className="text-[9px] text-slate-500 font-medium">
                      {selectedReg.isDistrictApproved ? 'पडताळणी पूर्ण' : 'पडताळणी प्रलंबित'}
                    </p>
                  </div>
                </div>

                <ArrowRight size={14} className="text-slate-400" />

                {/* Step 2: Main Super Admin */}
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                    selectedReg.isDistrictApproved
                      ? 'bg-primary-600 text-white'
                      : 'bg-slate-200 text-slate-500'
                  }`}>
                    2
                  </span>
                  <div>
                    <p className="font-black text-slate-800 text-[10px] uppercase">
                      २. मुख्य Super Admin
                    </p>
                    <p className="text-[9px] text-slate-500 font-medium">
                      अंतिम मंजुरी व तिकीट जारी
                    </p>
                  </div>
                </div>
              </div>

              {/* Attendee Details Review */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">Attendee:</span>
                  <span className="font-bold text-slate-900">{selectedReg.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">District (जिल्हा):</span>
                  <span className="font-black text-primary-600 flex items-center gap-1">
                    <MapPin size={11} /> {selectedReg.district || selectedReg.chapter_name || 'Maharashtra'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Event:</span>
                  <span className="font-bold text-slate-900">{selectedReg.events?.title || selectedReg.event_title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Contact:</span>
                  <span className="font-bold text-slate-800">{selectedReg.phone} • {selectedReg.email}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200">
                  <span className="text-slate-700 font-bold">Expected Cash Fee:</span>
                  <span className="font-black text-base text-slate-900">₹{selectedReg.total_amount}</span>
                </div>
              </div>

              {/* Previous District Verification Note if already reviewed */}
              {selectedReg.districtVerification && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-black text-[10px] uppercase tracking-wider text-emerald-800">
                    <CheckCircle2 size={13} className="text-emerald-600" /> जिल्हा स्तरावर तपासले गेले (District Verified)
                  </div>
                  <p className="text-[11px]">
                    <strong>Verifier:</strong> {selectedReg.districtVerification.verified_by_email}
                  </p>
                  {selectedReg.districtVerification.receipt_notes && (
                    <p className="text-[11px] italic text-slate-600">
                      &ldquo;{selectedReg.districtVerification.receipt_notes}&rdquo;
                    </p>
                  )}
                </div>
              )}

              {/* Form Input */}
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block mb-1">
                    Amount Received in Cash (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 text-sm font-black text-slate-900 focus:border-amber-500 outline-none"
                    placeholder="Enter collected cash amount"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500 block mb-1">
                    Receipt / Approval Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={receiptNotes}
                    onChange={(e) => setReceiptNotes(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-xl p-3 text-xs font-medium text-slate-800 focus:border-amber-500 outline-none"
                    placeholder="e.g. Received at Pune district desk, receipt #452"
                  />
                </div>

                {modalError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 text-xs font-bold flex items-center gap-2">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{modalError}</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedReg(null)}
                  className="w-1/3 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-slate-600 bg-slate-100 hover:bg-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={verifying}
                  onClick={handleVerifyCash}
                  className={`w-2/3 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 ${
                    modalAction === 'final_approve'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'
                      : 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/30'
                  }`}
                >
                  {verifying ? (
                    <>
                      <Loader2 className="animate-spin" size={14} /> Processing...
                    </>
                  ) : (
                    <>
                      <ShieldCheck size={14} strokeWidth={2.5} /> Approve Cash &amp; Send QR Ticket
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default CashVerificationSection;
