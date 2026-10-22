import React, { useState, useEffect } from 'react';
import {
  X,
  Smartphone,
  Server,
  RefreshCw,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Wifi,
  HardDrive,
  ExternalLink,
} from 'lucide-react';
import {
  getServerBaseUrl,
  setServerBaseUrl,
  getStorageMode,
  setStorageMode,
  testServerConnection,
  fetchNetworkInfo,
} from '../lib/api';
import {
  downloadVaultBackup,
  importVaultFile,
  syncLocalWithRemote,
} from '../lib/storage';

interface SyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataChanged: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  onClose,
  onDataChanged,
}) => {
  const [currentMode, setCurrentMode] = useState<'server' | 'local'>('server');
  const [serverUrlInput, setServerUrlInput] = useState('');
  const [networkInfo, setNetworkInfo] = useState<{
    port: number;
    primaryIp: string;
    allIps: string[];
    urls: { local: string; network: string };
  } | null>(null);

  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<'idle' | 'success' | 'failed'>('idle');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const mode = getStorageMode();
    setCurrentMode(mode);
    const savedUrl = getServerBaseUrl();
    setServerUrlInput(savedUrl);
    setConnectionStatus('idle');
    setSyncMessage(null);
    setErrorMessage(null);

    // Fetch PC server network info
    fetchNetworkInfo().then((info) => {
      if (info) {
        setNetworkInfo(info);
        if (!savedUrl && info.urls.network) {
          // Suggest default LAN url if not explicitly configured
        }
      }
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus('idle');
    setErrorMessage(null);
    try {
      const target = serverUrlInput.trim() || window.location.origin;
      const ok = await testServerConnection(target);
      setConnectionStatus(ok ? 'success' : 'failed');
      if (!ok) {
        setErrorMessage('Cannot reach server at ' + target + '. Make sure PC server is running.');
      }
    } catch {
      setConnectionStatus('failed');
      setErrorMessage('Connection failed. Verify the IP address and Wi-Fi network.');
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveServerConfig = () => {
    setServerBaseUrl(serverUrlInput);
    setStorageMode('server');
    setCurrentMode('server');
    onDataChanged();
    setSyncMessage('Switched to PC Server mode.');
  };

  const handleSwitchToLocalMode = () => {
    setStorageMode('local');
    setCurrentMode('local');
    onDataChanged();
    setSyncMessage('Switched to Local Mobile Vault (Offline mode).');
  };

  const handleDirectSync = async () => {
    setSyncing(true);
    setSyncMessage(null);
    setErrorMessage(null);
    try {
      const target = serverUrlInput.trim() || window.location.origin;
      const res = await syncLocalWithRemote(target);
      setSyncMessage(`Sync complete: ${res.pushed} docs pushed to PC, ${res.pulled} docs pulled to Mobile!`);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleExportBackup = async () => {
    try {
      setErrorMessage(null);
      await downloadVaultBackup(currentMode === 'server', serverUrlInput || undefined);
      setSyncMessage('Vault archive exported successfully!');
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setSyncMessage(null);
    setErrorMessage(null);
    try {
      const res = await importVaultFile(file, currentMode === 'server', serverUrlInput || undefined);
      setSyncMessage(`Import successful! Merged ${res.projectsImported} projects and ${res.documentsImported} documents.`);
      onDataChanged();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
      // Reset input value so same file can be reselected if needed
      e.target.value = '';
    }
  };

  const copyLanUrl = () => {
    if (networkInfo?.urls.network) {
      navigator.clipboard.writeText(networkInfo.urls.network);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 overflow-y-auto">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-w-lg w-full p-4 sm:p-6 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Device Sync & Work Conversion
              </h3>
              <p className="text-[0.6875rem] text-zinc-500">
                Seamless transfer between Mobile phone and PC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Alerts */}
        {syncMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-4 mt-4">
          {/* Section 1: Active Storage Mode Switcher */}
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700/60">
            <div className="text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-400 mb-2">
              Active Storage Mode
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleSaveServerConfig}
                className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 transition border ${
                  currentMode === 'server'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <Server className="w-4 h-4" />
                <span>PC Server (SQLite)</span>
              </button>

              <button
                type="button"
                onClick={handleSwitchToLocalMode}
                className={`p-2.5 rounded-lg text-xs font-medium flex flex-col items-center gap-1.5 transition border ${
                  currentMode === 'local'
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <HardDrive className="w-4 h-4" />
                <span>Local Mobile Vault</span>
              </button>
            </div>
          </div>

          {/* Section 2: Mobile Access via Wi-Fi */}
          {networkInfo && networkInfo.urls.network && (
            <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[0.6875rem] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 flex items-center gap-1.5">
                  <Wifi className="w-3.5 h-3.5" />
                  Mobile Access URL (Wi-Fi)
                </span>
                <button
                  type="button"
                  onClick={copyLanUrl}
                  className="flex items-center gap-1 text-[0.625rem] font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="flex items-center justify-between bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border border-indigo-200/60 dark:border-indigo-800/40 text-xs font-mono text-zinc-800 dark:text-zinc-200">
                <span className="truncate">{networkInfo.urls.network}</span>
                <span className="text-[0.625rem] px-1.5 py-0.2 rounded bg-indigo-100 dark:bg-indigo-900 text-indigo-700 dark:text-indigo-300">
                  LAN
                </span>
              </div>
              <p className="text-[0.625rem] text-zinc-500 mt-1.5">
                Open this URL in your phone's browser, or set it as the Server URL in your mobile APK.
              </p>
            </div>
          )}

          {/* Section 3: Configure PC Server Address */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-zinc-400" />
              <span>PC Server Address</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={serverUrlInput}
                onChange={(e) => setServerUrlInput(e.target.value)}
                placeholder={networkInfo?.urls.network || 'http://192.168.1.100:3000'}
                className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs text-zinc-900 dark:text-zinc-100 font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testingConnection}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition flex items-center gap-1.5 disabled:opacity-50"
              >
                {testingConnection ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : connectionStatus === 'success' ? (
                  <Check className="w-3 h-3 text-emerald-500" />
                ) : (
                  <Wifi className="w-3 h-3" />
                )}
                <span>Test</span>
              </button>
            </div>
          </div>

          {/* Section 4: 1-Click Wi-Fi Sync */}
          <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-700/60 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Direct Wi-Fi Sync
              </div>
              <div className="text-[0.6875rem] text-zinc-400">
                Push mobile edits to PC & pull PC updates
              </div>
            </div>
            <button
              type="button"
              onClick={handleDirectSync}
              disabled={syncing}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium shadow-2xs transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync Now'}</span>
            </button>
          </div>

          {/* Section 5: Portable Vault File Transfer (Mobile <-> PC) */}
          <div className="p-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                File-Based Work Conversion
              </span>
              <span className="text-[0.625rem] font-mono text-zinc-400">.vault.json</span>
            </div>
            <p className="text-[0.6875rem] text-zinc-500">
              Convert work across devices without Wi-Fi. Export a backup package on one device and import on the other.
            </p>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleExportBackup}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Vault</span>
              </button>

              <label className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{importing ? 'Importing...' : 'Import Vault'}</span>
                <input
                  type="file"
                  accept=".json,.vault"
                  onChange={handleFileImport}
                  className="hidden"
                  disabled={importing}
                />
              </label>
            </div>
          </div>

          {/* Section 6: Android APK Download */}
          <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                Android App (.apk)
              </div>
              <div className="text-[0.6875rem] text-emerald-700 dark:text-emerald-400/80">
                Install DevDoc Vault natively on Android
              </div>
            </div>
            <a
              href="/download/apk"
              download="DevDocVault.apk"
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium shadow-2xs transition flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download APK</span>
            </a>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-5 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-200 dark:bg-zinc-800 hover:bg-zinc-300 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
