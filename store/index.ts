import { configureStore, combineReducers } from '@reduxjs/toolkit'
import { persistStore, persistReducer, FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from 'redux-persist'
import storage from 'redux-persist/lib/storage'
import authReducer from './slices/authSlice'
import organizationsReducer from './slices/organizationsSlice'
import assetsReducer from './slices/assetsSlice'
import apiCacheReducer from './slices/apiCacheSlice'
import dashboardReducer from './slices/dashboardSlice'
import issuesReducer from './slices/issuesSlice'
import notificationsReducer from './slices/notificationsSlice'

// Persist configuration for auth and organizations
const persistConfig = {
  key: 'root',
  storage,
  whitelist: ['auth', 'organizations'], // Only persist auth and organizations
  // Don't persist assets and apiCache as they should be fresh on each session
}

// Separate config for auth to ensure it's persisted
const authPersistConfig = {
  key: 'auth',
  storage,
  whitelist: ['user', 'token', 'isAuthenticated'],
}

// Separate config for organizations
const organizationsPersistConfig = {
  key: 'organizations',
  storage,
  whitelist: ['organizations', 'selectedOrganizationId'],
}

const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authReducer),
  organizations: persistReducer(organizationsPersistConfig, organizationsReducer),
  assets: assetsReducer,
  apiCache: apiCacheReducer,
  dashboard: dashboardReducer,
  issues: issuesReducer,
  notifications: notificationsReducer,
})

const persistedReducer = persistReducer(persistConfig, rootReducer)

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
})

export const persistor = persistStore(store)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

