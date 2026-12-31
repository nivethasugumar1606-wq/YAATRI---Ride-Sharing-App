import React, { createContext, useCallback, useContext, useState } from 'react';
import { TRANSLATIONS } from '../data/translations';
import { apiRequest } from '../services/api';

const LANG_KEY = 'yaatri_language';
const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return ['en', 'ta', 'hi'].includes(saved) ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const setLanguage = useCallback(async (code, syncProfile = false) => {
    if (!['en', 'ta', 'hi'].includes(code)) return;
    setLanguageState(code);
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {
      // ignore
    }
    if (syncProfile) {
      apiRequest('/user/profile', { method: 'PUT', body: { language: code } }).catch(() => {});
    }
  }, []);

  const t = useCallback(
    (key) => TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key,
    [language]
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
