"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api, { getApiErrorMessage } from "@/lib/api";
import styles from "./admin.module.css";

type DashboardStats = {
  totalOrders: number;
  todayOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  totalUsers: number;
  totalProducts: number;
};

type RecentOrder = {
  _id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  orderStatus: string;
  paymentStatus: string;
  createdAt: string;
};

const emptyStats: DashboardStats = {
  totalOrders: 0, todayOrders: 0, pendingOrders: 0,
  totalRevenue: 0, totalUsers: 0, totalProducts: 0,
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

function statusClass(status: string) {
  return status === "paid" || status === "delivered" || status === "ready"
    ? styles.statusGood
    : status === "cancelled" || status === "rejected" || status === "failed"
      ? styles.statusBad
      : styles.statusPending;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [orders, setOrders] = useState<RecentOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("chai_access_token");
      if (!token) {
        router.replace("/admin/login");
        return;
      }
      const { data } = await api.get<{ stats: DashboardStats; recentOrders: RecentOrder[] }>("/admin/dashboard");
      setStats({ ...emptyStats, ...data.stats });
      setOrders(data.recentOrders || []);
    } catch (err) {
      const message = getApiErrorMessage(err);
      if (/authentication|token|permission|access denied|account/i.test(message)) {
        localStorage.removeItem("chai_access_token");
        router.replace("/admin/login");
        return;
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch { /* local session is cleared either way */ }
    localStorage.removeItem("chai_access_token");
    router.replace("/admin/login");
  };

  const cards = [
    { label: "Total orders", value: stats.totalOrders.toLocaleString("en-IN"), detail: "All-time orders", icon: "▤" },
    { label: "Today's orders", value: stats.todayOrders.toLocaleString("en-IN"), detail: "Orders received today", icon: "◷" },
    { label: "Pending orders", value: stats.pendingOrders.toLocaleString("en-IN"), detail: "Need your attention", icon: "◉" },
    { label: "Paid revenue", value: money(stats.totalRevenue), detail: "Verified payments only", icon: "₹" },
    { label: "Customers", value: stats.totalUsers.toLocaleString("en-IN"), detail: "Registered customers", icon: "♙" },
    { label: "Available products", value: stats.totalProducts.toLocaleString("en-IN"), detail: "Currently on the menu", icon: "☕" },
  ];

  return (
    <main className={styles.shell}>
      <aside className={styles.sidebar}>
        <a href="/" className={styles.brand}>
          <span className={styles.brandMark}>च</span>
          <span><strong>THE CHAI ADDA</strong><small>OWNER CONSOLE</small></span>
        </a>
        <div className={styles.sideLabel}>WORKSPACE</div>
        <a className={styles.navActive} href="/admin"><span>▦</span> Overview</a>
        <a className={styles.navLink} href="/menu"><span>☕</span> View storefront</a>
        <div className={styles.sidebarBottom}>
          <div className={styles.helpCard}>
            <span>✦ A little reminder</span>
            <p>Every great adda starts with a warm welcome.</p>
          </div>
          <button className={styles.logoutButton} onClick={logout}>↪ <span>Sign out</span></button>
        </div>
      </aside>

      <section className={styles.main}>
        <header className={styles.topbar}>
          <div>
            <div className={styles.breadcrumb}>Workspace <span>/</span> Overview</div>
            <h1>Good day, Admin <span>☀</span></h1>
            <p>Here’s what’s happening at The Chai Adda today.</p>
          </div>
          <div className={styles.topActions}>
            <span className={styles.livePill}><i /> Store dashboard</span>
            <button className={styles.refreshButton} onClick={() => void loadDashboard()} disabled={loading}>↻ <span>Refresh</span></button>
          </div>
        </header>

        {error && <div className={styles.errorBox} role="alert">{error} <button onClick={() => void loadDashboard()}>Try again</button></div>}

        <div className={styles.sectionHeading}>
          <div><span className={styles.eyebrow}>AT A GLANCE</span><h2>Business overview</h2></div>
          <span className={styles.updated}>Live data from your store</span>
        </div>

        <div className={styles.statsGrid}>
          {cards.map((card, index) => (
            <article className={styles.statCard} key={card.label}>
              <div className={styles.statTop}><span>{card.label}</span><span className={styles.statIcon}>{card.icon}</span></div>
              <strong className={styles.statValue}>{loading ? "—" : card.value}</strong>
              <span className={styles.statDetail}>{card.detail}</span>
              <span className={styles.cardAccent} data-tone={index % 3} />
            </article>
          ))}
        </div>

        <section className={styles.ordersPanel}>
          <div className={styles.panelHeader}>
            <div><span className={styles.eyebrow}>LATEST ACTIVITY</span><h2>Recent orders</h2></div>
            <span className={styles.orderCount}>{orders.length} latest</span>
          </div>
          {loading ? (
            <div className={styles.emptyState}>Loading your latest orders…</div>
          ) : orders.length === 0 ? (
            <div className={styles.emptyState}><span>☕</span><strong>No orders yet</strong><p>New customer orders will appear here.</p></div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.ordersTable}>
                <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>ORDER STATUS</th><th>PAYMENT</th></tr></thead>
                <tbody>{orders.map((order) => (
                  <tr key={order._id}>
                    <td className={styles.orderNumber}>#{order.orderNumber}</td>
                    <td>{order.customerName}</td>
                    <td className={styles.dateCell}>{dateTime(order.createdAt)}</td>
                    <td className={styles.amountCell}>{money(order.totalAmount)}</td>
                    <td><span className={`${styles.status} ${statusClass(order.orderStatus)}`}>{order.orderStatus.replaceAll("_", " ")}</span></td>
                    <td><span className={`${styles.status} ${statusClass(order.paymentStatus)}`}>{order.paymentStatus}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </section>

        <footer className={styles.footer}>THE CHAI ADDA <span>•</span> Made with warmth, served with love.</footer>
      </section>
    </main>
  );
}
