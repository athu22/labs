import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import eventApi from '../services/eventApi';
import {
  Loader2,
  AlertCircle,
  Gift,
  Coffee,
  Utensils,
  Moon,
  Check,
  CheckCircle2,
  Phone,
  MapPin,
  Calendar,
  ShieldCheck,
} from 'lucide-react';

const formatShortDate = (dateStr) => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
  } catch (_) {}
  return dateStr;
};

const ALL_KEYS = ['welcome_kit', 'breakfast', 'dinner', 'day2_breakfast', 'lunch'];

const LABELS = {
  welcome_kit: 'Welcome Kit',
  breakfast: 'Day 1 Breakfast',
  dinner: 'Day 1 Dinner',
  day2_breakfast: 'Day 2 Breakfast',
  lunch: 'Day 2 Lunch',
};

const TicketView = () => {
  const { code } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedItems, setSelectedItems] = useState({
    welcome_kit: false,
    breakfast: false,
    dinner: false,
    day2_breakfast: false,
    lunch: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState('');

  useEffect(() => {
    const fetchTicket = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await eventApi.get(`/tickets/${code}`);
        setData(res.data);
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.error || 'Pass not found.');
      } finally {
        setLoading(false);
      }
    };
    if (code) fetchTicket();
  }, [code]);

  const handleSubmitActivities = async () => {
    if (!data?.ticket?.id || submitting) return;
    const activities = data.activities || {};
    const toSubmit = ALL_KEYS.filter(
      (k) => selectedItems[k] && activities[k]?.status !== 'completed'
    );
    if (toSubmit.length === 0) {
      alert('Please select at least one item to submit.');
      return;
    }

    setSubmitting(true);
    setSubmitMsg('');
    try {
      const updated = { ...activities };
      const doneNames = [];
      await Promise.all(
        toSubmit.map(async (activityType) => {
          try {
            const res = await eventApi.post('/activities/record', {
              ticketId: data.ticket.id,
              activityType,
            });
            updated[activityType] = {
              status: 'completed',
              completedAt: res.data?.completedAt || new Date().toISOString(),
            };
            doneNames.push(LABELS[activityType] || activityType);
          } catch (err) {
            if (err.response?.data?.status === 'already_completed') {
              updated[activityType] = {
                status: 'completed',
                completedAt: err.response.data.completedAt,
              };
            } else {
              throw err;
            }
          }
        })
      );
      setData((prev) => ({ ...prev, activities: updated }));
      setSelectedItems({
        welcome_kit: false,
        breakfast: false,
        dinner: false,
        day2_breakfast: false,
        lunch: false,
      });
      if (doneNames.length > 0) {
        setSubmitMsg(`Successfully recorded: ${doneNames.join(', ')}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-3">
        <Loader2 className="animate-spin text-primary-500" size={30} />
        <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
          Loading Attendee Pass...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white text-center">
        <div className="w-14 h-14 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl flex items-center justify-center mb-4">
          <AlertCircle size={28} />
        </div>
        <h2 className="text-xl font-black mb-1.5">Pass Not Found</h2>
        <p className="text-slate-400 text-xs max-w-xs">{error || 'The requested pass could not be located.'}</p>
      </div>
    );
  }

  const reg = data.registration || {};
  const ev = data.event || {};
  const activities = data.activities || {};
  const isConfirmed = data.type === 'confirmed_ticket';

  const day1Date = formatShortDate(ev.eventDate || ev.event_date || '');
  const day2Date = formatShortDate(ev.eventEndDate || ev.event_end_date || '');
  const districtName = reg.district || reg.chapter_name || reg.city || 'Maharashtra';
  const fullName = reg.full_name || 'Attendee';
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  const day1Items = [
    { key: 'welcome_kit', label: 'Welcome Kit', iconBg: 'bg-blue-100 text-blue-600', icon: <Gift size={16} /> },
    { key: 'breakfast', label: 'Breakfast', iconBg: 'bg-amber-100 text-amber-600', icon: <Coffee size={16} /> },
    { key: 'dinner', label: 'Dinner', iconBg: 'bg-indigo-100 text-indigo-600', icon: <Moon size={16} /> },
  ];

  const day2Items = [
    { key: 'day2_breakfast', label: 'Breakfast', iconBg: 'bg-amber-100 text-amber-600', icon: <Coffee size={16} /> },
    { key: 'lunch', label: 'Lunch', iconBg: 'bg-orange-100 text-orange-600', icon: <Utensils size={16} /> },
  ];

  const day1DoneCount = day1Items.filter((i) => activities[i.key]?.status === 'completed').length;
  const day2DoneCount = day2Items.filter((i) => activities[i.key]?.status === 'completed').length;
  const selectedCount = ALL_KEYS.filter(
    (k) => selectedItems[k] && activities[k]?.status !== 'completed'
  ).length;

  const renderCheckItem = (item) => {
    const alreadyDone = activities[item.key]?.status === 'completed';
    const isChecked = alreadyDone || Boolean(selectedItems[item.key]);
    return (
      <label
        key={item.key}
        className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-2xl border transition-all select-none ${
          alreadyDone
            ? 'bg-emerald-50/80 border-emerald-200 cursor-default'
            : isChecked
            ? 'bg-primary-50/70 border-primary-500 shadow-sm cursor-pointer'
            : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
        }`}
      >
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={isChecked}
            disabled={alreadyDone || submitting}
            onChange={(e) =>
              setSelectedItems((prev) => ({
                ...prev,
                [item.key]: e.target.checked,
              }))
            }
            className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 cursor-pointer accent-primary-600"
          />
          <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${item.iconBg}`}>
            {item.icon}
          </span>
          <span className="text-xs font-black text-slate-900">{item.label}</span>
        </div>

        {alreadyDone ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 size={11} /> Done
          </span>
        ) : (
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isChecked ? 'Selected' : 'Pending'}
          </span>
        )}
      </label>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 py-6 px-4 flex items-start justify-center">
      <div className="w-full max-w-md bg-white rounded-[2rem] overflow-hidden shadow-2xl border border-white/10">
        {/* Top Gradient Header */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-primary-950 text-white px-5 py-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-primary-300">
                ACLAP Maharashtra
              </p>
              <h1 className="text-lg font-black tracking-tight truncate mt-0.5">
                {ev.title || 'Annual Conference'}
              </h1>
            </div>
            <span className="text-[10px] font-mono font-black px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 text-white shrink-0">
              {data.ticket?.ticket_code || reg.registration_code || code}
            </span>
          </div>
          {(day1Date || ev.date) && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold text-slate-200">
              <Calendar size={12} className="text-primary-300 shrink-0" />
              <span>{day1Date && day2Date ? `${day1Date} – ${day2Date}` : (ev.date || day1Date)}</span>
            </div>
          )}
        </div>

        <div className="p-5 space-y-5">
          {/* Attendee Profile Card */}
          <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-md shadow-primary-600/20">
                  {initials || 'AC'}
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
                    Attendee Name
                  </p>
                  <p className="text-base font-black text-slate-900 truncate leading-tight">
                    {fullName}
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-1 rounded-full shrink-0 ${
                  isConfirmed
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-100 text-rose-700 border border-rose-200'
                }`}
              >
                {isConfirmed && <ShieldCheck size={12} />}
                {isConfirmed ? 'Approved' : 'Not Approved'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <Phone size={12} className="text-primary-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                    Mobile Number
                  </p>
                  <p className="text-xs font-bold text-slate-800 font-mono truncate">
                    {reg.phone || '—'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                  <MapPin size={12} className="text-primary-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                    District
                  </p>
                  <p className="text-xs font-bold text-slate-800 truncate">
                    {districtName}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {!isConfirmed ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs font-bold text-center leading-relaxed">
              Contact your District Admin for Cash Approval. Once approved by District Admin and Super Admin, this pass will be activated.
            </div>
          ) : (
            <>
              {submitMsg && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>{submitMsg}</span>
                </div>
              )}

              {/* Day 1 */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Day 1 {day1Date ? `• ${day1Date}` : ''}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                    {day1DoneCount} / 3 Done
                  </span>
                </div>
                <div className="space-y-2">{day1Items.map(renderCheckItem)}</div>
              </div>

              {/* Day 2 */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Day 2 {day2Date ? `• ${day2Date}` : ''}
                  </span>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600">
                    {day2DoneCount} / 2 Done
                  </span>
                </div>
                <div className="space-y-2">{day2Items.map(renderCheckItem)}</div>
              </div>

              <button
                type="button"
                disabled={submitting || selectedCount === 0}
                onClick={handleSubmitActivities}
                className="w-full py-3.5 px-5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-primary-600/25 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Check size={15} />
                    <span>
                      {selectedCount > 0
                        ? `Confirm & Submit (${selectedCount})`
                        : 'Select Items to Submit'}
                    </span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketView;
