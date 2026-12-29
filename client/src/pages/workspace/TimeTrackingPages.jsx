import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Clock3, FileCheck2, Plus, Send, XCircle, Eye, X, Check, Clock, UserRound, Briefcase, Filter } from 'lucide-react';
import { api } from '../../services/api';
import { shortDate } from '../../utils/format';

const startOfWeek = (value) => { const d = new Date(value); d.setHours(0,0,0,0); d.setDate(d.getDate() - ((d.getDay()+6)%7)); return d; };
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const weekDays = start => Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d;});

export function TimeLogsPage({ onCreate }) {
  const [week,setWeek]=useState(()=>startOfWeek(new Date()));
  const [entries,setEntries]=useState([]); const [error,setError]=useState(''); const [loading,setLoading]=useState(true);
  const days=useMemo(()=>weekDays(week),[week]);
  async function load(){setLoading(true);setError('');try{const from=isoDay(days[0]),to=isoDay(days[6]);const data=await api(`/time-entries?from=${from}&to=${to}`);setEntries(data.entries||[]);}catch(e){setError(e.message);}finally{setLoading(false);}}
  useEffect(()=>{load();},[week]);
  const total=entries.reduce((s,e)=>s+Number(e.hours||0),0);
  const dayTotal=d=>entries.filter(e=>isoDay(new Date(e.date))===isoDay(d)).reduce((s,e)=>s+Number(e.hours||0),0);
  return <><div className="page-heading"><div><p className="eyebrow">EFFORT TRACKING</p><h1>Time Logs</h1><p className="muted">Review your work week and keep project effort accurate.</p></div><button className="btn btn-primary" onClick={onCreate}><Plus size={16}/> Add Time Log</button></div>
    <section className="panel" style={{padding:20,marginBottom:18}}><div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}><div><div style={{fontWeight:700}}>My Time Logs</div><div className="muted" style={{fontSize:13}}>Weekly view · {shortDate(days[0])} – {shortDate(days[6])}</div></div><div style={{display:'flex',alignItems:'center',gap:8}}><button className="icon-btn" aria-label="Previous week" onClick={()=>setWeek(d=>{const n=new Date(d);n.setDate(n.getDate()-7);return n;})}><ArrowLeft size={17}/></button><button className="btn btn-ghost" onClick={()=>setWeek(startOfWeek(new Date()))}>This week</button><button className="icon-btn" aria-label="Next week" onClick={()=>setWeek(d=>{const n=new Date(d);n.setDate(n.getDate()+7);return n;})}><ArrowRight size={17}/></button></div></div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(70px,1fr))',gap:8,marginTop:22}}>{days.map((d,i)=><div key={isoDay(d)} style={{background:'#171b27',border:'1px solid #292f40',borderRadius:10,padding:'12px 8px',textAlign:'center'}}><div className="muted" style={{fontSize:11}}>{d.toLocaleDateString(undefined,{weekday:'short'}).toUpperCase()}</div><div style={{fontSize:18,fontWeight:700,margin:'5px 0'}}>{d.getDate()}</div><div style={{color:'#78a0ff',fontWeight:700,fontSize:13}}>{dayTotal(d).toFixed(1)}h</div></div>)}</div>
      <div style={{display:'flex',justifyContent:'space-between',marginTop:18,paddingTop:16,borderTop:'1px solid #292f40'}}><span className="muted">Total logged this week</span><strong style={{fontSize:20}}>{total.toFixed(1)} hours</strong></div>
    </section>
    {error&&<div className="error-banner">{error}</div>}
    <section className="panel table-panel"><div className="panel-head"><div><h2>Time entries</h2><p>{entries.length} entries this week</p></div></div>{loading?<div className="empty-state">Loading time entries…</div>:entries.length?<div style={{overflowX:'auto'}}><table><thead><tr><th>Date</th><th>Project</th><th>Task</th><th>Work note</th><th>Hours</th><th>Type</th></tr></thead><tbody>{entries.map(e=><tr key={e._id}><td>{shortDate(e.date)}</td><td>{e.project?.name||'—'}</td><td>{e.task?.title||'—'}</td><td>{e.note||'—'}</td><td><b>{Number(e.hours).toFixed(1)}h</b></td><td>{e.billable?'Billable':'Non-billable'}</td></tr>)}</tbody></table></div>:<div className="empty-state"><Clock3 size={28}/><b>No time logged for this week</b><p>Add an entry to track work against a project.</p><button className="btn btn-primary" onClick={onCreate}>Log your first entry</button></div>}</section>
  </>;
}

