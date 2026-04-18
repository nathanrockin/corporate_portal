import { createContext, useContext, useCallback, useState, useEffect } from "react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [t, setT] = useState(null);

  const toast = useCallback((message, kind = "") => {
    setT({ message, kind, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!t) return;
    const h = setTimeout(() => setT(null), 2800);
    return () => clearTimeout(h);
  }, [t]);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {t && (
        <div className={"toast " + (t.kind || "")}>
          {t.message}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
