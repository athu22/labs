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
  User,
  Phone,
  MapPin,
  Calendar,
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
        setError(err.response?.data?.error || 'Ticket not found.');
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
      alert('कृपया किमान एक पर्याय टिक करा.');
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
        setSubmitMsg(`यशस्वीरीत्या नोंदवले: ${doneNames.join(', ')}`);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to submit. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-4">
        <Loader2 className="animate-spin text-primary-500" size={32} />
        <p className="text-xs font-black uppercase tracking-widest text-slate-400">Loading Pass...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-white text-center">
        <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-3xl flex items-center justify-center mb-6">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-2xl font-black mb-2">Pass Not Found</h2>
        <p className="text-slate-400 text-sm max-w-md">{error || 'The requested pass could not be located.'}</p>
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

  const renderCheckItem = (item) => {
    const alreadyDone = activities[item.key]?.status === 'completed';
    const isChecked = alreadyDone || Boolean(selectedItems[item.key]);
    return (
      <label
        key={item.key}
        className={`flex items-center justify-between gap-2 p-3.5 rounded-xl border transition-all cursor-pointer ${
          alreadyDone
            ? 'bg-emerald-50 border-emerald-200 cursor-default'
            : isChecked
            ? 'bg-primary-50 border-primary-400 shadow-sm'
            : 'bg-slate-50 border-slate-200 hover:border-slate-300'
        }`}
      >
        <div className="flex items-center gap-2.5">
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
          {item.icon}
          <span className="text-xs font-black text-slate-900">{item.label}</span>
        </div>
        {alreadyDone && (
          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700">
            Done
          </span>
        )}
      </label>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 py-8 px-4 flex items-start justify-center">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xl">
        {/* Top Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-primary-400">
              ACLAP Maharashtra
            </p>
            <h1 className="text-base sm:text-lg font-black truncate">
              {ev.title || 'Event Pass'}
            </h1>
            {(day1Date || ev.date) && (
              <p className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5 mt-0.5">
                <Calendar size={12} className="text-primary-400 shrink-0" />
                <span>{day1Date && day2Date ? `${day1Date} – ${day2Date}` : (ev.date || day1Date)}</span>
              </p>
            )}
          </div>
          <span className="text-[10px] font-mono font-black px-2.5 py-1 rounded-lg bg-white/10 text-white shrink-0">
            {data.ticket?.ticket_code || reg.registration_code || code}
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Attendee Name, Mobile Number & District */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-primary-100 text-primary-700 flex items-center justify-center shrink-0">
                  <User size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Name</p>
                  <p className="text-sm sm:text-base font-black text-slate-900 truncate">
                    {reg.full_name || 'Attendee'}
                  </p>
                </div>
              </div>
              <span
                className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full shrink-0 ${
                  isConfirmed
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {isConfirmed ? 'Approved' : 'Not Approved'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200/80 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Phone size={13} className="text-primary-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">Mobile Number</p>
                  <p className="font-bold text-slate-800 font-mono truncate">{reg.phone || '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <MapPin size={13} className="text-primary-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">District</p>
                  <p className="font-bold text-slate-800 truncate">{districtName}</p>
                </div>
              </div>
            </div>
          </div>

          {!isConfirmed ? (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-amber-900 text-xs font-bold text-center">
              Contact your District Admin for Cash Approval. Once approved by District Admin and Super Admin, this pass will be activated.
            </div>
          ) : (
            <>
              {submitMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>{submitMsg}</span>
                </div>
              )}

              {/* Day 1: Welcome Kit, Breakfast, Dinner */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Day 1 {day1Date ? `• ${day1Date}` : ''}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">Welcome Kit • Breakfast • Dinner</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'welcome_kit', label: 'Welcome Kit', icon: <Gift size={16} className="text-blue-600" /> },
                    { key: 'breakfast', label: 'Breakfast', icon: <Coffee size={16} className="text-amber-600" /> },
                    { key: 'dinner', label: 'Dinner', icon: <Moon size={16} className="text-indigo-600" /> },
                  ].map(renderCheckItem)}
                </div>
              </div>

              {/* Day 2: Breakfast, Lunch */}
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Day 2 {day2Date ? `• ${day2Date}` : ''}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">Breakfast • Lunch</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { key: 'day2_breakfast', label: 'Breakfast', icon: <Coffee size={16} className="text-amber-600" /> },
                    { key: 'lunch', label: 'Lunch', icon: <Utensils size={16} className="text-orange-600" /> },
                  ].map(renderCheckItem)}
                </div>
              </div>

              <button
                type="button"
                disabled={
                  submitting ||
                  !ALL_KEYS.some((k) => selectedItems[k] && activities[k]?.status !== 'completed')
                }
                onClick={handleSubmitActivities}
                className="w-full py-3.5 px-5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-lg shadow-primary-600/20 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Check size={15} />
                    <span>Submit Selected (सबमिट करा)</span>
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
