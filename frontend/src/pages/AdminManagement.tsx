/**
 * AdminManagement page — user ban/activate, vendor approve/deactivate
 */

import { useState, useEffect } from 'react';
import { adminService, collectionService } from '../services';
import { LoadingSpinner } from '../components';
import { useToastStore } from '../store';
import { CollectionDTO } from '../types';

interface UserRow {
  id: string;
  email: string;
  name: string;
  role: string;
  active: boolean;
  createdAt: string;
}

interface VendorRow {
  id: string;
  name: string;
  active: boolean;
  ownerEmail: string;
}

type Tab = 'users' | 'vendors' | 'collections';

export default function AdminManagement() {
  const [tab, setTab] = useState<Tab>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [collections, setCollections] = useState<CollectionDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const { success, error: showError } = useToastStore();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [usersData, vendorsData] = await Promise.all([
        adminService.listUsers({ page: 0, size: 100 }),
        adminService.listVendors(),
      ]);
      setUsers(Array.isArray(usersData?.content) ? usersData.content : Array.isArray(usersData) ? usersData : []);
      setVendors(Array.isArray(vendorsData) ? vendorsData : []);

      // Load collections
      collectionService.getAllAdmin().then((data) => {
        setCollections(Array.isArray(data) ? data : []);
      }).catch(() => {});
    } catch (err: any) {
      showError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleUser = async (userId: string, currentActive: boolean) => {
    try {
      setActionLoading(userId);
      await adminService.setUserStatus(userId, !currentActive);
      success(`User ${currentActive ? 'banned' : 'activated'}`);
      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, active: !currentActive } : u))
      );
    } catch (err: any) {
      showError(err.message || 'Failed to update user');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleVendor = async (vendorId: string, currentActive: boolean) => {
    try {
      setActionLoading(vendorId);
      await adminService.approveVendor(vendorId, !currentActive);
      success(`Vendor ${currentActive ? 'deactivated' : 'approved'}`);
      setVendors((prev) =>
        prev.map((v) => (v.id === vendorId ? { ...v, active: !currentActive } : v))
      );
    } catch (err: any) {
      showError(err.message || 'Failed to update vendor');
    } finally {
      setActionLoading(null);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      !search ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.name?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-6">Admin Management</h1>

        {/* Tabs */}
        <div className="flex space-x-1 bg-gray-200 rounded-lg p-1 mb-6">
          <button
            onClick={() => setTab('users')}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors ${
              tab === 'users' ? 'bg-white text-primary-700 shadow' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Users ({users.length})
          </button>
          <button
            onClick={() => setTab('vendors')}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors ${
              tab === 'vendors' ? 'bg-white text-primary-700 shadow' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Vendors ({vendors.length})
          </button>
          <button
            onClick={() => setTab('collections')}
            className={`flex-1 py-2 px-4 text-sm font-medium rounded-md transition-colors ${
              tab === 'collections' ? 'bg-white text-primary-700 shadow' : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Collections ({collections.length})
          </button>
        </div>

        {/* Users tab */}
        {tab === 'users' && (
          <>
            <div className="mb-4">
              <input
                type="text"
                placeholder="Search users by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td className="px-6 py-4 text-sm text-gray-900">{user.name || '—'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{user.email}</td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                          {user.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            user.active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {user.active ? 'Active' : 'Banned'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => handleToggleUser(user.id, user.active)}
                          disabled={actionLoading === user.id}
                          className={`px-3 py-1 text-sm rounded-lg font-medium disabled:opacity-50 ${
                            user.active
                              ? 'bg-red-100 text-red-700 hover:bg-red-200'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          }`}
                        >
                          {user.active ? 'Ban' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Vendors tab */}
        {tab === 'vendors' && (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {vendors.map((vendor) => (
                  <tr key={vendor.id}>
                    <td className="px-6 py-4 text-sm text-gray-900">{vendor.name}</td>
                    <td className="px-6 py-4">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          vendor.active
                            ? 'bg-green-100 text-green-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {vendor.active ? 'Active' : 'Pending'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => handleToggleVendor(vendor.id, vendor.active)}
                        disabled={actionLoading === vendor.id}
                        className={`px-3 py-1 text-sm rounded-lg font-medium disabled:opacity-50 ${
                          vendor.active
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-green-100 text-green-700 hover:bg-green-200'
                        }`}
                      >
                        {vendor.active ? 'Deactivate' : 'Approve'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Collections tab */}
        {tab === 'collections' && (
          <AdminCollectionsTab collections={collections} onReload={() => { collectionService.getAllAdmin().then((data) => setCollections(Array.isArray(data) ? data : [])).catch(() => {}); }} />
        )}
      </div>
    </div>
  );
}

/* ── AdminCollectionsTab — curated collections CRUD ── */
function AdminCollectionsTab({ collections, onReload }: { collections: CollectionDTO[]; onReload: () => void }) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', description: '', imageUrl: '', sortOrder: 0, isActive: true, vendorIds: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [allVendors, setAllVendors] = useState<{ id: string; name: string }[]>([]);
  const { success, error: showError } = useToastStore();

  // Load vendor list for the picker
  useEffect(() => {
    adminService.listVendors().then((data: any[]) => {
      setAllVendors(Array.isArray(data) ? data.map((v: any) => ({ id: v.id, name: v.name })) : []);
    }).catch(() => {});
  }, []);

  const resetForm = () => {
    setForm({ title: '', description: '', imageUrl: '', sortOrder: 0, isActive: true, vendorIds: [] });
    setEditId(null);
    setShowForm(false);
  };

  const handleEdit = (coll: CollectionDTO) => {
    setForm({
      title: coll.title,
      description: coll.description || '',
      imageUrl: coll.imageUrl || '',
      sortOrder: coll.sortOrder || 0,
      isActive: coll.isActive !== false,
      vendorIds: coll.vendorIds || [],
    });
    setEditId(coll.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim()) { showError('Title is required'); return; }
    try {
      setSaving(true);
      if (editId) {
        await collectionService.update(editId, form);
        success('Collection updated!');
      } else {
        await collectionService.create(form);
        success('Collection created!');
      }
      resetForm();
      onReload();
    } catch (err: any) {
      showError(err?.message || 'Failed to save collection');
    } finally { setSaving(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this collection?')) return;
    try {
      await collectionService.remove(id);
      success('Collection deleted');
      onReload();
    } catch (err: any) {
      showError(err?.message || 'Failed to delete collection');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-900">Curated Collections</h2>
        <button onClick={() => { resetForm(); setShowForm(true); }} className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-semibold">
          + New Collection
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl shadow p-6 mb-6 space-y-4">
          <h3 className="font-bold text-gray-900">{editId ? 'Edit Collection' : 'New Collection'}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Sort Order</label>
              <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: +e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" />
            </div>
            <div className="flex items-center">
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="rounded" />
                Active
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Vendors</label>
              {allVendors.length === 0 ? (
                <p className="text-xs text-gray-400">Loading vendors...</p>
              ) : (
                <div className="border rounded-lg p-2 max-h-40 overflow-y-auto space-y-1">
                  {allVendors.map((v) => (
                    <label key={v.id} className="flex items-center gap-2 text-sm text-gray-700 hover:bg-gray-50 rounded px-1 py-0.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.vendorIds.includes(v.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setForm({ ...form, vendorIds: [...form.vendorIds, v.id] });
                          } else {
                            setForm({ ...form, vendorIds: form.vendorIds.filter((id) => id !== v.id) });
                          }
                        }}
                        className="rounded"
                      />
                      {v.name}
                    </label>
                  ))}
                </div>
              )}
              {form.vendorIds.length > 0 && (
                <p className="text-xs text-gray-500 mt-1">{form.vendorIds.length} vendor(s) selected</p>
              )}
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={handleSave} disabled={saving} className="px-5 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-semibold disabled:opacity-50">
              {saving ? 'Saving...' : editId ? 'Update' : 'Create'}
            </button>
            <button onClick={resetForm} className="px-5 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 text-sm">Cancel</button>
          </div>
        </div>
      )}

      {collections.length === 0 ? (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <p className="text-gray-500">No collections yet. Create your first curated list!</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Title</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Slug</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Vendors</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {collections.map((coll) => (
                <tr key={coll.id}>
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">{coll.title}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{coll.slug}</td>
                  <td className="px-6 py-4 text-sm text-gray-500">{coll.vendorCount ?? 0}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${coll.isActive !== false ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-500'}`}>
                      {coll.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right space-x-2">
                    <button onClick={() => handleEdit(coll)} className="text-sm text-primary-600 hover:text-primary-700 font-medium">Edit</button>
                    <button onClick={() => handleDelete(coll.id)} className="text-sm text-red-500 hover:text-red-600 font-medium">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
