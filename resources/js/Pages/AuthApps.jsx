import React, { useState, useEffect, useRef } from 'react';
import { Head, Link } from '@inertiajs/react';
import DashboardLayout from '@/Layouts/DashboardLayout';
import { FaPlusCircle, FaCopy, FaEllipsisV } from 'react-icons/fa';
import toast from 'react-hot-toast';
import axios from 'axios';

export default function AuthAppIndex() {
  const [apps, setApps] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ app_name: '', full_name: '', email: '', whitelisted_ips: '', description: '', permissions: [] });
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [dropdownOpenId, setDropdownOpenId] = useState(null);
  const [dropdownPos, setDropdownPos] = useState({ x: 0, y: 0 });
  const [showTokenId, setShowTokenId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'delete' | 'status', id: number }
  const dropdownRef = useRef(null);

  const PERMISSION_GROUPS = [
    { label: 'Individual', items: [
      { key: 'individual.lookup', label: 'Tax ID lookup' },
      { key: 'individual.register', label: 'Complete registration' },
    ]},
    { label: 'Non-Individual', items: [
      { key: 'non_individual.lookup', label: 'Tax ID lookup' },
      { key: 'non_individual.register', label: 'Complete registration' },
    ]},
    { label: 'Resolve & verify', items: [
      { key: 'resolve', label: 'Resolve cooperatives and MDAs' },
      { key: 'verify', label: 'Tax ID verification' },
    ]},
    { label: 'Reference data', items: [
      { key: 'lookups.view', label: 'View reference lookups' },
    ]},
    { label: 'Administration', items: [
      { key: 'api_keys.manage', label: 'Manage partner API keys' },
      { key: 'admins.manage', label: 'Manage admins' },
      { key: 'logs.view', label: 'View JRB activity log' },
    ]},
  ];

  const togglePermission = (key) => {
    setForm((f) => ({
      ...f,
      permissions: f.permissions.includes(key)
        ? f.permissions.filter((p) => p !== key)
        : [...f.permissions, key],
    }));
  };

  const appById = (id) => apps.find((a) => a.id === id);

  const fetchApps = async () => {
    try {
      const response = await axios.get('/api/v1/auth-apps');
      setApps(response.data.data);
    } catch (err) {
      toast.error('Failed to load apps');
    }
  };

  useEffect(() => {
    fetchApps();
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownOpenId !== null && dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpenId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [dropdownOpenId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingId) {
        await axios.put(`/api/v1/auth-apps/${editingId}`, form);
        toast.success('App updated successfully!');
      } else {
        await axios.post('/api/v1/generate-token', form);
        toast.success('Token generated successfully!');
      }
      setForm({ app_name: '', whitelisted_ips: '', description: '' });
      setShowModal(false);
      setEditingId(null);
      fetchApps();
    } catch (error) {
      if (error.response?.status === 422) {
        Object.values(error.response.data.messages).flat().forEach((msg) => toast.error(msg));
      } else {
        toast.error('Something went wrong.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (app) => {
    setForm({
      app_name: app.app_name,
      full_name: app.full_name || '',
      email: app.email || '',
      whitelisted_ips: app.whitelisted_ips.join(', '),
      description: app.description || '',
      permissions: app.permissions || [],
    });
    setEditingId(app.id);
    setShowModal(true);
  };

  const handleToggleStatus = async (id) => {
    try {
      await axios.patch(`/api/v1/auth-apps/${id}/status`);
      toast.success('Status updated!');
      fetchApps();
    } catch {
      toast.error('Failed to update status.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/api/v1/auth-apps/${id}`);
      toast.success('App deleted.');
      fetchApps();
    } catch {
      toast.error('Failed to delete.');
    }
  };

  const handleCopyToken = (token) => {
    navigator.clipboard.writeText(token);
    toast.success('Token copied!');
  };

  return (
    <>
      <Head title="Authorized Apps" />
      <DashboardLayout>
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-green-700">Authorized Apps</h1>
      {/* Back Button */}
     <Link
            href={`/dashboard`}
            className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800"
          >
            ← Back to Dashboard
          </Link>

          <button
            onClick={() => {
      setForm({ app_name: '', full_name: '', email: '', whitelisted_ips: '', description: '', permissions: [] });
              setEditingId(null);
              setShowModal(true);
            }}
            className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800 flex items-center gap-2"
          >
            <FaPlusCircle /> New App
          </button>
        </div>

        <div className="overflow-x-auto bg-white shadow rounded-lg p-4">
          <table className="min-w-full table-auto text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="py-2 px-4">App Name</th>
                <th className="py-2 px-4">Contact Name</th>
                <th className="py-2 px-4">Email</th>
                <th className="py-2 px-4">Token</th>
                <th className="py-2 px-4">Whitelisted IPs</th>
                <th className="py-2 px-4">Status</th>
                <th className="py-2 px-4">Last Access</th>
                <th className="py-2 px-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((app) => (
                <tr key={app.id} className="border-b hover:bg-gray-50">
                  <td className="py-2 px-4">{app.app_name}</td>
                  <td className="py-2 px-4">{app.full_name || '—'}</td>
                  <td className="py-2 px-4 text-xs">{app.email || '—'}</td>
                  <td className="py-2 px-4 text-xs">
                    {showTokenId === app.id ? (
                      <span className="break-all">{app.token}</span>
                    ) : (
                      '••••••••••••••••'
                    )}
                    <button
                      className="ml-2 text-blue-600 hover:text-blue-800"
                      onClick={() => {
                        if (showTokenId === app.id) {
                          setShowTokenId(null);
                        } else {
                          setShowTokenId(app.id);
                          handleCopyToken(app.token);
                        }
                      }}
                      title="Copy token"
                    >
                      <FaCopy />
                    </button>
                  </td>
                  <td className="py-2 px-4">{app.whitelisted_ips?.join(', ')}</td>
                  <td className="py-2 px-4">
                    <span
                      className={`inline-block px-2 py-1 rounded-full text-xs ${
                        app.status ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {app.status ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-2 px-4">{app.last_accessed_at || 'Never'}</td>
                  <td className="py-2 px-4">
                    <button onClick={(e) => {
                      setDropdownPos({ x: e.clientX, y: e.clientY });
                      setDropdownOpenId(dropdownOpenId === app.id ? null : app.id);
                    }}>
                      <FaEllipsisV />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Actions dropdown (rendered outside table to avoid overflow clipping) */}
        {dropdownOpenId !== null && (
          <div
            ref={dropdownRef}
            className="fixed bg-white border border-gray-200 rounded-lg shadow-lg z-[60] w-48"
            style={{
              left: dropdownPos.x - 150,
              top: dropdownPos.y + 8,
            }}
          >
            <button
              className="block w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              onClick={(e) => {
                e.stopPropagation();
                handleEdit(appById(dropdownOpenId));
                setDropdownOpenId(null);
              }}
            >
              Edit
            </button>
            <button
              className="block w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              onClick={(e) => {
                e.stopPropagation();
                const app = appById(dropdownOpenId);
                setConfirmAction({ type: 'status', id: app.id });
                setDropdownOpenId(null);
              }}
            >
              {appById(dropdownOpenId).status ? 'Deactivate' : 'Activate'}
            </button>
            <button
              className="block w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 text-sm"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmAction({ type: 'delete', id: dropdownOpenId });
                setDropdownOpenId(null);
              }}
            >
              Delete
            </button>
          </div>
        )}

        {/* App Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-xl font-bold text-green-700 mb-4">
                  {editingId ? 'Edit App' : 'Register New App'}
                </h2>
                <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium">App Name</label>
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded p-2"
                    value={form.app_name}
                    onChange={(e) => setForm({ ...form, app_name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Contact Full Name</label>
                  <input
                    type="text"
                    className="w-full border border-gray-300 rounded p-2"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    required
                    placeholder="e.g. John Doe"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Contact Email</label>
                  <input
                    type="email"
                    className="w-full border border-gray-300 rounded p-2"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                    placeholder="consultant@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium">Whitelisted IPs</label>
                    <input
                      type="text"
                      className="w-full border border-gray-300 rounded p-2"
                      placeholder="Comma separated"
                      value={form.whitelisted_ips}
                      onChange={(e) => setForm({ ...form, whitelisted_ips: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium">Description</label>
                    <textarea
                      className="w-full border border-gray-300 rounded p-2"
                      rows={3}
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Permissions</label>
                    <p className="text-xs text-gray-500 mb-3">Select the endpoints this API key may call.</p>
                    <div className="space-y-2">
                      {PERMISSION_GROUPS.map((group) => (
                        <div key={group.label} className="mb-3">
                          <div className="text-xs font-semibold text-gray-700 mb-1 uppercase tracking-wider">
                            {group.label}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {group.items.map((item) => (
                              <label
                                key={item.key}
                                className="flex items-center gap-2 p-1.5 border border-gray-300 rounded hover:bg-gray-50 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={form.permissions.includes(item.key)}
                                  onChange={() => togglePermission(item.key)}
                                  className="w-4 h-4 text-green-700 border-gray-300 rounded focus:ring-green-500"
                                />
                                <span className="text-sm">{item.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      className="text-gray-600 hover:text-black"
                      onClick={() => {
                        setShowModal(false);
                        setEditingId(null);
                      }}
                      disabled={loading}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="bg-green-700 text-white px-4 py-2 rounded hover:bg-green-800"
                      disabled={loading}
                    >
                      {loading ? 'Submitting...' : editingId ? 'Update' : 'Submit'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Modal */}
        {confirmAction && (
          <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-sm">
              <h2 className="text-lg font-semibold text-gray-800 mb-4">
                {confirmAction.type === 'delete' ? 'Delete App' : 'Change App Status'}
              </h2>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to {confirmAction.type === 'delete' ? 'delete this app' : 'toggle the status'}?
              </p>
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setConfirmAction(null)}
                  className="px-4 py-2 text-gray-600 hover:text-black"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    const { type, id } = confirmAction;
                    setConfirmAction(null);
                    if (type === 'delete') {
                      await handleDelete(id);
                    } else {
                      await handleToggleStatus(id);
                    }
                  }}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}
      </DashboardLayout>
    </>
  );
}
