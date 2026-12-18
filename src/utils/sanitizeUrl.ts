import { Linking } from 'react-native';
import { showAlert } from './notify';

export function sanitizeUrl(url?: string | null, defaultProtocol = 'https://'): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  if (/^(https?|mailto|tel):/i.test(trimmed)) {
    return encodeURI(trimmed);
  }

  if (trimmed.startsWith('//')) {
    return encodeURI(`https:${trimmed}`);
  }

  return encodeURI(`${defaultProtocol}${trimmed}`);
}

export async function safeOpenExternalUrl(url?: string | null): Promise<boolean> {
  const safe = sanitizeUrl(url);
  if (!safe || !/^https?:/i.test(safe)) {
    showAlert('Blocked Unsafe Link', 'This link uses an unsupported or unsafe protocol.');
    return false;
  }
  try {
    await Linking.openURL(safe);
    return true;
  } catch {
    showAlert('Cannot Open Link', safe);
    return false;
  }
}

export async function safeDialPhone(phone?: string | null): Promise<boolean> {
  const cleaned = String(phone || '').replace(/[^\d+*#-]/g, '');
  if (!cleaned) {
    showAlert('Phone Required', 'No valid phone number provided.');
    return false;
  }
  try {
    await Linking.openURL(`tel:${cleaned}`);
    return true;
  } catch {
    showAlert('Dialer Unavailable', `Number: ${cleaned}`);
    return false;
  }
}
