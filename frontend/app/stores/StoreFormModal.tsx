"use client";

import { useState } from "react";
import { useToast } from "../components/ToastProvider";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

interface OpeningHours {
  [day: string]: string;
}

interface Store {
  id: number;
  name: string;
  address: string;
  postal_code: string;
  city: string;
  phone: string | null;
  opening_hours: OpeningHours | null;
}

interface Props {
  store: Store | null; // null = create mode
  onClose: () => void;
  onSaved: () => void;
}

function defaultHours(store: Store | null): Record<string, string> {
  const base = store?.opening_hours ?? {};
  return Object.fromEntries(DAYS.map((d) => [d, base[d] ?? ""]));
}

export default function StoreFormModal({ store, onClose, onSaved }: Props) {
  const { toast } = useToast();
  const [name,       setName]       = useState(store?.name        ?? "");
  const [address,    setAddress]    = useState(store?.address     ?? "");
  const [postalCode, setPostalCode] = useState(store?.postal_code ?? "");
  const [city,       setCity]       = useState(store?.city        ?? "");
  const [phone,      setPhone]      = useState(store?.phone       ?? "");
  const [hours,      setHours]      = useState<Record<string, string>>(defaultHours(store));
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState<string | null>(null);

  function setDay(day: string, value: string) {
    setHours((prev) => ({ ...prev, [day]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const opening_hours = Object.fromEntries(
      Object.entries(hours).filter(([, v]) => v.trim() !== "")
    );

    const body = {
      name,
      address,
      postal_code: postalCode,
      city,
      phone:         phone.trim() || null,
      opening_hours: Object.keys(opening_hours).length > 0 ? opening_hours : null,
    };

    const url    = store ? `/api/stores/${store.id}` : "/api/stores";
    const method = store ? "PATCH" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        toast(store ? "Store updated" : "Store added");
        onSaved();
      } else {
        const json = await res.json().catch(() => ({}));
        setError(json.message ?? (res.status === 403 ? "Forbidden" : "Failed to save store"));
        setLoading(false);
      }
    } catch {
      setError("Network error — please try again");
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl w-full max-w-lg my-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            {store ? "Edit store" : "Add store"}
          </h2>
          <button onClick={onClose} className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 text-xl leading-none">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          <Field label="Name" required>
            <input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} />
          </Field>
          <Field label="Address" required>
            <input value={address} onChange={(e) => setAddress(e.target.value)} required className={inputCls} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Postal code" required>
              <input value={postalCode} onChange={(e) => setPostalCode(e.target.value)} required className={inputCls} />
            </Field>
            <Field label="City" required>
              <input value={city} onChange={(e) => setCity(e.target.value)} required className={inputCls} />
            </Field>
          </div>
          <Field label="Phone">
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+33.1.XX.XX.XX.XX" className={inputCls} />
          </Field>

          <div>
            <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Opening hours <span className="text-gray-400 dark:text-gray-500 font-normal">(leave blank to omit)</span></p>
            <div className="space-y-2">
              {DAYS.map((day) => (
                <div key={day} className="flex items-center gap-3">
                  <span className="text-sm text-gray-500 dark:text-gray-400 w-24 shrink-0">{day}</span>
                  <input
                    value={hours[day]}
                    onChange={(e) => setDay(day, e.target.value)}
                    placeholder='e.g. 09:00–18:00 or "Closed"'
                    className={inputCls + " flex-1"}
                  />
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <div className="flex gap-3 justify-end pt-2 border-t border-gray-100 dark:border-gray-700">
            <button type="button" onClick={onClose} disabled={loading}
              className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={loading}
              className="px-4 py-2 text-sm rounded-lg bg-gray-900 text-white hover:bg-gray-700 transition-colors disabled:opacity-50">
              {loading ? "Saving…" : store ? "Save changes" : "Add store"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const inputCls = "w-full rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-400 placeholder:text-gray-400 dark:placeholder:text-gray-500";

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
        {label}{required && <span className="text-red-400 ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}
