"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import api, { getApiErrorMessage } from "@/lib/api";
import styles from "../admin.module.css";

type LoginResponse = {
  accessToken: string;
  user: { role: string; name?: string };
};

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post<LoginResponse>("/auth/login", { email, password });
      if (data.user?.role !== "admin") {
        setError("This account does not have administrator access.");
        return;
      }
      localStorage.setItem("chai_access_token", data.accessToken);
      router.replace("/admin");
    } catch (err) {
      setError(getApiErrorMessage(err, "Unable to sign in. Check your details and try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className={styles.loginShell}>
      <section className={styles.loginCard}>
        <a href="/" className={styles.loginBrand}>
          <span className={styles.brandMark}>च</span>
          <span><strong>THE CHAI ADDA</strong><small>OWNER CONSOLE</small></span>
        </a>
        <h1>Welcome back.</h1>
        <p className={styles.loginIntro}>Sign in with your administrator account to manage your store and keep the adda running.</p>
        <form onSubmit={submit}>
          <label className={styles.field}>Email address
            <input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@example.com" />
          </label>
          <label className={styles.field}>Password
            <input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" />
          </label>
          {error && <div className={styles.loginError} role="alert">{error}</div>}
          <button className={styles.loginButton} type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in to dashboard →"}</button>
        </form>
        <a href="/" className={styles.backLink}>← Back to The Chai Adda website</a>
      </section>
    </main>
  );
}
