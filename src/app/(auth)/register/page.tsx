"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, Shield, User, ArrowRight, AlertCircle, CheckCircle } from "lucide-react";
import styles from "../auth.module.css";

export default function RegisterPage() {
  const router = useRouter();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleName, setRoleName] = useState("DISPATCHER"); // Default role
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    if (!firstName || !lastName || !email || !password) {
      setError("Please fill in all required fields.");
      setIsLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          email,
          password,
          roleName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Registration failed");
      }

      setSuccess("Account created successfully! Auto-logging in...");
      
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

        <h1 className={styles.welcomeText}>Create account</h1>
        <p className={styles.subText}>Register as a platform operator</p>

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
          <div className={styles.formRow}>
            <div className={styles.formGroup}>
              <label htmlFor="firstName" className={styles.formLabel}>
                First Name
              </label>
              <div className={styles.inputWrapper}>
                <User className={styles.inputIcon} size={18} />
                <input
                  id="firstName"
                  type="text"
                  placeholder="John"
                  className={styles.formInput}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  disabled={isLoading}
                  style={{ paddingLeft: "2.5rem" }}
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="lastName" className={styles.formLabel}>
                Last Name
              </label>
              <div className={styles.inputWrapper}>
                <User className={styles.inputIcon} size={18} />
                <input
                  id="lastName"
                  type="text"
                  placeholder="Doe"
                  className={styles.formInput}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  disabled={isLoading}
                  style={{ paddingLeft: "2.5rem" }}
                />
              </div>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="email" className={styles.formLabel}>
              Email Address
            </label>
            <div className={styles.inputWrapper}>
              <Mail className={styles.inputIcon} size={18} />
              <input
                id="email"
                type="email"
                placeholder="john.doe@transitops.com"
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
                type="password"
                placeholder="Password@123"
                className={styles.formInput}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
              />
            </div>
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="roleName" className={styles.formLabel}>
              Assign Operational Role
            </label>
            <div className={styles.inputWrapper}>
              <Shield className={styles.inputIcon} size={18} />
              <select
                id="roleName"
                className={styles.formInput}
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                disabled={isLoading}
                style={{ appearance: "none", cursor: "pointer" }}
              >
                <option value="ADMIN">ADMIN (Full System Access)</option>
                <option value="DISPATCHER">DISPATCHER (Logistics Operations)</option>
                <option value="DRIVER">DRIVER (Assigned Vehicles & Trips)</option>
                <option value="MAINTENANCE">MAINTENANCE (Servicing & Mechanics)</option>
              </select>
              <div
                style={{
                  position: "absolute",
                  right: "1rem",
                  pointerEvents: "none",
                  border: "solid var(--text-muted)",
                  borderWidth: "0 2px 2px 0",
                  display: "inline-block",
                  padding: "3px",
                  transform: "rotate(45deg)",
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isLoading}
            style={{ marginTop: "1.5rem" }}
          >
            {isLoading ? (
              <div className={styles.spinner} />
            ) : (
              <>
                <span>Create Operator Account</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>

        <div className={styles.cardFooter}>
          Already have an account?{" "}
          <Link href="/login" className={styles.authLink}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
