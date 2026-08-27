import React, { useState } from "react";
import { EmergencyContact } from "../types";
import { EmergencyDispatchService } from "../utils/emergencyDispatch";
import { Users, Plus, Trash2, Check, Star, X, Phone, UserCheck } from "lucide-react";

interface EmergencyContactsManagerProps {
  isOpen: boolean;
  onClose: () => void;
  contacts: EmergencyContact[];
  onUpdateContacts: (contacts: EmergencyContact[]) => void;
}

export const EmergencyContactsManager: React.FC<EmergencyContactsManagerProps> = ({
  isOpen,
  onClose,
  contacts,
  onUpdateContacts,
}) => {
  const [editingList, setEditingList] = useState<EmergencyContact[]>(contacts);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newRelation, setNewRelation] = useState("Family");

  if (!isOpen) return null;

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;

    const newContact: EmergencyContact = {
      id: `contact-${Date.now()}`,
      name: newName.trim(),
      phone: newPhone.trim(),
      relationship: newRelation.trim() || "Family",
      isPrimary: editingList.length === 0,
    };

    const updated = [...editingList, newContact];
    setEditingList(updated);
    EmergencyDispatchService.saveContacts(updated);
    onUpdateContacts(updated);

    setNewName("");
    setNewPhone("");
    setNewRelation("Family");
  };

  const handleDeleteContact = (id: string) => {
    const updated = editingList.filter((c) => c.id !== id);
    if (updated.length > 0 && !updated.some((c) => c.isPrimary)) {
      updated[0].isPrimary = true;
    }
    setEditingList(updated);
    EmergencyDispatchService.saveContacts(updated);
    onUpdateContacts(updated);
  };

  const handleSetPrimary = (id: string) => {
    const updated = editingList.map((c) => ({
      ...c,
      isPrimary: c.id === id,
    }));
    setEditingList(updated);
    EmergencyDispatchService.saveContacts(updated);
    onUpdateContacts(updated);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="bg-zinc-900 px-4 py-3.5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-red-500/20 text-red-400 border border-red-500/30">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-telemetry font-bold text-sm text-zinc-100 tracking-wider">
                EMERGENCY CONTACTS (SMS RECIPIENTS)
              </h2>
              <span className="text-[11px] text-zinc-400">Notified during accidents or severe distress</span>
            </div>
          </div>
          <button
            id="btn-close-contacts-modal"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contacts List */}
        <div className="p-4 overflow-y-auto space-y-3 flex-1">
          <div className="space-y-2">
            {editingList.map((contact) => (
              <div
                key={contact.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                  contact.isPrimary
                    ? "bg-red-950/20 border-red-500/50 shadow-md shadow-red-950/20"
                    : "bg-zinc-900/80 border-zinc-800"
                }`}
              >
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => handleSetPrimary(contact.id)}
                    className={`p-1.5 rounded-lg border transition-colors ${
                      contact.isPrimary
                        ? "bg-red-500 text-white border-red-400"
                        : "bg-zinc-800 text-zinc-500 border-zinc-700 hover:text-zinc-300"
                    }`}
                    title={contact.isPrimary ? "Primary SMS Recipient" : "Set as Primary"}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-zinc-100">{contact.name}</span>
                      {contact.isPrimary && (
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-red-500/20 text-red-400 border border-red-500/30 font-bold uppercase">
                          PRIMARY
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-400 flex items-center gap-1.5 mt-0.5">
                      <Phone className="w-3 h-3 text-emerald-400" />
                      <span>{contact.phone}</span>
                      <span className="text-zinc-400">• {contact.relationship}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteContact(contact.id)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-zinc-800 transition-colors"
                  title="Remove Contact"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add New Contact Form */}
          <form onSubmit={handleAddContact} className="bg-zinc-900/90 p-3.5 rounded-xl border border-zinc-800 space-y-2.5 mt-4">
            <span className="text-xs font-semibold text-zinc-200 block">Add Family / Emergency Member:</span>
            
            <div className="space-y-2">
              <input
                id="input-contact-name"
                type="text"
                placeholder="Full Name (e.g. Sarah / Mom)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-red-500"
                required
              />

              <div className="grid grid-cols-2 gap-2">
                <input
                  id="input-contact-phone"
                  type="tel"
                  placeholder="+1 (555) 000-0000"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-red-500 font-mono"
                  required
                />
                <input
                  id="input-contact-relation"
                  type="text"
                  placeholder="Relationship (e.g. Spouse)"
                  value={newRelation}
                  onChange={(e) => setNewRelation(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 placeholder-zinc-400 focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            <button
              id="btn-add-contact"
              type="submit"
              className="w-full py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add Emergency Contact</span>
            </button>
          </form>

        </div>

        {/* Footer */}
        <div className="bg-zinc-900 px-4 py-3 border-t border-zinc-800 flex justify-end">
          <button
            id="btn-save-contacts-done"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
