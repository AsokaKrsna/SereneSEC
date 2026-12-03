import { UtilityDialog } from './UtilityDialog';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const shortcuts = [
  ['j / ↓', 'Next article'],
  ['k / ↑', 'Previous article'],
  ['Enter / o', 'Open article in Reader'],
  ['s', 'Toggle favorite'],
  ['b', 'Toggle saved'],
  ['e', 'Archive article'],
  ['/', 'Focus search'],
  ['t', 'Switch appearance'],
  ['v', 'Switch list density'],
  ['Esc', 'Close current dialog'],
  ['?', 'Show keyboard shortcuts'],
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  return (
    <UtilityDialog open={isOpen} onClose={onClose} title="Keyboard shortcuts" compact>
      <dl className="shortcut-list" tabIndex={0} aria-label="Shortcut keys">
        {shortcuts.map(([key, description]) => (
          <div key={key}>
            <dt>{description}</dt>
            <dd><kbd>{key}</kbd></dd>
          </div>
        ))}
      </dl>
    </UtilityDialog>
  );
}
