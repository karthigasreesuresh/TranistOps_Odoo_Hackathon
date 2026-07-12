"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import { AlertCircle, CheckCircle, Info, AlertTriangle, X } from "lucide-react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toasts: Toast[];
  showToast: (message: string, type: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType, duration = 4000) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, duration);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toasts, showToast, removeToast }}>
      {children}
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

function ToastContainer({ toasts, removeToast }: { toasts: Toast[]; removeToast: (id: string) => void }) {
  if (toasts.length === 0) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: "24px",
        right: "24px",
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        maxWidth: "400px",
        width: "100%",
        pointerEvents: "none",
      }}
    >
      {toasts.map((toast) => {
        let icon = <Info size={18} />;
        let typeStyles = {
          background: "rgba(14, 165, 233, 0.9)",
          border: "1px solid rgba(14, 165, 233, 0.3)",
          color: "#ffffff",
        };

        if (toast.type === "success") {
          icon = <CheckCircle size={18} />;
          typeStyles = {
            background: "rgba(16, 185, 129, 0.9)",
            border: "1px solid rgba(16, 185, 129, 0.3)",
            color: "#ffffff",
          };
        } else if (toast.type === "error") {
          icon = <AlertCircle size={18} />;
          typeStyles = {
            background: "rgba(239, 68, 68, 0.9)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            color: "#ffffff",
          };
        } else if (toast.type === "warning") {
          icon = <AlertTriangle size={18} />;
          typeStyles = {
            background: "rgba(245, 158, 11, 0.9)",
            border: "1px solid rgba(245, 158, 11, 0.3)",
            color: "#ffffff",
          };
        }

        return (
          <div
            key={toast.id}
            onClick={() => removeToast(toast.id)}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              padding: "12px 16px",
              borderRadius: "8px",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.15)",
              animation: "slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards",
              pointerEvents: "auto",
              cursor: "pointer",
              fontSize: "0.875rem",
              fontWeight: 500,
              ...typeStyles,
            }}
          >
            <style>{`
              @keyframes slideIn {
                from { opacity: 0; transform: translateY(20px) scale(0.95); }
                to { opacity: 1; transform: translateY(0) scale(1); }
              }
            `}</style>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              {icon}
              <span>{toast.message}</span>
            </div>
            <button
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                opacity: 0.7,
                cursor: "pointer",
                padding: "2px",
                display: "flex",
                alignItems: "center",
              }}
              onClick={(e) => {
                e.stopPropagation();
                removeToast(toast.id);
              }}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
