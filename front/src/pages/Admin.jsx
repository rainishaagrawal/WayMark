import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ShieldAlert,
  Users,
  MapPin,
  Cpu,
  Sticker,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Shield,
  CheckCircle2,
  AlertTriangle,
  History,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/axios';
import { useAuth } from '../context/AuthContext';

const TABS = [
  { id: 'overview', label: 'Overview', icon: ShieldAlert },
  { id: 'users', label: 'Users & Access', icon: Users },
  { id: 'trips', label: 'Platform Trips', icon: MapPin },
  { id: 'stickers', label: 'Stickers', icon: Sticker },
  { id: 'logs', label: 'AI & Audit Logs', icon: Cpu },
];

export default function Admin() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = TABS.some((t) => t.id === searchParams.get('tab')) ? searchParams.get('tab') : 'overview';

  const setTab = (tabId) => setSearchParams({ tab: tabId });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [stats, setStats] = useState(null);
  const [aiLogs, setAiLogs] = useState(null);

  // Users tab state
  const [users, setUsers] = useState([]);
  const [usersPagination, setUsersPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const [busyUserId, setBusyUserId] = useState(null);

  // Trips tab state
  const [trips, setTrips] = useState([]);
  const [tripsPagination, setTripsPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [tripSearch, setTripSearch] = useState('');
  const [tripStatusFilter, setTripStatusFilter] = useState('');
  const [confirmDeleteTripId, setConfirmDeleteTripId] = useState(null);
  const [busyTripId, setBusyTripId] = useState(null);

  // Stickers tab state
  const [stickers, setStickers] = useState([]);
  const [busyStickerId, setBusyStickerId] = useState(null);

  // Audit logs tab state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPagination, setAuditPagination] = useState({ total: 0, page: 1, totalPages: 1 });

  const fetchOverview = useCallback(async () => {
    const [statsRes, aiRes] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/ai-logs'),
    ]);
    setStats(statsRes.data);
    setAiLogs(aiRes.data);
  }, []);

  const fetchUsers = useCallback(async (page = 1) => {
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (userSearch.trim()) params.set('search', userSearch.trim());
    if (userRoleFilter) params.set('role', userRoleFilter);
    if (userStatusFilter) params.set('status', userStatusFilter);
    const res = await api.get(`/admin/users?${params.toString()}`);
    setUsers(res.data?.users || []);
    setUsersPagination(res.data?.pagination || { total: 0, page: 1, totalPages: 1 });
  }, [userSearch, userRoleFilter, userStatusFilter]);

  const fetchTrips = useCallback(async (page = 1) => {
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (tripSearch.trim()) params.set('search', tripSearch.trim());
    if (tripStatusFilter) params.set('status', tripStatusFilter);
    const res = await api.get(`/admin/trips?${params.toString()}`);
    setTrips(res.data?.trips || []);
    setTripsPagination(res.data?.pagination || { total: 0, page: 1, totalPages: 1 });
  }, [tripSearch, tripStatusFilter]);

  const fetchStickers = useCallback(async () => {
    const res = await api.get('/admin/stickers');
    setStickers(res.data || []);
  }, []);

  const fetchAuditLogs = useCallback(async (page = 1) => {
    const res = await api.get(`/admin/audit-logs?page=${page}&limit=20`);
    setAuditLogs(res.data?.logs || []);
    setAuditPagination(res.data?.pagination || { total: 0, page: 1, totalPages: 1 });
  }, []);

  const loadAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      await Promise.all([
        fetchOverview(),
        fetchUsers(1),
        fetchTrips(1),
        fetchStickers(),
        fetchAuditLogs(1),
      ]);
    } catch (err) {
      toast.error(err.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fetchOverview, fetchUsers, fetchTrips, fetchStickers, fetchAuditLogs]);

  useEffect(() => {
    loadAll(false);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchUsers(1).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [userSearch, userRoleFilter, userStatusFilter, fetchUsers]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchTrips(1).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [tripSearch, tripStatusFilter, fetchTrips]);

  const handleToggleUserStatus = async (u) => {
    setBusyUserId(u._id);
    try {
      const res = await api.patch(`/admin/users/${u._id}/status`, { isActive: !u.isActive });
      setUsers((prev) => prev.map((item) => (item._id === u._id ? res.data : item)));
      toast.success(`${u.name} is now ${res.data.isActive ? 'Active' : 'Suspended'}`);
      fetchOverview().catch(() => {});
      fetchAuditLogs(1).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Could not update user status');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleUserRole = async (u) => {
    const nextRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
    setBusyUserId(u._id);
    try {
      const res = await api.patch(`/admin/users/${u._id}/role`, { role: nextRole });
      setUsers((prev) => prev.map((item) => (item._id === u._id ? res.data : item)));
      toast.success(`${u.name} role updated to ${nextRole}`);
      fetchOverview().catch(() => {});
      fetchAuditLogs(1).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Could not update user role');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteTrip = async (tripId) => {
    setBusyTripId(tripId);
    try {
      await api.delete(`/admin/trips/${tripId}`);
      setTrips((prev) => prev.filter((t) => t._id !== tripId));
      setConfirmDeleteTripId(null);
      toast.success('Trip and linked records deleted');
      fetchOverview().catch(() => {});
      fetchAuditLogs(1).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Failed to delete trip');
    } finally {
      setBusyTripId(null);
    }
  };

  const handleRegenerateSticker = async (sticker) => {
    setBusyStickerId(sticker._id);
    try {
      const res = await api.post(`/admin/stickers/${sticker._id}/regenerate`);
      setStickers((prev) => prev.map((s) => (s._id === sticker._id ? res.data : s)));
      toast.success(`Regenerated sticker for ${sticker.destination}`);
      fetchAuditLogs(1).catch(() => {});
    } catch (err) {
      toast.error(err.message || 'Sticker regeneration failed');
    } finally {
      setBusyStickerId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#355E4B] animate-spin" />
          <p className="text-xs text-[#8B8B8B] font-semibold">Loading Admin Control Center...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Banner matching Dashboard theme */}
      <div className="p-7 md:p-8 rounded-3xl relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm bg-gradient-to-r from-[#0F2B24] via-[#173D33] to-[#285446]">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-[10px] font-bold tracking-widest text-[#0F2B24] uppercase bg-white px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-[#355E4B]" />
              SYSTEM ADMIN CONSOLE
            </span>
            <span className="text-[10px] font-bold tracking-wider uppercase px-3 py-1 rounded-full bg-[#D4AF37]/20 text-[#F5D77A] border border-[#D4AF37]/30">
              {stats?.systemStatus || 'HEALTHY'}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="w-6 h-6 text-[#D4AF37]" />
            WayMark Platform Control Center
          </h1>
          <p className="text-xs text-white/75 mt-1 max-w-xl">
            Manage users, moderate platform trips, regenerate destination stickers, and monitor live AI usage &amp; audit trails.
          </p>
        </div>

        <button
          onClick={() => loadAll(true)}
          disabled={refreshing}
          className="relative z-10 flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-all disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Data
        </button>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#8B8B8B] uppercase font-bold tracking-wider">Registered Users</span>
            <Users className="w-4 h-4 text-[#355E4B]" />
          </div>
          <p className="text-2xl font-bold text-[#1A1A1A] mt-2">{stats?.totalUsers ?? 0}</p>
          <p className="text-[11px] text-[#355E4B] font-semibold mt-1">
            {stats?.activeUsers ?? 0} active • {stats?.totalAdmins ?? 0} admin(s)
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#8B8B8B] uppercase font-bold tracking-wider">Platform Trips</span>
            <MapPin className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#1A1A1A] mt-2">{stats?.totalTrips ?? 0}</p>
          <p className="text-[11px] text-[#8B8B8B] font-semibold mt-1">
            {stats?.completedTrips ?? 0} completed trips
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#8B8B8B] uppercase font-bold tracking-wider">Destinations &amp; Stickers</span>
            <Sticker className="w-4 h-4 text-[#355E4B]" />
          </div>
          <p className="text-2xl font-bold text-[#1A1A1A] mt-2">{stats?.totalDestinations ?? 0}</p>
          <p className="text-[11px] text-[#8B8B8B] font-semibold mt-1">
            {stats?.totalStickers ?? 0} destination stickers stored
          </p>
        </div>

        <div className="glass-card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#8B8B8B] uppercase font-bold tracking-wider">Live AI Calls</span>
            <Cpu className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-2xl font-bold text-[#1A1A1A] mt-2">{aiLogs?.totalAiPromptsProcessed ?? 0}</p>
          <p className="text-[11px] text-[#355E4B] font-semibold mt-1">
            {aiLogs?.averageLatencyMs ?? 0} ms avg • {aiLogs?.successRate ?? 100}% success
          </p>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all ${
                isActive
                  ? 'bg-[#355E4B] text-white shadow-sm'
                  : 'bg-white border border-[#E5E5E7] text-[#8B8B8B] hover:text-[#1A1A1A] hover:border-[#355E4B]/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1A1A1A] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" /> Active AI Models &amp; Runtime
              </h2>
              <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-[#EAF5EA] text-[#355E4B]">
                Live Telemetry
              </span>
            </div>

            <div className="space-y-2.5">
              {(aiLogs?.activeModels || []).map((modelName, idx) => (
                <div key={modelName} className="p-3.5 rounded-2xl glass-inset flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-[#1A1A1A]">{modelName}</p>
                    <p className="text-[11px] text-[#8B8B8B]">
                      {idx === 0 ? 'Primary LLM (Groq)' : 'Backup / Vision LLM (Gemini)'}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold text-[#355E4B] bg-[#EAF5EA] px-2.5 py-1 rounded-full">
                    Configured
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-black/5">
              <p className="text-[11px] text-[#8B8B8B]">
                Logged expenses across platform: <span className="font-bold text-[#1A1A1A]">{stats?.totalExpensesCount ?? 0}</span>
              </p>
            </div>
          </div>

          <div className="glass-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1A1A1A] flex items-center gap-2">
                <History className="w-4 h-4 text-[#355E4B]" /> Recent Admin Actions
              </h2>
              <button
                onClick={() => setTab('logs')}
                className="text-[11px] font-bold text-[#355E4B] hover:underline"
              >
                View all →
              </button>
            </div>

            {(stats?.recentAuditLogs || []).length === 0 ? (
              <p className="text-xs text-[#8B8B8B] py-6 text-center">No admin actions recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {stats.recentAuditLogs.map((log) => (
                  <div key={log._id} className="p-3 rounded-2xl glass-inset flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1A1A] truncate">{log.action}</p>
                      <p className="text-[11px] text-[#8B8B8B] truncate">{log.details}</p>
                    </div>
                    <span className="text-[10px] text-[#8B8B8B] shrink-0">
                      {new Date(log.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: USERS & ACCESS */}
      {activeTab === 'users' && (
        <div className="glass-card p-6 space-y-5">
          <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8B8B8B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full bg-white border border-[#E5E5E7] rounded-2xl pl-10 pr-4 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:border-[#355E4B]"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={userRoleFilter}
                onChange={(e) => setUserRoleFilter(e.target.value)}
                className="bg-white border border-[#E5E5E7] rounded-2xl px-3.5 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:border-[#355E4B]"
              >
                <option value="">All Roles</option>
                <option value="USER">USER</option>
                <option value="ADMIN">ADMIN</option>
              </select>

              <select
                value={userStatusFilter}
                onChange={(e) => setUserStatusFilter(e.target.value)}
                className="bg-white border border-[#E5E5E7] rounded-2xl px-3.5 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:border-[#355E4B]"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {users.length === 0 ? (
              <p className="text-xs text-[#8B8B8B] py-8 text-center">No matching users found.</p>
            ) : (
              users.map((u) => {
                const isSelf = String(u._id) === String(currentUser?._id);
                const isBusy = busyUserId === u._id;

                return (
                  <div
                    key={u._id}
                    className="p-4 rounded-2xl glass-inset flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-white border border-[#E5E5E7] flex items-center justify-center shrink-0 overflow-hidden font-bold text-xs text-[#355E4B]">
                        {u.avatar ? (
                          <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          (u.name || 'U').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-xs font-bold text-[#1A1A1A] truncate">{u.name}</h3>
                          {isSelf && (
                            <span className="text-[10px] font-bold bg-[#355E4B]/10 text-[#355E4B] px-2 py-0.5 rounded-full">
                              You
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              u.role === 'ADMIN'
                                ? 'bg-[#FFF6E1] text-[#C9A227]'
                                : 'bg-gray-100 text-[#666666]'
                            }`}
                          >
                            {u.role}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              u.isActive
                                ? 'bg-[#EAF5EA] text-[#355E4B]'
                                : 'bg-red-50 text-red-600'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8B8B8B] truncate mt-0.5">
                          {u.email} • Completed trips: {u.tripsCompletedCount || 0} • Joined {new Date(u.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        disabled={isSelf || isBusy}
                        onClick={() => handleToggleUserRole(u)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E5E5E7] bg-white hover:border-[#D4AF37] text-[11px] font-bold text-[#1A1A1A] transition-colors disabled:opacity-40"
                      >
                        <Shield className="w-3.5 h-3.5 text-[#D4AF37]" />
                        {u.role === 'ADMIN' ? 'Set User' : 'Make Admin'}
                      </button>

                      <button
                        disabled={isSelf || isBusy}
                        onClick={() => handleToggleUserStatus(u)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors disabled:opacity-40 ${
                          u.isActive
                            ? 'bg-red-50 text-red-600 hover:bg-red-100'
                            : 'bg-[#EAF5EA] text-[#355E4B] hover:bg-[#d8ecd8]'
                        }`}
                      >
                        {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {usersPagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-[11px] text-[#8B8B8B]">
                Page {usersPagination.page} of {usersPagination.totalPages} ({usersPagination.total} total)
              </p>
              <div className="flex gap-2">
                <button
                  disabled={usersPagination.page <= 1}
                  onClick={() => fetchUsers(usersPagination.page - 1)}
                  className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={usersPagination.page >= usersPagination.totalPages}
                  onClick={() => fetchUsers(usersPagination.page + 1)}
                  className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: PLATFORM TRIPS */}
      {activeTab === 'trips' && (
        <div className="glass-card p-6 space-y-5">
          <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#8B8B8B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={tripSearch}
                onChange={(e) => setTripSearch(e.target.value)}
                placeholder="Search trip destination or title..."
                className="w-full bg-white border border-[#E5E5E7] rounded-2xl pl-10 pr-4 py-2.5 text-xs text-[#1A1A1A] focus:outline-none focus:border-[#355E4B]"
              />
            </div>

            <select
              value={tripStatusFilter}
              onChange={(e) => setTripStatusFilter(e.target.value)}
              className="bg-white border border-[#E5E5E7] rounded-2xl px-3.5 py-2 text-xs text-[#1A1A1A] focus:outline-none focus:border-[#355E4B]"
            >
              <option value="">All Statuses</option>
              <option value="PLANNED">PLANNED</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>

          <div className="space-y-3">
            {trips.length === 0 ? (
              <p className="text-xs text-[#8B8B8B] py-8 text-center">No matching trips found.</p>
            ) : (
              trips.map((t) => (
                <div
                  key={t._id}
                  className="p-4 rounded-2xl glass-inset flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xs font-bold text-[#1A1A1A] truncate">
                        {t.destinationName || t.title || 'Untitled Trip'}
                      </h3>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === 'COMPLETED'
                            ? 'bg-[#EAF5EA] text-[#355E4B]'
                            : 'bg-[#FFF6E1] text-[#C9A227]'
                        }`}
                      >
                        {t.status}
                      </span>
                      {t.isAiGenerated && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/5 text-[#666666]">
                          AI Generated
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#8B8B8B] truncate mt-0.5">
                      Owner: {t.user?.name || 'Unknown'} ({t.user?.email || '—'}) • Created {new Date(t.createdAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {confirmDeleteTripId === t._id ? (
                      <>
                        <button
                          disabled={busyTripId === t._id}
                          onClick={() => handleDeleteTrip(t._id)}
                          className="px-3 py-1.5 rounded-xl bg-red-600 text-white text-[11px] font-bold hover:bg-red-700 disabled:opacity-50"
                        >
                          {busyTripId === t._id ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteTripId(null)}
                          className="px-3 py-1.5 rounded-xl bg-white border border-[#E5E5E7] text-[11px] font-bold text-[#666666]"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => setConfirmDeleteTripId(t._id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 text-[11px] font-bold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Trip
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {tripsPagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-[11px] text-[#8B8B8B]">
                Page {tripsPagination.page} of {tripsPagination.totalPages} ({tripsPagination.total} total)
              </p>
              <div className="flex gap-2">
                <button
                  disabled={tripsPagination.page <= 1}
                  onClick={() => fetchTrips(tripsPagination.page - 1)}
                  className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={tripsPagination.page >= tripsPagination.totalPages}
                  onClick={() => fetchTrips(tripsPagination.page + 1)}
                  className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: STICKERS CATALOG */}
      {activeTab === 'stickers' && (
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#1A1A1A]">Destination Stickers Catalog</h2>
              <p className="text-[11px] text-[#8B8B8B]">
                Review generated travel stickers and regenerate any broken or mismatched artwork.
              </p>
            </div>
            <span className="text-xs font-bold text-[#355E4B]">{stickers.length} stickers</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stickers.map((s) => (
              <div key={s._id} className="p-4 rounded-2xl glass-inset flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-white border border-[#E5E5E7] p-1.5 flex items-center justify-center shrink-0 overflow-hidden">
                  <img src={s.stickerUrl} alt={s.destination} className="w-full h-full object-contain" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold text-[#1A1A1A] truncate">{s.destination}</h3>
                  <p className="text-[11px] text-[#8B8B8B] truncate">
                    {s.landmark} {s.country ? `• ${s.country}` : ''}
                  </p>
                  <button
                    disabled={busyStickerId === s._id}
                    onClick={() => handleRegenerateSticker(s)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-[#E5E5E7] hover:border-[#355E4B] text-[11px] font-bold text-[#355E4B] transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${busyStickerId === s._id ? 'animate-spin' : ''}`} />
                    {busyStickerId === s._id ? 'Regenerating...' : 'Regenerate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AI & AUDIT LOGS */}
      {activeTab === 'logs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="glass-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1A1A1A] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#D4AF37]" /> Real AI Request Logs
            </h2>

            {(aiLogs?.recentLogs || []).length === 0 ? (
              <p className="text-xs text-[#8B8B8B] py-8 text-center">
                No AI calls logged yet. Generate a trip or scan a landmark to see live logs here.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                {aiLogs.recentLogs.map((log) => (
                  <div key={log._id} className="p-3 rounded-2xl glass-inset flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {log.status === 'SUCCESS' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#355E4B] shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                        )}
                        <p className="text-xs font-bold text-[#1A1A1A] truncate">
                          {log.provider} • {log.action}
                        </p>
                      </div>
                      <p className="text-[11px] text-[#8B8B8B] truncate mt-0.5">
                        {log.model} • {log.latencyMs} ms
                        {log.errorMessage ? ` • ${log.errorMessage}` : ''}
                      </p>
                    </div>
                    <span className="text-[10px] text-[#8B8B8B] shrink-0">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card p-6 space-y-4">
            <h2 className="text-sm font-bold text-[#1A1A1A] flex items-center gap-2">
              <History className="w-4 h-4 text-[#355E4B]" /> Append-Only Admin Audit Trail
            </h2>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#8B8B8B] py-8 text-center">No admin actions recorded yet.</p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
                {auditLogs.map((log) => (
                  <div key={log._id} className="p-3 rounded-2xl glass-inset flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1A1A1A]">{log.action}</p>
                      <p className="text-[11px] text-[#8B8B8B] truncate">{log.details}</p>
                      <p className="text-[10px] text-[#355E4B] font-semibold mt-0.5">
                        By {log.admin?.name || 'Admin'} ({log.admin?.email || '—'})
                      </p>
                    </div>
                    <span className="text-[10px] text-[#8B8B8B] shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {auditPagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-[11px] text-[#8B8B8B]">
                  Page {auditPagination.page} of {auditPagination.totalPages}
                </p>
                <div className="flex gap-2">
                  <button
                    disabled={auditPagination.page <= 1}
                    onClick={() => fetchAuditLogs(auditPagination.page - 1)}
                    className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    disabled={auditPagination.page >= auditPagination.totalPages}
                    onClick={() => fetchAuditLogs(auditPagination.page + 1)}
                    className="p-2 rounded-xl border border-[#E5E5E7] bg-white disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
