import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';
import { TerminalApp } from './TerminalApp';
import { PC_APPS, PcDesktop } from './PcDesktop';

interface TerminalModalProps {
  open: boolean;
  onClose: () => void;
  onOpenProjectInCabinet: (projectId: string) => void;
}

export function TerminalModal({
  open,
  onClose,
  onOpenProjectInCabinet,
}: TerminalModalProps) {
  const { requestExternalNavigation } = useExternalLink();

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      title="KOORUI CRT WORKSTATION"
      subtitle={`YATO-OS desktop • Apps: ${PC_APPS.join(', ')}`}
      wide
      headerExtra={
        <button
          type="button"
          className="pixel-btn pixel-btn--subtle"
          onClick={() =>
            requestExternalNavigation(PROFILE.terminalUrl, 'External Portfolio Terminal')
          }
        >
          Visit Portfolio Terminal ↗
        </button>
      }
    >
      <PcDesktop
        key={open ? 'on' : 'off'}
        active={open}
        onClose={onClose}
        renderTerminal={() => (
          <TerminalApp onOpenProjectInCabinet={onOpenProjectInCabinet} />
        )}
      />
    </PixelDialog>
  );
}
