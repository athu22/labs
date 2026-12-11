import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import eventApi from '../services/eventApi';
import DigitalTicket from '../components/DigitalTicket';
import { Loader2, ArrowLeft, AlertCircle, Gift, Utensils, Moon, Check, CheckCircle2, User } from 'lucide-react';

const TicketView = () => {
  const { code } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedItems, setSelectedItems] = useState({
    welcome_kit: false,
    lunch: false,
    dinner: false,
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
    const toSubmit = ['welcome_kit', 'lunch', 'dinner'].filter(
      (k) => selectedItems[k] && activities[k]?.status !== 'completed'
    );
    if (toSubmit.length === 0) {
      alert('कृपया किमान एक पर्याय (Welcome Kit, Lunch किंवा Dinner) टिक करा.');
      return;
    }

    setSubmitting(true);
    setSubmitMsg('');
    try {
      const updated = { ...activities };
      const doneNames = [];
      for (const activityType of toSubmit) {
        try {
          const res = await eventApi.post('/activities/record', {
            ticketId: data.ticket.id,
            activityType,
          });
          updated[activityType] = {
            status: 'completed',
            completedAt: res.data?.completedAt || new Date().toISOString(),
          };
          doneNames.push(activityType.replace('_', ' ').toUpperCase());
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
      }
      setData((prev) => ({ ...prev, activities: updated }));
      setSelectedItems({ welcome_kit: false, lunch: false, dinner: false });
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
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white gap-4">
        <Loader2 className="animate-spin text-primary-500" size={32} />
        <p className="text-xs font-black uppercase tracking-widest text-slate-400">Loading Smart Ticket</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white text-center">
        <div className="w-16 h-16 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-3xl flex items-center justify-center mb-6">
          <AlertCircle size={32} />
        </div>
        <h2 className="text-2xl font-black mb-2">Ticket Not Found</h2>
        <p className="text-slate-400 text-sm max-w-md mb-8">{error || 'The requested ticket could not be located.'}</p>
        <Link
          to="/events"
          className="px-6 py-3 bg-primary-600 hover:bg-primary-500 text-white font-black text-xs uppercase tracking-widest rounded-xl transition-all"
        >
          View All Events
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 pt-28 pb-16 px-4">
      <div className="max-w-xl mx-auto mb-6 flex items-center justify-between">
        <Link
          to="/events"
          className="inline-flex items-center gap-2 text-xs font-black text-slate-400 hover:text-white uppercase tracking-widest transition-colors"
        >
          <ArrowLeft size={14} /> Back to Events
        </Link>
        <span className="text-[10px] font-black uppercase tracking-widest text-primary-400 font-mono">
          {code}
        </span>
      </div>

      {data.type === 'confirmed_ticket' && (
        <div className="max-w-xl mx-auto mb-6 bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                <User size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Attendee Name
                </p>
                <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                  {data.registration?.full_name || 'Attendee'}
                </h2>
              </div>
            </div>
            <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 shrink-0">
              Verified Pass
            </span>
          </div>

          {submitMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{submitMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { key: 'welcome_kit', label: 'Welcome Kit', icon: <Gift size={16} className="text-blue-600" /> },
              { key: 'lunch', label: 'Lunch', icon: <Utensils size={16} className="text-orange-600" /> },
              { key: 'dinner', label: 'Dinner', icon: <Moon size={16} className="text-indigo-600" /> },
            ].map((item) => {
              const alreadyDone = data.activities?.[item.key]?.status === 'completed';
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
            })}
          </div>

          <button
            type="button"
            disabled={
              submitting ||
              !['welcome_kit', 'lunch', 'dinner'].some(
                (k) => selectedItems[k] && data.activities?.[k]?.status !== 'completed'
              )
            }
            onClick={handleSubmitActivities}
            className="w-full py-3 px-5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-black uppercase tracking-wider shadow-md shadow-primary-600/20 flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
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
        </div>
      )}

      <DigitalTicket
        ticket={data.ticket}
        registration={data.registration}
        event={data.event}
        isProvisional={data.type === 'provisional_pass'}
      />
    </div>
  );
};

export default TicketView;
