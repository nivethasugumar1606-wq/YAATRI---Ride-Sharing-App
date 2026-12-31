import React, { useEffect, useState, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Shield, Users, Car, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../services/api';

const PIE_COLORS = ['#F28B24', '#171717', '#269B68', '#E53935'];

export default function AdminDashboardPage() {
  const { user, openAuthModal } = useAuth();
  const { t } = useLanguage();
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('bookings');

  const load = useCallback(async () => {
    if (user?.role !== 'admin') return;
    try {
      setData(await apiRequest('/admin/overview'));
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [user, showToast]);

  useEffect(() => { load(); }, [load]);

  async function verifyDriver(id, status) {
    await apiRequest(`/admin/drivers/${id}/verify`, { method: 'PUT', body: { status } });
    showToast(`Driver status updated to ${status}.`, 'success');
    load();
  }

  async function resolveIncident(id) {
    await apiRequest(`/admin/incidents/${id}`, { method: 'PUT', body: { status: 'resolved' } });
    showToast('Safety incident marked resolved.', 'success');
    load();
  }

  if (user?.role !== 'admin') {
    return (
      <div className="container page-shell">
        <div className="card" style={{ maxWidth: 520, margin: '40px auto', textAlign: 'center', padding: 36 }}>
          <Shield size={34} color="var(--orange)" style={{ margin: '0 auto 10px' }} />
          <h2>Administrator Access Required</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 6 }}>
            Admin routes are protected by role-based access control. Demo Admin: <strong>admin@yaatri.in</strong> / <strong>Admin@123</strong>.
          </p>
          <button className="btn btn-primary" style={{ marginTop: 14 }} onClick={() => openAuthModal('login')}>Sign In as Admin</button>
        </div>
      </div>
    );
  }

  if (!data) return <div className="container page-shell"><div className="card">Loading admin analytics...</div></div>;

  const { metrics, vehicleDistribution } = data;
  const ridePie = [
    { name: 'Active', value: metrics.activeRides },
    { name: 'Completed', value: metrics.completedRides },
    { name: 'Shared', value: metrics.sharedRides },
    { name: 'Cancelled', value: metrics.cancelledRides },
  ];

  return (
    <div className="container page-shell">
      <div className="section-head">
        <div>
          <span className="pill pill-dark" style={{ marginBottom: 6 }}>RBAC Protected Admin Portal</span>
          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)' }}>{t('adminDashTitle')}</h1>
          <p className="section-sub">Live database metrics, driver verification, ride analytics, safety incidents, and feedback.</p>
        </div>
        <button className="btn btn-outline" onClick={load}>Refresh Data</button>
      </div>

      {/* KPIs */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="card"><div style={{ fontSize: '0.78rem', color: 'var(--text-2)', display: 'flex', gap: 5, alignItems: 'center' }}><Users size={14} /> Users</div><div className="stat-value">{metrics.totalUsers}</div></div>
        <div className="card"><div style={{ fontSize: '0.78rem', color: 'var(--text-2)', display: 'flex', gap: 5, alignItems: 'center' }}><Car size={14} /> Drivers</div><div className="stat-value">{metrics.totalDrivers}</div></div>
        <div className="card"><div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Total Bookings ({metrics.activeRides} active)</div><div className="stat-value">{metrics.totalBookings}</div></div>
        <div className="card"><div style={{ fontSize: '0.78rem', color: 'var(--text-2)' }}>Completed Revenue</div><div className="stat-value" style={{ color: 'var(--orange-deep)' }}>₹{metrics.revenue.toLocaleString()}</div></div>
      </div>

      {/* Charts */}
      <div className="grid-2" style={{ marginBottom: 22 }}>
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Vehicle Fleet Distribution</h3>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={vehicleDistribution}>
                <XAxis dataKey="name" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Bar dataKey="count" fill="#F28B24" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h3 style={{ fontSize: '1.05rem', marginBottom: 12 }}>Ride Status & Sharing Breakdown</h3>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={ridePie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                  {ridePie.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Management Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {[
          ['bookings', `Bookings (${data.bookings.length})`],
          ['drivers', `Drivers (${data.drivers.length})`],
          ['users', `Users (${data.users.length})`],
          ['incidents', `Safety Incidents (${data.incidents.length})`],
          ['reviews', `Feedback (${data.reviews.length})`],
        ].map(([k, lbl]) => (
          <button key={k} className={`btn btn-sm ${tab === k ? 'btn-primary' : 'btn-outline'}`} onClick={() => setTab(k)}>
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'bookings' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Code</th><th>Route</th><th>Vehicle</th><th>Seats</th><th>Fare</th><th>Status</th></tr></thead>
            <tbody>
              {data.bookings.map((b) => (
                <tr key={b.id}>
                  <td><strong>{b.booking_code}</strong></td>
                  <td>{b.pickup_area} → {b.dest_area}</td>
                  <td>{b.vehicle_type.toUpperCase()}</td>
                  <td>{b.party_size}</td>
                  <td>₹{b.confirmed_fare || b.total_estimated_fare}</td>
                  <td><span className={`pill ${b.status === 'completed' ? 'pill-success' : b.status === 'cancelled' ? 'pill-danger' : 'pill-orange'}`}>{b.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'drivers' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Driver</th><th>Vehicle</th><th>Plate</th><th>Trips</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {data.drivers.map((d) => (
                <tr key={d.id}>
                  <td><strong>{d.full_name}</strong><div style={{ fontSize: '0.75rem', color: 'var(--text-2)' }}>{d.phone}</div></td>
                  <td>{d.model_name} ({d.vehicle_type?.toUpperCase()})</td>
                  <td>{d.plate_number}</td>
                  <td>{d.total_trips}</td>
                  <td><span className={`pill ${d.verification_status === 'verified' ? 'pill-success' : 'pill-warning'}`}>{d.verification_status}</span></td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => verifyDriver(d.id, d.verification_status === 'verified' ? 'suspended' : 'verified')}>
                      {d.verification_status === 'verified' ? 'Suspend' : 'Verify'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'users' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Name</th><th>Email</th><th>Mobile</th><th>Role</th></tr></thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td><strong>{u.full_name || u.fullName}</strong></td>
                  <td>{u.email}</td>
                  <td>{u.phone}</td>
                  <td><span className="pill pill-muted" style={{ textTransform: 'uppercase' }}>{u.role}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'incidents' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Type</th><th>Notes</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {data.incidents.length === 0 ? (
                <tr><td colSpan={4}>No safety incidents recorded.</td></tr>
              ) : (
                data.incidents.map((inc) => (
                  <tr key={inc.id}>
                    <td><span className="pill pill-danger"><AlertTriangle size={11} /> {inc.incident_type}</span></td>
                    <td>{inc.notes || inc.message_prepared || '—'}</td>
                    <td><span className={`pill ${inc.status === 'resolved' ? 'pill-success' : 'pill-warning'}`}>{inc.status}</span></td>
                    <td>
                      {inc.status !== 'resolved' && (
                        <button className="btn btn-success btn-sm" onClick={() => resolveIncident(inc.id)}>
                          <CheckCircle2 size={13} /> Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>User</th><th>Rating</th><th>Safety</th><th>Tag</th><th>Comment</th></tr></thead>
            <tbody>
              {data.reviews.map((rv) => (
                <tr key={rv.id}>
                  <td><strong>{rv.user_name}</strong></td>
                  <td>{rv.rating}/5</td>
                  <td>{rv.safety_rating}/5</td>
                  <td><span className="pill pill-muted">{rv.behavior_tag}</span></td>
                  <td>{rv.comment || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
