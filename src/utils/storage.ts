import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SECURE_KEYS = new Set(['crm_token', 'crm_refresh_token']);
const memoryWebTokens = new Map<string, string>();

export async function getStoredItem(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web' && SECURE_KEYS.has(key)) {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
      return memoryWebTokens.get(key) ?? null;
    }
    if (Platform.OS !== 'web' && SECURE_KEYS.has(key)) {
      return await SecureStore.getItemAsync(key);
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setStoredItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web' && SECURE_KEYS.has(key)) {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, value);
      } else {
        memoryWebTokens.set(key, value);
      }
      await AsyncStorage.removeItem(key);
      return;
    }
    if (Platform.OS !== 'web' && SECURE_KEYS.has(key)) {
      await SecureStore.setItemAsync(key, value);
      await AsyncStorage.removeItem(key);
      return;
    }
    await AsyncStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / fallback errors
  }
}

export async function removeStoredItem(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web' && SECURE_KEYS.has(key)) {
      memoryWebTokens.delete(key);
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
      await AsyncStorage.removeItem(key);
      return;
    }
    if (Platform.OS !== 'web' && SECURE_KEYS.has(key)) {
      await SecureStore.deleteItemAsync(key);
      return;
    }
    await AsyncStorage.removeItem(key);
  } catch {
    // Ignore
  }
}
