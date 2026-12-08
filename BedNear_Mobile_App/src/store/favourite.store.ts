
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { api } from '../services/api';

const TOKEN_KEY = 'bednear_access_token';

type FavoriteResponse = {
  favorites?: Array<{
    listingId?: string;
    listing?: {
      id: string;
    };
  }>;
};

type FavouriteState = {
  ids: string[];
  anonymousIds: string[];
  initialized: boolean;

  initialize: () => Promise<void>;
  toggle: (id: string) => Promise<void>;
  has: (id: string) => boolean;
  clearAuthenticated: () => void;
};

async function getServerFavouriteIds(): Promise<string[]> {
  const response = await api.get<FavoriteResponse>(
    '/profile/favorites'
  );

  return (response.data.favorites ?? [])
    .map(item => item.listingId ?? item.listing?.id)
    .filter((id): id is string => Boolean(id));
}

export const useFavouriteStore = create<FavouriteState>()(
  persist(
    (set, get) => ({
      ids: [],
      anonymousIds: [],
      initialized: false,

      // Restore favourites after app launch or login.
      initialize: async () => {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);

        // Guest user: restore device favourites.
        if (!token) {
          set({
            ids: get().anonymousIds,
            initialized: true,
          });
          return;
        }

        // Do not show another account's previous local IDs.
        set({ ids: [] });

        try {
          // Get existing account favourites.
          const serverIds = await getServerFavouriteIds();

          // Merge guest favourites into the logged-in account.
          const guestIds = get().anonymousIds;

          if (guestIds.length > 0) {
            await Promise.allSettled(
              guestIds.map(id =>
                api.post(`/profile/favorites/${encodeURIComponent(id)}`)
              )
            );
          }

          // Fetch the final server state.
          const finalIds = await getServerFavouriteIds();

          set({
            ids: [...new Set([...serverIds, ...finalIds])],
            anonymousIds: [],
            initialized: true,
          });
        } catch (error) {
          console.error(
            '[BedNear] Could not synchronize favourites:',
            error
          );

          // Do not expose another account's previous favourites.
          set({
            ids: get().anonymousIds,
            initialized: true,
          });
        }
      },

      // Save locally for guests, on the backend for logged-in users.
      toggle: async (id: string) => {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);

        const currentIds = get().ids;
        const isSaved = currentIds.includes(id);

        const updatedIds = isSaved
          ? currentIds.filter(item => item !== id)
          : [...currentIds, id];

        // Guest user: device storage only.
        if (!token) {
          set({
            ids: updatedIds,
            anonymousIds: updatedIds,
          });
          return;
        }

        // Logged-in user: optimistic UI update.
        set({ ids: updatedIds });

        try {
          if (isSaved) {
            await api.delete(
              `/profile/favorites/${encodeURIComponent(id)}`
            );
          } else {
            await api.post(
              `/profile/favorites/${encodeURIComponent(id)}`
            );
          }
        } catch (error) {
          console.error(
            '[BedNear] Favourite update failed:',
            error
          );

          // Revert if backend request fails.
          set({ ids: currentIds });
        }
      },

      has: (id: string) => get().ids.includes(id),

      // Call when the user logs out.
      clearAuthenticated: () => {
        set({
          ids: get().anonymousIds,
          initialized: false,
        });
      },
    }),

    {
      name: 'bednear-favourites',
      storage: createJSONStorage(() => AsyncStorage),

      // Persist only guest favourites.
      // Account favourites must always be restored from the backend.
      partialize: state => ({
        ids: state.anonymousIds,
        anonymousIds: state.anonymousIds,
      }) as FavouriteState,
    }
  )
);
