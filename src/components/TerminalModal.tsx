import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';
import { TerminalApp, EXAMPLE_PROJECT } from './TerminalApp';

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
      subtitle={`Built-in interactive CLI • Type 'help' or 'view ${EXAMPLE_PROJECT}'`}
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
      <TerminalApp onOpenProjectInCabinet={onOpenProjectInCabinet} />
    </PixelDialog>
  );
}
