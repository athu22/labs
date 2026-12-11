import React, { useState, useEffect, useMemo } from 'react';
import * as XLSX from 'xlsx';
import eventApi from '../../../services/eventApi';
import {
  Search,
  RefreshCw,
  Gift,
  Coffee,
  Utensils,
  Moon,
  CheckCircle2,
  Download,
  Phone,
  MapPin,
  Loader2,
  ClipboardCheck,
} from 'lucide-react';

const EventCheckinSection = () => {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterItem, setFilterItem] = useState('all');

  useEffect(() => {
    fetchEvents();
    fetchRecentActivities();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      fetchRecentActivities(true);
      const timer = setInterval(() => {
        fetchRecentActivities(true);
      }, 5000);
      return () => clearInterval(timer);
    }
  }, [selectedEventId]);

  const fetchEvents = async () => {
    try {
      const res = await eventApi.get('/');
      const list = Array.isArray(res.data) ? res.data : [];
      setEvents(list);
      if (list.length > 0 && !selectedEventId) {
        setSelectedEventId(list[0].id);
      } else if (list.length === 0) {
        setLoading(false);
      }
    } catch (err) {
      console.error('[EventCheckinSection] Failed to load events:', err);
      setLoading(false);
    }
  };

  const fetchRecentActivities = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await eventApi.get('/checkin/recent', {
        params: selectedEventId ? { eventId: selectedEventId } : {},
      });
      setRecentActivities(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('[fetchRecentActivities] Error:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Group submitted activities per attendee (one clean row per person)
  const submittedAttendees = useMemo(() => {
    const map = new Map();
    for (const act of recentActivities) {
      const regId = act.registration_id || act.ticket_id || act.id;
      const reg = act.event_registrations || {};
      const ticketCode = act.event_tickets?.ticket_code || '—';

      if (!map.has(regId)) {
        map.set(regId, {
          regId,
          name: reg.full_name || 'Attendee',
          phone: reg.phone || '—',
          district: reg.district || reg.city || '—',
          memberId: reg.member_id || '',
          ticketCode,
          items: {
            welcome_kit: false,
            breakfast: false,
            dinner: false,
            day2_breakfast: false,
            lunch: false,
          },
          lastUpdated: act.completed_at,
        });
      }

      const entry = map.get(regId);
      if (act.activity_type && Object.prototype.hasOwnProperty.call(entry.items, act.activity_type)) {
        entry.items[act.activity_type] = true;
      }
      if (act.completed_at && new Date(act.completed_at) > new Date(entry.lastUpdated)) {
        entry.lastUpdated = act.completed_at;
      }
    }

    return Array.from(map.values()).filter((row) =>
      row.items.welcome_kit ||
      row.items.breakfast ||
      row.items.dinner ||
      row.items.day2_breakfast ||
      row.items.lunch
    );
  }, [recentActivities]);

  // Summary counts
  const counts = useMemo(() => {
    const c = { welcome_kit: 0, breakfast: 0, dinner: 0, day2_breakfast: 0, lunch: 0 };
    for (const row of submittedAttendees) {
      if (row.items.welcome_kit) c.welcome_kit += 1;
      if (row.items.breakfast) c.breakfast += 1;
      if (row.items.dinner) c.dinner += 1;
      if (row.items.day2_breakfast) c.day2_breakfast += 1;
      if (row.items.lunch) c.lunch += 1;
    }
    return c;
  }, [submittedAttendees]);

  const filteredAttendees = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return submittedAttendees.filter((row) => {
      const matchesItem = filterItem === 'all' || Boolean(row.items[filterItem]);
      if (!matchesItem) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.district.toLowerCase().includes(q) ||
        row.ticketCode.toLowerCase().includes(q)
      );
    });
  }, [submittedAttendees, searchTerm, filterItem]);

  const handleExportExcel = () => {
    if (filteredAttendees.length === 0) return;
    const rows = filteredAttendees.map((r, i) => ({
      'Sr. No.': i + 1,
      Name: r.name,
      'Mobile Number': r.phone,
      District: r.district,
      'Ticket Code': r.ticketCode,
      'Day 1 - Welcome Kit': r.items.welcome_kit ? 'Yes' : 'No',
      'Day 1 - Breakfast': r.items.breakfast ? 'Yes' : 'No',
      'Day 1 - Dinner': r.items.dinner ? 'Yes' : 'No',
      'Day 2 - Breakfast': r.items.day2_breakfast ? 'Yes' : 'No',
      'Day 2 - Lunch': r.items.lunch ? 'Yes' : 'No',
      'Last Updated': r.lastUpdated ? new Date(r.lastUpdated).toLocaleString() : '',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Submitted');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `checkin-submitted-${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderBadge = (done, label) =>
    done ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-black">
        <CheckCircle2 size={11} /> {label}
      </span>
    ) : (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[10px] font-bold">
        —
      </span>
    );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header + Event Selector */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2.5 tracking-tight">
            <ClipboardCheck className="text-primary-600" size={22} />
            <span>Submitted Welcome Kit & Meals ({filteredAttendees.length})</span>
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            ज्या सभासदांचे QR स्कॅन करून Welcome Kit, Breakfast, Dinner किंवा Lunch टिक करून सबमिट केले आहे त्यांची यादी.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:border-primary-600 shadow-sm"
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} {ev.date ? `(${ev.date})` : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => fetchRecentActivities(false)}
            className="p-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-600 shadow-sm"
            title="Refresh"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredAttendees.length === 0}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            <Download size={14} />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Summary Filter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { id: 'all', label: 'All Submitted', count: submittedAttendees.length, icon: <ClipboardCheck size={15} className="text-slate-700" /> },
          { id: 'welcome_kit', label: 'Day 1: Welcome Kit', count: counts.welcome_kit, icon: <Gift size={15} className="text-blue-600" /> },
          { id: 'breakfast', label: 'Day 1: Breakfast', count: counts.breakfast, icon: <Coffee size={15} className="text-amber-600" /> },
          { id: 'dinner', label: 'Day 1: Dinner', count: counts.dinner, icon: <Moon size={15} className="text-indigo-600" /> },
          { id: 'day2_breakfast', label: 'Day 2: Breakfast', count: counts.day2_breakfast, icon: <Coffee size={15} className="text-amber-600" /> },
          { id: 'lunch', label: 'Day 2: Lunch', count: counts.lunch, icon: <Utensils size={15} className="text-orange-600" /> },
        ].map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => setFilterItem(card.id)}
            className={`p-3.5 rounded-2xl border text-left transition-all ${
              filterItem === card.id
                ? 'bg-slate-900 text-white border-slate-900 shadow-md'
                : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-1.5">
              {card.icon}
              <span className="text-lg font-black">{card.count}</span>
            </div>
            <p className={`text-[10px] font-black uppercase tracking-wider ${filterItem === card.id ? 'text-slate-200' : 'text-slate-500'}`}>
              {card.label}
            </p>
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
        <input
          type="text"
          placeholder="Search by Name, Mobile, District or Ticket ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full bg-white border border-slate-200 rounded-xl py-2.5 pl-10 pr-4 text-xs font-bold text-slate-800 focus:border-primary-600 outline-none shadow-sm"
        />
      </div>

      {/* Submitted Attendees Table */}
      <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="animate-spin text-primary-600" size={28} />
            <p className="text-xs font-bold uppercase tracking-widest">Loading submitted list...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-[10px] font-black uppercase text-slate-400 tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Mobile & District</th>
                  <th className="px-4 py-3">Ticket Code</th>
                  <th className="px-4 py-3">Day 1: Welcome Kit</th>
                  <th className="px-4 py-3">Day 1: Breakfast</th>
                  <th className="px-4 py-3">Day 1: Dinner</th>
                  <th className="px-4 py-3">Day 2: Breakfast</th>
                  <th className="px-4 py-3">Day 2: Lunch</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAttendees.length > 0 ? (
                  filteredAttendees.map((row, idx) => (
                    <tr key={row.regId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                      <td className="px-4 py-3 font-black text-slate-900">{row.name}</td>
                      <td className="px-4 py-3">
                        <div className="space-y-0.5">
                          <p className="font-mono font-bold text-slate-700 flex items-center gap-1">
                            <Phone size={11} className="text-slate-400" /> {row.phone}
                          </p>
                          <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                            <MapPin size={11} className="text-slate-400" /> {row.district}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-primary-600">{row.ticketCode}</td>
                      <td className="px-4 py-3">{renderBadge(row.items.welcome_kit, 'Given')}</td>
                      <td className="px-4 py-3">{renderBadge(row.items.breakfast, 'Done')}</td>
                      <td className="px-4 py-3">{renderBadge(row.items.dinner, 'Done')}</td>
                      <td className="px-4 py-3">{renderBadge(row.items.day2_breakfast, 'Done')}</td>
                      <td className="px-4 py-3">{renderBadge(row.items.lunch, 'Done')}</td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {row.lastUpdated ? new Date(row.lastUpdated).toLocaleTimeString() : '—'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={10} className="px-4 py-12 text-center text-slate-400 text-xs italic">
                      अजून कोणाचेही Welcome Kit / Meal टिक करून सबमिट केलेले नाही.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default EventCheckinSection;
