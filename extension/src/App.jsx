import { useState } from 'react';
import ComposeView from './components/ComposeView.jsx';
import HistoryView from './components/HistoryView.jsx';
import { useDeviceId } from './hooks/useDeviceId.js';

const TABS = [
  { id: 'new', label: 'New' },
  { id: 'history', label: 'History' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('new');
  // Read/generate the device id once here, not inside each tab's component —
  // two independent useDeviceId() calls could each generate their own UUID
  // on a fresh install and race on the chrome.storage.local write.
  const { deviceId, loading: deviceIdLoading } = useDeviceId();

  /** Arrow-key roving focus between tabs, per WAI-ARIA tabs pattern. */
  function handleTabKeyDown(event) {
    const currentIndex = TABS.findIndex((t) => t.id === activeTab);
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const dir = event.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (currentIndex + dir + TABS.length) % TABS.length;
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      document.getElementById(`tab-${nextTab.id}`)?.focus();
    }
  }

  return (
    <div className="flex h-full w-full flex-col bg-white text-slate-900 dark:bg-[#0f0f12] dark:text-slate-100">
      <header className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-accent text-xs font-bold text-white">
            M
          </div>
          <span className="text-sm font-semibold">MeetSum</span>
        </div>
        <button
          type="button"
          aria-label="Settings"
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </header>

      <div role="tablist" aria-label="MeetSum sections" className="flex border-b border-slate-200 px-2 dark:border-slate-800">
        {TABS.map((tab) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={handleTabKeyDown}
              className={`px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                selected
                  ? 'border-b-2 border-accent text-accent'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/*
        Conditionally rendered rather than toggled with the `hidden`
        attribute: `hidden` maps to a user-agent-stylesheet `display: none`,
        which loses to an author stylesheet's `.flex { display: flex }` at
        equal specificity — so a `hidden` panel that also has `flex` on it
        stays visible. Not rendering the inactive panel at all sidesteps
        that entirely.
      */}
      {deviceIdLoading ? (
        <div className="flex flex-1" />
      ) : (
        <>
          {activeTab === 'new' && (
            <div id="panel-new" role="tabpanel" aria-labelledby="tab-new" className="flex flex-1 flex-col overflow-y-auto">
              <ComposeView deviceId={deviceId} />
            </div>
          )}
          {activeTab === 'history' && (
            <div id="panel-history" role="tabpanel" aria-labelledby="tab-history" className="flex flex-1 flex-col overflow-y-auto">
              <HistoryView deviceId={deviceId} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