export function TimesheetsPage({ approvals = false }) {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState({});
  const [filter, setFilter] = useState(approvals ? 'Submitted' : 'All');
  const [selected, setSelected] = useState(null);
  const [decision, setDecision] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      // Managers receive all workspace timesheets; the server limits members to their own.
      const data = await api('/timesheets');
      setItems(data.timesheets || []);
    } catch (e) {
      setError(e.message || 'Could not load timesheets.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [approvals]);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      await api('/timesheets/submit', {
        method: 'POST',
        body: JSON.stringify({ weekStart: isoDay(startOfWeek(new Date())) })
      });
      await load();
    } catch (e) {
      setError(e.message || 'Could not submit this week.');
    } finally {
      setBusy(false);
    }
  }

  async function review(id, choice) {
    setBusy(true);
    setError('');
    try {
      await api(`/timesheets/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision: choice, note: note[id] || '' })
      });
      setDecision(null);
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message || 'Could not review this timesheet.');
    } finally {
      setBusy(false);
    }
  }

  const counts = {
    Submitted: items.filter(x => x.status === 'Submitted').length,
    Approved: items.filter(x => x.status === 'Approved').length,
    Rejected: items.filter(x => x.status === 'Rejected').length
  };
  const visible = items.filter(item => filter === 'All' || item.status === filter);
  const fmtHours = value => `${Number(value || 0).toFixed(1)}h`;
  const weekLabel = item => `${shortDate(item.weekStart)} – ${shortDate(item.weekEnd)}`;

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">{approvals ? 'TEAM TIME REVIEW' : 'EFFORT REVIEW'}</p>
          <h1>{approvals ? 'Timesheet Approvals' : 'Timesheets'}</h1>
          <p className="muted">
            {approvals
              ? 'Review your team’s submitted working hours and record approval decisions.'
              : 'Submit your weekly time logs and track their review status.'}
          </p>
        </div>
        {!approvals && (
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            <Send size={16} /> {busy ? 'Submitting…' : 'Submit this week'}
          </button>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      {approvals && (
        <div className="approval-summary-grid">
          <div className="approval-summary-card approval-pending">
            <span className="approval-summary-icon"><Clock size={18} /></span>
            <strong>{counts.Submitted}</strong>
            <span>Pending review</span>
          </div>
          <div className="approval-summary-card approval-approved">
            <span className="approval-summary-icon"><CheckCircle2 size={18} /></span>
            <strong>{counts.Approved}</strong>
            <span>Approved</span>
          </div>
          <div className="approval-summary-card approval-rejected">
            <span className="approval-summary-icon"><XCircle size={18} /></span>
            <strong>{counts.Rejected}</strong>
            <span>Rejected</span>
          </div>
        </div>
      )}

      <section className="panel approval-list-panel">
        <div className="approval-list-header">
          <div>
            <h2>{approvals ? 'Team submissions' : 'My submissions'}</h2>
            <p>{approvals ? 'Select a submission to inspect its logged hours.' : 'Your weekly timesheet history.'}</p>
          </div>
          <div className="approval-filter-wrap">
            <Filter size={15} />
            <select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter timesheets">
              <option value={approvals ? 'Submitted' : 'All'}>{approvals ? 'Pending' : 'All statuses'}</option>
              {approvals && <option value="All">All statuses</option>}
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="approval-empty-state"><Clock3 size={25} /><b>Loading timesheets…</b></div>
        ) : visible.length ? (
          <div className="approval-card-list">
            {visible.map(item => (
              <article className="approval-timesheet-card" key={item._id}>
                <div className="approval-person-block">
                  <div className="approval-person-avatar">{(item.user?.name || 'M').slice(0, 1).toUpperCase()}</div>
                  <div className="approval-person-copy">
                    <strong>{item.user?.name || 'Workspace member'}</strong>
                    <span>{item.user?.email || 'Team timesheet'}</span>
                  </div>
                </div>
                <div className="approval-week-block">
                  <span className="approval-meta-label">WEEK</span>
                  <strong>{weekLabel(item)}</strong>
                  <span className="approval-submitted-date">Submitted {item.submittedAt ? shortDate(item.submittedAt) : '—'}</span>
                </div>
                <div className="approval-hours-block">
                  <strong>{fmtHours(item.totalHours)}</strong>
                  <span>Logged</span>
                </div>
                <div className="approval-card-actions">
                  <span className={`approval-status approval-status-${String(item.status || '').toLowerCase()}`}>{item.status}</span>
                  <button className="btn btn-ghost approval-view-button" onClick={() => setSelected(item)}>
                    <Eye size={15} /> View details
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="approval-empty-state">
            <span className="approval-empty-icon"><FileCheck2 size={27} /></span>
            <b>{filter === 'Submitted' ? 'You’re all caught up' : `No ${filter === 'All' ? '' : filter.toLowerCase() + ' '}timesheets yet`}</b>
            <p>{approvals
              ? (filter === 'Submitted' ? 'New team submissions will appear here when someone submits their weekly timesheet.' : 'There are no timesheets in this status for the current workspace.')
              : 'Once you submit a week for review, its status and decision will appear here.'}</p>
          </div>
        )}
      </section>

      {selected && (
        <div className="approval-modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setSelected(null); }}>
          <section className="approval-detail-modal" role="dialog" aria-modal="true" aria-labelledby="approval-detail-title">
            <header className="approval-detail-header">
              <div>
                <p className="eyebrow">TIMESHEET REVIEW</p>
                <h2 id="approval-detail-title">{selected.user?.name || 'Team member'}’s timesheet</h2>
                <p>{weekLabel(selected)}</p>
              </div>
              <button className="icon-btn" onClick={() => setSelected(null)} aria-label="Close details"><X size={19} /></button>
            </header>
            <div className="approval-detail-stats">
              <div><span>Total hours</span><strong>{fmtHours(selected.totalHours)}</strong></div>
              <div><span>Status</span><strong>{selected.status}</strong></div>
              <div><span>Submitted</span><strong>{selected.submittedAt ? shortDate(selected.submittedAt) : '—'}</strong></div>
            </div>
            <div className="approval-entry-heading"><h3>Logged work</h3><span>{selected.entries?.length || 0} entries</span></div>
            {selected.entries?.length ? (
              <div className="approval-entry-list">
                {selected.entries.map(entry => (
                  <div className="approval-entry-row" key={entry._id}>
                    <div className="approval-entry-icon"><Briefcase size={16} /></div>
                    <div className="approval-entry-copy">
                      <strong>{entry.project?.name || 'No project selected'}</strong>
                      <span>{entry.task?.title || entry.note || 'Work log'}</span>
                      <small>{shortDate(entry.date)}{entry.billable ? ' · Billable' : ' · Non-billable'}</small>
                    </div>
                    <strong className="approval-entry-hours">{fmtHours(entry.hours)}</strong>
                  </div>
                ))}
              </div>
            ) : (
              <div className="approval-no-entries">No individual time entries were included in this timesheet.</div>
            )}
            {selected.reviewNote && (
              <div className="approval-existing-note"><b>Review note</b><p>{selected.reviewNote}</p></div>
            )}
            {approvals && selected.status === 'Submitted' && (
              <div className="approval-review-form">
                <label htmlFor="approval-review-note">Review note <span>(optional)</span></label>
                <textarea id="approval-review-note" rows={3} placeholder="Add context for your decision…" value={note[selected._id] || ''} onChange={e => setNote(prev => ({ ...prev, [selected._id]: e.target.value }))} />
                <div className="approval-review-actions">
                  <button className="btn btn-ghost" disabled={busy} onClick={() => setDecision('Rejected')}><XCircle size={15} /> Reject</button>
                  <button className="btn btn-primary" disabled={busy} onClick={() => setDecision('Approved')}><CheckCircle2 size={15} /> Approve timesheet</button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {decision && selected && (
        <div className="approval-confirm-backdrop" role="presentation">
          <section className="approval-confirm-dialog" role="alertdialog" aria-modal="true">
            <span className={`approval-confirm-icon ${decision === 'Approved' ? 'is-approved' : 'is-rejected'}`}>
              {decision === 'Approved' ? <CheckCircle2 size={23} /> : <XCircle size={23} />}
            </span>
            <h3>{decision === 'Approved' ? 'Approve this timesheet?' : 'Reject this timesheet?'}</h3>
            <p>{decision === 'Approved'
              ? 'This will mark the submitted working hours as approved and notify the team member.'
              : 'This will mark the timesheet as rejected. The team member will be notified.'}</p>
            <div className="approval-confirm-actions">
              <button className="btn btn-ghost" disabled={busy} onClick={() => setDecision(null)}>Go back</button>
              <button className="btn btn-primary" disabled={busy} onClick={() => review(selected._id, decision)}>
                {busy ? 'Saving…' : `Confirm ${decision.toLowerCase()}`}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
