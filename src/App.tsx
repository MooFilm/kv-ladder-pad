import React, { useEffect } from 'react';
import { DeviceCommentsView } from './components/DeviceCommentsView.tsx';
import { GuidedTutorialBar } from './components/GuidedTutorialBar.tsx';
import { HelpModal } from './components/HelpModal.tsx';
import { KvFunctionBar } from './components/KvFunctionBar.tsx';
import { LadderCanvas } from './components/LadderCanvas.tsx';
import { MnemonicEditor } from './components/MnemonicEditor.tsx';
import { MonitorDock } from './components/MonitorDock.tsx';
import { TopToolbar } from './components/TopToolbar.tsx';
import { WorkspaceSidebar } from './components/WorkspaceSidebar.tsx';
import { usePlcStore } from './store/usePlcStore.ts';

export const App: React.FC = () => {
  const {
    mode,
    activeView,
    simSnapshot,
    helpModalOpen,
    entryFunExpanded,
    statusToast,
    clearToast,
    tickSimulation,
    moveSelection,
    startEntryCommand,
    setEntryFunExpanded,
    toggleVerticalAtSelection,
    entryAppendToken,
    entryBackspace,
    nextEntrySlot,
    commitEntry,
    clearSelectedCell,
    undo,
    redo,
  } = usePlcStore();

  // 50 ms live PLC scan timer in RUN mode
  useEffect(() => {
    if (mode === 'edit' || simSnapshot.runState !== 'RUN') return undefined;
    const id = window.setInterval(() => {
      tickSimulation(50);
    }, 50);
    return () => window.clearInterval(id);
  }, [mode, simSnapshot.runState, tickSimulation]);

  // Auto-dismiss transient Convert toast
  useEffect(() => {
    if (!statusToast) return undefined;
    const id = window.setTimeout(() => clearToast(), 3200);
    return () => window.clearTimeout(id);
  }, [statusToast, clearToast]);

  // Hardware keyboard & iPad Smart Keyboard direct entry shortcuts (no <input> needed)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y' && !isTyping) {
        e.preventDefault();
        redo();
        return;
      }

      if (isTyping || helpModalOpen || activeView !== 'ladder') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveSelection(0, 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveSelection(0, -1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveSelection(1, 0);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveSelection(-1, 0);
      } else if (mode !== 'simulator') {
        if (e.key === 'F5' && e.shiftKey) {
          e.preventDefault();
          startEntryCommand('contact_no', { orBranch: true });
        } else if (e.key === 'F6' && e.shiftKey) {
          e.preventDefault();
          startEntryCommand('contact_nc', { orBranch: true });
        } else if (e.key === 'F5') {
          e.preventDefault();
          startEntryCommand('contact_no', { orBranch: false });
        } else if (e.key === 'F6') {
          e.preventDefault();
          startEntryCommand('contact_nc', { orBranch: false });
        } else if (e.key === 'F7') {
          e.preventDefault();
          startEntryCommand('coil_out', { orBranch: false });
        } else if (e.key === 'F8') {
          e.preventDefault();
          setEntryFunExpanded(!entryFunExpanded);
        } else if (e.key === 'F9' && e.shiftKey) {
          e.preventDefault();
          toggleVerticalAtSelection();
        } else if (e.key === 'F9') {
          e.preventDefault();
          startEntryCommand('hline');
        } else if (e.key === 'Enter') {
          e.preventDefault();
          commitEntry();
        } else if (e.key === 'Tab') {
          e.preventDefault();
          nextEntrySlot();
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          entryBackspace();
        } else if (e.key === 'Delete') {
          e.preventDefault();
          clearSelectedCell();
        } else if (
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          e.key.length === 1 &&
          /^[a-zA-Z0-9#.\-$]$/.test(e.key)
        ) {
          e.preventDefault();
          entryAppendToken(e.key.toUpperCase());
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    activeView,
    helpModalOpen,
    entryFunExpanded,
    moveSelection,
    startEntryCommand,
    setEntryFunExpanded,
    toggleVerticalAtSelection,
    entryAppendToken,
    entryBackspace,
    nextEntrySlot,
    commitEntry,
    clearSelectedCell,
    undo,
    redo,
  ]);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F0F2F5] overflow-hidden">
      <TopToolbar />

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <WorkspaceSidebar />

        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          <GuidedTutorialBar />
          {activeView === 'ladder' && <KvFunctionBar />}
          {activeView === 'ladder' && <LadderCanvas />}
          {activeView === 'mnemonic' && <MnemonicEditor />}
          {activeView === 'comments' && <DeviceCommentsView modeView="comments" />}
          {activeView === 'usage' && <DeviceCommentsView modeView="usage" />}

          <MonitorDock />
        </main>
      </div>

      {statusToast && (
        <div className="fixed top-20 right-4 z-50 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-lg border border-slate-700 animate-fade-in">
          {statusToast}
        </div>
      )}

      <HelpModal />
    </div>
  );
};

export default App;
