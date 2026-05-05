import React, { useEffect, useState } from 'react';
import { Shield, Users } from 'lucide-react';

import { useAuth } from '../App';
import { Seo } from '../components/Seo';
import { Button } from '../components/Button';
import { fetchAdminUsers, updateAdminUserRole } from '../services/api';
import { AdminUserSummary } from '../types';

export const Admin: React.FC = () => {
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingUserId, setSavingUserId] = useState<string | number | null>(null);

  useEffect(() => {
    const loadUsers = async () => {
      setLoading(true);
      setError(null);
      try {
        setUsers(await fetchAdminUsers());
      } catch (loadError) {
        console.error('Failed to load users', loadError);
        setError('Could not load users right now.');
      } finally {
        setLoading(false);
      }
    };

    loadUsers();
  }, []);

  const handleRoleChange = async (
    targetUser: AdminUserSummary,
    nextRole: 'user' | 'admin'
  ) => {
    setSavingUserId(targetUser.id);
    try {
      const updated = await updateAdminUserRole(targetUser.id, nextRole);
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
    } catch (saveError) {
      console.error('Failed to update role', saveError);
      setError('Could not update role. Please try again.');
    } finally {
      setSavingUserId(null);
    }
  };

  return (
    <div className="min-h-screen py-10 px-6 md:px-12 max-w-6xl mx-auto w-full">
      <Seo
        title="Admin Access | Nullify"
        description="Manage users and roles in Nullify."
        canonicalPath="/admin"
        robots="noindex,nofollow"
      />

      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-full border border-teal-400/30 bg-navy-800 flex items-center justify-center">
          <Shield className="w-6 h-6 text-teal-400" />
        </div>
        <div>
          <p className="text-sm uppercase tracking-widest text-teal-400">Admin</p>
          <h1 className="text-3xl font-bold text-white">Role management</h1>
          <p className="text-gray-400 text-sm mt-1">
            Signed in as {user?.email}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-teal-400" />
        </div>
      ) : error ? (
        <div className="text-red-200 bg-red-950/40 border border-red-500/30 p-6 rounded-lg">
          {error}
        </div>
      ) : (
        <section className="bg-navy-800/60 border border-white/10 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
            <div className="flex items-center gap-3">
              <Users className="w-5 h-5 text-teal-400" />
              <span className="text-white font-semibold">Users</span>
            </div>
            <span className="text-sm text-gray-400">{users.length} total</span>
          </div>

          <div className="divide-y divide-white/5">
            {users.map((entry) => (
              <div
                key={entry.id}
                className="grid grid-cols-1 md:grid-cols-[1.5fr_120px_180px] gap-4 px-6 py-4 items-center"
              >
                <div className="min-w-0">
                  <p className="text-white font-medium truncate">{entry.email}</p>
                  <p className="text-xs text-gray-500">
                    Created {entry.created_at ? new Date(entry.created_at).toLocaleString() : 'unknown'}
                  </p>
                </div>

                <span className={`text-sm font-medium ${entry.role === 'admin' ? 'text-teal-400' : 'text-gray-300'}`}>
                  {entry.role}
                </span>

                <div className="flex gap-2 justify-start md:justify-end">
                  <Button
                    type="button"
                    variant={entry.role === 'user' ? 'primary' : 'outline'}
                    className="!px-3 !py-2 text-sm"
                    disabled={savingUserId === entry.id || entry.role === 'user'}
                    onClick={() => handleRoleChange(entry, 'user')}
                  >
                    User
                  </Button>
                  <Button
                    type="button"
                    variant={entry.role === 'admin' ? 'primary' : 'outline'}
                    className="!px-3 !py-2 text-sm"
                    disabled={savingUserId === entry.id || entry.role === 'admin'}
                    onClick={() => handleRoleChange(entry, 'admin')}
                  >
                    Admin
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
