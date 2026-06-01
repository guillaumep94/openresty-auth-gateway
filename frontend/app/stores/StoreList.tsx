"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import StoreFormModal from "./StoreFormModal";
import DeleteModal from "./DeleteModal";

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
  stores: Store[];
  isManager: boolean;
  fetchError?: boolean;
}

export default function StoreList({ stores, isManager, fetchError }: Props) {
  const router = useRouter();
  const [showAdd,     setShowAdd]     = useState(false);
  const [editStore,   setEditStore]   = useState<Store | null>(null);
  const [deleteStore, setDeleteStore] = useState<Store | null>(null);

  const refresh = () => router.refresh();

  return (
    <>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Stores</h1>
          {!fetchError && (
            <p className="text-gray-500 dark:text-gray-400 mt-1">
              {stores.length} store{stores.length !== 1 ? "s" : ""}
            </p>
          )}
        </div>
        {isManager && (
          <button
            onClick={() => setShowAdd(true)}
            className="bg-gray-900 dark:bg-white text-white dark:text-gray-900 text-sm px-4 py-2 rounded-lg hover:bg-gray-700 dark:hover:bg-gray-100 transition-colors font-medium"
          >
            + Add store
          </button>
        )}
      </div>

      {fetchError ? (
        <p className="text-center text-sm text-red-500 dark:text-red-400 py-16">
          Failed to load stores. Please try again later.
        </p>
      ) : stores.length === 0 ? (
        <p className="text-center text-sm text-gray-400 dark:text-gray-500 py-16">
          No stores yet.{isManager ? " Use the button above to add one." : ""}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {stores.map((store) => (
            <StoreCard
              key={store.id}
              store={store}
              isManager={isManager}
              onEdit={() => setEditStore(store)}
              onDelete={() => setDeleteStore(store)}
            />
          ))}
        </div>
      )}

      {(showAdd || editStore) && (
        <StoreFormModal
          store={editStore}
          onClose={() => { setShowAdd(false); setEditStore(null); }}
          onSaved={() => { setShowAdd(false); setEditStore(null); refresh(); }}
        />
      )}

      {deleteStore && (
        <DeleteModal
          store={deleteStore}
          onClose={() => setDeleteStore(null)}
          onDeleted={() => { setDeleteStore(null); refresh(); }}
        />
      )}
    </>
  );
}

function StoreCard({
  store,
  isManager,
  onEdit,
  onDelete,
}: {
  store: Store;
  isManager: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 hover:shadow-md transition-shadow flex flex-col">
      <div className="flex items-start justify-between mb-1">
        <h2 className="font-semibold text-gray-900 dark:text-white">{store.name}</h2>
        {isManager && (
          <div className="flex gap-1 ml-2 shrink-0">
            <button
              onClick={onEdit}
              className="text-xs px-2 py-1 rounded border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Edit
            </button>
            <button
              onClick={onDelete}
              className="text-xs px-2 py-1 rounded border border-red-200 dark:border-red-800 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      <p className="text-sm text-gray-500 dark:text-gray-400 mb-3">
        {store.address}, {store.postal_code} {store.city}
      </p>

      {store.phone && (
        <p className="text-sm text-gray-700 dark:text-gray-300 mb-4">
          <span className="text-gray-400 dark:text-gray-500">📞 </span>
          <a href={`tel:${store.phone}`} className="hover:underline">
            {store.phone}
          </a>
        </p>
      )}

      {store.opening_hours && (
        <div className="border-t border-gray-100 dark:border-gray-700 pt-3 mt-auto">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2 uppercase tracking-wide">
            Opening hours
          </p>
          <div className="space-y-1">
            {Object.entries(store.opening_hours).map(([day, hours]) => (
              <div key={day} className="flex justify-between text-xs">
                <span className="text-gray-500 dark:text-gray-400">{day}</span>
                <span className={hours === "Closed" ? "text-red-400 dark:text-red-400" : "text-gray-700 dark:text-gray-300"}>
                  {hours}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
