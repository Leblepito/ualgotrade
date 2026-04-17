"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n/useI18n";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
type TabId = "profile" | "api-keys" | "notifications" | "security" | "billing";

interface NotifToggle {
  id: string;
  label: string;
  description: string;
  enabled: boolean;
}

interface PaymentRow {
  date: string;
  amount: string;
  status: "Paid" | "Pending" | "Refunded";
  invoice: string;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const TAB_I18N: { id: TabId; i18nKey: string }[] = [
  { id: "profile", i18nKey: "settings.tab.profile" },
  { id: "api-keys", i18nKey: "settings.tab.apiKeys" },
  { id: "notifications", i18nKey: "settings.tab.notifications" },
  { id: "security", i18nKey: "settings.tab.security" },
  { id: "billing", i18nKey: "settings.tab.billing" },
];

const TIMEZONES = Array.from({ length: 13 }, (_, i) => `UTC+${i}`);

const PAYMENT_HISTORY: PaymentRow[] = [
  { date: "2026-03-01", amount: "$29.00", status: "Paid", invoice: "INV-2026-0301" },
  { date: "2026-02-01", amount: "$29.00", status: "Paid", invoice: "INV-2026-0201" },
  { date: "2026-01-01", amount: "$29.00", status: "Paid", invoice: "INV-2026-0101" },
  { date: "2025-12-01", amount: "$29.00", status: "Paid", invoice: "INV-2025-1201" },
  { date: "2025-11-01", amount: "$29.00", status: "Refunded", invoice: "INV-2025-1101" },
];

/* ------------------------------------------------------------------ */
/*  Toggle Switch                                                      */
/* ------------------------------------------------------------------ */
function PillToggle({ enabled, onChange }: { enabled: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
        enabled ? "bg-[#00f0ff]" : "bg-white/[0.08]"
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ${
          enabled ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/*  Settings Client                                                    */
/* ------------------------------------------------------------------ */
export default function SettingsClient() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabId>("profile");

  // Profile state
  const [displayName, setDisplayName] = useState("Trader");
  const [timezone, setTimezone] = useState("UTC+7");

  // API Keys state
  const [connectedExchanges] = useState([
    { name: "Binance", connected: true },
    { name: "OKX", connected: false },
  ]);
  const [showConnectForm, setShowConnectForm] = useState(false);
  const [connectExchange, setConnectExchange] = useState("Binance");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [apiSecretInput, setApiSecretInput] = useState("");
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionResult, setConnectionResult] = useState<string | null>(null);

  // Notification state
  const [notifToggles, setNotifToggles] = useState<NotifToggle[]>([
    { id: "email-alerts", label: "Email Alerts", description: "Receive important platform updates via email", enabled: true },
    { id: "signal-notifs", label: "Signal Notifications", description: "Get notified when new trading signals are generated", enabled: true },
    { id: "bot-status", label: "Bot Status Updates", description: "Alerts when your bots start, stop, or encounter errors", enabled: true },
    { id: "price-alerts", label: "Price Alerts", description: "Notifications when tracked assets hit target prices", enabled: false },
    { id: "weekly-report", label: "Weekly Performance Report", description: "Summary of your trading performance every Monday", enabled: true },
  ]);

  // Security state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);

  // Handlers
  const handleToggleNotif = (id: string) => {
    setNotifToggles((prev) =>
      prev.map((t) => (t.id === id ? { ...t, enabled: !t.enabled } : t))
    );
  };

  const handleTestConnection = () => {
    setTestingConnection(true);
    setConnectionResult(null);
    setTimeout(() => {
      setTestingConnection(false);
      setConnectionResult("Connected \u2713");
    }, 1500);
  };

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#00f0ff]/20 bg-[#00f0ff]/[0.03] px-3 py-1 text-[11px] font-semibold text-[#00f0ff] mb-3">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff] animate-pulse" />
          {t("settings.badge")}
        </div>
        <h1 className="text-2xl font-bold font-display text-white mb-1">{t("settings.title")}</h1>
        <p className="text-sm text-slate-400">{t("settings.subtitle")}</p>
      </div>

      {/* Tab Bar */}
      <div className="flex items-center gap-1 border-b border-white/[0.06] overflow-x-auto">
        {TAB_I18N.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition-all relative ${
              activeTab === tab.id
                ? "text-[#00f0ff]"
                : "text-slate-500 hover:text-slate-300"
            }`}
          >
            {t(tab.i18nKey)}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00f0ff] rounded-t-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div>
        {/* ──── Profile Tab ──── */}
        {activeTab === "profile" && (
          <div className="space-y-6">
            {/* Avatar */}
            <div className="flex items-center gap-5">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#00f0ff] to-[#0080ff] flex items-center justify-center text-3xl shadow-lg border-2 border-[#00f0ff]/20">
                <span role="img" aria-label="avatar">&#128100;</span>
              </div>
              <button className="px-4 py-2 text-sm font-medium border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] rounded-xl transition-colors">
                {t("settings.changeAvatar")}
              </button>
            </div>

            {/* Form */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  {t("settings.displayName")}
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  {t("settings.email")}
                </label>
                <input
                  type="text"
                  value="tr***@u2algo.com"
                  readOnly
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.02] border border-white/[0.06] text-slate-500 text-base sm:text-sm min-h-[44px] cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  {t("settings.timezone")}
                </label>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-sm focus:outline-none focus:border-[#00f0ff]/40 transition-colors appearance-none cursor-pointer"
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz} className="bg-slate-900 text-white">
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <button className="px-6 py-2.5 text-sm font-bold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 rounded-xl transition-all">
                {t("settings.saveChanges")}
              </button>
            </div>
          </div>
        )}

        {/* ──── API Keys Tab ──── */}
        {activeTab === "api-keys" && (
          <div className="space-y-6">
            {/* Connected exchanges */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-4">
              <h3 className="text-sm font-bold text-white mb-3">{t("settings.connectedExchanges")}</h3>
              {connectedExchanges.map((ex) => (
                <div key={ex.name} className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0">
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full ${ex.connected ? "bg-[#00ff88]" : "bg-slate-600"}`} />
                    <span className="text-sm font-medium text-white">{ex.name}</span>
                  </div>
                  <span className={`text-xs font-semibold ${ex.connected ? "text-[#00ff88]" : "text-slate-500"}`}>
                    {ex.connected ? t("settings.connected") : t("settings.notConnected")}
                  </span>
                </div>
              ))}
            </div>

            {/* Connect button / Form */}
            {!showConnectForm ? (
              <button
                onClick={() => setShowConnectForm(true)}
                className="w-full px-4 py-3 text-sm font-medium border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.1] rounded-xl transition-colors"
              >
                {t("settings.connectExchange")}
              </button>
            ) : (
              <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-4">
                <h3 className="text-sm font-bold text-white">{t("settings.connectNew")}</h3>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.exchange")}</label>
                  <select
                    value={connectExchange}
                    onChange={(e) => setConnectExchange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-sm focus:outline-none focus:border-[#00f0ff]/40 appearance-none cursor-pointer"
                  >
                    <option value="Binance" className="bg-slate-900">Binance</option>
                    <option value="OKX" className="bg-slate-900">OKX</option>
                    <option value="Bybit" className="bg-slate-900">Bybit</option>
                    <option value="KuCoin" className="bg-slate-900">KuCoin</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.apiKey")}</label>
                  <input
                    type="text"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder={t("settings.apiKeyPlaceholder")}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.apiSecret")}</label>
                  <input
                    type="password"
                    value={apiSecretInput}
                    onChange={(e) => setApiSecretInput(e.target.value)}
                    placeholder={t("settings.apiSecretPlaceholder")}
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={handleTestConnection}
                    disabled={testingConnection || !apiKeyInput || !apiSecretInput}
                    className="px-5 py-2.5 text-sm font-bold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {testingConnection ? t("settings.testing") : t("settings.testConnection")}
                  </button>
                  <button
                    onClick={() => { setShowConnectForm(false); setConnectionResult(null); setApiKeyInput(""); setApiSecretInput(""); }}
                    className="px-4 py-2.5 text-sm font-medium text-slate-400 hover:text-white transition-colors"
                  >
                    {t("settings.cancel")}
                  </button>
                  {connectionResult && (
                    <span className="text-sm font-bold text-[#00ff88]">{connectionResult}</span>
                  )}
                </div>
              </div>
            )}

            {/* Security note */}
            <div className="rounded-xl border border-[#ffaa00]/20 bg-[#ffaa00]/[0.04] px-5 py-4">
              <p className="text-xs text-[#ffaa00] font-medium">
                {t("settings.keysEncrypted")}
              </p>
            </div>
          </div>
        )}

        {/* ──── Notifications Tab ──── */}
        {activeTab === "notifications" && (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-1">
            {notifToggles.map((toggle, idx) => (
              <div
                key={toggle.id}
                className={`flex items-center justify-between py-4 ${
                  idx < notifToggles.length - 1 ? "border-b border-white/[0.04]" : ""
                }`}
              >
                <div className="flex-1 mr-4">
                  <div className="text-sm font-medium text-white">{toggle.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{toggle.description}</div>
                </div>
                <PillToggle enabled={toggle.enabled} onChange={() => handleToggleNotif(toggle.id)} />
              </div>
            ))}
          </div>
        )}

        {/* ──── Security Tab ──── */}
        {activeTab === "security" && (
          <div className="space-y-6">
            {/* Change Password */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-4">
              <h3 className="text-sm font-bold text-white">{t("settings.changePassword")}</h3>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.currentPassword")}</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t("settings.currentPasswordPlaceholder")}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.newPassword")}</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("settings.newPasswordPlaceholder")}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">{t("settings.confirmPassword")}</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t("settings.confirmPasswordPlaceholder")}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-white text-base sm:text-sm min-h-[44px] placeholder-slate-600 focus:outline-none focus:border-[#00f0ff]/40 transition-colors"
                />
              </div>

              <button className="px-6 py-2.5 text-sm font-bold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 rounded-xl transition-all">
                {t("settings.updatePassword")}
              </button>
            </div>

            {/* 2FA */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">{t("settings.twoFA")}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{t("settings.twoFADesc")}</p>
                </div>
                <PillToggle enabled={twoFAEnabled} onChange={() => setTwoFAEnabled(!twoFAEnabled)} />
              </div>

              {twoFAEnabled && (
                <div className="mt-4 w-48 h-48 rounded-xl border-2 border-dashed border-slate-700 bg-white/[0.02] flex items-center justify-center">
                  <span className="text-xs text-slate-400 text-center px-4">
                    Scan QR Code<br />(placeholder)
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ──── Billing Tab ──── */}
        {activeTab === "billing" && (
          <div className="space-y-6">
            {/* Current Plan */}
            <div className="rounded-xl border-2 border-[#00f0ff]/30 bg-white/[0.03] p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-white">{t("settings.proPlan")}</h3>
                  <p className="text-sm text-[#00f0ff] font-mono font-bold">$29/mo</p>
                </div>
                <span className="px-3 py-1 text-[10px] font-bold rounded-full border border-[#00f0ff]/30 text-[#00f0ff] bg-[#00f0ff]/10">
                  ACTIVE
                </span>
              </div>
              <ul className="space-y-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="text-[#00ff88]">&#10003;</span> Unlimited backtests
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#00ff88]">&#10003;</span> Paper trading bots
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#00ff88]">&#10003;</span> 20 predictions per day
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#00ff88]">&#10003;</span> SMC + Elliott indicators
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#00ff88]">&#10003;</span> Email + in-app signals
                </li>
              </ul>
            </div>

            {/* Usage Today */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-6 space-y-3">
              <h3 className="text-sm font-bold text-white mb-3">{t("settings.usageToday")}</h3>
              {[
                { label: "Backtests", usage: "3/unlimited" },
                { label: "Predictions", usage: "12/20" },
                { label: "Strategies", usage: "5/unlimited" },
              ].map((item) => (
                <div key={item.label} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                  <span className="text-xs text-slate-400">{item.label}</span>
                  <span className="text-xs font-bold text-white tabular-nums">{item.usage}</span>
                </div>
              ))}
            </div>

            {/* Upgrade */}
            <button className="w-full px-6 py-3 text-sm font-bold text-black bg-gradient-to-r from-[#00f0ff] to-[#0080ff] hover:from-[#00f0ff]/90 hover:to-[#0080ff]/90 rounded-xl transition-all">
              {t("settings.upgradePremium")}
            </button>

            {/* Payment History */}
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.06]">
                <h3 className="text-sm font-bold text-white">{t("settings.paymentHistory")}</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Date</th>
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Amount</th>
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Status</th>
                      <th className="px-5 py-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Invoice</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PAYMENT_HISTORY.map((row) => (
                      <tr key={row.invoice} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                        <td className="px-5 py-3 text-xs text-slate-400 tabular-nums">{row.date}</td>
                        <td className="px-5 py-3 text-xs font-bold text-white tabular-nums">{row.amount}</td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            row.status === "Paid"
                              ? "border-[#00ff88]/30 text-[#00ff88] bg-[#00ff88]/10"
                              : row.status === "Pending"
                              ? "border-[#ffaa00]/30 text-[#ffaa00] bg-[#ffaa00]/10"
                              : "border-[#ff3366]/30 text-[#ff3366] bg-[#ff3366]/10"
                          }`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <button className="text-xs text-[#00f0ff] hover:underline font-mono">{row.invoice}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
