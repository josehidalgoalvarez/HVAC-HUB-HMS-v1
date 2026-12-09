import React, { useEffect, useState } from 'react';
import { apiClient } from '../../src/api/client';

interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'tech' | 'management';
  is_active: number;
  created_at: string | null;
}

interface UserActivity {
  tickets_created: Array<{ id: number; title: string; status: string; building: string | null; unit: string | null }>;
  tickets_assigned: Array<{ id: number; title: string; status: string; building: string | null; unit: string | null }>;
  corrections: Array<{ entity: string; field: string; old_value: string | null; new_value: string | null; reason: string | null; created_at: string | null }>;
  run_sheets: Array<{ id: number; date: string | null; status: string }>;
}

const UsersAdminView: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'tech' | 'management'>('tech');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  // Per-user update busy state
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  // Activity panel state
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [activity, setActivity] = useState<UserActivity | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Ticket reassignment state keyed by ticket id
  const [reassignTarget, setReassignTarget] = useState<Record<number, number>>({});
  const [reassignReason, setReassignReason] = useState<Record<number, string>>({});
  const [reassigningTicketId, setReassigningTicketId] = useState<number | null>(null);

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.getUsers();
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const loadActivity = async (userId: number) => {
    setSelectedUserId(userId);
    setLoadingActivity(true);
    setError(null);
    try {
      const data = await apiClient.getUserActivity(userId);
      setActivity(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load user activity.');
      setActivity(null);
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setCreating(true);
    try {
      const created = await apiClient.createUser({
        name: name.trim(),
        email: email.trim(),
        role,
        password,
      });
      setPassword('');
      setName('');
      setEmail('');
      setRole('tech');
      setNotice(`Created account for ${created.name} (${created.email}).`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (user: AdminUser, newRole: 'tech' | 'management') => {
    if (newRole === user.role) return;
    setError(null);
    setNotice(null);
    setUpdatingId(user.id);
    try {
      await apiClient.updateUser(user.id, { role: newRole });
      setNotice(`Updated role for ${user.name} to ${newRole === 'management' ? 'Management' : 'Technician'}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update role.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleActive = async (user: AdminUser) => {
    const nextActive = user.is_active === 1 ? 0 : 1;
    setError(null);
    setNotice(null);
    setUpdatingId(user.id);
    try {
      await apiClient.updateUser(user.id, { is_active: nextActive });
      setNotice(nextActive === 1 ? `Activated ${user.name}.` : `Deactivated ${user.name}.`);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update account status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleReassign = async (ticketId: number) => {
    const targetUserId = reassignTarget[ticketId];
    const reason = (reassignReason[ticketId] || '').trim();
    if (!targetUserId) {
      setError('Select an active user to reassign this ticket.');
      return;
    }
    if (!reason) {
      setError('Enter a reason for reassigning this ticket.');
      return;
    }
    setError(null);
    setNotice(null);
    setReassigningTicketId(ticketId);
    try {
      const res = await apiClient.assignTicket(ticketId, targetUserId, reason);
      setNotice(`Ticket #${ticketId} reassigned to ${res.assigned_tech_name}.`);
      setReassignReason((prev) => ({ ...prev, [ticketId]: '' }));
      if (selectedUserId !== null) {
        await loadActivity(selectedUserId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reassign ticket.');
    } finally {
      setReassigningTicketId(null);
    }
  };

  const activeUsers = users.filter((u) => u.is_active === 1);
  const selectedUser = users.find((u) => u.id === selectedUserId) || null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-5 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Users and Activity</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Manage team accounts, roles, and ticket assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="h-11 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Refresh
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="flex items-start gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm font-semibold text-red-700 dark:text-red-300"
        >
          <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">error</span>
          <span>{error}</span>
        </p>
      )}

      {notice && (
        <p className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">check_circle</span>
          <span>{notice}</span>
        </p>
      )}

      {/* Create User Form */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Create User Account</h2>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="admin-create-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <input
              id="admin-create-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="admin-create-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Email
            </label>
            <input
              id="admin-create-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="admin-create-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Role
            </label>
            <select
              id="admin-create-role"
              value={role}
              onChange={(e) => setRole(e.target.value as 'tech' | 'management')}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            >
              <option value="tech">Technician</option>
              <option value="management">Management</option>
            </select>
          </div>
          <div>
            <label htmlFor="admin-create-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Temporary Password (min 8 characters)
            </label>
            <input
              id="admin-create-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end pt-1">
            <button
              id="admin-create-submit"
              type="submit"
              disabled={creating}
              className="h-11 px-5 rounded-lg bg-[#0077b6] text-white text-sm font-bold disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create account'}
            </button>
          </div>
        </form>
      </section>

      {/* Users List */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3">Team Accounts</h2>
        {loading ? (
          <p className="text-sm text-slate-500">Loading accounts...</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-slate-500">No accounts found.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {users.map((u) => (
              <div key={u.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-900 dark:text-white">{u.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                        u.is_active === 1
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {u.is_active === 1 ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">{u.email}</p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    aria-label={`Role for ${u.name}`}
                    value={u.role}
                    disabled={updatingId === u.id}
                    onChange={(e) => handleRoleChange(u, e.target.value as 'tech' | 'management')}
                    className="h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <option value="tech">Technician</option>
                    <option value="management">Management</option>
                  </select>

                  <button
                    type="button"
                    disabled={updatingId === u.id}
                    onClick={() => handleToggleActive(u)}
                    className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    {u.is_active === 1 ? 'Deactivate' : 'Activate'}
                  </button>

                  <button
                    type="button"
                    onClick={() => loadActivity(u.id)}
                    className={`h-10 px-3 rounded-lg text-xs font-semibold ${
                      selectedUserId === u.id
                        ? 'bg-[#0077b6] text-white'
                        : 'border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Activity
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Per-User Activity Panel */}
      {selectedUser && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Activity for {selectedUser.name}
            </h2>
            <button
              type="button"
              onClick={() => {
                setSelectedUserId(null);
                setActivity(null);
              }}
              className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline"
            >
              Close
            </button>
          </div>

          {loadingActivity ? (
            <p className="text-sm text-slate-500">Loading activity...</p>
          ) : activity ? (
            <div className="space-y-5">
              {/* Assigned Tickets with Reassign Control */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Assigned Tickets ({activity.tickets_assigned.length})
                </h3>
                {activity.tickets_assigned.length === 0 ? (
                  <p className="text-xs text-slate-500">No assigned tickets.</p>
                ) : (
                  <div className="space-y-3">
                    {activity.tickets_assigned.map((t) => (
                      <div key={t.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            #{t.id} {t.title}
                          </span>
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                            {t.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                          {t.building || 'Unknown building'} {t.unit ? `Unit ${t.unit}` : ''}
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <select
                            aria-label={`Reassign ticket ${t.id} to`}
                            value={reassignTarget[t.id] ?? ''}
                            onChange={(e) =>
                              setReassignTarget((prev) => ({ ...prev, [t.id]: Number(e.target.value) }))
                            }
                            className="h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                          >
                            <option value="">Select active user...</option>
                            {activeUsers
                              .filter((candidate) => candidate.id !== selectedUser.id)
                              .map((candidate) => (
                                <option key={candidate.id} value={candidate.id}>
                                  {candidate.name} ({candidate.role === 'management' ? 'Management' : 'Technician'})
                                </option>
                              ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Reason for reassignment"
                            aria-label={`Reason for reassigning ticket ${t.id}`}
                            value={reassignReason[t.id] ?? ''}
                            onChange={(e) =>
                              setReassignReason((prev) => ({ ...prev, [t.id]: e.target.value }))
                            }
                            className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                          />
                          <button
                            type="button"
                            disabled={reassigningTicketId === t.id}
                            onClick={() => handleReassign(t.id)}
                            className="h-10 px-3 rounded-lg bg-[#0077b6] text-white text-xs font-bold disabled:opacity-50"
                          >
                            {reassigningTicketId === t.id ? 'Saving...' : 'Reassign'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Created Tickets */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Created Tickets ({activity.tickets_created.length})
                </h3>
                {activity.tickets_created.length === 0 ? (
                  <p className="text-xs text-slate-500">No created tickets.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {activity.tickets_created.map((t) => (
                      <li key={t.id} className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                        #{t.id} {t.title} ({t.status}) {t.building ? `- ${t.building}` : ''} {t.unit ? `Unit ${t.unit}` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Recent Corrections */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Recent Corrections ({activity.corrections.length})
                </h3>
                {activity.corrections.length === 0 ? (
                  <p className="text-xs text-slate-500">No corrections logged.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {activity.corrections.map((c, idx) => (
                      <li key={idx} className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                        {c.entity} {c.field}: {c.old_value ?? 'empty'} to {c.new_value ?? 'empty'}
                        {c.reason ? ` (${c.reason})` : ''}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Recent Run Sheets */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-2">
                  Recent Run Sheets ({activity.run_sheets.length})
                </h3>
                {activity.run_sheets.length === 0 ? (
                  <p className="text-xs text-slate-500">No run sheets logged.</p>
                ) : (
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                    {activity.run_sheets.map((rs) => (
                      <li key={rs.id} className="p-2 rounded bg-slate-50 dark:bg-slate-950">
                        Run Sheet #{rs.id}: {rs.date || 'No date'} ({rs.status})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
};

export default UsersAdminView;
