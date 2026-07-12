"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, Shield, ArrowRight, AlertCircle, CheckCircle, Eye, EyeOff } from "lucide-react";
import styles from "../auth.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    if (!email || !password) {
      setError("Please enter both email and password.");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Login failed");
      }

      setSuccess("Authentication successful! Redirecting...");
      
      // Prefetch dashboard then push
      router.prefetch("/dashboard");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1000);
    } catch (err: any) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleQuickFill = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("Password@123");
  };

  return (
    <div className={styles.authContainer}>
      <div className={styles.bgGlow1}></div>
      <div className={styles.bgGlow2}></div>

      <div className={styles.authCard}>
        <div className={styles.logoArea}>
          <div className={styles.logoIcon}>
            <Shield size={28} />
          </div>
          <span className={styles.logoTitle}>TransitOps</span>
          <span className={styles.logoSub}>AI Smart Transport</span>
        </div>

        <h1 className={styles.welcomeText}>Welcome back</h1>
        <p className={styles.subText}>Sign in to manage fleet operations</p>

        {error && (
          <div className={`${styles.alert} ${styles.alertError}`}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className={`${styles.alert} ${styles.alertSuccess}`}>
            <CheckCircle size={18} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.formLabel}>
              Email Address
            </label>
            <div className={styles.inputWrapper}>
              <Mail className={styles.inputIcon} size={18} />
              <input
                id="email"
                type="email"
                placeholder="operator@transitops.com"
                className={styles.formInput}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password" className={styles.formLabel}>
              Password
            </label>
            <div className={styles.inputWrapper}>
              <Lock className={styles.inputIcon} size={18} />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                className={styles.formInput}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                style={{ paddingRight: "2.75rem" }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                style={{
                  position: "absolute",
                  right: "1rem",
                  background: "transparent",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center"
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className={styles.formActions}>
            <label className={styles.rememberMe}>
              <input type="checkbox" className={styles.checkbox} />
              <span>Remember this device</span>
            </label>
            <Link href="/forgot-password" className={styles.forgotLink}>
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isLoading}
          >
            {isLoading ? (
              <div className={styles.spinner} />
            ) : (
              <>
                <span>Sign In to Platform</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className={styles.demoPanel}>
          <div className={styles.demoTitle}>Quick-fill operational roles</div>
          <div className={styles.demoGrid}>
            <span className={styles.demoAccount} onClick={() => handleQuickFill("manager@transitops.com")}>
              Fleet Mgr
            </span>
            <span>manager@transitops.com (Full Control)</span>
            
            <span className={styles.demoAccount} onClick={() => handleQuickFill("dispatcher@transitops.com")}>
              Dispatcher
            </span>
            <span>dispatcher@transitops.com (Trips Only)</span>

            <span className={styles.demoAccount} onClick={() => handleQuickFill("safety@transitops.com")}>
              Safety Off.
            </span>
            <span>safety@transitops.com (Drivers/Licenses)</span>

            <span className={styles.demoAccount} onClick={() => handleQuickFill("finance@transitops.com")}>
              Finance
            </span>
            <span>finance@transitops.com (Expenses/Fuel)</span>
          </div>
        </div>

        <div className={styles.cardFooter}>
          New to TransitOps?{" "}
          <Link href="/register" className={styles.authLink}>
            Create an operator account
          </Link>
        </div>
      </div>
    </div>
  );
}
