import React, { useState } from 'react';
import { ChecklistItem } from '../types';
import { X, Plus, Trash2, Edit3, Save, Layers, Sparkles, Check } from 'lucide-react';

interface ManageChecklistModalProps {
  checklistItems: ChecklistItem[];
  onClose: () => void;
  onAddChecklistItem: (item: ChecklistItem) => void;
  onDeleteChecklistItem: (id: string) => void;
}

export const ManageChecklistModal: React.FC<ManageChecklistModalProps> = ({
  checklistItems,
  onClose,
  onAddChecklistItem,
  onDeleteChecklistItem,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'Penilaian' | 'Perangkat Ajar' | 'Kurikulum' | 'Administrasi Guru'>('Perangkat Ajar');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    const newItem: ChecklistItem = {
      id: `item-${Date.now()}`,
      title: cleanTitle.slice(0, 200),
      description: description.trim().slice(0, 500),
      category,
      isRequired: true,
      order: checklistItems.length + 1,
      visibility: 'school',
    };

    onAddChecklistItem(newItem);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-100 animate-in fade-in zoom-in duration-200">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/30">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold">Kelola Item Checklist Administrasi</h3>
              <p className="text-xs text-slate-400">Tambah atau sesuaikan daftar perangkat administrasi semester</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          
          {/* Add Form */}
          <form onSubmit={handleAdd} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-600" />
              <span>Tambah Item Checklist Baru</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  required
                  maxLength={200}
                  placeholder="Judul Dokumen (cth: 8. Portofolio Projek P5)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as any)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="Perangkat Ajar">Perangkat Ajar</option>
                  <option value="Penilaian">Penilaian</option>
                  <option value="Kurikulum">Kurikulum</option>
                  <option value="Administrasi Guru">Administrasi Guru</option>
                </select>
              </div>
            </div>

            <div>
              <input
                type="text"
                maxLength={500}
                placeholder="Deskripsi singkat dokumen..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-sm transition flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah ke Checklist
              </button>
            </div>
          </form>

          {/* List of current items */}
          <div className="space-y-3">
            <h4 className="font-bold text-slate-900 text-sm">Daftar Item Saat Ini ({checklistItems.length})</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
              {checklistItems.map((item, idx) => (
                <div key={item.id} className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition">
                  <div className="space-y-0.5 pr-4">
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="text-xs font-bold text-slate-500">#{idx + 1}</span>
                      <h5 className="font-bold text-slate-800 text-sm">{item.title}</h5>
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200 font-medium">
                        {item.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{item.description}</p>
                  </div>

                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteChecklistItem(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-lg"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition shrink-0"
                      title="Hapus Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition"
          >
            Selesai
          </button>
        </div>

      </div>
    </div>
  );
};
