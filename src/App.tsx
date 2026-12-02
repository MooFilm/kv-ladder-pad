import React, { useEffect } from 'react';
import { DeviceCommentsView } from './components/DeviceCommentsView.tsx';
import { HelpModal } from './components/HelpModal.tsx';
import { LadderCanvas } from './components/LadderCanvas.tsx';
import { MnemonicEditor } from './components/MnemonicEditor.tsx';
import { MonitorDock } from './components/MonitorDock.tsx';
import { OperandEditorModal } from './components/OperandEditorModal.tsx';
import { QuickSymbolPad } from './components/QuickSymbolPad.tsx';
import { TopToolbar } from './components/TopToolbar.tsx';
import { WorkspaceSidebar } from './components/WorkspaceSidebar.tsx';
import { usePlcStore } from './store/usePlcStore.ts';

export const App: React.FC = () => {
  const {
    mode,
    activeView,
    simSnapshot,
    operandModalOpen,
    helpModalOpen,
    statusToast,
    clearToast,
    tickSimulation,
    moveSelection,
    setCellAtSelection,
    clearSelectedCell,
    setOperandModalOpen,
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

  // Hardware keyboard & iPad Smart Keyboard shortcuts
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

      if (isTyping || operandModalOpen || helpModalOpen || activeView !== 'ladder') return;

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
        if (e.key === 'F5') {
          e.preventDefault();
          setCellAtSelection({ kind: 'contact_no', operand: 'R000' });
          setOperandModalOpen(true);
        } else if (e.key === 'F6') {
          e.preventDefault();
          setCellAtSelection({ kind: 'contact_nc', operand: 'R001' });
          setOperandModalOpen(true);
        } else if (e.key === 'F7') {
          e.preventDefault();
          setCellAtSelection({ kind: 'coil_out', operand: 'R500' });
          setOperandModalOpen(true);
        } else if (e.key === 'F8') {
          e.preventDefault();
          setCellAtSelection({ kind: 'hline' });
        } else if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          setOperandModalOpen(true);
        } else if (e.key === 'Delete' || e.key === 'Backspace') {
          e.preventDefault();
          clearSelectedCell();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    activeView,
    operandModalOpen,
    helpModalOpen,
    moveSelection,
    setCellAtSelection,
    clearSelectedCell,
    setOperandModalOpen,
    undo,
    redo,
  ]);

  return (
    <div className="h-[100dvh] w-full flex flex-col bg-[#F0F2F5] overflow-hidden">
      <TopToolbar />

      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        <WorkspaceSidebar />

        <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {activeView === 'ladder' && <LadderCanvas />}
          {activeView === 'mnemonic' && <MnemonicEditor />}
          {activeView === 'comments' && <DeviceCommentsView modeView="comments" />}
          {activeView === 'usage' && <DeviceCommentsView modeView="usage" />}

          <QuickSymbolPad />
          <MonitorDock />
        </main>
      </div>

      {statusToast && (
        <div className="fixed top-20 right-4 z-50 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-lg border border-slate-700 animate-fade-in">
          {statusToast}
        </div>
      )}

      <OperandEditorModal />
      <HelpModal />
    </div>
  );
};

export default App;
